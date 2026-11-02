import type {
  AssistantMessage,
  ContentGenerationProvider,
  Note,
  Quiz,
  QuizSettings,
} from "@zachetka/contracts";

import { createRng, shuffle } from "./random";
import { findNavigation, searchMaterials } from "./search";
import { ASSISTANT_THREAD, PHOTOSYNTHESIS_NOTE, QUESTION_BANK } from "./seed";

/**
 * Детерминированный demo-провайдер.
 *
 * Он НЕ является ИИ и не ходит в сеть. Единственная его задача — дать интерфейсу
 * стабильные данные, чтобы сценарии можно было проверить до появления реального
 * провайдера и базы. Одинаковый seed обязан давать одинаковый порядок вопросов.
 */
export class DemoContentProvider implements ContentGenerationProvider {
  readonly name = "DemoContentProvider";

  async generateNote(): Promise<Note> {
    return structuredClone(PHOTOSYNTHESIS_NOTE);
  }

  async generateQuiz(input: {
    topicId: string;
    settings: QuizSettings;
    seed: string;
  }): Promise<Quiz> {
    const { settings, seed } = input;
    const rng = createRng(seed);

    const pool = QUESTION_BANK.filter(
      (question) =>
        settings.subtopics.length === 0 || settings.subtopics.includes(question.subtopic),
    );

    const ordered = settings.shuffleQuestions ? shuffle(pool, rng) : pool;
    const selected = ordered.slice(0, Math.min(settings.questionCount, ordered.length));

    const questions = selected.map((question) => ({
      ...question,
      options: settings.shuffleOptions ? shuffle(question.options, rng) : [...question.options],
    }));

    return {
      id: `quiz-${seed}`,
      workspaceId: "ws-anna",
      topicId: input.topicId,
      version: 1,
      seed,
      settings,
      questions,
    };
  }

  async answerFromTopic(input: { topicId: string; question: string }): Promise<AssistantMessage> {
    const known = ASSISTANT_THREAD.find(
      (message) =>
        message.role === "assistant" &&
        input.question.toLowerCase().includes("темнов"),
    );

    if (known) {
      return { ...known, id: `msg-${Date.now()}` };
    }

    return {
      id: `msg-${Date.now()}`,
      role: "assistant",
      text: "В материалах темы нет прямого ответа на этот вопрос. Уточните формулировку или добавьте источник — помощник отвечает только по загруженным материалам.",
      citations: [],
    };
  }

  async answerAcrossMaterials(input: { question: string }): Promise<AssistantMessage> {
    const hits = searchMaterials(input.question);
    const navigation = findNavigation(input.question);
    const best = hits[0];

    let text: string;
    if (best) {
      text = best.snippet;
    } else if (navigation.length > 0) {
      text = "В материалах прямого ответа нет, но по сайту подсказать могу.";
    } else {
      text =
        "Не нашёл это в ваших материалах. Уточните формулировку или добавьте источник — помощник ищет только по загруженным лекциям.";
    }

    return {
      id: `site-${Date.now()}`,
      role: "assistant",
      text,
      citations: [],
      sourceLinks: hits.map(({ title, locator, href }) => ({ title, locator, href })),
      navigation,
    };
  }

  async rewriteSection(input: {
    sectionId: string;
    mode: "shorten" | "expand";
  }): Promise<{ paragraphs: string[] }> {
    const section = PHOTOSYNTHESIS_NOTE.sections.find((item) => item.id === input.sectionId);
    const original = section?.paragraphs?.[0] ?? "";

    if (input.mode === "shorten") {
      const firstSentence = original.split(". ")[0] ?? original;
      return { paragraphs: [`${firstSentence}.`] };
    }

    return {
      paragraphs: [
        original,
        "Дополнение demo-провайдера: этот абзац показывает, как раздел меняется после действия «Подробнее». Реальный провайдер подставит развёрнутый текст с теми же цитатами.",
      ],
    };
  }
}

export const demoContentProvider = new DemoContentProvider();
