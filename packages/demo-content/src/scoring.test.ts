import type { Question } from "@zachetka/contracts";
import { describe, expect, it } from "vitest";

import { isAnswerCorrect, scoreAttempt } from "./scoring";

function question(id: string, correctIds: string[]): Question {
  return {
    id,
    kind: correctIds.length > 1 ? "multiple" : "single",
    text: `Вопрос ${id}`,
    subtopic: "Тест",
    explanation: "",
    citationIds: [],
    options: ["a", "b", "c", "d"].map((suffix) => ({
      id: `${id}-${suffix}`,
      text: suffix,
      isCorrect: correctIds.includes(`${id}-${suffix}`),
    })),
  };
}

describe("isAnswerCorrect", () => {
  const single = question("q1", ["q1-b"]);
  const multiple = question("q2", ["q2-a", "q2-c"]);

  it("засчитывает верный одиночный ответ", () => {
    expect(isAnswerCorrect(single, ["q1-b"])).toBe(true);
  });

  it("не засчитывает неверный одиночный ответ", () => {
    expect(isAnswerCorrect(single, ["q1-a"])).toBe(false);
  });

  it("считает пропуск ошибкой", () => {
    expect(isAnswerCorrect(single, [])).toBe(false);
  });

  it("требует полного совпадения при нескольких верных вариантах", () => {
    expect(isAnswerCorrect(multiple, ["q2-a", "q2-c"])).toBe(true);
    expect(isAnswerCorrect(multiple, ["q2-c", "q2-a"])).toBe(true);
  });

  it("не засчитывает частичный выбор", () => {
    expect(isAnswerCorrect(multiple, ["q2-a"])).toBe(false);
  });

  it("не засчитывает лишний выбранный вариант", () => {
    expect(isAnswerCorrect(multiple, ["q2-a", "q2-c", "q2-d"])).toBe(false);
  });

  it("повтор одного варианта не заменяет второй правильный ответ", () => {
    expect(isAnswerCorrect(multiple, ["q2-a", "q2-a"])).toBe(false);
  });

  it("не засчитывает пропуск вопроса без ключа правильных ответов", () => {
    expect(isAnswerCorrect(question("invalid", []), [])).toBe(false);
  });
});

describe("scoreAttempt", () => {
  const questions = [question("q1", ["q1-b"]), question("q2", ["q2-a"]), question("q3", ["q3-c"])];

  it("считает верные ответы и процент", () => {
    expect(scoreAttempt(questions, { "q1": ["q1-b"], "q2": ["q2-d"], "q3": ["q3-c"] })).toEqual({
      correctCount: 2,
      totalCount: 3,
      percent: 67,
    });
  });

  it("пустые ответы дают ноль", () => {
    expect(scoreAttempt(questions, {})).toEqual({
      correctCount: 0,
      totalCount: 3,
      percent: 0,
    });
  });

  it("не делит на ноль на пустом тесте", () => {
    expect(scoreAttempt([], {})).toEqual({ correctCount: 0, totalCount: 0, percent: 0 });
  });

  it("очищенный выбор при пропуске не приносит балл", () => {
    const answers = { "q1": ["q1-b"], "q2": ["q2-a"], "q3": ["q3-c"] };
    expect(scoreAttempt(questions, { ...answers, "q1": [], "outside-quiz": ["q1-b"] })).toEqual({
      correctCount: 2,
      totalCount: 3,
      percent: 67,
    });
  });
});
