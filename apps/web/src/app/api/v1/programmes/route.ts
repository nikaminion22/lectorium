import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { StudyProgramme } from "@zachetka/contracts";
import { CURRENT_USER } from "@zachetka/demo-content";

import { api, body, conflict, id, notFound, text } from "@/server/api";
import { EMPTY_PROGRAMMES, PROGRAMMES_FILE, programmesState, visibleProgrammes } from "@/server/programmes";
import { readJson, updateJson } from "@/server/store";
import { optionalDescription, ownerFields, requireSubjects } from "@/server/validation";

export type { StoredProgrammes } from "@/server/programmes";
export const dynamic = "force-dynamic";

export async function GET() {
  return api(async () => NextResponse.json(visibleProgrammes(await readJson(PROGRAMMES_FILE, EMPTY_PROGRAMMES))));
}

export async function POST(request: Request) {
  return api(async () => {
    const input = await body(request);
    const title = text(input.title, "title").trim();
    const subjectIds = await requireSubjects(input.subjectIds);
    const description = optionalDescription(input.description);
    ownerFields(input);
    const created: StudyProgramme = {
      id: input.id === undefined ? `prog-${randomUUID()}` : id(input.id), title, subjectIds,
      ownerId: CURRENT_USER.id, ownerName: CURRENT_USER.name,
      ...(description ? { description } : {}),
    };
    let saved = created;
    let status = 201;
    await updateJson(PROGRAMMES_FILE, EMPTY_PROGRAMMES, (value) => {
      const current = programmesState(value);
      const existing = current.programmes.find((item) => item.id === created.id);
      if (existing) {
        const same = existing.ownerId === created.ownerId && existing.ownerName === created.ownerName &&
          existing.title === created.title && existing.description === created.description &&
          existing.subjectIds.length === subjectIds.length && existing.subjectIds.every((item) => subjectIds.includes(item));
        if (!same) conflict("Программа с таким идентификатором уже существует");
        saved = existing;
        status = 200;
        return current;
      }
      return {
        ...current, programmes: [...current.programmes, created],
        activeId: visibleProgrammes(current).activeId ?? created.id,
        updatedAt: new Date().toISOString(),
      };
    });
    return NextResponse.json(saved, { status });
  });
}

export async function PATCH(request: Request) {
  return api(async () => {
    const input = await body(request);
    const activeId = input.activeId === null ? null : id(input.activeId, "activeId");
    const next = await updateJson(PROGRAMMES_FILE, EMPTY_PROGRAMMES, (value) => {
      const current = programmesState(value);
      if (activeId !== null && !visibleProgrammes(current).programmes.some((item) => item.id === activeId)) notFound("Такой программы нет");
      return { ...current, activeId, updatedAt: new Date().toISOString() };
    });
    return NextResponse.json(visibleProgrammes(next));
  });
}
