import { NextResponse } from "next/server";
import { isDeepStrictEqual } from "node:util";
import type { TranscriptSegment } from "@zachetka/contracts";
import { api, body, conflict, invalid, object, sameOrigin, stored, text, timestamp } from "@/server/api";
import { readJson, updateJson } from "@/server/store";
import { topic, transcriptSegments } from "@/server/validation";

export const dynamic = "force-dynamic";
export interface StoredTranscript {
  topicId: string;
  fileName: string;
  segments: TranscriptSegment[];
  updatedAt: string;
  /** A reset keeps its revision while the public GET body remains null. */
  deleted?: boolean;
}

function fileName(topicId: string): string { return `transcript-${topicId}.json`; }
function state(value: StoredTranscript | null, topicId: string) {
  if (value === null) return null;
  return stored(value, (current) => {
    object(current);
    if (current.topicId !== topicId) invalid();
    text(current.fileName, "fileName", 512, true);
    transcriptSegments(current.segments, topicId); text(current.updatedAt, "updatedAt", 64, true);
    if (current.deleted !== undefined && typeof current.deleted !== "boolean") invalid();
    if (current.deleted && (current.segments.length !== 0 || current.fileName !== "")) invalid();
  });
}

function expectedRevision(value: unknown): string | undefined {
  return value === undefined ? undefined : value === "" ? "" : timestamp(value, "expectedUpdatedAt");
}

async function resetRevision(request: Request): Promise<string | undefined> {
  if (!request.body) return undefined;
  // Next can expose an empty DELETE as a non-null stream. Normalize only zero
  // bytes; nonempty JSON still goes through the shared size and origin checks.
  let hasBytes = false;
  const normalized = request.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      if (chunk.byteLength > 0) hasBytes = true;
      controller.enqueue(chunk);
    },
    flush(controller) {
      if (!hasBytes) controller.enqueue(new TextEncoder().encode("{}"));
    },
  }));
  const input = await body(new Request(request.url, {
    method: request.method, headers: request.headers, body: normalized, signal: request.signal, duplex: "half",
  } as RequestInit & { duplex: "half" }));
  return expectedRevision(input.expectedUpdatedAt);
}

function checkRevision(current: StoredTranscript | null, expected: string | undefined) {
  if (expected !== undefined && expected !== (current?.updatedAt ?? "")) {
    conflict("Расшифровка изменена в другой вкладке. Новая версия не перезаписана и не удалена.");
  }
}

function nextRevision(current: StoredTranscript | null): string {
  return new Date(Math.max(Date.now(), (Date.parse(current?.updatedAt ?? "") || 0) + 1)).toISOString();
}

export async function GET(_request: Request, { params }: { params: Promise<{ topicId: string }> }) {
  return api(async () => {
    const topicId = topic((await params).topicId);
    const current = state(await readJson<StoredTranscript | null>(fileName(topicId), null), topicId);
    return NextResponse.json(current?.deleted ? null : current, {
      headers: { "X-Updated-At": current?.updatedAt ?? "" },
    });
  });
}

export async function PUT(request: Request, { params }: { params: Promise<{ topicId: string }> }) {
  return api(async () => {
    const topicId = topic((await params).topicId);
    const input = await body(request);
    const segments = transcriptSegments(input.segments, topicId);
    const name = input.fileName === undefined ? "" : text(input.fileName, "fileName", 512, true);
    const expected = expectedRevision(input.expectedUpdatedAt);
    const next = await updateJson<StoredTranscript | null>(fileName(topicId), null, (value) => {
      const current = state(value, topicId);
      if (expected !== undefined && expected !== (current?.updatedAt ?? "") && current &&
        !current.deleted && current.fileName === name && isDeepStrictEqual(current.segments, segments)) return current;
      checkRevision(current, expected);
      return { ...current, topicId, fileName: name, segments, deleted: false, updatedAt: nextRevision(current) };
    });
    return NextResponse.json(next);
  });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ topicId: string }> }) {
  return api(async () => {
    sameOrigin(request);
    const topicId = topic((await params).topicId);
    const expected = await resetRevision(request);
    const next = await updateJson<StoredTranscript | null>(fileName(topicId), null, (value) => {
      const current = state(value, topicId);
      if (current?.deleted) return current;
      checkRevision(current, expected);
      // Keep comparison + reset atomic, including an absent -> saved -> reset cycle.
      return { ...current, topicId, fileName: "", segments: [], deleted: true, updatedAt: nextRevision(current) };
    });
    return NextResponse.json({ ok: true }, { headers: { "X-Updated-At": next!.updatedAt } });
  });
}
