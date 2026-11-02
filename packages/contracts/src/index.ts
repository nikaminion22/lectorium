/**
 * Доменные контракты «Лекторий».
 *
 * На текущем этапе PostgreSQL не подключён, но формы данных умышленно совпадают
 * с таблицами из docs/data-model.md, чтобы замена DemoContentProvider на
 * реальные repositories не потребовала переписывать интерфейс.
 */

export type SourceKind = "video" | "audio" | "pdf" | "document" | "image" | "link";

export type ProcessingStatus =
  | "queued"
  | "extracting"
  | "transcribing"
  | "classifying"
  | "generating_note"
  | "generating_quiz"
  | "ready"
  | "needs_attention"
  | "failed";

export const PROCESSING_STATUS_LABEL: Record<ProcessingStatus, string> = {
  queued: "В очереди",
  extracting: "Извлекается текст",
  transcribing: "Транскрибируется",
  classifying: "Определяются темы",
  generating_note: "Создаётся конспект",
  generating_quiz: "Создаётся тест",
  ready: "Готово",
  needs_attention: "Требуется внимание",
  failed: "Ошибка",
};

/** Порядок шагов demo-обработки, совпадает с processing_job_steps. */
export const PROCESSING_PIPELINE: ProcessingStatus[] = [
  "queued",
  "extracting",
  "transcribing",
  "classifying",
  "generating_note",
  "generating_quiz",
  "ready",
];

export interface Subject {
  id: string;
  workspaceId: string;
  title: string;
}

/**
 * Программа обучения — именованный набор предметов: «Прикладная информатика, 1 курс».
 * Пользователь выбирает свою программу, и библиотека показывает её предметы.
 */
export interface StudyProgramme {
  id: string;
  title: string;
  description?: string;
  subjectIds: string[];
  ownerId: string;
  ownerName: string;
}

export interface Source {
  id: string;
  workspaceId: string;
  title: string;
  kind: SourceKind;
  /** «24:15» для медиа, «8.4 МБ» для файлов, «стр. 84–92» для срезов книги. */
  meta: string;
  sizeLabel: string;
  status: ProcessingStatus;
  topicId: string | null;
  subjectId: string | null;
  addedAt: string;
  /** Заполняется только для статусов в процессе. */
  progressPercent?: number;
  errorMessage?: string;
}

/** Ссылка фрагмента конспекта на конкретное место в источнике. */
export interface Citation {
  id: string;
  sourceId: string;
  label: string;
  pageNumber?: number;
  startMs?: number;
  endMs?: number;
  segmentId?: string;
}

export interface NoteSection {
  id: string;
  anchor: string;
  heading: string;
  /** Абзацы обычного текста. */
  paragraphs?: string[];
  /** Термин + определение для раздела «Ключевые термины». */
  terms?: { term: string; definition: string; citationId?: string }[];
  /** Нумерованные вопросы для раздела «Самопроверка». */
  questions?: string[];
  citationIds: string[];
}

export interface Note {
  id: string;
  workspaceId: string;
  topicId: string;
  version: number;
  generatedByAi: boolean;
  sections: NoteSection[];
  updatedAt: string;
}

export interface TranscriptSegment {
  id: string;
  sourceId: string;
  startMs: number;
  endMs: number;
  speaker: string;
  text: string;
  lowConfidence?: boolean;
}

export interface Topic {
  id: string;
  workspaceId: string;
  subjectId: string;
  subjectTitle: string;
  title: string;
  progressPercent: number;
  sourceIds: string[];
  updatedAt: string;
  status: ProcessingStatus;
}

export type QuestionKind = "single" | "multiple";

export interface QuestionOption {
  id: string;
  text: string;
  isCorrect: boolean;
}

export interface Question {
  id: string;
  kind: QuestionKind;
  text: string;
  options: QuestionOption[];
  explanation: string;
  citationIds: string[];
  subtopic: string;
}

export interface QuizSettings {
  subtopics: string[];
  questionCount: 10 | 15 | 20;
  difficulty: "basic" | "medium" | "high";
  timeLimitMinutes: number;
  showAnswerImmediately: boolean;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  newVariantEachRun: boolean;
}

export interface Quiz {
  id: string;
  workspaceId: string;
  topicId: string;
  version: number;
  /** Сохраняемый seed — тот же seed обязан дать тот же порядок. */
  seed: string;
  settings: QuizSettings;
  questions: Question[];
}

export interface AttemptAnswer {
  questionId: string;
  selectedOptionIds: string[];
  skipped: boolean;
}

export interface AttemptResult {
  quizId: string;
  correctCount: number;
  totalCount: number;
  percent: number;
  elapsedLabel: string;
  answers: AttemptAnswer[];
}

export interface AssistantCitation {
  sourceId: string;
  title: string;
  locator: string;
}

/** Ссылка на место в материале: конкретный раздел конспекта или таймкод лекции. */
export interface AssistantSourceLink {
  title: string;
  locator: string;
  href: string;
}

/** Подсказка по навигации: куда пойти на сайте, чтобы сделать то, о чём спросили. */
export interface AssistantNavigationLink {
  label: string;
  href: string;
  hint?: string;
}

export interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  citations: AssistantCitation[];
  /** Заполняется помощником по всем материалам, а не только по одной теме. */
  sourceLinks?: AssistantSourceLink[];
  navigation?: AssistantNavigationLink[];
}

/* --------------------------- Общая библиотека --------------------------- */

/** Приватная папка видна только владельцу, публичная — всем пользователям. */
export type LibraryVisibility = "public" | "private";

export interface LibraryFolder {
  id: string;
  title: string;
  subjectId: string;
  ownerId: string;
  ownerName: string;
  visibility: LibraryVisibility;
  description?: string;
}

/** Материал в общей библиотеке. Лежит в предмете и, необязательно, в папке. */
export interface LibraryItem {
  id: string;
  title: string;
  kind: SourceKind;
  subjectId: string;
  folderId: string | null;
  ownerId: string;
  ownerName: string;
  visibility: LibraryVisibility;
  meta: string;
  addedAt: string;
  /** Сколько пользователей забрали материал себе. */
  savedCount: number;
}

export interface FavoriteEntry {
  id: string;
  kind: "note" | "section" | "question" | "source";
  title: string;
  subjectTitle?: string;
  preview?: string;
  meta?: string;
  badge?: { text: string; tone: "danger" | "warning" | "neutral" };
  progressPercent?: number;
}

/**
 * Провайдер генерации контента.
 *
 * Сейчас существует только детерминированная demo-реализация. Реальный
 * AI-провайдер должен реализовать этот же интерфейс без изменений в UI.
 */
export interface ContentGenerationProvider {
  readonly name: string;
  generateNote(input: { topicId: string }): Promise<Note>;
  generateQuiz(input: { topicId: string; settings: QuizSettings; seed: string }): Promise<Quiz>;
  answerFromTopic(input: { topicId: string; question: string }): Promise<AssistantMessage>;
  /** Поиск по всем материалам пользователя плюс подсказки по навигации. */
  answerAcrossMaterials(input: { question: string }): Promise<AssistantMessage>;
  rewriteSection(input: {
    sectionId: string;
    mode: "shorten" | "expand";
  }): Promise<{ paragraphs: string[] }>;
}
