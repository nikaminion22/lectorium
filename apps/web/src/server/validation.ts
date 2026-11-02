import type { LibraryFolder, Question, Quiz, QuizSettings, Subject, TranscriptSegment } from "@zachetka/contracts";
import {
  CITATIONS, FAVORITES, PHOTOSYNTHESIS_NOTE, SUBJECTS, TOPICS, TRANSCRIPT_SEGMENTS, WORKSPACE_ID,
} from "@zachetka/demo-content";

import { array, boolean, id, ids, integer, invalid, notFound, number, object, stored, text, timestamp } from "./api";
import { readJson } from "./store";

export function topic(value: unknown): string {
  const topicId = id(value, "topicId");
  if (!TOPICS.some((item) => item.id === topicId)) notFound("Тема не найдена");
  return topicId;
}

export interface StoredSubjects { subjects: Subject[]; updatedAt: string }
export const SUBJECTS_FILE = "subjects.json";
export const EMPTY_SUBJECTS: StoredSubjects = { subjects: [], updatedAt: "" };

export function subjectsState(value: StoredSubjects): StoredSubjects {
  return stored(value, (state) => {
    object(state);
    array(state.subjects, "subjects", Number.MAX_SAFE_INTEGER).forEach((entry) => {
      const subject = object(entry);
      id(subject.id); id(subject.workspaceId); text(subject.title, "title");
    });
    text(state.updatedAt, "updatedAt", 64, true);
  });
}

export async function subjectIds(): Promise<Set<string>> {
  const custom = subjectsState(await readJson(SUBJECTS_FILE, EMPTY_SUBJECTS));
  return new Set([...SUBJECTS, ...custom.subjects].map((item) => item.id));
}

export async function requireSubjects(value: unknown): Promise<string[]> {
  const requested = ids(value, "subjectIds", 1000);
  if (!requested.length) invalid("Выберите хотя бы один предмет");
  const available = await subjectIds();
  if (requested.some((item) => !available.has(item))) invalid("Неизвестный предмет");
  return requested;
}

export function optionalDescription(value: unknown): string | undefined {
  return value === undefined ? undefined : text(value, "description", 4000, true).trim() || undefined;
}

export function ownerFields(value: Record<string, unknown>): void {
  if (value.ownerId !== undefined) id(value.ownerId, "ownerId");
  if (value.ownerName !== undefined) text(value.ownerName, "ownerName", 200, true);
}

export function folderState(value: { folders: LibraryFolder[]; updatedAt: string }) {
  return stored(value, (state) => {
    object(state);
    array(state.folders, "folders", Number.MAX_SAFE_INTEGER).forEach((entry) => {
      const folder = object(entry);
      id(folder.id); id(folder.subjectId); id(folder.ownerId);
      text(folder.ownerName, "ownerName", 200, true);
      text(folder.title, "title");
      if (folder.visibility !== "public" && folder.visibility !== "private") invalid();
    });
    text(state.updatedAt, "updatedAt", 64, true);
  });
}

export function favoriteIds(value: unknown): string[] {
  const result = ids(value, "removedIds");
  if (result.some((item) => !FAVORITES.some((favorite) => favorite.id === item))) invalid("Неизвестная запись избранного");
  return result;
}

export function noteSections(value: unknown): Record<string, string[]> {
  const sections = object(value);
  const allowed = new Set(PHOTOSYNTHESIS_NOTE.sections.map((section) => section.id));
  const result: Record<string, string[]> = {};
  for (const [key, paragraphs] of Object.entries(sections)) {
    id(key, "sectionId");
    if (!allowed.has(key)) invalid("Раздел конспекта не найден");
    result[key] = array(paragraphs, "paragraphs", 1000).map((paragraph) => text(paragraph, "paragraph", 100_000, true));
  }
  return result;
}

