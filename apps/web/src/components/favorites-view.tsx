"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, HelpCircle, PlayCircle, Star, StarOff } from "lucide-react";

import type { FavoriteEntry } from "@zachetka/contracts";
import { FAVORITES } from "@zachetka/demo-content";

import { Button, Chip, EmptyState, PageTitle, ProgressBar, cx, plural } from "./ui";
import { Dialog } from "./dialog";

const KIND_ICON = {
  note: FileText,
  section: FileText,
  question: HelpCircle,
  source: PlayCircle,
} as const;

const FILTERS: { id: FavoriteEntry["kind"] | "all"; label: string }[] = [
  { id: "all", label: "Всё" },
  { id: "note", label: "Конспекты" },
  { id: "section", label: "Разделы" },
  { id: "question", label: "Вопросы" },
  { id: "source", label: "Источники" },
];

type Tab = "active" | "archived";

async function readFavorites() {
  const response = await fetch("/api/v1/favorites", { cache: "no-store" });
  if (!response.ok) throw new Error("Не удалось загрузить избранное");
  const stored: { removedIds: string[]; updatedAt: string } | null = await response.json();
  if (!Array.isArray(stored?.removedIds) || !stored.removedIds.every((id) => typeof id === "string") ||
    typeof stored.updatedAt !== "string") throw new Error("Некорректный список отметок");
  return stored;
}

