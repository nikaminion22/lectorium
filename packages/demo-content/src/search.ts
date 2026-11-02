import type { AssistantNavigationLink, AssistantSourceLink } from "@zachetka/contracts";

import {
  LIBRARY_ITEMS,
  PHOTOSYNTHESIS_NOTE,
  SUBJECTS,
  TOPICS,
  TRANSCRIPT_SEGMENTS,
} from "./seed";

export interface MaterialHit extends AssistantSourceLink {
  /** Фрагмент, который реально совпал с запросом. */
  snippet: string;
  score: number;
}

/** Вопросительные и служебные слова не должны влиять на релевантность. */
const STOP_WORDS = new Set([
  "что",
  "как",
  "где",
  "кто",
  "или",
  "для",
  "это",
  "the",
  "при",
  "над",
  "под",
  "про",
  "чем",
  "так",
  "все",
  "нужно",
  "можно",
  "какие",
  "какой",
  "какова",
  "происходит",
  "есть",
  "быть",
  "меня",
  "мне",
  "мои",
  "свои",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/ё/g, "е")
    .split(/[^a-zа-я0-9]+/i)
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
}

function commonPrefix(a: string, b: string): number {
  const limit = Math.min(a.length, b.length);
  let index = 0;
  while (index < limit && a[index] === b[index]) index += 1;
  return index;
}

/**
 * Сравнение с поправкой на русские окончания: «фазе» и «фаза», «темновой» и
 * «темновая» считаются одним словом. Это не стемминг и не ИИ — ровно столько,
 * чтобы поиск был полезным и оставался детерминированным.
 */
function matches(a: string, b: string): boolean {
  if (a === b) return true;
  const shortest = Math.min(a.length, b.length);
  // Для слов короче четырёх букв требуем точного совпадения, иначе «кот» ловил бы «код».
  if (shortest < 4) return false;
  const threshold = shortest === 4 ? 3 : 4;
  return commonPrefix(a, b) >= threshold;
}

function scoreText(queryTokens: string[], text: string): number {
  if (queryTokens.length === 0) return 0;
  const haystack = tokenize(text);
  let hits = 0;
  for (const token of queryTokens) {
    if (haystack.some((word) => matches(word, token))) hits += 1;
  }
  return hits / queryTokens.length;
}

function trim(text: string, limit = 190): string {
  if (text.length <= limit) return text;
  return `${text.slice(0, limit).trimEnd()}…`;
}

function formatTimecode(ms: number): string {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)
    .toString()
    .padStart(2, "0")}:${(total % 60).toString().padStart(2, "0")}`;
}

/** Ниже этого порога совпадение считается случайным и в ответ не попадает. */
const MIN_RELEVANCE = 0.5;

/** Поиск по конспектам, транскрипциям, темам и общей библиотеке. */
export function searchMaterials(question: string, limit = 3): MaterialHit[] {
  const queryTokens = tokenize(question);
  if (queryTokens.length === 0) return [];

  const hits: MaterialHit[] = [];
  const topic = TOPICS.find((item) => item.id === PHOTOSYNTHESIS_NOTE.topicId);
  const topicTitle = topic?.title ?? "Тема";

  for (const section of PHOTOSYNTHESIS_NOTE.sections) {
    const body = [
      ...(section.paragraphs ?? []),
      ...(section.terms ?? []).map((term) => `${term.term} — ${term.definition}`),
      ...(section.questions ?? []),
    ].join(" ");
    const headingScore = scoreText(queryTokens, section.heading);
    const bodyScore = scoreText(queryTokens, body);
    // Совпадение по заголовку раздела важнее случайного упоминания в тексте.
    const score = Math.max(headingScore, bodyScore) + headingScore * 0.3;
    if (score > 0) {
      hits.push({
        title: `Конспект «${topicTitle}» · ${section.heading}`,
        locator: "раздел конспекта",
        href: `/topics/${PHOTOSYNTHESIS_NOTE.topicId}?tab=note#${section.anchor}`,
        snippet: trim(body || section.heading),
        score,
      });
    }
  }

  for (const segment of TRANSCRIPT_SEGMENTS) {
    const score = scoreText(queryTokens, segment.text);
    if (score > 0) {
      hits.push({
        title: "Лекция 3 — Фотосинтез.mp4",
        locator: formatTimecode(segment.startMs),
        href: `/topics/${PHOTOSYNTHESIS_NOTE.topicId}?tab=transcript`,
        snippet: trim(segment.text),
        score: score * 0.9,
      });
    }
  }

  for (const item of LIBRARY_ITEMS) {
    const score = scoreText(queryTokens, item.title);
    if (score > 0) {
      const subject = SUBJECTS.find((entry) => entry.id === item.subjectId);
      hits.push({
        title: item.title,
        locator: `${subject?.title ?? "Библиотека"} · ${item.ownerName}`,
        href: "/library",
        snippet: `Материал общей библиотеки, ${item.meta}.`,
        score: score * 0.8,
      });
    }
  }

  for (const item of TOPICS) {
    const score = scoreText(queryTokens, item.title);
    if (score > 0) {
      hits.push({
        title: `Тема «${item.title}»`,
        locator: `изучено ${item.progressPercent}%`,
        href: `/topics/${item.id}?tab=note`,
        snippet: `${item.subjectTitle}, ${item.sourceIds.length} источника.`,
        score: score * 0.7,
      });
    }
  }

  // Совпадение по одному слову из трёх — это шум, а не ответ.
  return hits
    .filter((hit) => hit.score >= MIN_RELEVANCE)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

