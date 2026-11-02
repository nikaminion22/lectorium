import type { Question } from "@zachetka/contracts";

/**
 * Проверка ответа. Живёт в доменном пакете, а не в компоненте: подсчёт баллов
 * должен считаться одинаково и на клиенте, и позже на сервере.
 *
 * Для вопроса с несколькими правильными вариантами засчитывается только
 * полное совпадение множеств — частичный выбор ответом не считается.
 */
export function isAnswerCorrect(question: Question, selected: readonly string[]): boolean {
  const correct = question.options.filter((option) => option.isCorrect).map((option) => option.id);
  if (correct.length === 0 || correct.length !== selected.length) return false;
  return correct.every((id) => selected.includes(id));
}

export interface AttemptScore {
  correctCount: number;
  totalCount: number;
  percent: number;
}

export function scoreAttempt(
  questions: readonly Question[],
  answers: Readonly<Record<string, string[]>>,
): AttemptScore {
  const correctCount = questions.filter((question) =>
    isAnswerCorrect(question, answers[question.id] ?? []),
  ).length;

  return {
    correctCount,
    totalCount: questions.length,
    percent: questions.length === 0 ? 0 : Math.round((correctCount / questions.length) * 100),
  };
}
