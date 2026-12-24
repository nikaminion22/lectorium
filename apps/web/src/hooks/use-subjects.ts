"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { Subject } from "@zachetka/contracts";
import { SUBJECTS } from "@zachetka/demo-content";

interface CreateResult {
  ok: boolean;
  error?: string;
}

/**
 * Базовые предметы приходят из seed, добавленные пользователем - с диска.
 * Компоненты работают с объединённым списком и не знают, откуда что взялось.
 */
export function useSubjects() {
  const [custom, setCustom] = useState<Subject[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [revision, setRevision] = useState(0);
  const saving = useRef(false);
  const pendingCreate = useRef<{ title: string; id: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/v1/subjects", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("subjects_load_failed");
        const stored = (await response.json()) as { subjects?: Subject[] };
        if (!Array.isArray(stored.subjects)) throw new Error("invalid_subjects");
        return stored.subjects;
      })
      .then((stored) => {
        if (controller.signal.aborted) return;
        setCustom(stored);
        setLoaded(true);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError("Не удалось загрузить сохранённые предметы.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision]);

  const retry = useCallback(() => {
    setLoading(true);
    setLoaded(false);
    setLoadError("");
    setRevision((current) => current + 1);
  }, []);

  const subjects = useMemo(() => [...SUBJECTS, ...custom], [custom]);
  const customIds = useMemo(() => new Set(custom.map((item) => item.id)), [custom]);

  const createSubject = useCallback(async (title: string): Promise<CreateResult> => {
    if (!loaded) return { ok: false, error: "Сначала загрузите сохранённые предметы" };
    if (saving.current) return { ok: false, error: "Дождитесь сохранения предмета" };
    const trimmed = title.trim();
    if (!trimmed) return { ok: false, error: "Введите название предмета" };

    saving.current = true;
    try {
      if (pendingCreate.current?.title !== trimmed) {
        pendingCreate.current = { title: trimmed, id: `sub-custom-${crypto.randomUUID()}` };
      }
      const response = await fetch("/api/v1/subjects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(pendingCreate.current),
      });

      if (response.status === 409) return { ok: false, error: "Такой предмет уже есть" };
      if (!response.ok) return { ok: false, error: "Не удалось сохранить предмет" };

      const created = (await response.json()) as Subject;
      if (!created.id || !created.title) return { ok: false, error: "Не удалось подтвердить сохранение предмета" };
      setCustom((current) => [...current.filter((item) => item.id !== created.id), created]);
      pendingCreate.current = null;
      return { ok: true };
    } catch {
      return { ok: false, error: "Не удалось сохранить предмет" };
    } finally {
      saving.current = false;
    }
  }, [loaded]);

  return { subjects, customIds, loaded, loading, loadError, retry, createSubject };
}
