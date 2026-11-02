import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { LibraryFolder } from "@zachetka/contracts";
import { CURRENT_USER, LIBRARY_FOLDERS } from "@zachetka/demo-content";

import { api, body, conflict, id, invalid, text } from "@/server/api";
import { readJson, updateJson } from "@/server/store";
import { folderState, optionalDescription, ownerFields, requireSubjects } from "@/server/validation";

export const dynamic = "force-dynamic";
const FILE = "library-folders.json";
interface StoredFolders { folders: LibraryFolder[]; updatedAt: string }
const EMPTY: StoredFolders = { folders: [], updatedAt: "" };

export async function GET() {
  return api(async () => {
    const current = folderState(await readJson(FILE, EMPTY));
    // A fixed local demo identity, not authentication.
    return NextResponse.json({
      ...current,
      folders: current.folders.filter((folder) => folder.visibility === "public" || folder.ownerId === CURRENT_USER.id),
    });
  });
}

export async function POST(request: Request) {
  return api(async () => {
    const input = await body(request);
    const title = text(input.title, "title").trim();
    const subjectId = id(input.subjectId, "subjectId");
    await requireSubjects([subjectId]);
    ownerFields(input);
    const visibility = input.visibility === undefined ? "public" : input.visibility;
    if (visibility !== "public" && visibility !== "private") invalid("Некорректная видимость папки");
    const description = optionalDescription(input.description);
    const created: LibraryFolder = {
      id: input.id === undefined ? `fold-${randomUUID()}` : id(input.id),
      title, subjectId, visibility,
      ownerId: CURRENT_USER.id, ownerName: CURRENT_USER.name,
      ...(description ? { description } : {}),
    };
    let saved = created;
    let status = 201;
    await updateJson(FILE, EMPTY, (value) => {
      const current = folderState(value);
      if (LIBRARY_FOLDERS.some((folder) => folder.id === created.id)) conflict("Папка с таким идентификатором уже существует");
      const existing = current.folders.find((folder) => folder.id === created.id);
      if (existing) {
        const fields = ["title", "subjectId", "visibility", "ownerId", "ownerName", "description"] as const;
        if (!fields.every((field) => existing[field] === created[field])) conflict("Папка с таким идентификатором уже существует");
        // A committed POST may lose its response. Confirm an identical retry
        // inside the same file queue without changing the record or revision.
        saved = existing;
        status = 200;
        return current;
      }
      return { ...current, folders: [...current.folders, created], updatedAt: new Date().toISOString() };
    });
    return NextResponse.json(saved, { status });
  });
}
