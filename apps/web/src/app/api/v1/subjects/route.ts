import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { Subject } from "@zachetka/contracts";
import { SUBJECTS, WORKSPACE_ID } from "@zachetka/demo-content";

import { ApiError, api, body, conflict, id, text } from "@/server/api";
import { readJson, updateJson } from "@/server/store";
import { EMPTY_SUBJECTS, SUBJECTS_FILE, subjectsState } from "@/server/validation";

export const dynamic = "force-dynamic";

/** Only custom subjects; the UI already has the base seed subjects. */
export async function GET() {
  return api(async () => NextResponse.json(subjectsState(await readJson(SUBJECTS_FILE, EMPTY_SUBJECTS))));
}

export async function POST(request: Request) {
  return api(async () => {
    const input = await body(request);
    const title = text(input.title, "title").trim();
    const created: Subject = { id: input.id === undefined ? `sub-custom-${randomUUID()}` : id(input.id), workspaceId: WORKSPACE_ID, title };
    let saved = created;
    let status = 201;
    await updateJson(SUBJECTS_FILE, EMPTY_SUBJECTS, (value) => {
      const current = subjectsState(value);
      if (SUBJECTS.some((subject) => subject.id === created.id)) conflict("Идентификатор базового предмета занят");
      const existing = current.subjects.find((subject) => subject.id === created.id);
      if (existing) {
        if (existing.title !== title || existing.workspaceId !== WORKSPACE_ID) conflict("Предмет с таким идентификатором уже существует");
        saved = existing;
        status = 200;
        return current;
      }
      if ([...SUBJECTS, ...current.subjects].some((subject) => subject.title.toLowerCase() === title.toLowerCase())) {
        throw new ApiError(409, "duplicate", "Такой предмет уже есть");
      }
      return { ...current, subjects: [...current.subjects, created], updatedAt: new Date().toISOString() };
    });
    return NextResponse.json(saved, { status });
  });
}
