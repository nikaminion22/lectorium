"use client";

import { useEffect, useRef, useState } from "react";
import { Cpu, Mic, X } from "lucide-react";

import type { TranscriptSegment } from "@zachetka/contracts";

import { Button, Chip, ProgressBar, cx } from "./ui";
import { Dialog } from "./dialog";
import type { WhisperOutbound, WhisperSegment } from "@/workers/whisper.worker";

const MODELS = [
  { id: "onnx-community/whisper-tiny", label: "Быстрая", size: "~75 МБ" },
  { id: "onnx-community/whisper-base", label: "Обычная", size: "~150 МБ" },
  { id: "onnx-community/whisper-small", label: "Точная", size: "~500 МБ" },
] as const;

/** Whisper ждёт моно 16 кГц — приводим любой файл к этому виду в браузере. */
async function decodeToMono16k(file: File): Promise<Float32Array> {
  const buffer = await file.arrayBuffer();
  const context = new AudioContext({ sampleRate: 16000 });
  try {
    const decoded = await context.decodeAudioData(buffer);
    if (decoded.numberOfChannels === 1) return decoded.getChannelData(0).slice();

    const length = decoded.length;
    const mixed = new Float32Array(length);
    for (let channel = 0; channel < decoded.numberOfChannels; channel += 1) {
      const data = decoded.getChannelData(channel);
      for (let i = 0; i < length; i += 1) {
        mixed[i] = (mixed[i] ?? 0) + (data[i] ?? 0) / decoded.numberOfChannels;
      }
    }
    return mixed;
  } finally {
    await context.close();
  }
}

type Phase = "idle" | "decoding" | "loading" | "running" | "saving" | "save-error" | "error";
type RecognizedResult = { segments: TranscriptSegment[]; fileName: string };

