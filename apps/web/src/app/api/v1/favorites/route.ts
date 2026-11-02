import { NextResponse } from "next/server";
import { isDeepStrictEqual } from "node:util";
import { api, body, conflict, object, stored, text, timestamp } from "@/server/api";
import { readJson, updateJson } from "@/server/store";
import { favoriteIds } from "@/server/validation";

export const dynamic = "force-dynamic";
export interface StoredFavorites { removedIds: string[]; updatedAt: string }
const FILE = "favorites.json";
const EMPTY: StoredFavorites = { removedIds: [], updatedAt: "" };

function state(value: StoredFavorites): StoredFavorites {
  return stored(value, (current) => {
    object(current); favoriteIds(current.removedIds); text(current.updatedAt, "updatedAt", 64, true);
  });
}

export async function GET() {
  return api(async () => NextResponse.json(state(await readJson(FILE, EMPTY))));
}

export async function PUT(request: Request) {
  return api(async () => {
    const input = await body(request);
    const removedIds = favoriteIds(input.removedIds);
    // Optional only for legacy clients/fixtures. The screen always sends a revision.
    const expected = input.expectedUpdatedAt === undefined ? undefined
      : input.expectedUpdatedAt === "" ? "" : timestamp(input.expectedUpdatedAt, "expectedUpdatedAt");
    const next = await updateJson(FILE, EMPTY, (value) => {
      const current = state(value);
      if (expected !== undefined && expected !== current.updatedAt) {
        if (isDeepStrictEqual([...current.removedIds].sort(), [...removedIds].sort())) return current;
        conflict("Избранное изменено в другой вкладке. Новые отметки не перезаписаны.");
      }
      const updatedAt = new Date(Math.max(Date.now(), (Date.parse(current.updatedAt) || 0) + 1)).toISOString();
      return { ...current, removedIds, updatedAt };
    });
    return NextResponse.json(next);
  });
}