export function FavoritesView() {
  const [tab, setTab] = useState<Tab>("active");
  const [filter, setFilter] = useState<FavoriteEntry["kind"] | "all">("all");
  /** Снятые отметки. Записи не пропадают — переезжают во вкладку «Ранее отмеченные». */
  const [archived, setArchived] = useState<string[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error" | "conflict">("idle");
  const [pending, setPending] = useState<string[] | null>(null);
  const savingRef = useRef(false);
  const revisionRef = useRef("");
  const [reloadOpen, setReloadOpen] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [reloadError, setReloadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    readFavorites()
      .then((stored) => {
        if (!cancelled) {
          setArchived(stored.removedIds);
          revisionRef.current = stored.updatedAt;
          setLoadState("ready");
        }
      })
      .catch(() => {
        if (!cancelled) setLoadState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [loadAttempt]);

  async function discardAndReload() {
    if (savingRef.current) return;
    savingRef.current = true;
    setReloading(true);
    setReloadError(false);
    try {
      const stored = await readFavorites();
      setArchived(stored.removedIds);
      revisionRef.current = stored.updatedAt;
      setPending(null);
      setSaveState("idle");
      setReloadOpen(false);
    } catch {
      setReloadError(true);
    } finally {
      savingRef.current = false;
      setReloading(false);
    }
  }

  async function persist(next: string[]) {
    if (loadState !== "ready" || savingRef.current || saveState === "conflict") return;
    savingRef.current = true;
    setPending(next);
    setSaveState("saving");
    try {
      const response = await fetch("/api/v1/favorites", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ removedIds: next, expectedUpdatedAt: revisionRef.current }),
      });
      if (response.status === 409) {
        setSaveState("conflict");
        return;
      }
      if (!response.ok) throw new Error("Не удалось сохранить отметки");
      const saved = await response.json();
      if (typeof saved?.updatedAt !== "string") throw new Error("Не получена версия отметок");
      revisionRef.current = saved.updatedAt;
      setArchived(next);
      setPending(null);
      setSaveState("saved");
    } catch {
      setSaveState("error");
    } finally {
      savingRef.current = false;
    }
  }

  const activeItems = FAVORITES.filter((item) => !archived.includes(item.id));
  const archivedItems = FAVORITES.filter((item) => archived.includes(item.id));

  const source = tab === "active" ? activeItems : archivedItems;
  const visible = source.filter((item) => filter === "all" || item.kind === filter);

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "active", label: "Избранное", count: activeItems.length },
    { id: "archived", label: "Ранее отмеченные", count: archivedItems.length },
  ];

  return (
    <div className="px-6 pb-16 pt-6 lg:px-8">
      <PageTitle
        sub={loadState === "ready"
          ? plural(activeItems.length, "сохранённый", "сохранённых", "сохранённых")
          : loadState === "loading" ? "Загружаем сохранённые отметки" : "Отметки пока не загружены"}
      >
        Избранное
      </PageTitle>

      <div
        role="tablist"
        aria-label="Разделы избранного"
        className="mt-6 flex gap-6 border-b border-line"
      >
        {tabs.map((item) => (
          <button
            key={item.id}
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={cx(
              "-mb-px shrink-0 border-b-2 px-0.5 pb-3 text-[14px] transition-colors",
              tab === item.id
                ? "border-primary font-medium text-primary"
                : "border-transparent text-ink-secondary hover:text-ink",
            )}
          >
            {item.label}
            {loadState === "ready" ? <span className="ml-1.5 text-[12px] text-ink-tertiary">{item.count}</span> : null}
          </button>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap gap-1.5">
        {FILTERS.map((item) => (
          <button key={item.id} type="button" onClick={() => setFilter(item.id)}>
            <Chip tone={filter === item.id ? "primary" : "neutral"}>{item.label}</Chip>
          </button>
        ))}
      </div>

      {loadState === "loading" ? (
        <p role="status" className="mt-5 text-[13px] text-ink-secondary">Загружаем избранное…</p>
      ) : loadState === "error" ? (
        <div className="mt-5">
          <p role="alert" className="text-[13px] text-danger">Не удалось загрузить избранное. Изменение отметок недоступно до загрузки.</p>
          <Button className="mt-2" onClick={() => { setLoadState("loading"); setLoadAttempt((value) => value + 1); }}>Повторить загрузку</Button>
        </div>
      ) : visible.length === 0 ? (
        <div className="mt-5 max-w-[860px]">
          <EmptyState
            icon={<Star size={26} strokeWidth={1.5} />}
            title={
              tab === "active"
                ? "В избранном пока пусто"
                : "Здесь появятся снятые отметки"
            }
            description={
              tab === "active"
                ? "Отмечайте звёздочкой разделы конспекта, вопросы и источники — они соберутся здесь."
                : "Когда снимете звёздочку, запись переедет сюда. Отсюда её можно вернуть в избранное."
            }
          />
        </div>
      ) : (
        <ul className="mt-5 max-w-[860px] divide-y divide-line rounded-[12px] border border-line bg-surface">
          {visible.map((item) => {
            const Icon = KIND_ICON[item.kind];
            const isArchived = tab === "archived";
            return (
              <li
                key={item.id}
                className={cx("flex gap-3 px-4 py-4", item.kind === "section" && "pl-10")}
              >
                <Icon size={17} strokeWidth={1.75} className="mt-0.5 shrink-0 text-ink-tertiary" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p
                      className={cx(
                        "text-[14.5px] font-medium",
                        isArchived ? "text-ink-secondary" : "text-ink",
                      )}
                    >
                      {item.title}
                    </p>
                    {item.subjectTitle ? <Chip>{item.subjectTitle}</Chip> : null}
                    {item.badge ? <Chip tone={item.badge.tone}>{item.badge.text}</Chip> : null}
                  </div>
                  {item.preview ? (
                    <p className="mt-1 text-[13px] leading-[1.55] text-ink-secondary">
                      {item.preview}
                    </p>
                  ) : null}
                  {item.meta ? (
                    <p className="mt-1 text-[12px] text-ink-tertiary">{item.meta}</p>
                  ) : null}
                  {typeof item.progressPercent === "number" ? (
                    <ProgressBar percent={item.progressPercent} className="mt-2 w-[160px]" />
                  ) : null}
                </div>

                {isArchived ? (
                  <button
                    type="button"
                    aria-label={`Вернуть «${item.title}» в избранное`}
                    disabled={pending !== null}
                    onClick={() => persist(archived.filter((id) => id !== item.id))}
                    className="inline-flex size-11 shrink-0 items-center justify-center self-start text-ink-tertiary transition-colors hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <StarOff size={17} strokeWidth={1.75} />
                  </button>
                ) : (
                  <button
                    type="button"
                    aria-label={`Убрать «${item.title}» из избранного`}
                    disabled={pending !== null}
                    onClick={() => persist([...archived, item.id])}
                    className="inline-flex size-11 shrink-0 items-center justify-center self-start text-primary transition-colors hover:text-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Star size={17} strokeWidth={1.75} className="fill-primary" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {saveState === "saving" || saveState === "saved" ? (
        <p role="status" className="mt-3 text-[13px] text-ink-secondary">
          {saveState === "saving" ? "Сохраняем отметку…" : "Отметка сохранена."}
        </p>
      ) : null}
      {saveState === "error" && pending !== null ? (
        <div className="mt-3">
          <p role="alert" className="text-[13px] text-danger">Не удалось сохранить отметку. Предыдущие отметки сохранены. Повторите или отмените изменение.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button onClick={() => persist(pending)}>Повторить сохранение</Button>
            <Button variant="ghost" onClick={() => { setPending(null); setSaveState("idle"); }}>Отменить изменение</Button>
          </div>
        </div>
      ) : null}
      {saveState === "conflict" && pending !== null ? (
        <div className="mt-3 max-w-[860px]">
          <p role="alert" className="text-[13px] text-danger">Избранное изменено в другой вкладке. Ваше изменение не перезаписало новые отметки. Загрузите сохранённую версию, затем при необходимости отметьте запись снова.</p>
          {FAVORITES.filter((item) => pending.includes(item.id) !== archived.includes(item.id)).map((item) => (
            <p key={item.id} className="mt-2 text-[13px] text-ink-secondary">Не сохранено: {pending.includes(item.id) ? "убрать" : "вернуть"} «{item.title}».</p>
          ))}
          <Button className="mt-2" onClick={() => { setReloadError(false); setReloadOpen(true); }}>Загрузить сохранённую версию</Button>
        </div>
      ) : null}

      <p className="mt-4 max-w-[860px] text-[13px] text-ink-tertiary">
        {tab === "active"
          ? "Снятая звёздочка не удаляет запись - она переезжает во вкладку «Ранее отмеченные»."
          : "Нажмите на звёздочку, чтобы вернуть запись в избранное."}{" "}
        Отметки сохраняются в папке проекта - базы данных пока нет.
      </p>
      {reloadOpen ? (
        <Dialog onClose={() => setReloadOpen(false)} labelledBy="reload-favorites-title" closeDisabled={reloading} className="max-w-[480px] p-6">
          <h2 id="reload-favorites-title" className="text-[18px] font-semibold">Загрузить сохранённое избранное?</h2>
          <p className="mt-3 text-[13px] text-ink-secondary">После успешной загрузки несохранённое изменение отметки будет отменено. Вы увидите актуальные отметки и сможете изменить их снова.</p>
          {reloadError ? <p role="alert" className="mt-3 text-[13px] text-danger">Не удалось загрузить сохранённую версию. Ваше изменение осталось на экране.</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button data-dialog-initial-focus disabled={reloading} onClick={() => setReloadOpen(false)}>Оставить моё изменение</Button>
            <Button variant="danger" disabled={reloading} onClick={discardAndReload}>{reloading ? "Загружаем…" : "Отменить изменение и загрузить"}</Button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