interface NavigationRule {
  /**
   * Точные словоформы, а не префиксы: префикс «тем» ловил «темновой»
   * и подсовывал ссылку на «Темы» к вопросу про темновую фазу.
   */
  words: string[];
  link: AssistantNavigationLink;
}

/** Подсказки по сайту: куда идти, чтобы выполнить действие. */
const NAVIGATION_RULES: NavigationRule[] = [
  {
    words: [
      "загрузить",
      "загрузка",
      "загружать",
      "выгрузить",
      "залить",
      "прикрепить",
      "добавить",
      "добавление",
      "файл",
      "файлы",
      "загруженные",
    ],
    link: {
      label: "Добавить источник",
      href: "/library",
      hint: "Кнопка «Добавить источник» справа вверху. Принимает PDF, DOCX, PPTX, аудио, видео, фото и ссылки.",
    },
  },
  {
    words: ["тест", "тесты", "тестов", "тесте", "тестирование", "экзамен", "проверить", "проверка"],
    link: {
      label: "Тесты",
      href: "/tests",
      hint: "Тест по конкретной теме создаётся кнопкой «Создать тест» в рабочем пространстве темы.",
    },
  },
  {
    words: [
      "библиотека",
      "библиотеке",
      "библиотеку",
      "папка",
      "папку",
      "папки",
      "скрыть",
      "скрытая",
      "чужие",
      "других",
      "общая",
      "общую",
    ],
    link: {
      label: "Библиотека",
      href: "/library",
      hint: "Вкладка «Общая библиотека» — лекции всех пользователей по предметам. Там же создаются свои папки, в том числе скрытые.",
    },
  },
  {
    words: ["конспект", "конспекты", "конспекта", "конспекте", "выжимка", "выжимку", "саммари"],
    link: {
      label: "Конспекты",
      href: "/notes",
      hint: "Конспекты по всем темам со ссылками на источники.",
    },
  },
  {
    words: ["транскрипция", "транскрипцию", "транскрипции", "расшифровка", "расшифровку", "субтитры"],
    link: {
      label: "Транскрипция",
      href: `/topics/${PHOTOSYNTHESIS_NOTE.topicId}?tab=transcript`,
      hint: "Расшифровка открывается вкладкой «Транскрипция» внутри темы.",
    },
  },
  {
    words: ["избранное", "избранном", "закладки", "сохранённое", "сохраненное"],
    link: {
      label: "Избранное",
      href: "/favorites",
      hint: "Сюда попадают разделы конспекта, вопросы и источники.",
    },
  },
  {
    words: ["настройки", "настройках", "профиль", "профиля", "аккаунт", "хранилище", "язык"],
    link: {
      label: "Настройки",
      href: "/settings",
      hint: "Профиль, цели обучения и место в хранилище.",
    },
  },
  {
    words: ["темы", "тему", "теме", "темам", "тем", "предмет", "предметы", "предмету"],
    link: { label: "Темы", href: "/topics", hint: "Список тем с прогрессом изучения." },
  },
];

export function findNavigation(question: string): AssistantNavigationLink[] {
  const tokens = new Set(
    question
      .toLowerCase()
      .replace(/ё/g, "е")
      .split(/[^a-zа-я0-9]+/i)
      .filter(Boolean),
  );

  const found: AssistantNavigationLink[] = [];
  for (const rule of NAVIGATION_RULES) {
    if (rule.words.some((word) => tokens.has(word))) found.push(rule.link);
  }
  return found.slice(0, 2);
}