export function transcriptSegments(value: unknown, topicId: string): TranscriptSegment[] {
  // All current topic screens share the demo transcript fixture.
  const allowed = new Set([
    "local-upload",
    ...TRANSCRIPT_SEGMENTS.map((segment) => segment.sourceId),
    ...(TOPICS.find((item) => item.id === topicId)?.sourceIds ?? []),
  ]);
  const seen = new Set<string>();
  return array(value, "segments", 20_000).map((entry) => {
    const segment = object(entry);
    const segmentId = id(segment.id, "segment.id");
    if (seen.has(segmentId)) invalid("Повторяющийся сегмент");
    seen.add(segmentId);
    const sourceId = id(segment.sourceId, "sourceId");
    if (!allowed.has(sourceId)) invalid("Источник не относится к теме или demo-расшифровке");
    const startMs = number(segment.startMs, "startMs");
    const endMs = number(segment.endMs, "endMs");
    if (endMs < startMs) invalid("Конец сегмента раньше начала");
    return {
      id: segmentId, sourceId, startMs, endMs,
      speaker: text(segment.speaker, "speaker", 200, true),
      text: text(segment.text, "text", 100_000, true),
      ...(segment.lowConfidence === undefined ? {} : { lowConfidence: boolean(segment.lowConfidence, "lowConfidence") }),
    };
  });
}

export interface ActiveAttempt {
  attemptId?: string;
  feedbackQuestionId?: string;
  quiz: Quiz;
  answers: Record<string, string[]>;
  index: number;
  elapsedSeconds: number;
  startedAt: string;
}

export interface AttemptRecord {
  attemptId?: string;
  quizId: string;
  seed: string;
  correctCount: number;
  totalCount: number;
  percent: number;
  elapsedSeconds: number;
  completedAt: string;
}

export interface StoredAttempts {
  topicId: string;
  active: ActiveAttempt | null;
  history: AttemptRecord[];
  updatedAt: string;
}

function quizSettings(value: unknown): QuizSettings {
  const settings = object(value);
  const count = integer(settings.questionCount, "questionCount", 20);
  if (count !== 10 && count !== 15 && count !== 20) invalid("Некорректное количество вопросов");
  const difficulty = settings.difficulty;
  if (difficulty !== "basic" && difficulty !== "medium" && difficulty !== "high") invalid("Некорректная сложность");
  return {
    subtopics: array(settings.subtopics, "subtopics", 100).map((item) => text(item, "subtopic")),
    questionCount: count, difficulty,
    timeLimitMinutes: integer(settings.timeLimitMinutes, "timeLimitMinutes", 1440),
    showAnswerImmediately: boolean(settings.showAnswerImmediately, "showAnswerImmediately"),
    shuffleQuestions: boolean(settings.shuffleQuestions, "shuffleQuestions"),
    shuffleOptions: boolean(settings.shuffleOptions, "shuffleOptions"),
    newVariantEachRun: boolean(settings.newVariantEachRun, "newVariantEachRun"),
  };
}

function question(value: unknown): Question {
  const item = object(value);
  const kind = item.kind;
  if (kind !== "single" && kind !== "multiple") invalid("Некорректный тип вопроса");
  const options = array(item.options, "options", 20).map((value) => {
    const option = object(value);
    return { id: id(option.id), text: text(option.text, "option.text", 10_000), isCorrect: boolean(option.isCorrect, "isCorrect") };
  });
  if (options.length < 2 || new Set(options.map((option) => option.id)).size !== options.length) invalid("Некорректные варианты ответа");
  const correct = options.filter((option) => option.isCorrect).length;
  if (!correct || (kind === "single" && correct !== 1)) invalid("Некорректные правильные ответы");
  const citationIds = ids(item.citationIds, "citationIds", 100);
  if (citationIds.some((key) => !CITATIONS.some((citation) => citation.id === key))) invalid("Неизвестная цитата");
  return {
    id: id(item.id), kind, options, citationIds,
    text: text(item.text, "question.text", 20_000),
    explanation: text(item.explanation, "explanation", 20_000, true),
    subtopic: text(item.subtopic, "subtopic"),
  };
}

