import { NextResponse } from "next/server";
import { CURRENT_USER } from "@zachetka/demo-content";

import { api, id, notFound, sameOrigin } from "@/server/api";
import { EMPTY_PROGRAMMES, PROGRAMMES_FILE, programmesState, visibleProgrammes } from "@/server/programmes";
import { updateJson } from "@/server/store";

export const dynamic = "force-dynamic";

export async function DELETE(_request: Request, { params }: { params: Promise<{ programmeId: string }> }) {
  return api(async () => {
    sameOrigin(_request);
    const programmeId = id((await params).programmeId, "programmeId");
    const next = await updateJson(PROGRAMMES_FILE, EMPTY_PROGRAMMES, (value) => {
      const current = programmesState(value);
      if (!visibleProgrammes(current).programmes.some((item) => item.id === programmeId)) notFound("Программа не найдена");
      const programmes = current.programmes.filter((item) => item.id !== programmeId);
      return {
        ...current, programmes,
        activeId: current.activeId === programmeId
          ? (programmes.find((item) => item.ownerId === CURRENT_USER.id)?.id ?? null)
          : current.activeId,
        updatedAt: new Date().toISOString(),
      };
    });
    return NextResponse.json(visibleProgrammes(next));
  });
}
