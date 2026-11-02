"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Clock, RotateCcw, Sparkles, X } from "lucide-react";

import type { Question, Quiz, QuizSettings } from "@zachetka/contracts";
import {
  PHOTOSYNTHESIS_NOTE,
  PHOTOSYNTHESIS_SUBTOPICS,
  QUESTION_BANK,
  demoContentProvider,
  isAnswerCorrect,
  scoreAttempt as scoreQuestions,
} from "@zachetka/demo-content";

import { Button, Card, Chip, DemoBadge, ProgressBar, cx, plural } from "./ui";
import { Dialog } from "./dialog";

const DEFAULT_SETTINGS: QuizSettings = {
  subtopics: ["Световая фаза", "Темновая фаза", "Ключевые термины"],
  questionCount: 15,
  difficulty: "medium",
  timeLimitMinutes: 20,
  showAnswerImmediately: false,
  shuffleQuestions: true,
  shuffleOptions: true,
  newVariantEachRun: true,
};

function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}


/* ------------------------------- Настройки ------------------------------- */

function SettingsModal({
  onClose,
  onCreate,
  creating,
  error,
}: {
  onClose: () => void;
  onCreate: (settings: QuizSettings) => void;
  creating: boolean;
  error: string | null;
}) {
  const [settings, setSettings] = useState<QuizSettings>(DEFAULT_SETTINGS);
  const availableCount = QUESTION_BANK.filter((question) =>
    settings.subtopics.includes(question.subtopic),
  ).length;

  function toggleSubtopic(subtopic: string) {
    setSettings((current) => ({
      ...current,
      subtopics: current.subtopics.includes(subtopic)
        ? current.subtopics.filter((item) => item !== subtopic)
        : [...current.subtopics, subtopic],
    }));
  }

  return (
      <Dialog
        onClose={onClose}
        labelledBy="quiz-settings-title"
        closeDisabled={creating}
        className="my-8 w-full max-w-[640px] rounded-[14px] border border-line bg-surface shadow-sm"
      >
        <div className="flex items-start justify-between border-b border-line px-6 py-5">
          <div>
            <h2 id="quiz-settings-title" className="text-[18px] font-semibold text-ink">
              Создать тест
            </h2>
            <p className="mt-0.5 text-[13px] text-ink-secondary">Тема: Фотосинтез</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={creating}
            aria-label="Закрыть"
            className="inline-flex size-11 items-center justify-center rounded-[10px] text-ink-secondary hover:bg-surface-muted"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        <fieldset disabled={creating} className="min-w-0 space-y-6 px-6 py-5">
          <fieldset>
            <legend className="text-[13px] font-semibold text-ink">Подтемы</legend>
            <div className="mt-2.5 space-y-1">
              {PHOTOSYNTHESIS_SUBTOPICS.map((subtopic) => (
                <label
                  key={subtopic}
                  className="flex min-h-11 cursor-pointer items-center gap-2.5 text-[14px] text-ink"
                >
                  <input
                    type="checkbox"
                    checked={settings.subtopics.includes(subtopic)}
                    onChange={() => toggleSubtopic(subtopic)}
                    className="size-4 accent-[#4f46e5]"
                  />
                  {subtopic}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-[13px] font-semibold text-ink">Количество вопросов</legend>
            <div className="mt-2.5 inline-flex overflow-hidden rounded-[10px] border border-line">
              {([10, 15, 20] as const).map((count) => (
                <button
                  key={count}
                  type="button"
                  aria-pressed={settings.questionCount === count}
                  onClick={() => setSettings((current) => ({ ...current, questionCount: count }))}
                  className={cx(
                    "min-h-11 min-w-16 border-r border-line px-4 py-2 text-[13px] last:border-r-0 transition-colors",
                    settings.questionCount === count
                      ? "bg-primary-soft font-medium text-primary"
                      : "bg-surface text-ink-secondary hover:bg-surface-muted",
                  )}
                >
                  {count}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[12.5px] text-ink-secondary" role="status">
              {availableCount === 0
                ? "Выберите подтемы с вопросами из демо-банка."
                : `В выбранных подтемах доступно ${availableCount}. В тест войдёт ${Math.min(settings.questionCount, availableCount)} вопросов.`}
            </p>
          </fieldset>

          <fieldset disabled aria-describedby="quiz-difficulty-help">
            <legend className="text-[13px] font-semibold text-ink">Сложность</legend>
            <div className="mt-2.5 inline-flex overflow-hidden rounded-[10px] border border-line">
              {(
                [
                  ["basic", "Базовая"],
                  ["medium", "Средняя"],
                  ["high", "Высокая"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  disabled
                  aria-pressed={settings.difficulty === value}
                  className={cx(
                    "min-h-11 cursor-not-allowed border-r border-line px-4 py-2 text-[13px] opacity-60 last:border-r-0",
                    settings.difficulty === value
                      ? "bg-primary-soft font-medium text-primary"
                      : "bg-surface text-ink-secondary hover:bg-surface-muted",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <p id="quiz-difficulty-help" className="mt-2 text-[12.5px] text-ink-secondary">
              Демо-банк не разделён по сложности. Выбор уровня пока недоступен.
            </p>
          </fieldset>

          <div>
            <label htmlFor="time-limit" className="text-[13px] font-semibold text-ink">
              Лимит времени
            </label>
            <select
              id="time-limit"
              value={settings.timeLimitMinutes}
              onChange={(event) =>
                setSettings((current) => ({
                  ...current,
                  timeLimitMinutes: Number(event.target.value),
                }))
              }
              className="mt-2.5 block h-11 rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-primary"
            >
              <option value={10}>10 минут</option>
              <option value={20}>20 минут</option>
              <option value={30}>30 минут</option>
              <option value={0}>Без лимита</option>
            </select>
            <p className="mt-2 text-[12.5px] text-ink-secondary">
              Время отсчитывается с начала попытки, в том числе после закрытия страницы.
            </p>
          </div>

          <fieldset>
            <legend className="text-[13px] font-semibold text-ink">Дополнительно</legend>
            <div className="mt-2.5 divide-y divide-line rounded-[10px] border border-line">
              {(
                [
                  ["showAnswerImmediately", "Показывать ответ сразу"],
                  ["shuffleQuestions", "Перемешивать вопросы"],
                  ["shuffleOptions", "Перемешивать варианты"],
                  ["newVariantEachRun", "Создавать новый вариант при каждом запуске"],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 py-2 text-[14px] text-ink"
                >
                  {label}
                  <input
                    type="checkbox"
                    checked={settings[key]}
                    onChange={() =>
                      setSettings((current) => ({ ...current, [key]: !current[key] }))
                    }
                    className="size-4 shrink-0 accent-[#4f46e5]"
                  />
                </label>
              ))}
            </div>
          </fieldset>
        </fieldset>
        {error ? <p role="alert" className="px-6 pb-4 text-[13px] text-danger">{error}</p> : null}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-6 py-4">
          <DemoBadge />
          <div className="flex items-center gap-2">
            <Button variant="ghost" className="min-h-11" disabled={creating} onClick={onClose}>
              Отмена
            </Button>
            <Button
              variant="primary"
              className="min-h-11"
              disabled={creating || availableCount === 0}
              onClick={() => onCreate(settings)}
            >
              {creating ? "Создаём…" : "Создать тест"}
            </Button>
          </div>
        </div>
      </Dialog>
  );
}

/* -------------------------------- Прохождение ------------------------------- */

function AttemptView({
  quiz,
  answers,
  index,
  onSelect,
  onSkip,
  onSubmit,
  elapsedSeconds,
  feedback,
  saved,
  locked,
}: {
  quiz: Quiz;
  answers: Record<string, string[]>;
  index: number;
  onSelect: (questionId: string, optionId: string, kind: Question["kind"]) => void;
  onSkip: () => void;
  onSubmit: () => void;
  elapsedSeconds: number;
  feedback: boolean;
  saved: boolean;
  locked: boolean;
}) {
  const question = quiz.questions[index];
  if (!question) return null;

  const selected = answers[question.id] ?? [];
  const remaining =
    quiz.settings.timeLimitMinutes > 0
      ? Math.max(0, quiz.settings.timeLimitMinutes * 60 - elapsedSeconds)
      : elapsedSeconds;

  return (
    <div className="mx-auto max-w-[640px]">
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-medium text-ink">
          Вопрос {index + 1} из {quiz.questions.length}
        </p>
        <Chip>
          <Clock size={13} strokeWidth={1.75} />
          {formatClock(remaining)}
        </Chip>
      </div>

      <div className="mt-3 flex gap-1" aria-hidden>
        {quiz.questions.map((item, itemIndex) => (
          <span
            key={item.id}
            className={cx(
              "h-1 flex-1 rounded-full",
              itemIndex < index
                ? "bg-primary"
                : itemIndex === index
                  ? "border border-primary bg-primary-soft"
                  : "bg-line",
            )}
          />
        ))}
      </div>

      <Card className="mt-5 p-8">
        <h2 className="text-[19px] font-medium leading-[1.4] text-ink">{question.text}</h2>
        {question.kind === "multiple" ? (
          <p className="mt-1.5 text-[12.5px] text-ink-secondary">Можно выбрать несколько вариантов</p>
        ) : null}

        <div className="mt-5 space-y-2">
          {question.options.map((option) => {
            const isSelected = selected.includes(option.id);
            return (
              <label
                key={option.id}
                className={cx(
                  "flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] border px-4 py-2.5 text-[14px] transition-colors",
                  isSelected
                    ? "border-primary bg-primary-soft/50 text-ink"
                    : "border-line bg-surface text-ink hover:bg-primary-soft/40",
                )}
              >
                <input
                  type={question.kind === "single" ? "radio" : "checkbox"}
                  name={question.id}
                  checked={isSelected}
                  disabled={feedback || locked}
                  onChange={() => onSelect(question.id, option.id, question.kind)}
                  className="size-4 accent-[#4f46e5]"
                />
                {option.text}
              </label>
            );
          })}
        </div>
      </Card>

      {feedback ? (
        <section role="status" aria-label="Ответ на вопрос" className="mt-4 rounded-[10px] border border-line bg-surface-muted p-4">
          <p className="text-[14px] font-semibold text-ink">
            {isAnswerCorrect(question, selected) ? "Верно" : "Неверно"}
          </p>
          <p className="mt-1 text-[13px] text-ink">
            Правильный ответ: {question.options.filter((option) => option.isCorrect).map((option) => option.text).join(", ")}
          </p>
          <p className="mt-2 text-[13px] leading-[1.6] text-ink-secondary">{question.explanation}</p>
        </section>
      ) : null}

      <div className="mt-4 flex items-center justify-between">
        <Button variant="ghost" className="min-h-11" disabled={feedback || locked} onClick={onSkip}>
          Пропустить
        </Button>
        <Button variant="primary" className="min-h-11" disabled={selected.length === 0 || locked} onClick={onSubmit}>
          {feedback
            ? index + 1 === quiz.questions.length ? "Завершить тест" : "Следующий вопрос"
            : quiz.settings.showAnswerImmediately ? "Ответить"
              : index + 1 === quiz.questions.length ? "Завершить тест" : "Ответить"}
        </Button>
      </div>

      {saved ? (
        <Link
          href={`/topics/${quiz.topicId}?tab=note#${PHOTOSYNTHESIS_NOTE.sections.find((section) => section.heading === question.subtopic)?.anchor ?? "kratko"}`}
          className="mt-4 inline-flex min-h-11 items-center text-[13px] font-medium text-primary hover:underline"
        >
          Показать фрагмент конспекта
        </Link>
      ) : (
        <p className="mt-4 text-[13px] text-ink-secondary">Переход к конспекту доступен после сохранения ответа.</p>
      )}
    </div>
  );
}

/* --------------------------------- Результат -------------------------------- */

function ResultView({
  quiz,
  answers,
  elapsedSeconds,
  onRetry,
  onNewVariant,
  canRestart,
  timedOut,
}: {
  quiz: Quiz;
  answers: Record<string, string[]>;
  elapsedSeconds: number;
  onRetry: () => void;
  onNewVariant: () => void;
  canRestart: boolean;
  timedOut: boolean;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);

  const graded = quiz.questions.map((question) => {
    const selected = answers[question.id] ?? [];
    return { question, selected, correct: isAnswerCorrect(question, selected) };
  });
  const correctCount = graded.filter((item) => item.correct).length;
  const percent = graded.length === 0 ? 0 : Math.round((correctCount / graded.length) * 100);
  const mistakes = graded.filter((item) => !item.correct);
  const weakSubtopics = [...new Set(mistakes.map((item) => item.question.subtopic))];

  return (
    <div className="max-w-[720px]">
      <h2 className="text-[24px] font-semibold tracking-[-0.01em] text-ink">Результат теста</h2>
      <p className="mt-1 text-[13px] text-ink-secondary">
        Фотосинтез · вариант {quiz.seed.slice(0, 8)}
      </p>
      {timedOut ? <p role="status" className="mt-2 text-[14px] text-ink">Время вышло. Тест завершён автоматически.</p> : null}

      <Card className="mt-5 flex flex-wrap items-center gap-x-10 gap-y-4 p-6">
        <div className="flex items-center gap-4">
          <div
            className="relative size-16 shrink-0 rounded-full"
            style={{
              background: `conic-gradient(var(--color-success) ${percent * 3.6}deg, var(--color-line) 0deg)`,
            }}
            role="img"
            aria-label={`${percent} процентов правильных ответов`}
          >
            <span className="absolute inset-[6px] flex items-center justify-center rounded-full bg-surface text-[13px] font-semibold text-ink">
              {percent}%
            </span>
          </div>
          <div>
            <p className="text-[28px] font-semibold leading-none text-ink">
              {correctCount} / {graded.length}
            </p>
            <p className="mt-1 text-[13px] text-ink-secondary">правильных ответов</p>
          </div>
        </div>
        <div className="flex gap-8 border-line sm:border-l sm:pl-10">
          <div>
            <p className="text-[12px] text-ink-secondary">Время</p>
            <p className="mt-0.5 text-[15px] font-medium text-ink">{formatClock(elapsedSeconds)}</p>
          </div>
          <div>
            <p className="text-[12px] text-ink-secondary">Сложность</p>
            <p className="mt-0.5 text-[15px] font-medium text-ink">
              Без разделения уровней
            </p>
          </div>
        </div>
      </Card>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button variant="primary" className="min-h-11" disabled={!canRestart} onClick={onRetry}>
          <RotateCcw size={15} strokeWidth={1.75} />
          Пройти ещё раз
        </Button>
        <Button className="min-h-11" disabled={!canRestart} onClick={onNewVariant}>
          <Sparkles size={15} strokeWidth={1.75} />
          Создать новый вариант
        </Button>
      </div>
      {!canRestart ? <p className="mt-2 text-[13px] text-ink-secondary">Новая попытка доступна после сохранения результата.</p> : null}

      <section className="mt-8">
        <h3 className="text-[16px] font-semibold text-ink">Разбор ошибок</h3>
        {mistakes.length === 0 ? (
          <p className="mt-3 text-[14px] text-ink-secondary">
            {graded.length > 0 ? "Ошибок нет - все ответы верные." : "В этом варианте нет вопросов."}
          </p>
        ) : (
          <div className="mt-3 divide-y divide-line rounded-[12px] border border-line bg-surface">
            {mistakes.map((item) => {
              const isOpen = expanded === item.question.id;
              const correctOptions = item.question.options.filter((option) => option.isCorrect);
              const chosen = item.question.options.filter((option) =>
                item.selected.includes(option.id),
              );

              return (
                <div key={item.question.id}>
                  <button
                    type="button"
                    onClick={() => setExpanded(isOpen ? null : item.question.id)}
                    aria-expanded={isOpen}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left"
                  >
                    <span className="mt-1.5 size-2 shrink-0 rounded-full bg-danger" />
                    <span className="flex-1 text-[14px] text-ink">{item.question.text}</span>
                  </button>
                  {isOpen ? (
                    <div className="space-y-2.5 px-4 pb-4 pl-9">
                      <p className="text-[13px]">
                        <Chip tone="danger">Ваш ответ</Chip>{" "}
                        <span className="text-ink-secondary">
                          {chosen.length > 0
                            ? chosen.map((option) => option.text).join(", ")
                            : "Пропущено"}
                        </span>
                      </p>
                      <p className="text-[13px]">
                        <Chip tone="success">Правильно</Chip>{" "}
                        <span className="text-ink-secondary">
                          {correctOptions.map((option) => option.text).join(", ")}
                        </span>
                      </p>
                      <p className="text-[13px] leading-[1.6] text-ink">{item.question.explanation}</p>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {weakSubtopics.length > 0 ? <section className="mt-8">
        <h3 className="text-[16px] font-semibold text-ink">Рекомендации</h3>
        <ul className="mt-3 divide-y divide-line rounded-[12px] border border-line bg-surface">
          {weakSubtopics.map((subtopic) => (
            <li key={subtopic} className="px-4 py-3">
              <span className="text-[14px] text-ink">Повторить раздел «{subtopic}»</span>
            </li>
          ))}
        </ul>
      </section> : null}
    </div>
  );
}

/* ------------------------------- Оркестрация ------------------------------- */

export type QuizPhase = "idle" | "attempt" | "result";

interface AttemptRecord {
  attemptId?: string;
  quizId: string;
  seed: string;
  correctCount: number;
  totalCount: number;
  percent: number;
  elapsedSeconds: number;
  completedAt: string;
}

interface ActiveAttempt {
  quiz: Quiz;
  answers: Record<string, string[]>;
  index: number;
  elapsedSeconds: number;
  startedAt?: string;
  attemptId?: string;
  feedbackQuestionId?: string;
}

interface StoredAttempts {
  active: ActiveAttempt | null;
  history: AttemptRecord[];
  updatedAt: string;
}

type SaveJob = (
  | { method: "PUT"; body: { active: ActiveAttempt } }
  | { method: "POST"; body: Omit<AttemptRecord, "completedAt"> }
) & { attempted?: boolean };

// A remounted tab waits for the preceding session's writes before its initial GET.
const pendingAttemptWrites = new Map<string, Promise<void>>();
interface RecoveryDraft {
  version: 1;
  topicId: string;
  active: ActiveAttempt;
  queue: SaveJob[];
  completed: boolean;
  timedOut: boolean;
  expectedUpdatedAt: string;
  conflicted: boolean;
}
const interruptedAttempts = new Map<string, RecoveryDraft>();
const recoveryKey = (topicId: string) => `lektoriy:quiz-recovery:v1:${topicId}`;
let recoveryGuardInstalled = false;
function warnRecovery(event: BeforeUnloadEvent) {
  if (interruptedAttempts.size > 0) {
    event.preventDefault();
    event.returnValue = "";
  }
}
function syncRecoveryGuard() {
  if (interruptedAttempts.size > 0 && !recoveryGuardInstalled) {
    window.addEventListener("beforeunload", warnRecovery);
    recoveryGuardInstalled = true;
  } else if (interruptedAttempts.size === 0 && recoveryGuardInstalled) {
    window.removeEventListener("beforeunload", warnRecovery);
    recoveryGuardInstalled = false;
  }
}

function readRecovery(topicId: string): RecoveryDraft | null {
  const memory = interruptedAttempts.get(topicId);
  if (memory) return memory;
  const raw = sessionStorage.getItem(recoveryKey(topicId));
  if (!raw) return null;
  const value = JSON.parse(raw) as RecoveryDraft;
  const draft = value?.active;
  if (value?.version !== 1 || value.topicId !== topicId || typeof value.expectedUpdatedAt !== "string" ||
    typeof value.completed !== "boolean" || typeof value.timedOut !== "boolean" || typeof value.conflicted !== "boolean" ||
    !draft || draft.quiz?.topicId !== topicId || !Array.isArray(draft.quiz.questions) || !draft.quiz.questions.length ||
    !draft.quiz.settings || !Number.isInteger(draft.index) || draft.index < 0 || draft.index >= draft.quiz.questions.length ||
    !Number.isFinite(draft.elapsedSeconds) || draft.elapsedSeconds < 0 || !draft.answers || Array.isArray(draft.answers) ||
    Object.values(draft.answers).some((answer) => !Array.isArray(answer) || answer.some((id) => typeof id !== "string")) ||
    draft.quiz.questions.some((question) => !question || typeof question.id !== "string" || typeof question.text !== "string" ||
      !Array.isArray(question.options) || question.options.some((option) => !option || typeof option.id !== "string" || typeof option.text !== "string")) ||
    !Array.isArray(value.queue) || value.queue.some((job) => !job || !job.body ||
      (job.method !== "PUT" && job.method !== "POST") ||
      (job.method === "PUT" && job.body.active?.attemptId !== draft.attemptId) ||
      (job.method === "POST" && job.body.attemptId !== draft.attemptId))) {
    throw new Error("Не удалось прочитать временный черновик. Данные браузера не удалены.");
  }
  return value;
}

class AttemptRequestError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

function confirms(job: SaveJob, stored: StoredAttempts): boolean {
  if (job.method === "POST") {
    return stored.history.some((record) => record.attemptId === job.body.attemptId && record.quizId === job.body.quizId && record.seed === job.body.seed);
  }
  const active = stored.active;
  const sent = job.body.active;
  return !!active && active.attemptId === sent.attemptId && active.quiz.id === sent.quiz.id && active.quiz.seed === sent.quiz.seed &&
    active.index === sent.index && active.startedAt === sent.startedAt && active.elapsedSeconds === sent.elapsedSeconds &&
    active.feedbackQuestionId === sent.feedbackQuestionId && JSON.stringify(active.answers) === JSON.stringify(sent.answers);
}

function elapsedFor(attempt: ActiveAttempt): number {
  const started = Date.parse(attempt.startedAt ?? "");
  const seconds = Math.max(
    0,
    attempt.elapsedSeconds,
    Number.isFinite(started) ? Math.floor((Date.now() - started) / 1000) : 0,
  );
  const limit = attempt.quiz.settings.timeLimitMinutes * 60;
  return limit > 0 ? Math.min(seconds, limit) : seconds;
}

async function readAttempts(response: Response): Promise<StoredAttempts> {
  const body = await response.json();
  if (!response.ok) throw new AttemptRequestError(body?.message || `Ошибка сервера (${response.status}).`, response.status);
  if (!body || !Array.isArray(body.history) || !("active" in body) || typeof body.updatedAt !== "string") {
    throw new Error("Сервер не подтвердил сохранённое состояние теста.");
  }
  return body as StoredAttempts;
}

interface QuizTabProps {
  topicId: string;
  openSettingsSignal: number;
  onPhaseChange?: (phase: QuizPhase, quiz: Quiz | null, index: number, answered: number) => void;
}

export function QuizTab(props: QuizTabProps) {
  return <QuizSession key={props.topicId} {...props} />;
}

function QuizSession({ topicId, openSettingsSignal, onPhaseChange }: QuizTabProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [active, setActive] = useState<ActiveAttempt | null>(null);
  const [phase, setPhase] = useState<QuizPhase>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [creating, setCreating] = useState(false);
  const [history, setHistory] = useState<AttemptRecord[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [loadVersion, setLoadVersion] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [completionSaved, setCompletionSaved] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [conflicted, setConflicted] = useState(false);
  const [storageState, setStorageState] = useState<"none" | "stored" | "unavailable">("none");
  const [discardOpen, setDiscardOpen] = useState(false);
  const [reloading, setReloading] = useState(false);
  const activeRef = useRef<ActiveAttempt | null>(null);
  const mounted = useRef(false);
  const queue = useRef<SaveJob[]>([]);
  const inFlight = useRef<SaveJob | null>(null);
  const failed = useRef(false);
  const completionRequested = useRef(false);
  const timedOutRef = useRef(false);
  const creatingRef = useRef(false);
  const expectedUpdatedAt = useRef("");
  const conflictRef = useRef(false);
  const [handledSettingsSignal, setHandledSettingsSignal] = useState(0);
  const hasBank = topicId === PHOTOSYNTHESIS_NOTE.topicId && QUESTION_BANK.length > 0;
  const quiz = active?.quiz ?? null;
  const answers = active?.answers ?? {};
  const index = active?.index ?? 0;

  const persistRecovery = useCallback(() => {
    const current = activeRef.current;
    const snapshot: RecoveryDraft | null = current && (queue.current.length > 0 || conflictRef.current) ? {
      version: 1, topicId, active: current, queue: queue.current,
      completed: completionRequested.current, timedOut: timedOutRef.current,
      expectedUpdatedAt: expectedUpdatedAt.current, conflicted: conflictRef.current,
    } : null;
    if (snapshot) interruptedAttempts.set(topicId, snapshot);
    else interruptedAttempts.delete(topicId);
    syncRecoveryGuard();
    try {
      if (snapshot) sessionStorage.setItem(recoveryKey(topicId), JSON.stringify(snapshot));
      else sessionStorage.removeItem(recoveryKey(topicId));
      if (mounted.current) setStorageState(snapshot ? "stored" : "none");
    } catch {
      if (mounted.current) setStorageState("unavailable");
    }
  }, [topicId]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const drainSaves = useCallback(() => {
    if (inFlight.current || failed.current || conflictRef.current || queue.current.length === 0) return;
    if (mounted.current) {
      setSaveState("saving");
      setSaveError(null);
    }
    const run = async () => {
      while (queue.current.length > 0) {
        const job = queue.current[0]!;
        inFlight.current = job;
        job.attempted = true;
        persistRecovery();
        try {
          const response = await fetch(`/api/v1/attempts/${topicId}`, {
            method: job.method,
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ ...job.body, expectedUpdatedAt: expectedUpdatedAt.current }),
          });
          const stored = await readAttempts(response);
          if (!confirms(job, stored)) throw new Error("Сервер не подтвердил сохранение попытки.");
          expectedUpdatedAt.current = stored.updatedAt;
          queue.current.shift();
          // An idempotent completion can coexist with a newer attempt from
          // another tab. Its history is saved, but it must not be overwritten.
          if (job.method === "POST" && stored.active) {
            conflictRef.current = true;
            if (mounted.current) {
              setConflicted(true);
              setSaveError("Результат сохранён, но в другой вкладке начата новая попытка. Загрузите актуальное состояние.");
            }
          }
          persistRecovery();
          if (mounted.current && job.method === "POST") {
            setHistory(stored.history);
            setCompletionSaved(true);
          }
        } catch (error) {
          failed.current = true;
          if (error instanceof AttemptRequestError && error.status === 409) conflictRef.current = true;
          persistRecovery();
          if (mounted.current) {
            setConflicted(conflictRef.current);
            setSaveState("error");
            setSaveError(error instanceof Error ? error.message : "Нет связи с сервером.");
          }
          break;
        } finally {
          inFlight.current = null;
        }
      }
      if (queue.current.length === 0) {
        persistRecovery();
        if (mounted.current) setSaveState("saved");
      }
    };
    const pending = run();
    pendingAttemptWrites.set(topicId, pending);
    void pending.finally(() => {
      if (pendingAttemptWrites.get(topicId) === pending) pendingAttemptWrites.delete(topicId);
    });
  }, [topicId, persistRecovery]);

  const enqueueSave = useCallback((job: SaveJob) => {
    const last = queue.current.at(-1);
    // Coalesce only unsent drafts. The in-flight request and completion stay ordered.
    if (job.method === "PUT" && last?.method === "PUT" && !last.attempted && last !== inFlight.current &&
      job.body.active.attemptId === last.body.active.attemptId) {
      queue.current[queue.current.length - 1] = job;
    } else {
      queue.current.push(job);
    }
    // Synchronous recovery snapshot precedes the request and survives a route
    // change followed by reload, even when the request fails afterwards.
    persistRecovery();
    drainSaves();
  }, [drainSaves, persistRecovery]);

  const saveActive = useCallback((next: ActiveAttempt) => {
    activeRef.current = next;
    setActive(next);
    setElapsed(next.elapsedSeconds);
    enqueueSave({ method: "PUT", body: { active: next } });
  }, [enqueueSave]);

  const adoptStored = useCallback((stored: StoredAttempts) => {
    expectedUpdatedAt.current = stored.updatedAt;
    queue.current = [];
    failed.current = false;
    conflictRef.current = false;
    completionRequested.current = false;
    timedOutRef.current = false;
    activeRef.current = null;
    setActive(null);
    setPhase("idle");
    setElapsed(0);
    setConflicted(false);
    setTimedOut(false);
    setCompletionSaved(false);
    setHistory(stored.history);
    setSaveError(null);
    setSaveState("idle");
    const draft = stored.active;
    let restored: ActiveAttempt | null = null;
    if (draft && hasBank) {
      if (draft.quiz?.topicId !== topicId || !draft.quiz.questions.length ||
        !Number.isInteger(draft.index) || draft.index < 0 || draft.index >= draft.quiz.questions.length) {
        setNotice("Сохранённый вариант не содержит доступных вопросов. Можно создать новый тест.");
      } else {
        restored = {
          ...draft,
          answers: draft.answers ?? {},
          elapsedSeconds: Math.max(0, draft.elapsedSeconds ?? 0),
          attemptId: draft.attemptId || crypto.randomUUID(),
          startedAt: Number.isFinite(Date.parse(draft.startedAt ?? ""))
            ? draft.startedAt
            : new Date(Date.now() - (draft.elapsedSeconds ?? 0) * 1000).toISOString(),
          feedbackQuestionId: draft.quiz.settings.showAnswerImmediately &&
            draft.feedbackQuestionId === draft.quiz.questions[draft.index]?.id
            ? draft.feedbackQuestionId : undefined,
        };
        activeRef.current = restored;
        setActive(restored);
        setElapsed(elapsedFor(restored));
        setPhase("attempt");
        setSaveState("saved");
      }
    }
    persistRecovery();
    if (draft && restored && (!draft.attemptId || draft.startedAt !== restored.startedAt)) saveActive(restored);
  }, [topicId, hasBank, persistRecovery, saveActive]);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        await pendingAttemptWrites.get(topicId);
        if (controller.signal.aborted) return;
        let interrupted: RecoveryDraft | null;
        try { interrupted = readRecovery(topicId); }
        catch (error) {
          if (!(error instanceof DOMException)) throw error;
          interrupted = null;
          setStorageState("unavailable");
        }
        if (interrupted) {
          activeRef.current = interrupted.active;
          queue.current = interrupted.queue;
          expectedUpdatedAt.current = interrupted.expectedUpdatedAt;
          conflictRef.current = interrupted.conflicted;
          failed.current = true;
          completionRequested.current = interrupted.completed;
          timedOutRef.current = interrupted.timedOut;
          setActive(interrupted.active);
          setElapsed(interrupted.completed ? interrupted.active.elapsedSeconds : elapsedFor(interrupted.active));
          setPhase(interrupted.completed ? "result" : "attempt");
          setTimedOut(interrupted.timedOut);
          setSaveState("error");
          setSaveError("Изменения из предыдущего открытия теста ещё не записаны.");
          setConflicted(interrupted.conflicted);
          persistRecovery();
        }
        const stored = await readAttempts(await fetch(`/api/v1/attempts/${topicId}`, {
          signal: controller.signal,
          cache: "no-store",
        }));
        if (controller.signal.aborted) return;
        if (interrupted) {
          setHistory(stored.history);
          const first = queue.current[0];
          if (first && confirms(first, stored)) {
            // The request reached disk before reload, but its acknowledgement
            // did not. Only an identical acknowledged snapshot advances CAS.
            queue.current.shift();
            expectedUpdatedAt.current = stored.updatedAt;
            if (first.method === "POST") setCompletionSaved(true);
            conflictRef.current = first.method === "POST" && !!stored.active;
          } else if (stored.updatedAt !== expectedUpdatedAt.current) {
            conflictRef.current = true;
          }
          setConflicted(conflictRef.current);
          if (conflictRef.current) setSaveError("На сервере уже другая версия попытки. Локальные ответы не отправлены.");
          if (queue.current.length === 0) {
            failed.current = conflictRef.current;
            setSaveState("saved");
            if (!conflictRef.current) setSaveError(null);
          }
          persistRecovery();
        } else adoptStored(stored);
        setLoadState("ready");
      } catch (error) {
        if (controller.signal.aborted) return;
        setLoadState("error");
        setLoadError(error instanceof Error ? error.message : "Нет связи с сервером.");
      }
    }
    void load();
    return () => controller.abort();
  }, [topicId, loadVersion, adoptStored, persistRecovery]);

  function exportLocal() {
    const local = interruptedAttempts.get(topicId);
    if (!local) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(local, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `lektoriy-quiz-${topicId}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function discardAndReload() {
    if (reloading || inFlight.current) return;
    setReloading(true);
    try {
      // Do not discard even the recovery copy until the new state was fetched.
      const stored = await readAttempts(await fetch(`/api/v1/attempts/${topicId}`, { cache: "no-store" }));
      if (!mounted.current) return;
      adoptStored(stored);
      setDiscardOpen(false);
      setNotice("Загружено актуальное состояние. Локальный черновик удалён по вашему подтверждению.");
      setLoadState("ready");
    } catch (error) {
      if (mounted.current) setSaveError(`Локальные ответы оставлены. ${error instanceof Error ? error.message : "Не удалось загрузить состояние."}`);
    } finally {
      if (mounted.current) setReloading(false);
    }
  }

  const completeAttempt = useCallback((finished: ActiveAttempt, expired = false) => {
    if (completionRequested.current || finished.quiz.questions.length === 0) return;
    completionRequested.current = true;
    timedOutRef.current = expired;
    setTimedOut(expired);
    setCompletionSaved(false);
    setPhase("result");
    const final = { ...finished, elapsedSeconds: elapsedFor(finished), feedbackQuestionId: undefined };
    saveActive(final);
    enqueueSave({ method: "POST", body: {
      attemptId: final.attemptId,
      quizId: final.quiz.id,
      seed: final.quiz.seed,
      elapsedSeconds: final.elapsedSeconds,
      ...scoreQuestions(final.quiz.questions, final.answers),
    } });
  }, [enqueueSave, saveActive]);

  useEffect(() => {
    if (phase !== "attempt" || loadState !== "ready" || conflicted || discardOpen || reloading) return;
    const tick = () => {
      const current = activeRef.current;
      if (!current || completionRequested.current) return;
      const seconds = elapsedFor(current);
      setElapsed(seconds);
      const limit = current.quiz.settings.timeLimitMinutes * 60;
      if (limit > 0 && seconds >= limit) completeAttempt(current, true);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [phase, completeAttempt, loadState, conflicted, discardOpen, reloading]);

  const canCreate = loadState === "ready" && hasBank && !creating && !conflicted &&
    (phase === "idle" || (phase === "result" && completionSaved && saveState === "saved"));
  // Consume each external request once, after the saved attempt has loaded.
  // Updating this component conditionally during render avoids an effect-driven
  // extra render with a stale dialog state.
  if (loadState === "ready" && openSettingsSignal > handledSettingsSignal) {
    setHandledSettingsSignal(openSettingsSignal);
    if (canCreate) {
      setCreateError(null);
      setSettingsOpen(true);
    } else if (hasBank) {
      setNotice("Завершите текущую попытку и дождитесь сохранения, чтобы создать новый тест.");
    }
  }

  const answeredCount = useMemo(
    () => active?.quiz.questions.filter((question) => (active.answers[question.id]?.length ?? 0) > 0).length ?? 0,
    [active],
  );

  useEffect(() => {
    onPhaseChange?.(phase, quiz, index, answeredCount);
  }, [phase, quiz, index, answeredCount, onPhaseChange]);

  function startAttempt(created: Quiz) {
    completionRequested.current = false;
    timedOutRef.current = false;
    setCompletionSaved(false);
    setTimedOut(false);
    setNotice(null);
    setPhase("attempt");
    setSettingsOpen(false);
    saveActive({
      quiz: created,
      answers: {},
      index: 0,
      elapsedSeconds: 0,
      startedAt: new Date().toISOString(),
      attemptId: crypto.randomUUID(),
    });
  }

  async function createQuiz(settings: QuizSettings) {
    if (!canCreate || creatingRef.current || settings.subtopics.length === 0) return;
    creatingRef.current = true;
    setCreating(true);
    setCreateError(null);
    try {
      const seed = settings.newVariantEachRun ? crypto.randomUUID() : "fixed-seed";
      const created = await demoContentProvider.generateQuiz({ topicId, settings, seed });
      if (!mounted.current) return;
      if (created.questions.length === 0) {
        setCreateError("В выбранных подтемах нет вопросов. Выберите другие подтемы.");
        return;
      }
      startAttempt(created);
    } catch {
      if (mounted.current) setCreateError("Не удалось создать демо-тест. Попробуйте ещё раз.");
    } finally {
      creatingRef.current = false;
      if (mounted.current) setCreating(false);
    }
  }

  function currentAttempt(): ActiveAttempt | null {
    const current = activeRef.current;
    if (!current || phase !== "attempt" || loadState !== "ready" || conflictRef.current || discardOpen || reloading || completionRequested.current) return null;
    const seconds = elapsedFor(current);
    if (current.quiz.settings.timeLimitMinutes > 0 && seconds >= current.quiz.settings.timeLimitMinutes * 60) {
      completeAttempt(current, true);
      return null;
    }
    return { ...current, elapsedSeconds: seconds };
  }

  function selectOption(questionId: string, optionId: string, kind: Question["kind"]) {
    const current = currentAttempt();
    if (!current || current.feedbackQuestionId || current.quiz.questions[current.index]?.id !== questionId) return;
    const existing = current.answers[questionId] ?? [];
    saveActive({
      ...current,
      answers: { ...current.answers, [questionId]: kind === "single" ? [optionId]
        : existing.includes(optionId)
          ? existing.filter((id) => id !== optionId)
          : [...existing, optionId] },
    });
  }

  function advance(skip = false) {
    const current = currentAttempt();
    if (!current) return;
    const question = current.quiz.questions[current.index];
    if (!question || (skip && current.feedbackQuestionId)) return;
    if (!skip && !(current.answers[question.id]?.length)) return;
    const next = { ...current, feedbackQuestionId: undefined,
      answers: skip ? { ...current.answers, [question.id]: [] } : current.answers };
    if (!skip && current.quiz.settings.showAnswerImmediately && !current.feedbackQuestionId) {
      saveActive({ ...current, feedbackQuestionId: question.id });
      return;
    }
    if (current.index + 1 >= current.quiz.questions.length) {
      completeAttempt(next);
    } else {
      saveActive({ ...next, index: current.index + 1 });
    }
  }

  return (
    <>
      {settingsOpen && hasBank ? (
        <SettingsModal
          onClose={() => setSettingsOpen(false)}
          onCreate={createQuiz}
          creating={creating}
          error={createError}
        />
      ) : null}

      {discardOpen ? <Dialog onClose={() => setDiscardOpen(false)} labelledBy="quiz-discard-title" closeDisabled={reloading} className="w-full max-w-[560px] p-6">
        <h2 id="quiz-discard-title" className="text-[18px] font-semibold">Загрузить актуальную попытку?</h2>
        <p className="mt-3 text-[14px]">После загрузки локальные ответы будут удалены из этой вкладки и заменены серверной версией. Сначала можно скачать их в JSON. Автоматического объединения или импорта нет.</p>
        {saveError ? <p role="status" className="mt-3 text-[13px] text-danger">{saveError}</p> : null}
        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={exportLocal} disabled={reloading}>Скачать локальные ответы</Button>
          <Button onClick={() => setDiscardOpen(false)} disabled={reloading}>Оставить локальные ответы</Button>
          <Button variant="danger" onClick={() => void discardAndReload()} disabled={reloading}>{reloading ? "Загружаем…" : "Отказаться от локальных и загрузить"}</Button>
        </div>
      </Dialog> : null}

      {loadState === "loading" ? (
        <p role="status" className="mb-4 text-[14px] text-ink-secondary">Загружаем сохранённую попытку…</p>
      ) : null}
      {loadState === "error" ? (
        <div role="alert" className="mb-4 rounded-[10px] border border-danger/30 p-4 text-[13px] text-danger">
          <p>Не удалось загрузить попытку. {loadError} Создание теста доступно после загрузки.</p>
          <Button className="mt-3 min-h-11" onClick={() => {
            setLoadState("loading");
            setLoadError(null);
            setLoadVersion((value) => value + 1);
          }}>Повторить загрузку</Button>
        </div>
      ) : null}
      {notice ? <p role="status" className="mb-4 text-[13px] text-ink-secondary">{notice}</p> : null}
      {creating && !settingsOpen ? <p role="status" className="mb-4 text-[13px] text-ink-secondary">Создаём новый вариант…</p> : null}
      {createError && !settingsOpen ? <p role="alert" className="mb-4 text-[13px] text-danger">{createError}</p> : null}
      {phase !== "idle" ? <p className="mb-3 text-[12.5px] text-ink-secondary">
        Несохранённые ответы временно хранятся в sessionStorage этой вкладки, без внешних сервисов. После обновления страницы вернитесь в «Тест» для восстановления. Это не запись в проекте и не долговременная копия: перед закрытием вкладки сохраните ответы или скачайте их.
      </p> : null}
      {storageState === "stored" ? <p role="status" className="mb-3 text-[13px] text-ink-secondary">Временный черновик сохранён в этой вкладке браузера.</p> : null}
      {storageState === "unavailable" ? <p role="status" className="mb-3 text-[13px] text-danger">Временное хранилище браузера недоступно. Не обновляйте и не закрывайте вкладку до сохранения в проекте или скачивания локальных ответов. Предупреждение об уходе остаётся активным и на других экранах.</p> : null}
      {conflicted ? <div role="alert" className="mb-4 rounded-[10px] border border-danger/30 p-4 text-[13px] text-danger">
        <p className="font-semibold">Конфликт сохранения попытки</p>
        <p className="mt-1">{saveError} Ваши ответы остались на экране. Повторная запись остановлена, чтобы не затереть другую версию.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={exportLocal}>Скачать локальные ответы</Button>
          <Button onClick={() => setDiscardOpen(true)}>Загрузить актуальное состояние</Button>
        </div>
      </div> : saveState !== "idle" ? (
        <div className="mb-4 text-[13px]" aria-live="polite">
          {saveState === "error" ? (
            <div role="alert" className="rounded-[10px] border border-danger/30 p-4 text-danger">
              <p>Не удалось сохранить {phase === "result" ? "результат" : "ответы"}. {saveError}</p>
              <p className="mt-1">Последние изменения ещё не записаны в проект. Временная копия не заменяет сохранение.</p>
              <Button className="mt-3 min-h-11" disabled={loadState !== "ready"} onClick={() => { failed.current = false; drainSaves(); }}>
                Повторить сохранение
              </Button>
              <Button className="ml-2 mt-3" onClick={exportLocal}>Скачать локальные ответы</Button>
            </div>
          ) : (
            <p role="status" className="text-ink-secondary">
              {saveState === "saving" ? "Сохраняем изменения… Не закрывайте вкладку."
                : completionSaved ? "Результат сохранён в истории." : "Ответы сохранены."}
            </p>
          )}
        </div>
      ) : null}

      {!hasBank ? (
        <div className="max-w-[620px]">
          <h2 className="text-[19px] font-semibold text-ink">Для этой темы пока нет вопросов</h2>
          <p className="mt-2 text-[14px] text-ink-secondary">
            {topicId === PHOTOSYNTHESIS_NOTE.topicId
              ? "В локальном демо-банке пока нет вопросов для этой темы."
              : "Демо-банк доступен только для темы «Фотосинтез». Генерация вопросов по другим материалам пока не подключена."}
          </p>
          <Button className="mt-4 min-h-11" disabled>Настроить и создать</Button>
        </div>
      ) : phase === "idle" ? (
        <div className="max-w-[620px]">
          <h2 className="text-[19px] font-semibold text-ink">Тест по теме</h2>
          <p className="mt-2 text-[14px] leading-[1.6] text-ink-secondary">
            Вопросы берутся из локального демо-банка по фотосинтезу. Вариант, выбранные
            ответы и время начала сохраняются в проекте и восстанавливаются после перезагрузки.
          </p>
          <Card className="mt-5 p-5">
            <div className="flex flex-wrap items-center gap-2">
              <Chip tone="primary">До 15 вопросов</Chip>
              <Chip>Демо-банк без уровней сложности</Chip>
              <Chip>20 минут</Chip>
              <Chip>Перемешивание включено</Chip>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button variant="primary" className="min-h-11" disabled={!canCreate} onClick={() => { setCreateError(null); setSettingsOpen(true); }}>
                <Sparkles size={15} strokeWidth={1.75} />
                {creating ? "Создаём…" : "Настроить и создать"}
              </Button>
              <DemoBadge />
            </div>
          </Card>

          {history.length > 0 ? (
            <section className="mt-8">
              <h3 className="text-[15px] font-semibold text-ink">Прошлые попытки</h3>
              <p className="mt-1 text-[12.5px] text-ink-secondary">
                Лучший результат - {Math.max(...history.map((item) => item.percent))}% из{" "}
                {plural(history.length, "попытки", "попыток", "попыток")}
              </p>
              <ul className="mt-3 divide-y divide-line rounded-[12px] border border-line bg-surface">
                {history.slice(0, 5).map((item) => (
                  <li
                    key={item.attemptId ?? `${item.quizId}-${item.completedAt}`}
                    className="flex flex-wrap items-center gap-3 px-4 py-3"
                  >
                    <span className="text-[14px] text-ink">
                      {item.correctCount} / {item.totalCount}
                    </span>
                    <span className="min-w-0 flex-1 text-[12.5px] text-ink-secondary">
                      {formatClock(item.elapsedSeconds)} ·{" "}
                      {new Date(item.completedAt).toLocaleString("ru-RU", {
                        day: "numeric",
                        month: "long",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    <Chip
                      tone={
                        item.percent < 50 ? "danger" : item.percent < 75 ? "warning" : "success"
                      }
                    >
                      {item.percent}%
                    </Chip>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <p className="mt-6 text-[13px] text-ink-secondary">После прохождения появится разбор ошибок и список разделов для повторения.</p>
        </div>
      ) : null}

      {phase === "attempt" && quiz ? (
        <AttemptView
          quiz={quiz}
          answers={answers}
          index={index}
          elapsedSeconds={elapsed}
          feedback={active?.feedbackQuestionId === quiz.questions[index]?.id}
          saved={saveState === "saved"}
          locked={conflicted || loadState !== "ready" || discardOpen || reloading}
          onSelect={selectOption}
          onSkip={() => advance(true)}
          onSubmit={() => advance()}
        />
      ) : null}

      {phase === "result" && quiz ? (
        <ResultView
          quiz={quiz}
          answers={answers}
          elapsedSeconds={elapsed}
          canRestart={canCreate}
          timedOut={timedOut}
          onRetry={() => {
            if (!canCreate || creatingRef.current || queue.current.length > 0) return;
            if (quiz.settings.newVariantEachRun) void createQuiz(quiz.settings);
            else startAttempt(quiz);
          }}
          onNewVariant={() => { if (canCreate) { setCreateError(null); setSettingsOpen(true); } }}
        />
      ) : null}
    </>
  );
}

export { DEFAULT_SETTINGS, formatClock };
export function QuizProgressRail({
  quiz,
  index,
  answers,
}: {
  quiz: Quiz | null;
  index: number;
  answers: number;
}) {
  if (!quiz) return null;
  return (
    <div className="px-5 pt-6">
      <h2 className="text-[15px] font-semibold text-ink">Ход теста</h2>
      <p className="mt-1 text-[12.5px] text-ink-secondary">Отвечено {answers} из {quiz.questions.length}</p>
      <div className="mt-4 grid grid-cols-5 gap-1.5">
        {quiz.questions.map((question, questionIndex) => (
          <span
            key={question.id}
            className={cx(
              "flex h-8 items-center justify-center rounded-md border text-[12px]",
              questionIndex === index
                ? "border-primary bg-surface text-primary"
                : questionIndex < index
                  ? "border-primary bg-primary text-white"
                  : "border-line bg-surface text-ink-tertiary",
            )}
          >
            {questionIndex + 1}
          </span>
        ))}
      </div>
      <div className="mt-6">
        <ProgressBar percent={quiz.questions.length > 0 ? (answers / quiz.questions.length) * 100 : 0} tone="primary" />
      </div>
    </div>
  );
}
