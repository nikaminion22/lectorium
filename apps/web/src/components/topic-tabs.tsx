"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  FileText,
  Image as ImageIcon,
  Loader2,
  Mic,
  PlayCircle,
  Search,
  Trash2,
} from "lucide-react";

import {
  PROCESSING_PIPELINE,
  PROCESSING_STATUS_LABEL,
  type Source,
  type Topic,
  type TranscriptSegment,
} from "@zachetka/contracts";
import { TRANSCRIPT_SEGMENTS, WEAK_SUBTOPICS } from "@zachetka/demo-content";
import { Dialog } from "./dialog";

// Whisper и onnxruntime весят десятки мегабайт. Грузим их только когда
// пользователь дошёл до транскрипции, иначе они тянут за собой всю вкладку.
const Transcriber = dynamic(() => import("./transcriber").then((m) => m.Transcriber), {
  ssr: false,
  loading: () => (
    <Button disabled>
      <Mic size={15} strokeWidth={1.75} />
      Транскрибировать файл
    </Button>
  ),
});

import { Button, Card, Chip, DemoBadge, ProgressBar, StatusChip, cx } from "./ui";

const SOURCE_ICON = {
  video: PlayCircle,
  audio: PlayCircle,
  pdf: FileText,
  document: FileText,
  image: ImageIcon,
  link: FileText,
} as const;

