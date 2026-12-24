"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { BookOpen, Plus, Sparkles, X } from "lucide-react";

import type { Note, Quiz, Source, Topic } from "@zachetka/contracts";

import { AddSourceModal } from "./add-source-modal";
import { AssistantPanel, AssistantEmptyPanel } from "./assistant-panel";
import { Dialog } from "./dialog";
import { NoteView } from "./note-view";
import { QuizProgressRail, QuizTab, type QuizPhase } from "./quiz";
import { OverviewTab, SourcesTab, TranscriptTab } from "./topic-tabs";
import { Button, EmptyState, IconButton, ProgressBar, cx } from "./ui";

const TABS = [
  { id: "overview", label: "Обзор" },
  { id: "sources", label: "Источники" },
  { id: "transcript", label: "Транскрипция" },
  { id: "note", label: "Конспект" },
  { id: "test", label: "Тест" },
] as const;

export type TabId = (typeof TABS)[number]["id"];

export function TopicWorkspace({
  topic,
  sources,
  note,
  initialTab,
}: {
  topic: Topic;
  sources: Source[];
  note: Note | null;
  initialTab: TabId;
}) {
  const tab = initialTab;
  const router = useRouter();
  const [quizSignal, setQuizSignal] = useState(0);
  const [addSourceOpen, setAddSourceOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [quizState, setQuizState] = useState<{
    phase: QuizPhase;
    quiz: Quiz | null;
    index: number;
    answered: number;
  }>({ phase: "idle", quiz: null, index: 0, answered: 0 });

  const handlePhaseChange = useCallback(
    (phase: QuizPhase, quiz: Quiz | null, index: number, answered: number) => {
      setQuizState({ phase, quiz, index, answered });
    },
    [],
  );

  function startTest() {
    router.push(`/topics/${topic.id}?tab=test`, { scroll: false });
    setQuizSignal((value) => value + 1);
  }

  const showQuizRail = tab === "test" && quizState.phase === "attempt";

  const rightPanel = showQuizRail ? (
    <QuizProgressRail quiz={quizState.quiz} index={quizState.index} answers={quizState.answered} />
  ) : note ? (
    <AssistantPanel topicId={topic.id} sources={sources} />
  ) : (
    <AssistantEmptyPanel note="Материалы этой темы ещё не подготовлены. Помощник не будет отвечать по чужому конспекту." />
  );

  return (
    <div className="flex min-h-screen">
      <div className="min-w-0 flex-1">
        <div className="px-4 pb-16 pt-6 sm:px-6 lg:px-8">
          <nav aria-label="Хлебные крошки" className="text-[13px] text-ink-secondary">
            <Link href="/topics" className="hover:text-ink">
              {topic.subjectTitle}
            </Link>
            <span className="mx-1.5 text-ink-tertiary">/</span>
            <span className="text-ink">{topic.title}</span>
          </nav>

          <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-[30px] font-semibold leading-tight tracking-[-0.02em] text-ink">
                {topic.title}
              </h1>
              <div className="mt-2.5 flex items-center gap-3">
                <ProgressBar percent={topic.progressPercent} className="w-[120px]" />
                <span className="whitespace-nowrap text-[13px] font-medium text-success-ink">
                  {topic.progressPercent}% изучено
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" onClick={startTest} disabled={!note} aria-describedby={!note ? "topic-not-ready" : undefined}>
                <Sparkles size={15} strokeWidth={1.75} />
                Создать тест
              </Button>
              <Button onClick={() => setAddSourceOpen(true)}>
                <Plus size={15} strokeWidth={1.75} />
                Добавить источник
              </Button>
            </div>
          </div>

          {!note && <p id="topic-not-ready" className="mt-3 text-[13px] text-ink-secondary">Конспект и тест этой темы ещё не подготовлены. Демоматериалы доступны в теме «Фотосинтез».</p>}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Link href="/tutor" className="inline-flex min-h-11 items-center text-[13px] font-medium text-primary underline">Голосовой репетитор</Link>
            <Button onClick={() => setAssistantOpen(true)} className="xl:hidden">
              <Sparkles size={16} strokeWidth={1.75} />
              {showQuizRail ? "Ход теста" : "Помощник"}
            </Button>
          </div>

          <div
            role="tablist"
            aria-label="Разделы темы"
            className="mt-6 flex gap-6 overflow-x-auto border-b border-line [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {TABS.map((item, index) => (
              <button
                key={item.id}
                role="tab"
                id={`topic-tab-${item.id}`}
                aria-controls={`topic-panel-${item.id}`}
                tabIndex={tab === item.id ? 0 : -1}
                aria-selected={tab === item.id}
                onKeyDown={(event) => {
                  const offset = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
                  const target = event.key === "Home" ? TABS[0] : event.key === "End" ? TABS.at(-1) : offset ? TABS[(index + offset + TABS.length) % TABS.length] : null;
                  if (!target) return;
                  event.preventDefault();
                  document.getElementById(`topic-tab-${target.id}`)?.focus();
                  router.push(`/topics/${topic.id}?tab=${target.id}`, { scroll: false });
                }}
                onClick={() => router.push(`/topics/${topic.id}?tab=${item.id}`, { scroll: false })}
                className={cx(
                  "-mb-px min-h-11 shrink-0 border-b-2 px-0.5 pb-3 text-[14px] transition-colors",
                  tab === item.id
                    ? "border-primary font-medium text-primary"
                    : "border-transparent text-ink-secondary hover:text-ink",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div role="tabpanel" id={`topic-panel-${tab}`} aria-labelledby={`topic-tab-${tab}`} tabIndex={0} className="pt-6">
            {tab === "overview" && <OverviewTab topic={topic} sources={sources} />}
            {tab === "sources" && <SourcesTab sources={sources} />}
            {tab === "transcript" && <TranscriptTab topicId={topic.id} />}
            {tab === "note" && (note ? <NoteView note={note} /> : <EmptyState icon={<BookOpen size={24} strokeWidth={1.75} />} title="Конспект пока не подготовлен" description="Для этой темы нет готового конспекта. Содержимое другой темы здесь не подставляется." />)}
            {tab === "test" && (note ? (
              <QuizTab
                topicId={topic.id}
                openSettingsSignal={quizSignal}
                onPhaseChange={handlePhaseChange}
              />
            ) : <EmptyState icon={<BookOpen size={24} strokeWidth={1.75} />} title="Тест пока недоступен" description="Сначала нужны материалы и вопросы именно по этой теме." />)}
          </div>
        </div>
      </div>

      {/* >=1280: постоянная колонка помощника. Ниже - выдвижная панель. */}
      <aside className="hidden w-[320px] shrink-0 border-l border-line bg-surface xl:block">
        <div className="sticky top-0 max-h-screen overflow-y-auto thin-scroll">{rightPanel}</div>
      </aside>

      {assistantOpen && (
        <Dialog onClose={() => setAssistantOpen(false)} labelledBy="topic-panel-title" className="w-full max-w-[380px]">
            <div className="flex items-center justify-between p-2">
              <h2 id="topic-panel-title" className="px-3 text-[15px] font-semibold">{showQuizRail ? "Ход теста" : "Помощник"}</h2>
              <IconButton aria-label="Закрыть" onClick={() => setAssistantOpen(false)}>
                <X size={17} strokeWidth={1.75} />
              </IconButton>
            </div>
            <div className="flex-1 overflow-y-auto thin-scroll">{rightPanel}</div>
        </Dialog>
      )}

      {addSourceOpen && <AddSourceModal onClose={() => setAddSourceOpen(false)} />}
    </div>
  );
}
