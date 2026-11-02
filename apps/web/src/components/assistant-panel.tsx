"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  ChevronRight,
  Copy,
  FileText,
  Image as ImageIcon,
  PlayCircle,
  SendHorizontal,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";

import type { AssistantMessage, Source } from "@zachetka/contracts";
import { ASSISTANT_THREAD, demoContentProvider } from "@zachetka/demo-content";

import { Chip, DemoBadge, cx } from "./ui";

const SOURCE_ICON = {
  video: PlayCircle,
  audio: PlayCircle,
  pdf: FileText,
  document: FileText,
  image: ImageIcon,
  link: FileText,
} as const;

export function AssistantPanel({ topicId, sources }: { topicId: string; sources: Source[] }) {
  const [thread, setThread] = useState<AssistantMessage[]>(ASSISTANT_THREAD);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [rating, setRating] = useState<"up" | "down" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const lastAnswer = [...thread].reverse().find((message) => message.role === "assistant");

  async function ask(event: React.FormEvent) {
    event.preventDefault();
    const question = draft.trim();
    if (!question || pending) return;

    setPending(true);
    setError(null);
    setDraft("");
    setThread((current) => [
      ...current,
      { id: `local-${Date.now()}`, role: "user", text: question, citations: [] },
    ]);

    try {
      const answer = await demoContentProvider.answerFromTopic({ topicId, question });
      setThread((current) => [...current, answer]);
      setRating(null);
    } catch {
      setDraft(question);
      setError("Не удалось получить демонстрационный ответ. Вопрос сохранён в поле, попробуйте ещё раз.");
    } finally { setPending(false); }
  }

  async function copyAnswer(message: AssistantMessage) {
    setError(null);
    try {
      await navigator.clipboard.writeText(message.text);
      setCopiedId(message.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(null);
      setError("Браузер не разрешил копирование. Выделите текст ответа и скопируйте его вручную.");
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pt-6">
        <div className="flex items-center gap-2">
          <BookOpen size={18} strokeWidth={1.75} className="text-ink" />
          <h2 className="text-[15px] font-semibold text-ink">Помощник по теме</h2>
        </div>
        <p className="mt-2 text-[12.5px] leading-[1.5] text-ink-secondary">
          Демонстрационные ответы по материалам темы. ИИ не подключён; диалог и оценки хранятся только до закрытия страницы.
        </p>
      </div>

      <div className="mt-4 flex-1 space-y-3 overflow-y-auto px-5 thin-scroll" aria-live="polite">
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
              {message.citations.map((citation) => (
                <Link
                  href={`/topics/${topicId}?tab=sources#source-${citation.sourceId}`}
                  key={`${message.id}-${citation.sourceId}-${citation.locator}`}
                  className="flex items-start gap-2 rounded-[10px] border border-line px-3 py-2"
                >
                  <FileText size={15} strokeWidth={1.75} className="mt-0.5 shrink-0 text-ink-tertiary" />
                  <span className="text-[12px] leading-[1.45] text-ink-secondary">
                    <span className="block text-ink">{citation.title}</span>
                    {citation.locator}
                  </span>
                </Link>
              ))}
            </div>
          ),
        )}
        {pending && (
          <p className="rounded-[10px] bg-surface-muted px-3 py-2.5 text-[13px] text-ink-secondary">
            Ищем ответ в материалах темы…
          </p>
        )}
      </div>

      {lastAnswer && (
        <div className="space-y-2 px-5 pt-3">
          <button
            type="button"
            onClick={() => copyAnswer(lastAnswer)}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-line bg-surface text-[13px] text-ink-secondary transition-colors hover:bg-surface-muted hover:text-ink"
          >
            <Copy size={15} strokeWidth={1.75} />
            {copiedId === lastAnswer.id ? "Скопировано" : "Скопировать ответ"}
          </button>
          <div className="flex min-h-11 items-center justify-between rounded-[10px] border border-line bg-surface px-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Ответ полезен"
                aria-pressed={rating === "up"}
                onClick={() => setRating(rating === "up" ? null : "up")}
                className={cx(
                  "inline-flex size-11 items-center justify-center rounded-md transition-colors",
                  rating === "up" ? "bg-primary-soft text-primary" : "text-ink-tertiary hover:text-ink",
                )}
              >
                <ThumbsUp size={15} strokeWidth={1.75} />
              </button>
              <button
                type="button"
                aria-label="Ответ бесполезен"
                aria-pressed={rating === "down"}
                onClick={() => setRating(rating === "down" ? null : "down")}
                className={cx(
                  "inline-flex size-11 items-center justify-center rounded-md transition-colors",
                  rating === "down" ? "bg-danger-soft text-danger" : "text-ink-tertiary hover:text-ink",
                )}
              >
                <ThumbsDown size={15} strokeWidth={1.75} />
              </button>
            </div>
            <span className="text-[12.5px] text-ink-secondary">
              {rating ? "Спасибо за оценку" : "Это полезно?"}
            </span>
          </div>
        </div>
      )}

      <form onSubmit={ask} className="px-5 pt-4">
        {error && <p role="alert" className="mb-2 text-[12px] text-danger">{error}</p>}
        <div className="flex items-center gap-2 rounded-[10px] border border-line bg-surface px-3 focus-within:border-primary">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Спросить по материалам…"
            aria-label="Вопрос по материалам темы"
            className="h-11 min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-ink-tertiary"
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
          <p className="text-[11.5px] text-ink-tertiary">Ответы основаны на источниках темы</p>
          <DemoBadge />
        </div>
      </form>

      <div className="mt-6 border-t border-line px-5 py-4">
        <h3 className="text-[13px] font-semibold text-ink">Источники темы</h3>
        <ul className="mt-3 space-y-2.5">
          {sources.map((source) => {
            const Icon = SOURCE_ICON[source.kind];
            return (
              <li key={source.id} className="flex items-center gap-2.5">
                <Icon size={16} strokeWidth={1.75} className="shrink-0 text-ink-tertiary" />
                <span className="min-w-0 flex-1 truncate text-[12.5px] text-ink">{source.title}</span>
                {source.meta ? (
                  <span className="shrink-0 text-[12px] text-ink-tertiary">{source.meta}</span>
                ) : null}
              </li>
            );
          })}
        </ul>
        <Link
          href={`/topics/${topicId}?tab=sources`}
          className="mt-4 inline-flex min-h-11 w-full items-center justify-between text-[13px] font-medium text-primary"
        >
          Все источники ({sources.length})
          <ChevronRight size={16} strokeWidth={2} />
        </Link>
      </div>
    </div>
  );
}

export function AssistantEmptyPanel({ note }: { note: string }) {
  return (
    <div className="flex h-full flex-col px-5 pt-6">
      <div className="flex items-center gap-2">
        <BookOpen size={18} strokeWidth={1.75} className="text-ink" />
        <h2 className="text-[15px] font-semibold text-ink">Помощник по теме</h2>
      </div>
      <div className="mt-8 flex flex-1 flex-col items-center justify-start text-center">
        <BookOpen size={26} strokeWidth={1.5} className="text-ink-tertiary" />
        <p className="mt-3 max-w-[240px] text-[13px] text-ink-secondary">{note}</p>
        <Chip className="mt-4">Недоступно</Chip>
      </div>
      <div className="pb-6">
        <div className="flex h-10 items-center rounded-[10px] border border-line bg-surface-muted px-3 text-[13px] text-ink-tertiary">
          Спросить по материалам…
        </div>
      </div>
    </div>
  );
}
