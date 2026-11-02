/// <reference lib="webworker" />

import { env, pipeline } from "@huggingface/transformers";

// Модели тянутся с CDN Hugging Face, локальных весов в репозитории нет.
env.allowLocalModels = false;

export type WhisperInbound =
  | { type: "load"; model: string }
  | { type: "transcribe"; model: string; audio: Float32Array };

export type WhisperSegment = { startMs: number; endMs: number; text: string };

export type WhisperOutbound =
  | { type: "download"; file: string; progress: number }
  | { type: "status"; text: string }
  | { type: "ready"; device: string }
  | { type: "done"; segments: WhisperSegment[]; text: string }
  | { type: "error"; message: string };

const worker = self as unknown as DedicatedWorkerGlobalScope;

function post(message: WhisperOutbound) {
  worker.postMessage(message);
}

type Recognizer = Awaited<ReturnType<typeof pipeline<"automatic-speech-recognition">>>;

let recognizer: Recognizer | null = null;
let loadedModel = "";

async function pickDevice(): Promise<"webgpu" | "wasm"> {
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
  if (!gpu) return "wasm";
  try {
    const adapter = await gpu.requestAdapter();
    return adapter ? "webgpu" : "wasm";
  } catch {
    return "wasm";
  }
}

async function getRecognizer(model: string): Promise<Recognizer> {
  if (recognizer && loadedModel === model) return recognizer;

  const device = await pickDevice();
  post({ type: "status", text: `Загружаем модель (${device === "webgpu" ? "WebGPU" : "WASM"})…` });

  recognizer = await pipeline("automatic-speech-recognition", model, {
    device,
    // На WebGPU квантованный декодер даёт заметный выигрыш без потери разборчивости.
    dtype: device === "webgpu" ? { encoder_model: "fp32", decoder_model_merged: "q4" } : "q8",
    progress_callback: (item: unknown) => {
      const event = item as { status?: string; file?: string; progress?: number };
      if (event.status === "progress" && typeof event.progress === "number") {
        post({ type: "download", file: event.file ?? "", progress: event.progress });
      }
    },
  });

  loadedModel = model;
  post({ type: "ready", device });
  return recognizer;
}

worker.onmessage = async (event: MessageEvent<WhisperInbound>) => {
  const message = event.data;

  try {
    if (message.type === "load") {
      await getRecognizer(message.model);
      return;
    }

    const asr = await getRecognizer(message.model);
    post({ type: "status", text: "Распознаём речь…" });

    const output = (await asr(message.audio, {
      language: "ru",
      task: "transcribe",
      return_timestamps: true,
      chunk_length_s: 30,
      stride_length_s: 5,
    })) as { text?: string; chunks?: { timestamp: [number, number | null]; text: string }[] };

    const chunks = output.chunks ?? [];
    const segments: WhisperSegment[] = chunks
      .map((chunk, index) => {
        const start = chunk.timestamp[0] ?? 0;
        const end = chunk.timestamp[1] ?? start + 5;
        return {
          startMs: Math.round(start * 1000),
          endMs: Math.round(end * 1000),
          text: chunk.text.trim(),
          index,
        };
      })
      .filter((segment) => segment.text.length > 0)
      .map(({ startMs, endMs, text }) => ({ startMs, endMs, text }));

    post({ type: "done", segments, text: (output.text ?? "").trim() });
  } catch (error) {
    post({
      type: "error",
      message: error instanceof Error ? error.message : "Не удалось распознать запись",
    });
  }
};

export {};