export function Transcriber({
  onSegments,
  disabled = false,
}: {
  onSegments: (segments: TranscriptSegment[], fileName: string) => Promise<boolean>;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [model, setModel] = useState<string>(MODELS[1].id);
  const [phase, setPhase] = useState<Phase>("idle");
  const [status, setStatus] = useState("");
  const [download, setDownload] = useState(0);
  const [device, setDevice] = useState("");
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");
  const [pending, setPending] = useState<RecognizedResult | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Обработчик воркера создаётся один раз и замыкается на старое состояние,
  // поэтому имя файла держим в ref, а не в useState.
  const fileNameRef = useRef("");
  const onSegmentsRef = useRef(onSegments);
  const mountedRef = useRef(false);
  const busyRef = useRef(false);
  const savingRef = useRef(false);

  useEffect(() => {
    onSegmentsRef.current = onSegments;
  }, [onSegments]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  async function saveRecognized(result: RecognizedResult) {
    if (savingRef.current || !mountedRef.current) return;
    savingRef.current = true;
    busyRef.current = true;
    setPending(result);
    setPhase("saving");
    setStatus("Сохраняем распознанный текст…");
    setError("");
    try {
      const saved = await onSegmentsRef.current(result.segments, result.fileName);
      if (!saved) throw new Error("Не удалось сохранить результат");
      if (!mountedRef.current) return;
      setPending(null);
      setPhase("idle");
      setStatus("");
      setOpen(false);
    } catch {
      if (mountedRef.current) {
        setPhase("save-error");
        setError("Не удалось сохранить распознанный текст. Результат остаётся в этом окне; повторите сохранение без нового распознавания.");
      }
    } finally {
      savingRef.current = false;
      busyRef.current = false;
    }
  }

  function ensureWorker(): Worker {
    if (workerRef.current) return workerRef.current;

    const worker = new Worker(new URL("../workers/whisper.worker.ts", import.meta.url), {
      type: "module",
    });

    worker.onmessage = async (event: MessageEvent<WhisperOutbound>) => {
      if (!mountedRef.current || workerRef.current !== worker) return;
      const message = event.data;
      switch (message.type) {
        case "download":
          setPhase("loading");
          setDownload(Math.round(message.progress));
          setStatus(`Скачиваем модель: ${message.file || "веса"}`);
          break;
        case "status":
          setStatus(message.text);
          if (message.text.startsWith("Распознаём")) setPhase("running");
          break;
        case "ready":
          setDevice(message.device);
          setDownload(100);
          setPhase("running");
          break;
        case "done": {
          const segments: TranscriptSegment[] = message.segments.map(
            (segment: WhisperSegment, index: number) => ({
              id: `local-${index}`,
              sourceId: "local-upload",
              startMs: segment.startMs,
              endMs: segment.endMs,
              speaker: "Запись",
              text: segment.text,
            }),
          );
          if (segments.length === 0) {
            busyRef.current = false;
            setPhase("error");
            setError("В записи не удалось распознать речь. Сохранённая расшифровка не изменена. Выберите другую запись.");
            break;
          }
          await saveRecognized({ segments, fileName: fileNameRef.current });
          break;
        }
        case "error":
          busyRef.current = false;
          setPhase("error");
          setError(message.message);
          break;
      }
    };

    worker.onerror = (event) => {
      if (!mountedRef.current || workerRef.current !== worker) return;
      worker.terminate();
      workerRef.current = null;
      busyRef.current = false;
      setPhase("error");
      setError(event.message || "Воркер распознавания не запустился");
    };

    workerRef.current = worker;
    return worker;
  }

  async function handleFile(file: File | undefined) {
    if (!file || disabled || busyRef.current || pending !== null) return;
    busyRef.current = true;
    fileNameRef.current = file.name;
    setFileName(file.name);
    setError("");
    setDownload(0);
    setPhase("decoding");
    setStatus("Готовим аудио…");

    try {
      const audio = await decodeToMono16k(file);
      if (!mountedRef.current) return;
      ensureWorker().postMessage({ type: "transcribe", model, audio }, [audio.buffer]);
      setPhase("loading");
    } catch {
      busyRef.current = false;
      if (!mountedRef.current) return;
      setPhase("error");
      setError("Не удалось прочитать аудиодорожку. Попробуйте MP3, WAV, M4A или MP4.");
    }
  }

  const busy = phase === "decoding" || phase === "loading" || phase === "running" || phase === "saving";

  return (
    <>
      <Button disabled={disabled || busy} onClick={() => setOpen(true)}>
        <Mic size={15} strokeWidth={1.75} />
        Транскрибировать файл
      </Button>
      {!open && pending ? <p role="status" className="text-[12px] text-danger">Распознанный текст ещё не сохранён. Откройте «Транскрибировать файл» и повторите сохранение.</p> : null}

      {open && (
        <Dialog onClose={() => setOpen(false)} labelledBy="transcriber-title" describedBy="transcriber-description" closeDisabled={busy} className="max-w-[560px]">
            <div className="flex items-start justify-between border-b border-line px-6 py-5">
              <div>
                <h2 id="transcriber-title" className="text-[18px] font-semibold text-ink">Транскрибировать запись</h2>
                <p id="transcriber-description" className="mt-0.5 text-[13px] text-ink-secondary">
                  Распознавание идёт в браузере. Аудио не отправляется; готовый текст сохраняется в папке проекта.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !busy && setOpen(false)}
                disabled={busy}
                aria-label="Закрыть"
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-[10px] text-ink-secondary hover:bg-surface-muted disabled:text-ink-tertiary"
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>

            <div className="space-y-5 px-6 py-5">
              <fieldset disabled={busy || pending !== null}>
                <legend className="text-[13px] font-semibold text-ink">Модель</legend>
                <div className="mt-2.5 flex flex-wrap overflow-hidden rounded-[10px] border border-line">
                  {MODELS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={model === item.id}
                      onClick={() => setModel(item.id)}
                      className={cx(
                        "min-h-11 border-r border-line px-3 py-2 text-[13px] last:border-r-0 transition-colors",
                        model === item.id
                          ? "bg-primary-soft font-medium text-primary"
                          : "bg-surface text-ink-secondary hover:bg-surface-muted",
                      )}
                    >
                      {item.label}
                      <span className="ml-1.5 text-[11px] text-ink-tertiary">{item.size}</span>
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[12px] text-ink-secondary">
                  При первом запуске модель загружается с Hugging Face и кэшируется браузером.
                  Нужен интернет; крупная модель загружается дольше. Облачное распознавание не используется.
                </p>
              </fieldset>

              <div>
                <input
                  ref={inputRef}
                  type="file"
                  accept="audio/*,video/*"
                  hidden
                  disabled={busy || pending !== null}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    return handleFile(file);
                  }}
                />
                <Button
                  variant="primary"
                  disabled={busy || pending !== null}
                  onClick={() => inputRef.current?.click()}
                >
                  Выбрать запись
                </Button>
                {fileName ? (
                  <p className="mt-2 break-words text-[12.5px] text-ink-secondary">{fileName}</p>
                ) : null}
              </div>

              {busy && (
                <div role="status" className="rounded-[10px] border border-line bg-surface-muted p-4">
                  <p className="text-[13px] text-ink">{status}</p>
                  {phase === "loading" && download > 0 ? (
                    <>
                      <ProgressBar percent={download} tone="primary" className="mt-2.5 w-full" />
                      <p className="mt-1.5 text-[12px] text-ink-secondary">{download}%</p>
                    </>
                  ) : null}
                  {phase === "running" ? (
                    <p className="mt-1.5 text-[12px] text-ink-secondary">
                      Распознавание может занять несколько минут. Дождитесь завершения перед закрытием вкладки.
                    </p>
                  ) : null}
                  {device ? (
                    <Chip className="mt-3">
                      <Cpu size={11} strokeWidth={2} />
                      {device === "webgpu" ? "WebGPU" : "WASM (без GPU)"}
                    </Chip>
                  ) : null}
                </div>
              )}

              {phase === "error" || phase === "save-error" ? (
                <p role="alert" className="rounded-[10px] border border-danger/25 bg-danger-soft/50 px-3 py-2.5 text-[13px] text-danger">
                  {error}
                </p>
              ) : null}
              {pending ? (
                <div>
                  <p className="text-[12px] text-ink-secondary">Результат распознавания: {pending.segments.length} фрагментов. Новый файл можно выбрать после сохранения этого результата.</p>
                  <div className="mt-2 max-h-40 overflow-y-auto rounded-[10px] border border-line p-3 text-[13px] text-ink-secondary">{pending.segments.map((segment) => <p key={segment.id}>{segment.text}</p>)}</div>
                  {phase === "save-error" ? <Button className="mt-3" variant="primary" onClick={() => saveRecognized(pending)}>Повторить сохранение</Button> : null}
                </div>
              ) : null}

              <p className="text-[12px] text-ink-tertiary">
                После успешного сохранения результат заменит расшифровку этой темы и переживёт перезагрузку страницы.
                До подтверждения записи предыдущий текст остаётся на месте.
              </p>
            </div>
        </Dialog>
      )}
    </>
  );
}
