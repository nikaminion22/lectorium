"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FileText, Image as ImageIcon, PlayCircle, Sparkles } from "lucide-react";

import type { Citation, Note, NoteSection } from "@zachetka/contracts";
import { CITATIONS } from "@zachetka/demo-content";

import { Button, DemoBadge, cx } from "./ui";
import { Dialog } from "./dialog";

const CITATION_ICON = {
  "src-lecture-3": PlayCircle,
  "src-chapter-5": FileText,
  "src-photo-note": ImageIcon,
} as const;

function citationById(id: string): Citation | undefined {
  return CITATIONS.find((citation) => citation.id === id);
}

function CitationChip({ citationId }: { citationId: string }) {
  const citation = citationById(citationId);
  if (!citation) return null;
  const Icon = CITATION_ICON[citation.sourceId as keyof typeof CITATION_ICON] ?? FileText;

  return (
    <Link
      href={`?tab=sources#source-${citation.sourceId}`}
      className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[12px] text-primary transition-colors hover:bg-primary-soft"
      title={`Перейти к источнику: ${citation.label}`}
    >
      <Icon size={14} strokeWidth={1.75} className="shrink-0" />
      {citation.label}
    </Link>
  );
}

function SectionBody({
  section,
  paragraphs,
}: {
  section: NoteSection;
  paragraphs: string[] | undefined;
}) {
  if (section.terms) {
    return (
      <ul className="mt-3 space-y-2">
        {section.terms.map((term) => (
          <li key={term.term} className="flex gap-2 text-[14px] leading-[1.6] text-ink">
            <span className="mt-2 size-1 shrink-0 rounded-full bg-ink" />
            <span>
              <strong className="font-semibold">{term.term}</strong>
              <span className="text-ink-secondary"> — {term.definition}</span>
              {term.citationId ? (
                <span className="ml-2 align-middle">
                  <CitationChip citationId={term.citationId} />
                </span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    );
  }

  if (section.questions) {
    return (
      <ol className="mt-3 space-y-1.5 text-[14px] leading-[1.6] text-ink">
        {section.questions.map((question, index) => (
          <li key={question} className="flex gap-2">
            <span className="text-ink-tertiary">{index + 1}.</span>
            <span>{question}</span>
          </li>
        ))}
      </ol>
    );
  }

  return (
    <div className="mt-2 space-y-3">
      {(paragraphs ?? []).map((paragraph, index) => (
        <p key={index} className="text-[14px] leading-[1.65] text-ink">
          {paragraph}
        </p>
      ))}
    </div>
  );
}

export function NoteView({ note }: { note: Note }) {
  return <NoteEditor key={note.topicId} note={note} />;
}

async function readNote(topicId: string) {
  const response = await fetch(`/api/v1/notes/${topicId}`, { cache: "no-store" });
  if (!response.ok) throw new Error("Не удалось загрузить правки");
  const stored: { sections: Record<string, string[]>; updatedAt: string } | null = await response.json();
  if (stored !== null && (
    typeof stored.updatedAt !== "string" ||
    !stored.sections || typeof stored.sections !== "object" || Array.isArray(stored.sections) ||
    !Object.values(stored.sections).every((value) =>
      Array.isArray(value) && value.every((paragraph) => typeof paragraph === "string"),
    )
  )) throw new Error("Некорректные правки конспекта");
  return stored;
}

function NoteEditor({ note }: { note: Note }) {
  const [sections, setSections] = useState(note.sections);
  const [activeAnchor, setActiveAnchor] = useState(sections[0]?.anchor ?? "");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [savedId, setSavedId] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "error" | "conflict">("idle");
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [preview, setPreview] = useState(false);
  const savingRef = useRef(false);
  const storedEditsRef = useRef<Record<string, string[]>>({});
  const revisionRef = useRef("");
  const [reloadOpen, setReloadOpen] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [reloadError, setReloadError] = useState(false);

  // Правки разделов лежат файлом в папке проекта, а не только в памяти вкладки.
  useEffect(() => {
    let cancelled = false;
    readNote(note.topicId)
      .then((stored) => {
        if (cancelled) return;
        storedEditsRef.current = stored?.sections ?? {};
        revisionRef.current = stored?.updatedAt ?? "";
        setSections(
          note.sections.map((section) => {
            const saved = stored?.sections[section.id];
            return saved && section.paragraphs ? { ...section, paragraphs: saved } : section;
          }),
        );
        setLoadState("ready");
      })
      .catch(() => {
        if (!cancelled) setLoadState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [note.topicId, note.sections, loadAttempt]);

  async function discardAndReload() {
    if (savingRef.current) return;
    savingRef.current = true;
    setReloading(true);
    setReloadError(false);
    try {
      const stored = await readNote(note.topicId);
      storedEditsRef.current = stored?.sections ?? {};
      revisionRef.current = stored?.updatedAt ?? "";
      setSections(note.sections.map((section) => {
        const saved = stored?.sections[section.id];
        return saved && section.paragraphs ? { ...section, paragraphs: saved } : section;
      }));
      setDraft("");
      setEditingId(null);
      setSavedId(null);
      setSaveState("idle");
      setReloadOpen(false);
    } catch {
      setReloadError(true);
    } finally {
      savingRef.current = false;
      setReloading(false);
    }
  }

  function startEdit(section: NoteSection) {
    if (loadState !== "ready" || savingRef.current || editingId !== null) return;
    setEditingId(section.id);
    setDraft((section.paragraphs ?? []).join("\n\n"));
    setSavedId(null);
    setSaveState("idle");
    setPreview(false);
  }

  async function saveEdit(sectionId: string) {
    if (loadState !== "ready" || savingRef.current || editingId !== sectionId || saveState === "conflict") return;
    savingRef.current = true;
    setSaveState("saving");
    setSavedId(null);
    const paragraphs = draft
      .split("\n\n")
      .map((value) => value.trim())
      .filter(Boolean);

    const next = sections.map((section) =>
      section.id === sectionId ? { ...section, paragraphs } : section,
    );
    const payload = { ...storedEditsRef.current };
    for (const section of next) {
      if (section.paragraphs) payload[section.id] = section.paragraphs;
    }
    try {
      const response = await fetch(`/api/v1/notes/${note.topicId}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sections: payload, expectedUpdatedAt: revisionRef.current }),
      });
      if (response.status === 409) {
        setSaveState("conflict");
        return;
      }
      if (!response.ok) throw new Error("Не удалось сохранить правку");
      const saved = await response.json();
      if (typeof saved?.updatedAt !== "string") throw new Error("Не получена версия правки");
      revisionRef.current = saved.updatedAt;
      storedEditsRef.current = payload;
      setSections(next);
      setEditingId(null);
      setSavedId(sectionId);
      setSaveState("idle");
    } catch {
      setSaveState("error");
    } finally {
      savingRef.current = false;
    }
  }

  function previewShortening(section: NoteSection) {
    if (loadState !== "ready" || savingRef.current || editingId !== null) return;
    startEdit(section);
    // Только фрагменты актуального текста; результат можно проверить до записи.
    setDraft(
      (section.paragraphs ?? [])
        .map((paragraph) => paragraph.match(/^.*?[.!?](?:\s|$)/s)?.[0].trim() ?? paragraph)
        .join("\n\n"),
    );
    setPreview(true);
  }

  return (
    <div className="flex gap-6">
      <aside className="hidden w-[150px] shrink-0 lg:block">
        <p className="text-[12px] font-medium text-ink-secondary">Оглавление</p>
        <ul className="mt-3 space-y-0.5">
          {sections.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.anchor}`}
                onClick={() => setActiveAnchor(section.anchor)}
                className={cx(
                  "block rounded-md px-2 py-1.5 text-[13px] transition-colors",
                  activeAnchor === section.anchor
                    ? "bg-primary-soft font-medium text-primary"
                    : "text-ink-secondary hover:text-ink",
                )}
              >
                {section.heading}
              </a>
            </li>
          ))}
        </ul>
      </aside>

      <div className="min-w-0 flex-1 border-line lg:border-l lg:pl-6">
        <div className="flex items-center gap-2">
          <Sparkles size={14} strokeWidth={1.75} className="text-ink-tertiary" />
          <span className="text-[12px] text-ink-tertiary">Демонстрационный конспект, без ИИ</span>
          <DemoBadge className="ml-1" />
        </div>
        <p id="note-rewrite-help" className="mt-2 text-[12px] text-ink-secondary">
          «Сократить» оставляет первое предложение каждого абзаца текущего текста и открывает предпросмотр.
          Автоматическое дополнение пока недоступно. Добавить подробности можно через «Редактировать».
        </p>
        {loadState === "loading" ? <p role="status" className="mt-3 text-[13px] text-ink-secondary">Загружаем сохранённые правки…</p> : null}
        {loadState === "error" ? (
          <div className="mt-3">
            <p role="alert" className="text-[13px] text-danger">Не удалось загрузить правки. Редактирование недоступно до загрузки.</p>
            <Button className="mt-2" onClick={() => { setLoadState("loading"); setLoadAttempt((value) => value + 1); }}>Повторить загрузку</Button>
          </div>
        ) : null}
        {editingId !== null ? <p role="status" className="mt-3 text-[12px] text-ink-secondary">Сохраните или отмените текущую правку, чтобы изменить другой раздел.</p> : null}

        <article className="mt-5 max-w-[620px] space-y-8">
          {sections.map((section) => {
            const isEditing = editingId === section.id;
            const canEdit = Boolean(section.paragraphs);

            return (
              <section key={section.id} id={section.anchor} className="group scroll-mt-24">
                <h2 className="text-[19px] font-semibold tracking-[-0.01em] text-ink">
                  {section.heading}
                </h2>

                {isEditing ? (
                  <div className="mt-3">
                    {preview ? <p className="mb-2 text-[13px] text-ink-secondary">Предпросмотр сокращения без ИИ. Проверьте текст и нажмите «Сохранить», чтобы применить его.</p> : null}
                    <textarea
                      value={draft}
                      disabled={saveState === "saving" || reloading}
                      onChange={(event) => setDraft(event.target.value)}
                      rows={6}
                      aria-label={`Текст раздела «${section.heading}»`}
                      className="w-full resize-y rounded-[10px] border border-line bg-surface px-3 py-2.5 text-[14px] leading-[1.65] text-ink outline-none focus:border-primary"
                    />
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Button variant="primary" disabled={saveState === "saving" || saveState === "conflict"} onClick={() => saveEdit(section.id)}>
                        {saveState === "saving" ? "Сохраняем…" : saveState === "error" ? "Повторить сохранение" : "Сохранить"}
                      </Button>
                      <Button variant="ghost" disabled={saveState === "saving" || saveState === "conflict"} onClick={() => { setEditingId(null); setSaveState("idle"); }}>
                        Отмена
                      </Button>
                    </div>
                    {saveState === "saving" ? <p role="status" className="mt-2 text-[12px] text-ink-secondary">Сохраняем правку…</p> : null}
                    {saveState === "error" ? <p role="alert" className="mt-2 text-[13px] text-danger">Не удалось сохранить правку. Текст остался в редакторе. Повторите сохранение.</p> : null}
                    {saveState === "conflict" ? (
                      <div className="mt-3">
                        <p role="alert" className="text-[13px] text-danger">Конспект изменён в другой вкладке. Ваш текст остался в редакторе и не перезаписал новую версию. Скопируйте нужный текст перед загрузкой сохранённой версии.</p>
                        <Button className="mt-2" onClick={() => { setReloadError(false); setReloadOpen(true); }}>Загрузить сохранённую версию</Button>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <SectionBody section={section} paragraphs={section.paragraphs} />
                )}

                {section.citationIds.length > 0 && !isEditing ? (
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1">
                    {section.citationIds.map((citationId) => (
                      <CitationChip key={citationId} citationId={citationId} />
                    ))}
                  </div>
                ) : null}

                {canEdit && !isEditing ? (
                  <div className="mt-3 inline-flex max-w-full flex-wrap items-center divide-x divide-line overflow-hidden rounded-[10px] border border-line bg-surface transition-opacity md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
                    <button
                      type="button"
                      disabled={loadState !== "ready" || editingId !== null}
                      onClick={() => startEdit(section)}
                      className="min-h-11 px-3 py-1.5 text-[12.5px] text-ink-secondary transition-colors hover:bg-surface-muted hover:text-ink disabled:cursor-not-allowed disabled:text-ink-tertiary"
                    >
                      Редактировать
                    </button>
                    <button
                      type="button"
                      disabled={loadState !== "ready" || editingId !== null}
                      onClick={() => previewShortening(section)}
                      aria-describedby="note-rewrite-help"
                      className="min-h-11 px-3 py-1.5 text-[12.5px] text-ink-secondary transition-colors hover:bg-surface-muted hover:text-ink disabled:cursor-not-allowed disabled:text-ink-tertiary"
                    >
                      Сократить
                    </button>
                    <button
                      type="button"
                      disabled
                      aria-describedby="note-rewrite-help"
                      className="min-h-11 px-3 py-1.5 text-[12.5px] text-ink-tertiary disabled:cursor-not-allowed"
                    >
                      Подробнее
                    </button>
                  </div>
                ) : null}

                {savedId === section.id ? (
                  <p
                    className="mt-2 text-[12px] text-ink-tertiary"
                    role="status"
                  >
                    Сохранено в папке проекта - правка переживёт перезагрузку страницы.
                  </p>
                ) : null}
              </section>
            );
          })}
        </article>
      </div>
      {reloadOpen ? (
        <Dialog onClose={() => setReloadOpen(false)} labelledBy="reload-note-title" closeDisabled={reloading} className="max-w-[480px] p-6">
          <h2 id="reload-note-title" className="text-[18px] font-semibold">Загрузить сохранённый конспект?</h2>
          <p className="mt-3 text-[13px] text-ink-secondary">После успешной загрузки ваш несохранённый текст будет удалён из редактора. Сначала можно вернуться и скопировать его.</p>
          {reloadError ? <p role="alert" className="mt-3 text-[13px] text-danger">Не удалось загрузить сохранённую версию. Ваш текст остался в редакторе.</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button data-dialog-initial-focus disabled={reloading} onClick={() => setReloadOpen(false)}>Оставить мой текст</Button>
            <Button variant="danger" disabled={reloading} onClick={discardAndReload}>{reloading ? "Загружаем…" : "Отменить правку и загрузить"}</Button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
