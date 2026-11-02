import { NextResponse } from "next/server";
import { isDeepStrictEqual } from "node:util";
import { api, body, conflict, invalid, object, stored, text, timestamp } from "@/server/api";
import { readJson, updateJson } from "@/server/store";
import { noteSections, topic } from "@/server/validation";

export const dynamic = "force-dynamic";
export interface StoredNoteEdits {
  topicId: string;
  sections: Record<string, string[]>;
  updatedAt: string;
}

function fileName(topicId: string): string { return `note-${topicId}.json`; }
function state(value: StoredNoteEdits | null, topicId: string) {
  if (value === null) return null;
  return stored(value, (current) => {
    object(current);
    if (current.topicId !== topicId) invalid();
    noteSections(current.sections); text(current.updatedAt, "updatedAt", 64, true);
  });
}

export async function GET(_request: Request, { params }: { params: Promise<{ topicId: string }> }) {
  return api(async () => {
    const topicId = topic((await params).topicId);
    return NextResponse.json(state(await readJson<StoredNoteEdits | null>(fileName(topicId), null), topicId));
  });
}

export async function PUT(request: Request, { params }: { params: Promise<{ topicId: string }> }) {
  return api(async () => {
    const topicId = topic((await params).topicId);
    const input = await body(request);
    const sections = noteSections(input.sections);
    // Optional only for legacy clients/fixtures. The editor always sends a revision.
    const expected = input.expectedUpdatedAt === undefined ? undefined
      : input.expectedUpdatedAt === "" ? "" : timestamp(input.expectedUpdatedAt, "expectedUpdatedAt");
    const next = await updateJson<StoredNoteEdits | null>(fileName(topicId), null, (value) => {
      const current = state(value, topicId);
      if (expected !== undefined && expected !== (current?.updatedAt ?? "")) {
        // A lost success response can be retried without a second write.
        if (current && isDeepStrictEqual(current.sections, sections)) return current;
        conflict("Конспект изменён в другой вкладке. Ваш текст не сохранён поверх новой версии.");
      }
      const updatedAt = new Date(Math.max(Date.now(), (Date.parse(current?.updatedAt ?? "") || 0) + 1)).toISOString();
      return { ...current, topicId, sections, updatedAt };
    });
    return NextResponse.json(next);
  });
}
