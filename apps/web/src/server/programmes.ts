import type { StudyProgramme } from "@zachetka/contracts";
import { CURRENT_USER } from "@zachetka/demo-content";
import { array, id, ids, object, stored, text } from "./api";

export const PROGRAMMES_FILE = "programmes.json";
export interface StoredProgrammes {
  programmes: StudyProgramme[];
  activeId: string | null;
  updatedAt: string;
}
export const EMPTY_PROGRAMMES: StoredProgrammes = { programmes: [], activeId: null, updatedAt: "" };

export function programmesState(value: StoredProgrammes): StoredProgrammes {
  return stored(value, (state) => {
    object(state);
    array(state.programmes, "programmes", Number.MAX_SAFE_INTEGER).forEach((entry) => {
      const programme = object(entry);
      id(programme.id); id(programme.ownerId); text(programme.ownerName, "ownerName", 200, true);
      text(programme.title, "title"); ids(programme.subjectIds, "subjectIds");
    });
    if (state.activeId !== null) id(state.activeId, "activeId");
    text(state.updatedAt, "updatedAt", 64, true);
  });
}

export function visibleProgrammes(value: StoredProgrammes): StoredProgrammes {
  const current = programmesState(value);
  const programmes = current.programmes.filter((item) => item.ownerId === CURRENT_USER.id);
  return {
    ...current, programmes,
    activeId: programmes.some((item) => item.id === current.activeId) ? current.activeId : null,
  };
}