function formatTimecode(ms: number): string {
  const total = Math.floor(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

/* ---------------------------------- Обзор ---------------------------------- */

export function OverviewTab({ topic, sources }: { topic: Topic; sources: Source[] }) {
  const processing = sources.find((source) => source.status === "transcribing");
  const failed = sources.find((source) => source.status === "needs_attention");

  return (
    <div className="grid max-w-[820px] gap-4 sm:grid-cols-2">
      <Card className="p-5">
        <h3 className="text-[14px] font-semibold text-ink">Материалы</h3>
        <ul className="mt-3 space-y-2.5">
          {sources.map((source) => {
            const Icon = SOURCE_ICON[source.kind];
            return (
              <li key={source.id} className="flex items-center gap-2.5">
                <Icon size={16} strokeWidth={1.75} className="shrink-0 text-ink-tertiary" />
                <span className="min-w-0 flex-1 truncate text-[13px] text-ink">{source.title}</span>
                <span className="shrink-0 text-[12px] text-ink-tertiary">{source.meta}</span>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="p-5">
        <h3 className="text-[14px] font-semibold text-ink">Прогресс</h3>
        <div className="mt-4 flex items-center gap-4">
          <div
            className="relative size-14 shrink-0 rounded-full"
            style={{
              background: `conic-gradient(#22c55e ${topic.progressPercent * 3.6}deg, #e7e7e4 0deg)`,
            }}
            role="img"
            aria-label={`Изучено ${topic.progressPercent} процентов`}
          >
            <span className="absolute inset-[5px] flex items-center justify-center rounded-full bg-surface text-[12px] font-semibold text-ink">
              {topic.progressPercent}%
            </span>
          </div>
          <ul className="space-y-1 text-[13px] text-ink-secondary">
            <li>Конспект готов</li>
            <li>Тестов пройдено: 4</li>
            <li>Средний балл: 78%</li>
          </ul>
        </div>
      </Card>

      <Card className="p-5">
        <h3 className="text-[14px] font-semibold text-ink">Слабые места</h3>
        <ul className="mt-3 space-y-2">
          {WEAK_SUBTOPICS.map((item) => (
            <li key={item.title} className="flex items-center justify-between gap-2">
              <span className="text-[13px] text-ink">{item.title}</span>
              <Chip
                tone={item.accuracy < 50 ? "danger" : item.accuracy < 70 ? "warning" : "success"}
              >
                {item.accuracy}%
              </Chip>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="p-5">
        <div className="flex items-center justify-between">
          <h3 className="text-[14px] font-semibold text-ink">Обработка</h3>
          <DemoBadge />
        </div>
        {processing ? (
          <div className="mt-3">
            <p className="text-[13px] text-ink">{processing.title}</p>
            <ProgressBar
              percent={processing.progressPercent ?? 0}
              tone="primary"
              className="mt-2 w-full"
            />
            <p className="mt-1.5 text-[12px] text-ink-secondary">
              {PROCESSING_STATUS_LABEL[processing.status]} · {processing.progressPercent}%
            </p>
          </div>
        ) : failed ? (
          <div className="mt-3">
            <p className="text-[13px] text-ink">{failed.title}</p>
            <p className="mt-1 text-[12.5px] text-danger">{failed.errorMessage}</p>
            <Button className="mt-3" disabled aria-describedby="processing-retry-help">Повторить шаг</Button>
            <p id="processing-retry-help" className="mt-2 text-[12px] text-ink-secondary">Повторная обработка пока недоступна в демо.</p>
          </div>
        ) : (
          <p className="mt-3 text-[13px] text-ink-secondary">
            Все материалы обработаны. Конспект и тест доступны.
          </p>
        )}
      </Card>
    </div>
  );
}

/* -------------------------------- Источники -------------------------------- */

export function SourcesTab({ sources }: { sources: Source[] }) {
  return (
    <div className="max-w-[820px]" id="sources">
      <div className="divide-y divide-line rounded-[12px] border border-line bg-surface">
        {sources.map((source) => {
          const Icon = SOURCE_ICON[source.kind];
          return (
            <div
              key={source.id}
              id={`source-${source.id}`}
              className="flex flex-wrap items-center gap-3 px-4 py-3.5 scroll-mt-24"
            >
              <Icon size={18} strokeWidth={1.75} className="shrink-0 text-ink-tertiary" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] text-ink">{source.title}</p>
                <p className="text-[12px] text-ink-secondary">
                  {[source.meta, source.sizeLabel, source.addedAt].filter(Boolean).join(" · ")}
                </p>
              </div>
              <StatusChip status={source.status} />
              <button
                type="button"
                disabled
                aria-describedby="source-delete-help"
                aria-label={`Удалить источник ${source.title}`}
                className="inline-flex size-11 cursor-not-allowed items-center justify-center rounded-[10px] text-ink-tertiary"
              >
                <Trash2 size={16} strokeWidth={1.75} />
              </button>
            </div>
          );
        })}
      </div>
      <p id="source-delete-help" className="mt-2 text-[12px] text-ink-secondary">Удаление источников пока недоступно. Материалы сохраняются в теме.</p>

      <div className="mt-5">
        <h3 className="text-[14px] font-semibold text-ink">Этапы обработки</h3>
        <ol className="mt-3 space-y-2">
          {PROCESSING_PIPELINE.map((status, stepIndex) => {
            const done = stepIndex < 5;
            const active = stepIndex === 5;
            return (
              <li key={status} className="flex items-center gap-3">
                <span
                  className={cx(
                    "flex size-5 shrink-0 items-center justify-center rounded-full border",
                    done
                      ? "border-success bg-success text-white"
                      : active
                        ? "border-primary text-primary"
                        : "border-line text-ink-tertiary",
                  )}
                >
                  {done ? (
                    <Check size={12} strokeWidth={2.5} />
                  ) : active ? (
                    <Loader2 size={12} strokeWidth={2.5} className="animate-spin" />
                  ) : null}
                </span>
                <span
                  className={cx(
                    "text-[13px]",
                    done || active ? "text-ink" : "text-ink-tertiary",
                  )}
                >
                  {PROCESSING_STATUS_LABEL[status]}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

/* ------------------------------- Транскрипция ------------------------------- */

export function TranscriptTab({ topicId }: { topicId: string }) {
  return <TranscriptEditor key={topicId} topicId={topicId} />;
}

async function readTranscript(topicId: string) {
  const response = await fetch(`/api/v1/transcripts/${topicId}`, { cache: "no-store" });
  if (!response.ok) throw new Error("Не удалось загрузить расшифровку");
  const stored: { fileName: string; segments: TranscriptSegment[]; updatedAt: string } | null = await response.json();
  if (stored !== null && (
    typeof stored.updatedAt !== "string" || typeof stored.fileName !== "string" || !Array.isArray(stored.segments) ||
    !stored.segments.every((segment) =>
      segment && typeof segment.id === "string" && typeof segment.sourceId === "string" &&
      typeof segment.text === "string" && typeof segment.speaker === "string" &&
      Number.isFinite(segment.startMs) && Number.isFinite(segment.endMs),
    )
  )) throw new Error("Некорректная расшифровка");
  return { stored, revision: response.headers.get("X-Updated-At") ?? stored?.updatedAt ?? "" };
}

function TranscriptEditor({ topicId }: { topicId: string }) {
  const demoSegments = topicId === "topic-photosynthesis" ? TRANSCRIPT_SEGMENTS : [];
  const [query, setQuery] = useState("");
  const [onlyLowConfidence, setOnlyLowConfidence] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [segments, setSegments] = useState<TranscriptSegment[]>(demoSegments);
  const [draft, setDraft] = useState("");
  /** Имя файла, распознанного локально. null — показана демо-расшифровка. */
  const [recognizedFile, setRecognizedFile] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error" | "conflict">("idle");
  const [saveMessage, setSaveMessage] = useState("");
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [confirmReset, setConfirmReset] = useState(false);
  const savingRef = useRef(false);
  const revisionRef = useRef("");
  const [reloadOpen, setReloadOpen] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [reloadError, setReloadError] = useState(false);
  const [transcriberKey, setTranscriberKey] = useState(0);
  const [conflictingRecognition, setConflictingRecognition] = useState<string | null>(null);

  // Расшифровка лежит файлом в папке проекта — переживает перезагрузку страницы.
  useEffect(() => {
    let cancelled = false;
    readTranscript(topicId)
      .then(({ stored, revision }) => {
        if (cancelled) return;
        revisionRef.current = revision;
        if (stored) {
          setSegments(stored.segments);
          setRecognizedFile(stored.fileName || "Сохранённая расшифровка");
        }
        setLoadState("ready");
      })
      .catch(() => {
        if (!cancelled) setLoadState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [topicId, loadAttempt]);

  async function discardAndReload() {
    if (savingRef.current) return;
    savingRef.current = true;
    setReloading(true);
    setReloadError(false);
    try {
      const { stored, revision } = await readTranscript(topicId);
      revisionRef.current = revision;
      setSegments(stored?.segments ?? demoSegments);
      setRecognizedFile(stored ? stored.fileName || "Сохранённая расшифровка" : null);
      setEditingId(null);
      setDraft("");
      setQuery("");
      setOnlyLowConfidence(false);
      setConfirmReset(false);
      setSaveState("idle");
      setReloadOpen(false);
      setTranscriberKey((value) => value + 1);
      setConflictingRecognition(null);
    } catch {
      setReloadError(true);
    } finally {
      savingRef.current = false;
      setReloading(false);
    }
  }

  async function persist(nextSegments: TranscriptSegment[], name: string): Promise<boolean> {
    if (loadState !== "ready" || savingRef.current || saveState === "conflict") return false;
    savingRef.current = true;
    setSaveState("saving");
    try {
      const response = await fetch(`/api/v1/transcripts/${topicId}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ fileName: name, segments: nextSegments, expectedUpdatedAt: revisionRef.current }),
      });
      if (response.status === 409) {
        setSaveState("conflict");
        if (editingId === null) setConflictingRecognition(nextSegments.map((segment) => segment.text).join("\n\n"));
        return false;
      }
      if (!response.ok) throw new Error("Не удалось сохранить расшифровку");
      const saved = await response.json();
      if (typeof saved?.updatedAt !== "string") throw new Error("Не получена версия расшифровки");
      revisionRef.current = saved.updatedAt;
      setSegments(nextSegments);
      setRecognizedFile(name);
      setEditingId(null);
      setSaveMessage("Расшифровка сохранена в папке проекта - переживёт перезагрузку.");
      setSaveState("saved");
      return true;
    } catch {
      setSaveState("error");
      return false;
    } finally {
      savingRef.current = false;
    }
  }

  async function resetTranscript() {
    if (!confirmReset || loadState !== "ready" || savingRef.current || editingId !== null || saveState === "conflict") return;
    savingRef.current = true;
    setSaveState("saving");
    try {
      const response = await fetch(`/api/v1/transcripts/${topicId}`, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ expectedUpdatedAt: revisionRef.current }),
      });
      if (response.status === 409) {
        setSaveState("conflict");
        setConfirmReset(false);
        return;
      }
      if (!response.ok) throw new Error("Не удалось удалить расшифровку");
      const revision = response.headers.get("X-Updated-At");
      if (!revision) throw new Error("Не получена версия сброса");
      revisionRef.current = revision;
      setSegments(demoSegments);
      setRecognizedFile(null);
      setQuery("");
      setOnlyLowConfidence(false);
      setSaveMessage(demoSegments.length ? "Демо-запись восстановлена." : "Сохранённая расшифровка удалена.");
      setSaveState("saved");
      setConfirmReset(false);
    } catch {
      setSaveState("error");
    } finally {
      savingRef.current = false;
    }
  }

  const mutationDisabled = loadState !== "ready" || saveState === "saving" || saveState === "conflict" || editingId !== null;

  const visible = segments.filter((segment) => {
    if (onlyLowConfidence && !segment.lowConfidence) return false;
    if (!query.trim()) return true;
    return segment.text.toLowerCase().includes(query.trim().toLowerCase());
  });

  return (
    <div className="max-w-[820px]">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 max-w-full overflow-hidden text-ellipsis">
          <Chip tone="primary">
            {recognizedFile ?? (demoSegments.length ? "Лекция 3 — Фотосинтез.mp4" : "Расшифровка темы")}
          </Chip>
        </div>
        {recognizedFile ? (
          <Chip tone="success">Сохранённая расшифровка</Chip>
        ) : null}
        <div className="flex h-9 min-w-[220px] flex-1 items-center gap-2 rounded-[10px] border border-line bg-surface px-3 focus-within:border-primary">
          <Search size={15} strokeWidth={1.75} className="text-ink-tertiary" />
          <input
            value={query}
            disabled={editingId !== null || loadState !== "ready"}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Поиск по транскрипции"
            aria-label="Поиск по транскрипции"
            className="h-full min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-ink-tertiary"
          />
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-secondary">
          <input
            type="checkbox"
            checked={onlyLowConfidence}
            disabled={editingId !== null || loadState !== "ready"}
            onChange={() => setOnlyLowConfidence((value) => !value)}
            className="size-4 accent-[#4f46e5]"
          />
          Только неуверенные фрагменты
        </label>
        <Transcriber
          key={transcriberKey}
          disabled={mutationDisabled}
          onSegments={persist}
        />
        {recognizedFile ? (
          <Button
            disabled={mutationDisabled}
            onClick={() => {
              setConfirmReset(true);
              setSaveState("idle");
            }}
          >
            {demoSegments.length ? "Вернуть демо-запись" : "Удалить расшифровку"}
          </Button>
        ) : null}
        <Button disabled aria-describedby="transcript-export-help">
          Экспорт
        </Button>
      </div>
      <p id="transcript-export-help" className="mt-2 text-[12px] text-ink-tertiary">Экспорт будет добавлен на следующем этапе. Таймкоды показывают время фрагментов; воспроизведение записи пока недоступно.</p>
      {loadState === "loading" ? <p role="status" className="mt-3 text-[13px] text-ink-secondary">Загружаем сохранённую расшифровку…</p> : null}
      {loadState === "error" ? (
        <div className="mt-3">
          <p role="alert" className="text-[13px] text-danger">Не удалось загрузить расшифровку. Изменения недоступны до загрузки.</p>
          <Button className="mt-2" onClick={() => { setLoadState("loading"); setLoadAttempt((value) => value + 1); }}>Повторить загрузку</Button>
        </div>
      ) : null}
      {saveState === "saving" && !confirmReset ? <p role="status" className="mt-2 text-[12px] text-ink-secondary">Сохраняем расшифровку…</p> : null}
      {saveState === "saved" ? <p role="status" className="mt-2 text-[12px] text-ink-secondary">{saveMessage}</p> : null}
      {saveState === "error" && !confirmReset ? <p role="alert" className="mt-2 text-[13px] text-danger">Не удалось сохранить расшифровку. Текст остался в редакторе. Повторите сохранение.</p> : null}
      {saveState === "conflict" ? (
        <div className="mt-3">
          <p role="alert" className="text-[13px] text-danger">Расшифровка изменена в другой вкладке. Новая версия не перезаписана и не удалена. Ваш текст остался на экране; скопируйте его перед загрузкой сохранённой версии.</p>
          {conflictingRecognition !== null ? <textarea readOnly aria-label="Несохранённый распознанный текст" value={conflictingRecognition} rows={5} className="mt-2 w-full resize-y rounded-[10px] border border-line bg-surface px-3 py-2 text-[13px] text-ink" /> : null}
          <Button className="mt-2" onClick={() => { setReloadError(false); setReloadOpen(true); }}>Загрузить сохранённую версию</Button>
        </div>
      ) : null}
      {editingId !== null ? <p className="mt-2 text-[12px] text-ink-secondary">Сохраните или отмените правку, чтобы изменить другой фрагмент, поиск или фильтр.</p> : null}

      {loadState === "ready" ? (
      <div className="mt-5 divide-y divide-line rounded-[12px] border border-line bg-surface">
        {visible.length === 0 ? (
          <p className="px-4 py-8 text-center text-[13px] text-ink-secondary">
            {segments.length ? "Ничего не найдено. Измените запрос или снимите фильтр." : "Расшифровки пока нет. Выберите запись для распознавания."}
          </p>
        ) : (
          visible.map((segment) => (
            <div key={segment.id} id={`transcript-${segment.id}`} className="flex gap-4 px-4 py-3.5">
              <span
                aria-label={`Время фрагмента ${formatTimecode(segment.startMs)}`}
                className="shrink-0 text-[12.5px] font-medium text-ink-secondary tabular-nums"
              >
                {formatTimecode(segment.startMs)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11.5px] uppercase tracking-wide text-ink-tertiary">
                  {segment.speaker}
                </p>
                {editingId === segment.id ? (
                  <div className="mt-1.5">
                    <textarea
                      value={draft}
                      disabled={saveState === "saving" || reloading}
                      aria-label={`Текст фрагмента ${formatTimecode(segment.startMs)}`}
                      onChange={(event) => setDraft(event.target.value)}
                      rows={3}
                      className="w-full resize-y rounded-[10px] border border-line px-3 py-2 text-[13.5px] outline-none focus:border-primary"
                    />
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button
                        variant="primary"
                        disabled={saveState === "saving" || saveState === "conflict" || !draft.trim()}
                        onClick={() => {
                          const next = segments.map((item) =>
                            item.id === segment.id ? { ...item, text: draft.trim() } : item,
                          );
                          return persist(next, recognizedFile ?? "Лекция 3 — Фотосинтез.mp4");
                        }}
                      >
                        {saveState === "saving" ? "Сохраняем…" : saveState === "error" ? "Повторить сохранение" : "Сохранить"}
                      </Button>
                      <Button variant="ghost" disabled={saveState === "saving" || saveState === "conflict"} onClick={() => { setEditingId(null); setSaveState("idle"); }}>
                        Отмена
                      </Button>
                    </div>
                    {!draft.trim() ? <p className="mt-2 text-[12px] text-ink-secondary">Введите текст фрагмента перед сохранением.</p> : null}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={mutationDisabled}
                    onClick={() => {
                      if (mutationDisabled || savingRef.current) return;
                      setEditingId(segment.id);
                      setDraft(segment.text);
                      setSaveState("idle");
                    }}
                    className="mt-0.5 block min-h-11 w-full text-left text-[13.5px] leading-[1.6] text-ink disabled:cursor-not-allowed"
                  >
                    {segment.text}
                  </button>
                )}
                {segment.lowConfidence ? (
                  <Chip tone="warning" className="mt-2">
                    <AlertCircle size={12} strokeWidth={2} />
                    низкая уверенность
                  </Chip>
                ) : null}
              </div>
            </div>
          ))
        )}
      </div>
      ) : null}
      {confirmReset ? (
        <Dialog
          onClose={() => { setConfirmReset(false); setSaveState("idle"); }}
          labelledBy="reset-transcript-title"
          describedBy="reset-transcript-description"
          closeDisabled={saveState === "saving"}
          className="max-w-[480px] p-6"
        >
          <h2 id="reset-transcript-title" className="text-[18px] font-semibold">Удалить сохранённую расшифровку?</h2>
          <p id="reset-transcript-description" className="mt-3 text-[13px] text-ink-secondary">
            Распознанный текст записи «{recognizedFile}» и все его правки будут удалены из этой темы.
            {demoSegments.length ? " Вместо них появится исходная демо-запись." : " Транскрипция станет пустой."} Это действие нельзя отменить.
          </p>
          {saveState === "error" ? <p role="alert" className="mt-3 text-[13px] text-danger">Не удалось удалить расшифровку. Предыдущий текст сохранён. Можно повторить.</p> : null}
          {saveState === "saving" ? <p role="status" className="mt-3 text-[13px] text-ink-secondary">Удаляем сохранённую расшифровку…</p> : null}
          <div className="mt-5 flex flex-wrap gap-2">
            <Button data-dialog-initial-focus disabled={saveState === "saving"} onClick={() => { setConfirmReset(false); setSaveState("idle"); }}>Отмена</Button>
            <Button variant="danger" disabled={saveState === "saving"} onClick={resetTranscript}>{saveState === "saving" ? "Удаляем…" : saveState === "error" ? "Повторить удаление" : "Удалить расшифровку"}</Button>
          </div>
        </Dialog>
      ) : null}
      {reloadOpen ? (
        <Dialog onClose={() => setReloadOpen(false)} labelledBy="reload-transcript-title" closeDisabled={reloading} className="max-w-[480px] p-6">
          <h2 id="reload-transcript-title" className="text-[18px] font-semibold">Загрузить сохранённую расшифровку?</h2>
          <p className="mt-3 text-[13px] text-ink-secondary">После успешной загрузки несохранённый текст и результат распознавания в этой вкладке будут удалены. Сначала можно вернуться и скопировать нужный текст.</p>
          {reloadError ? <p role="alert" className="mt-3 text-[13px] text-danger">Не удалось загрузить сохранённую версию. Ваш текст остался на экране.</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button data-dialog-initial-focus disabled={reloading} onClick={() => setReloadOpen(false)}>Оставить мой текст</Button>
            <Button variant="danger" disabled={reloading} onClick={discardAndReload}>{reloading ? "Загружаем…" : "Отменить правку и загрузить"}</Button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
