"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, BookOpen, Compass, FileText, SendHorizontal } from "lucide-react";

import type { AssistantMessage } from "@zachetka/contracts";
import { demoContentProvider } from "@zachetka/demo-content";

import { DemoBadge } from "./ui";

const SUGGESTIONS = [
  "Что происходит в темновой фазе?",
  "Где загрузить лекцию?",
  "Какие лекции есть по экономике?",
  "Как создать тест по теме?",
];

/**
 * Помощник уровня сайта: ищет ответ по всем материалам и подсказывает,
 * где что находится. В отличие от помощника темы, не ограничен одной темой.
 */
export function SiteAssistant() {
  const [thread, setThread] = useState<AssistantMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function ask(question: string) {
    const trimmed = question.trim();
    if (!trimmed || pending) return;

    setPending(true);
    setError(null);
    setThread((current) => [
      ...current,
      { id: `q-${Date.now()}`, role: "user", text: trimmed, citations: [] },
    ]);

    try {
      const answer = await demoContentProvider.answerAcrossMaterials({ question: trimmed });
      setThread((current) => [...current, answer]);
      setDraft("");
    } catch {
      setDraft(trimmed);
      setError("Не удалось получить ответ. Ваш вопрос сохранён в поле, попробуйте снова.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pt-6">
        <div className="flex items-center gap-2">
          <BookOpen size={18} strokeWidth={1.75} className="text-ink" />
          <h2 className="text-[15px] font-semibold text-ink">Помощник</h2>
        </div>
        <p className="mt-2 text-[12.5px] leading-[1.5] text-ink-secondary">
          Демопомощник по готовым материалам и разделам сайта. ИИ не подключён.
        </p>
      </div>

      <div className="mt-4 flex-1 space-y-3 overflow-y-auto px-5 thin-scroll" aria-live="polite">
        {thread.length === 0 && !pending ? (
          <div>
            <p className="text-[12px] text-ink-tertiary">Например:</p>
            <div className="mt-2 space-y-1.5">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => ask(suggestion)}
                  className="block min-h-11 w-full rounded-[10px] border border-line bg-surface px-3 py-2 text-left text-[12.5px] text-ink-secondary transition-colors hover:border-primary/30 hover:bg-primary-soft/50 hover:text-ink"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {thread.map((message) =>
          message.role === "user" ? (
            <div key={message.id} className="flex justify-end">
              <p className="max-w-[85%] rounded-[10px] bg-surface-muted px-3 py-2 text-[13px] text-ink">
                {message.text}
              </p>
            </div>
          ) : (
            <div key={message.id} className="space-y-2">
              <p className="rounded-[10px] bg-surface-muted px-3 py-2.5 text-[13px] leading-[1.6] text-ink">
                {message.text}
              </p>

              {message.sourceLinks?.map((source) => (
                <Link
                  key={`${message.id}-${source.href}-${source.locator}`}
                  href={source.href}
                  className="flex items-start gap-2 rounded-[10px] border border-line px-3 py-2 transition-colors hover:border-primary/30 hover:bg-primary-soft/40"
                >
                  <FileText
                    size={15}
                    strokeWidth={1.75}
                    className="mt-0.5 shrink-0 text-ink-tertiary"
                  />
                  <span className="min-w-0 text-[12px] leading-[1.45] text-ink-secondary">
                    <span className="block text-ink">{source.title}</span>
                    {source.locator}
                  </span>
                </Link>
              ))}

              {message.navigation && message.navigation.length > 0 ? (
                <div className="space-y-1.5">
                  {message.navigation.map((link) => (
                    <Link
                      key={`${message.id}-${link.href}-${link.label}`}
                      href={link.href}
                      data-testid="assistant-nav-link"
                      className="flex items-start gap-2 rounded-[10px] border border-primary/20 bg-primary-soft/50 px-3 py-2 transition-colors hover:bg-primary-soft"
                    >
                      <Compass size={15} strokeWidth={1.75} className="mt-0.5 shrink-0 text-primary" />
                      <span className="min-w-0 flex-1 text-[12px] leading-[1.45] text-ink-secondary">
                        <span className="flex items-center gap-1 text-[12.5px] font-medium text-primary">
                          {link.label}
                          <ArrowUpRight size={13} strokeWidth={2} />
                        </span>
                        {link.hint}
                      </span>
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
          ),
        )}

        {pending ? (
          <p className="rounded-[10px] bg-surface-muted px-3 py-2.5 text-[13px] text-ink-secondary">
            Ищем в ваших материалах…
          </p>
        ) : null}
      </div>

      {error && <p role="alert" className="px-5 pt-3 text-[13px] text-danger">{error}</p>}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          ask(draft);
        }}
        className="px-5 pb-6 pt-4"
      >
        <div className="flex items-center gap-2 rounded-[10px] border border-line bg-surface px-3 focus-within:border-primary">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Спросить по материалам…"
            aria-label="Вопрос помощнику"
            className="min-h-11 min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-ink-tertiary"
          />
          <button
            type="submit"
            disabled={!draft.trim() || pending}
            aria-label="Отправить вопрос"
            className="inline-flex size-11 shrink-0 items-center justify-center text-primary disabled:text-ink-tertiary"
          >
            <SendHorizontal size={17} strokeWidth={1.75} />
          </button>
        </div>
        <div className="mt-2 space-y-1.5">
          <p className="text-[11.5px] text-ink-tertiary">
            Заранее подготовленные ответы. Диалог хранится только до закрытия страницы или панели.
          </p>
          <DemoBadge />
        </div>
      </form>
    </div>
  );
}
