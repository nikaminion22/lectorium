import type { QuizSettings } from "@zachetka/contracts";
import { describe, expect, it } from "vitest";

import { DemoContentProvider } from "./provider";
import { QUESTION_BANK } from "./seed";

const provider = new DemoContentProvider();

const settings: QuizSettings = {
  subtopics: ["Световая фаза", "Темновая фаза", "Ключевые термины"],
  questionCount: 10,
  difficulty: "medium",
  timeLimitMinutes: 20,
  showAnswerImmediately: false,
  shuffleQuestions: true,
  shuffleOptions: true,
  newVariantEachRun: true,
};

describe("DemoContentProvider.generateQuiz", () => {
  it("на одном seed даёт тот же порядок вопросов и вариантов", async () => {
    const first = await provider.generateQuiz({ topicId: "t", settings, seed: "fixed" });
    const second = await provider.generateQuiz({ topicId: "t", settings, seed: "fixed" });

    expect(first.questions.map((q) => q.id)).toEqual(second.questions.map((q) => q.id));
    expect(first.questions.map((q) => q.options.map((o) => o.id))).toEqual(
      second.questions.map((q) => q.options.map((o) => o.id)),
    );
  });

  it("сохраняет seed в варианте, чтобы результат был воспроизводим", async () => {
    const quiz = await provider.generateQuiz({ topicId: "t", settings, seed: "keep-me" });
    expect(quiz.seed).toBe("keep-me");
  });

  it("отдаёт не больше запрошенного количества вопросов", async () => {
    const quiz = await provider.generateQuiz({ topicId: "t", settings, seed: "count" });
    expect(quiz.questions).toHaveLength(10);
  });

  it("берёт вопросы только из выбранных подтем", async () => {
    const quiz = await provider.generateQuiz({
      topicId: "t",
      settings: { ...settings, subtopics: ["Темновая фаза"], questionCount: 20 },
      seed: "subtopic",
    });

    expect(quiz.questions.length).toBeGreaterThan(0);
    for (const question of quiz.questions) {
      expect(question.subtopic).toBe("Темновая фаза");
    }
  });

  it("без перемешивания сохраняет порядок банка вопросов", async () => {
    const quiz = await provider.generateQuiz({
      topicId: "t",
      settings: { ...settings, shuffleQuestions: false, shuffleOptions: false, questionCount: 10 },
      seed: "no-shuffle",
    });

    const expected = QUESTION_BANK.filter((q) => settings.subtopics.includes(q.subtopic))
      .slice(0, 10)
      .map((q) => q.id);

    expect(quiz.questions.map((q) => q.id)).toEqual(expected);
  });

  it("не теряет правильные варианты при перемешивании", async () => {
    const quiz = await provider.generateQuiz({ topicId: "t", settings, seed: "correctness" });
    for (const question of quiz.questions) {
      expect(question.options.some((option) => option.isCorrect)).toBe(true);
    }
  });
});

describe("DemoContentProvider.rewriteSection", () => {
  it("«Сократить» укорачивает текст раздела", async () => {
    const result = await provider.rewriteSection({ sectionId: "sec-light", mode: "shorten" });
    expect(result.paragraphs).toHaveLength(1);
    expect(result.paragraphs[0]!.length).toBeLessThan(200);
  });

  it("«Подробнее» добавляет абзац", async () => {
    const result = await provider.rewriteSection({ sectionId: "sec-light", mode: "expand" });
    expect(result.paragraphs.length).toBeGreaterThan(1);
  });
});