export function activeAttempt(value: unknown, topicId: string): ActiveAttempt {
  const active = object(value);
  const quiz = object(active.quiz);
  if (id(quiz.topicId, "quiz.topicId") !== topicId) invalid("Тест не относится к теме");
  if (id(quiz.workspaceId, "workspaceId") !== WORKSPACE_ID) invalid("Неизвестное пространство");
  const questions = array(quiz.questions, "questions", 20).map(question);
  if (!questions.length || new Set(questions.map((item) => item.id)).size !== questions.length) invalid("Некорректный список вопросов");
  const settings = quizSettings(quiz.settings);
  if (questions.length > settings.questionCount) invalid("Вопросов больше, чем указано в настройках");
  const answers: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(object(active.answers))) {
    const q = questions.find((item) => item.id === id(key, "questionId"));
    if (!q) invalid("Неизвестный вопрос в ответах");
    const selected = ids(value, "selectedOptionIds", 20);
    if ((q.kind === "single" && selected.length > 1) || selected.some((key) => !q.options.some((option) => option.id === key))) invalid("Ответ не относится к вопросу");
    answers[key] = selected;
  }
  const index = integer(active.index, "index", questions.length - 1);
  const feedbackQuestionId = active.feedbackQuestionId === undefined ? undefined : id(active.feedbackQuestionId, "feedbackQuestionId");
  if (feedbackQuestionId !== undefined && (!settings.showAnswerImmediately || questions[index]?.id !== feedbackQuestionId || !answers[feedbackQuestionId]?.length)) {
    invalid("Обратная связь не соответствует текущему ответу");
  }
  return {
    ...(active.attemptId === undefined ? {} : { attemptId: id(active.attemptId, "attemptId") }),
    ...(feedbackQuestionId === undefined ? {} : { feedbackQuestionId }),
    quiz: {
      id: id(quiz.id, "quiz.id"), topicId, workspaceId: WORKSPACE_ID,
      version: integer(quiz.version, "version"), seed: text(quiz.seed, "seed", 128, true), settings, questions,
    },
    answers, index,
    elapsedSeconds: integer(active.elapsedSeconds, "elapsedSeconds"),
    // Old clients omit startedAt on subsequent saves.
    startedAt: active.startedAt === undefined ? new Date().toISOString() : timestamp(active.startedAt, "startedAt"),
  };
}

export function completion(value: Record<string, unknown>): AttemptRecord {
  const totalCount = integer(value.totalCount === undefined ? 0 : value.totalCount, "totalCount", 20);
  const correctCount = integer(value.correctCount, "correctCount", totalCount);
  const percent = integer(value.percent === undefined ? 0 : value.percent, "percent", 100);
  if (percent !== (totalCount === 0 ? 0 : Math.round(correctCount / totalCount * 100))) invalid("Процент не соответствует результату");
  return {
    ...(value.attemptId === undefined ? {} : { attemptId: id(value.attemptId, "attemptId") }),
    quizId: id(value.quizId, "quizId"), seed: value.seed === undefined ? "" : text(value.seed, "seed", 128, true),
    correctCount, totalCount, percent,
    elapsedSeconds: integer(value.elapsedSeconds === undefined ? 0 : value.elapsedSeconds, "elapsedSeconds"),
    completedAt: new Date().toISOString(),
  };
}

export function attemptsState(value: StoredAttempts, topicId: string): StoredAttempts {
  return stored(value, (state) => {
    object(state);
    if (state.topicId !== topicId) invalid();
    text(state.updatedAt, "updatedAt", 64, true);
    if (state.active !== null) activeAttempt(state.active, topicId);
    // History is retained so retry identifiers do not expire after 20 completions.
    if (!Array.isArray(state.history)) invalid();
    state.history.forEach((record) => { completion(object(record)); timestamp(record.completedAt, "completedAt"); });
  });
}

export function sameAttempt(record: AttemptRecord, other: AttemptRecord): boolean {
  if (record.attemptId !== undefined || other.attemptId !== undefined) return record.attemptId === other.attemptId;
  return record.quizId === other.quizId && record.seed === other.seed;
}
