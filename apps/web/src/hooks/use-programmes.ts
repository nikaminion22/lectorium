"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { StudyProgramme } from "@zachetka/contracts";

interface ProgrammesState {
  programmes: StudyProgramme[];
  activeId: string | null;
}

type ProgrammeInput = { title: string; description?: string; subjectIds: string[] };
type Operation =
  | { kind: "create"; input: ProgrammeInput }
  | { kind: "select"; activeId: string | null }
  | { kind: "remove"; programmeId: string };

function readState(value: ProgrammesState): ProgrammesState {
  if (!Array.isArray(value.programmes) || (value.activeId !== null && typeof value.activeId !== "string")) {
    throw new Error("invalid_programmes");
  }
  return { programmes: value.programmes, activeId: value.activeId };
}

export function useProgrammes() {
  const [state, setState] = useState<ProgrammesState>({ programmes: [], activeId: null });
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const [mutationError, setMutationError] = useState("");
  const [message, setMessage] = useState("");
  const [failedOperation, setFailedOperation] = useState<Operation | null>(null);
  const savingRef = useRef(false);
  const pendingCreate = useRef<{ key: string; id: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/v1/programmes", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("programmes_load_failed");
        return readState((await response.json()) as ProgrammesState);
      })
      .then((stored) => {
        if (controller.signal.aborted) return;
        setState(stored);
        setLoaded(true);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError("Не удалось загрузить программы обучения.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision]);

  const retryLoad = useCallback(() => {
    setLoading(true);
    setLoaded(false);
    setLoadError("");
    setRevision((current) => current + 1);
  }, []);

  const mutate = useCallback(async (operation: Operation) => {
    if (!loaded || savingRef.current) {
      return { ok: false, error: "Дождитесь завершения текущего запроса" };
    }
    savingRef.current = true;
    setSaving(true);
    setMutationError("");
    setMessage("");
    setFailedOperation(null);
    const errorText = operation.kind === "remove"
      ? "Не удалось удалить программу"
      : operation.kind === "select"
        ? "Не удалось сохранить активную программу"
        : "Не удалось сохранить программу";

    try {
      let createInput: (ProgrammeInput & { id: string }) | undefined;
      if (operation.kind === "create") {
        const normalized = {
          title: operation.input.title.trim(), description: operation.input.description?.trim() || undefined,
          subjectIds: [...operation.input.subjectIds].sort(),
        };
        const key = JSON.stringify(normalized);
        if (pendingCreate.current?.key !== key) pendingCreate.current = { key, id: `prog-${crypto.randomUUID()}` };
        createInput = { ...normalized, id: pendingCreate.current.id };
      }
      const response = await fetch(
        operation.kind === "remove"
          ? `/api/v1/programmes/${encodeURIComponent(operation.programmeId)}`
          : "/api/v1/programmes",
        operation.kind === "remove"
          ? { method: "DELETE" }
          : {
              method: operation.kind === "create" ? "POST" : "PATCH",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(operation.kind === "create" ? createInput : { activeId: operation.activeId }),
            },
      );
      if (operation.kind === "remove" && response.status === 404) {
        // A successful deletion may have lost its acknowledgement. Confirm the
        // current list before telling the user that the operation is complete.
        const confirmed = await fetch("/api/v1/programmes", { cache: "no-store" });
        if (!confirmed.ok) throw new Error(errorText);
        const current = readState(await confirmed.json());
        if (current.programmes.some((item) => item.id === operation.programmeId)) throw new Error(errorText);
        setState(current);
      } else if (!response.ok) throw new Error(errorText);
      else if (operation.kind === "create") {
        const created = (await response.json()) as StudyProgramme;
        if (!created.id || !Array.isArray(created.subjectIds)) throw new Error(errorText);
        setState((current) => ({
          programmes: [...current.programmes.filter((item) => item.id !== created.id), created],
          activeId: current.activeId ?? created.id,
        }));
        pendingCreate.current = null;
      } else {
        setState(readState((await response.json()) as ProgrammesState));
      }
      setMessage(operation.kind === "remove" ? "Программа удалена с диска." : "Изменения программы сохранены на диске.");
      return { ok: true };
    } catch {
      // Creation retries stay in the open form with the user's input intact.
      if (operation.kind !== "create") {
        setMutationError(errorText);
        setFailedOperation(operation);
      }
      return { ok: false, error: errorText };
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [loaded]);

  const createProgramme = useCallback((input: ProgrammeInput) => mutate({ kind: "create", input }), [mutate]);
  const selectProgramme = useCallback((activeId: string | null) => mutate({ kind: "select", activeId }), [mutate]);
  const removeProgramme = useCallback((programmeId: string) => mutate({ kind: "remove", programmeId }), [mutate]);
  const retryMutation = useCallback(() => {
    if (failedOperation) void mutate(failedOperation);
  }, [failedOperation, mutate]);

  const active = state.programmes.find((item) => item.id === state.activeId) ?? null;

  return {
    ...state, active, loaded, loading, loadError, retryLoad,
    saving, mutationError, message, retryMutation,
    createProgramme, selectProgramme, removeProgramme,
  };
}
