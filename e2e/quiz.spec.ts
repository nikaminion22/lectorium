import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import type { Quiz } from "../packages/contracts/src";
import { QUESTION_BANK } from "../packages/demo-content/src/seed";

const attemptsUrl = "/api/v1/attempts/topic-photosynthesis";
const topicUrl = "/topics/topic-photosynthesis?tab=test";
const recoveryStorageKey = "lektoriy:quiz-recovery:v1:topic-photosynthesis";

interface Draft {
  attemptId: string;
  startedAt: string;
  quiz: Quiz;
  answers: Record<string, string[]>;
  index: number;
  elapsedSeconds: number;
  feedbackQuestionId?: string;
}

interface Stored {
  updatedAt: string;
  active: Draft | null;
  history: { attemptId?: string; quizId: string; correctCount: number; elapsedSeconds: number }[];
}

function draft(options: { count?: number; immediate?: boolean; unlimited?: boolean } = {}): Draft {
  return {
    attemptId: crypto.randomUUID(),
    startedAt: new Date().toISOString(),
    answers: {},
    index: 0,
    elapsedSeconds: 0,
    quiz: {
      id: "quiz-regression",
      topicId: "topic-photosynthesis",
      workspaceId: "ws-anna",
      version: 1,
      seed: "regression",
      questions: structuredClone([
        QUESTION_BANK.find((question) => question.kind === "single")!,
        QUESTION_BANK.find((question) => question.kind === "multiple")!,
      ].slice(0, options.count ?? 2)),
      settings: {
        subtopics: ["Световая фаза", "Темновая фаза", "Ключевые термины"],
        questionCount: 10,
        difficulty: "medium",
        timeLimitMinutes: options.unlimited ? 0 : 20,
        showAnswerImmediately: options.immediate ?? false,
        shuffleQuestions: false,
        shuffleOptions: false,
        newVariantEachRun: false,
      },
    },
  };
}

async function storeDraft(request: APIRequestContext, active: Draft) {
  expect((await request.put(attemptsUrl, { data: { active } })).ok()).toBeTruthy();
}

async function readStored(request: APIRequestContext): Promise<Stored> {
  const response = await request.get(attemptsUrl);
  expect(response.ok()).toBeTruthy();
  return response.json() as Promise<Stored>;
}

async function expectDraftSaved(page: Page) {
  await expect(page.getByText("Ответы сохранены.", { exact: true })).toBeVisible();
}

async function expectResultSaved(page: Page) {
  await expect(page.getByText("Результат сохранён в истории.", { exact: true })).toBeVisible();
}

async function createQuiz(page: Page) {
  await page.goto("/topics/topic-photosynthesis?tab=test");
  await expect(page.getByRole("button", { name: /Настроить и создать/ })).toBeEnabled();
  await page.getByRole("button", { name: /Настроить и создать/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Создать тест", exact: true }).click();
  await expect(page.getByText(/Вопрос 1 из 15/)).toBeVisible();
  await expectDraftSaved(page);
}

async function answerCurrent(page: Page) {
  await page.locator('input[type="radio"], input[type="checkbox"]').first().check();
  await expectDraftSaved(page);
  const finish = page.getByRole("button", { name: "Завершить тест" });
  if (await finish.isVisible().catch(() => false)) {
    await finish.click();
    await expectResultSaved(page);
    return true;
  }
  await page.getByRole("button", { name: "Ответить", exact: true }).click();
  await expectDraftSaved(page);
  return false;
}

test.describe("Тест", () => {
  // Попытки сохраняются на диск, поэтому незавершённый тест из прошлого сценария
  // восстановился бы и подменил стартовый экран. Каждый тест начинает с чистого листа.
  test.beforeEach(async ({ request }) => {
    expect((await request.put(attemptsUrl, { data: { active: null } })).ok()).toBeTruthy();
  });

  test("незавершённая попытка продолжается после перезагрузки", async ({ page }) => {
    await createQuiz(page);

    const firstQuestion = await page.locator("h2").first().innerText();
    await answerCurrent(page);
    await expect(page.getByText(/Вопрос 2 из 15/)).toBeVisible();

    const secondQuestion = await page.locator("h2").first().innerText();
    expect(secondQuestion).not.toBe(firstQuestion);

    await page.reload();

    await expect(page.getByText(/Вопрос 2 из 15/)).toBeVisible();
    await expect(page.locator("h2").first()).toHaveText(secondQuestion);
    await expect(page.getByText(/Отвечено 1 из 15/)).toBeVisible();
  });

  test("пройденный тест даёт результат и попадает в историю", async ({ page }) => {
    await createQuiz(page);

    for (let i = 0; i < 15; i += 1) {
      const finished = await answerCurrent(page);
      if (finished) break;
    }

    await expect(page.getByRole("heading", { name: "Результат теста" })).toBeVisible();
    await expect(page.getByText(/правильных ответов/)).toBeVisible();

    const score = await page.locator("p", { hasText: /^\d+ \/ 15$/ }).first().innerText();
    const correct = Number(score.split("/")[0]!.trim());

    await page.goto("/topics/topic-photosynthesis?tab=test");

    await expect(page.getByRole("heading", { name: "Прошлые попытки" })).toBeVisible();
    await expect(page.getByText(new RegExp(`${correct}\\s*/\\s*15`)).first()).toBeVisible();
  });

  test("настройки теста отражаются в варианте", async ({ page, request }) => {
    await page.goto("/topics/topic-photosynthesis?tab=test");
    await expect(page.getByRole("button", { name: /Настроить и создать/ })).toBeEnabled();
    await page.getByRole("button", { name: /Настроить и создать/ }).click();

    const dialog = page.getByRole("dialog");
    for (const level of ["Базовая", "Средняя", "Высокая"]) {
      await expect(dialog.getByRole("button", { name: level, exact: true })).toBeDisabled();
    }
    await expect(dialog.getByText("Демо-банк не разделён по сложности.", { exact: false })).toBeVisible();
    await dialog.getByRole("button", { name: "10", exact: true }).click();
    await dialog.getByRole("checkbox", { name: "Показывать ответ сразу", exact: true }).check();
    await dialog.getByRole("button", { name: "Создать тест", exact: true }).click();

    await expect(page.getByText(/Вопрос 1 из 10/)).toBeVisible();
    await expectDraftSaved(page);
    expect((await readStored(request)).active?.quiz.settings.showAnswerImmediately).toBe(true);
    await page.locator('input[type="radio"], input[type="checkbox"]').first().check();
    await page.getByRole("button", { name: "Ответить", exact: true }).click();
    await expect(page.getByRole("status", { name: "Ответ на вопрос" })).toBeVisible();
    await expectDraftSaved(page);
  });

  test("без выбранных подтем тест создать нельзя", async ({ page }) => {
    await page.goto("/topics/topic-photosynthesis?tab=test");
    await expect(page.getByRole("button", { name: /Настроить и создать/ })).toBeEnabled();
    await page.getByRole("button", { name: /Настроить и создать/ }).click();

    const dialog = page.getByRole("dialog");
    for (const subtopic of ["Световая фаза", "Темновая фаза", "Ключевые термины"]) {
      await dialog.getByRole("checkbox", { name: subtopic }).uncheck();
    }

    await expect(dialog.getByRole("button", { name: "Создать тест", exact: true })).toBeDisabled();
  });

  test("выбор до отправки, время начала и идентификатор переживают перезагрузку", async ({ page, request }) => {
    await createQuiz(page);
    const initial = (await readStored(request)).active!;
    const question = initial.quiz.questions[0]!;
    const option = question.options[0]!;
    await page.getByLabel(option.text, { exact: true }).check();
    await expectDraftSaved(page);

    const selected = (await readStored(request)).active!;
    expect(selected.answers[question.id]).toEqual([option.id]);
    expect(selected.index).toBe(0);
    expect(selected.attemptId).toBe(initial.attemptId);
    expect(selected.startedAt).toBe(initial.startedAt);
    expect(Number.isFinite(Date.parse(selected.startedAt))).toBeTruthy();

    await page.reload();
    await expect(page.getByText("Вопрос 1 из 15", { exact: true })).toBeVisible();
    await expect(page.getByLabel(option.text, { exact: true })).toBeChecked();
    await page.getByRole("button", { name: "Ответить", exact: true }).click();
    await expect(page.getByText("Вопрос 2 из 15", { exact: true })).toBeVisible();
    await expectDraftSaved(page);
    const advanced = (await readStored(request)).active!;
    expect(advanced.attemptId).toBe(initial.attemptId);
    expect(advanced.startedAt).toBe(initial.startedAt);
  });

  test("пропуск очищает верный выбор даже на последнем вопросе", async ({ page, request }) => {
    const active = draft({ count: 1 });
    await storeDraft(request, active);
    await page.goto(topicUrl);
    const question = active.quiz.questions[0]!;
    const correct = question.options.find((option) => option.isCorrect)!;
    await page.getByLabel(correct.text, { exact: true }).check();
    await expectDraftSaved(page);
    await page.getByRole("button", { name: "Пропустить", exact: true }).click();
    await expectResultSaved(page);
    await expect(page.getByText("0 / 1", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: question.text, exact: true }).click();
    await expect(page.getByText("Пропущено", { exact: true })).toBeVisible();
    const stored = await readStored(request);
    expect(stored.active).toBeNull();
    expect(stored.history.find((record) => record.attemptId === active.attemptId)?.correctCount).toBe(0);
  });

  test("немедленный разбор фиксирует ответ и восстанавливается после reload", async ({ page, request }) => {
    const active = draft({ immediate: true });
    await storeDraft(request, active);
    await page.goto(topicUrl);
    const single = active.quiz.questions[0]!;
    const wrong = single.options.find((option) => !option.isCorrect)!;
    await page.getByLabel(wrong.text, { exact: true }).check();
    await page.getByRole("button", { name: "Ответить", exact: true }).click();
    const feedback = page.getByRole("status", { name: "Ответ на вопрос" });
    await expect(feedback).toContainText("Неверно");
    await expect(feedback).toContainText(single.explanation);
    await expect(page.getByText("Вопрос 1 из 2", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Пропустить", exact: true })).toBeDisabled();
    await expect(page.getByLabel(wrong.text, { exact: true })).toBeDisabled();
    await expectDraftSaved(page);
    expect((await readStored(request)).active?.feedbackQuestionId).toBe(single.id);

    await page.reload();
    await expect(feedback).toContainText("Неверно");
    await expect(page.getByLabel(wrong.text, { exact: true })).toBeDisabled();
    await page.getByRole("button", { name: "Следующий вопрос", exact: true }).click();
    await expect(page.getByText("Вопрос 2 из 2", { exact: true })).toBeVisible();
    const multiple = active.quiz.questions[1]!;
    for (const option of multiple.options.filter((option) => option.isCorrect)) {
      await page.getByLabel(option.text, { exact: true }).check();
    }
    await page.getByRole("button", { name: "Ответить", exact: true }).click();
    await expect(feedback.getByText("Верно", { exact: true })).toBeVisible();
    await expect(feedback).toContainText(multiple.explanation);
    await expect(page.getByRole("heading", { name: "Результат теста" })).toHaveCount(0);
    await page.getByRole("button", { name: "Завершить тест", exact: true }).click();
    await expectResultSaved(page);
    await expect(page.getByText("1 / 2", { exact: true })).toBeVisible();
  });

  test("таймер завершает попытку ровно один раз и учитывает время до reload", async ({ page, request }) => {
    const now = new Date();
    await page.clock.install({ time: now });
    const active = draft({ count: 1 });
    active.startedAt = new Date(now.getTime() - 1180_000).toISOString();
    active.elapsedSeconds = 0;
    await storeDraft(request, active);
    let completions = 0;
    page.on("request", (request) => {
      if (request.url().endsWith(attemptsUrl) && request.method() === "POST") completions += 1;
    });
    await page.goto(topicUrl);
    await expect(page.getByText("Вопрос 1 из 1", { exact: true })).toBeVisible();
    await page.clock.fastForward(25_000);
    await expect(page.getByText("Время вышло. Тест завершён автоматически.", { exact: true })).toBeVisible();
    await expectResultSaved(page);
    await page.clock.fastForward(60_000);
    expect(completions).toBe(1);
    const records = (await readStored(request)).history.filter((record) => record.attemptId === active.attemptId);
    expect(records).toHaveLength(1);
    expect(records[0]?.elapsedSeconds).toBe(1200);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Прошлые попытки", exact: true })).toBeVisible();
    expect(completions).toBe(1);
  });

  test("попытка без лимита не завершается автоматически", async ({ page, request }) => {
    await page.clock.install();
    await storeDraft(request, draft({ unlimited: true }));
    await page.goto(topicUrl);
    await expect(page.getByText("Вопрос 1 из 2", { exact: true })).toBeVisible();
    await page.clock.fastForward(2 * 60 * 60 * 1000);
    await expect(page.getByText("Вопрос 1 из 2", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Результат теста" })).toHaveCount(0);
    expect((await readStored(request)).active).not.toBeNull();
  });

  test("черновики и завершение отправляются последовательно при медленном сохранении", async ({ page, request }) => {
    const active = draft({ count: 1 });
    active.quiz.questions = [structuredClone(QUESTION_BANK.find((question) => question.kind === "multiple")!)];
    await storeDraft(request, active);
    await page.goto(topicUrl);
    await expectDraftSaved(page);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const writes: string[] = [];
    await page.route(`**${attemptsUrl}`, async (route) => {
      const method = route.request().method();
      if (method === "GET") return route.continue();
      writes.push(method);
      if (writes.length === 1) await gate;
      const response = await route.fetch();
      await route.fulfill({ response });
    });
    try {
      const question = active.quiz.questions[0]!;
      for (const option of question.options.filter((option) => option.isCorrect)) {
        await page.getByLabel(option.text, { exact: true }).check();
      }
      await expect.poll(() => writes.length).toBe(1);
      await page.getByRole("button", { name: "Завершить тест", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Результат теста" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Пройти ещё раз", exact: true })).toBeDisabled();
      expect(writes).toEqual(["PUT"]);
    } finally {
      release();
    }
    await expectResultSaved(page);
    expect(writes).toEqual(["PUT", "PUT", "POST"]);
    expect((await readStored(request)).active).toBeNull();
    await expect(page.getByText("1 / 1", { exact: true })).toBeVisible();
  });

  test("ошибка сохранения видна, выбор остаётся и повтор записывает последний черновик", async ({ page, request }) => {
    const active = draft();
    await storeDraft(request, active);
    await page.goto(topicUrl);
    await expectDraftSaved(page);
    let puts = 0;
    await page.route(`**${attemptsUrl}`, async (route) => {
      if (route.request().method() === "PUT" && ++puts === 1) {
        return route.fulfill({ status: 500, json: { code: "write_failed", message: "Диск недоступен." } });
      }
      await route.continue();
    });
    const [first, second] = active.quiz.questions[0]!.options;
    await page.getByLabel(first!.text, { exact: true }).check();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Диск недоступен.");
    await expect(page.getByText("Ответы сохранены.", { exact: true })).toHaveCount(0);
    await page.getByLabel(second!.text, { exact: true }).check();
    await expect(page.getByLabel(second!.text, { exact: true })).toBeChecked();
    expect(puts).toBe(1);
    await page.getByRole("button", { name: "Повторить сохранение", exact: true }).click();
    await expectDraftSaved(page);
    expect(puts).toBe(3); // Retry the attempted snapshot first, then its newer draft.
    await page.reload();
    await expect(page.getByLabel(second!.text, { exact: true })).toBeChecked();
  });

  test("повтор после потери подтверждения результата не дублирует историю", async ({ page, request }) => {
    const active = draft({ count: 1 });
    await storeDraft(request, active);
    await page.goto(topicUrl);
    await expectDraftSaved(page);
    const submittedIds: string[] = [];
    await page.route(`**${attemptsUrl}`, async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      submittedIds.push(route.request().postDataJSON().attemptId);
      if (submittedIds.length === 1) {
        const response = await route.fetch();
        expect(response.ok()).toBeTruthy();
        return route.fulfill({ status: 503, json: { code: "lost_confirmation", message: "Подтверждение не получено." } });
      }
      await route.continue();
    });
    await page.getByRole("button", { name: "Пропустить", exact: true }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Не удалось сохранить результат.");
    await expect(page.getByText("Результат сохранён в истории.", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Пройти ещё раз", exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Создать новый вариант", exact: true })).toBeDisabled();
    await page.getByRole("button", { name: "Повторить сохранение", exact: true }).click();
    await expectResultSaved(page);
    expect(submittedIds).toEqual([active.attemptId, active.attemptId]);
    expect((await readStored(request)).history.filter((record) => record.attemptId === active.attemptId)).toHaveLength(1);
  });

  test("ошибка записи и выбранный ответ сохраняются при переключении вкладок темы", async ({ page, request }) => {
    const active = draft();
    await storeDraft(request, active);
    await page.goto(topicUrl);
    await expectDraftSaved(page);
    let failSave = true;
    await page.route(`**${attemptsUrl}`, async (route) => {
      if (route.request().method() === "PUT" && failSave) {
        return route.fulfill({ status: 500, json: { code: "write_failed", message: "Запись недоступна." } });
      }
      await route.continue();
    });
    const chosen = active.quiz.questions[0]!.options[0]!;
    await page.getByLabel(chosen.text, { exact: true }).check();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Не удалось сохранить ответы.");
    await page.getByRole("tab", { name: "Конспект", exact: true }).click();
    await expect(page.getByRole("tab", { name: "Конспект", exact: true })).toHaveAttribute("aria-selected", "true");
    await page.getByRole("tab", { name: "Тест", exact: true }).click();
    await expect(page.getByRole("tab", { name: "Тест", exact: true })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByLabel(chosen.text, { exact: true })).toBeChecked();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("ещё не записаны");
    await expect(page.getByText("Ответы сохранены.", { exact: true })).toHaveCount(0);
    failSave = false;
    await page.getByRole("button", { name: "Повторить сохранение", exact: true }).click();
    await expectDraftSaved(page);
    await page.reload();
    await expect(page.getByLabel(chosen.text, { exact: true })).toBeChecked();
  });

  test("повтор прохождения использует тот же вариант и новый attemptId", async ({ page, request }) => {
    const active = draft({ count: 1 });
    active.startedAt = new Date(Date.now() - 60_000).toISOString();
    await storeDraft(request, active);
    await page.goto(topicUrl);
    await page.getByRole("button", { name: "Пропустить", exact: true }).click();
    await expectResultSaved(page);
    await page.getByRole("button", { name: "Пройти ещё раз", exact: true }).click();
    await expectDraftSaved(page);
    const restarted = (await readStored(request)).active!;
    expect(restarted.quiz).toEqual(active.quiz);
    expect(restarted.attemptId).not.toBe(active.attemptId);
    expect(restarted.startedAt).not.toBe(active.startedAt);
    expect(restarted.elapsedSeconds).toBe(0);
    expect(restarted.answers).toEqual({});
    await page.getByRole("button", { name: "Пропустить", exact: true }).click();
    await expectResultSaved(page);
    const history = (await readStored(request)).history;
    expect(history.filter((record) => record.attemptId === active.attemptId)).toHaveLength(1);
    expect(history.filter((record) => record.attemptId === restarted.attemptId)).toHaveLength(1);
  });

  test("повтор с новым вариантом сохраняет настройки, новый seed и порядок после reload", async ({ page, request }) => {
    const active = draft({ count: 1, unlimited: true });
    active.quiz.settings.newVariantEachRun = true;
    active.quiz.settings.shuffleQuestions = true;
    active.quiz.settings.shuffleOptions = true;
    await storeDraft(request, active);
    await page.goto(topicUrl);
    await expectDraftSaved(page);
    await page.getByRole("button", { name: "Пропустить", exact: true }).click();
    await expectResultSaved(page);
    await page.getByRole("button", { name: "Пройти ещё раз", exact: true }).click();
    await expect(page.getByText("Вопрос 1 из 10", { exact: true })).toBeVisible();
    await expectDraftSaved(page);
    const restarted = (await readStored(request)).active!;
    expect(restarted.attemptId).not.toBe(active.attemptId);
    expect(restarted.quiz.seed).not.toBe(active.quiz.seed);
    expect(restarted.quiz.id).not.toBe(active.quiz.id);
    expect(restarted.quiz.settings).toEqual(active.quiz.settings);
    expect(restarted.answers).toEqual({});
    await page.reload();
    await expectDraftSaved(page);
    expect((await readStored(request)).active!.quiz).toEqual(restarted.quiz);
  });

  test("несохранённый ответ переживает переход в конспект и hard reload", async ({ page, request }) => {
    const active = draft({ unlimited: true });
    await storeDraft(request, active);
    let failSave = true;
    page.on("dialog", (dialog) => dialog.accept());
    await page.route(`**${attemptsUrl}`, async (route) => {
      if (route.request().method() === "PUT" && failSave) return route.fulfill({ status: 500, json: { message: "Запись недоступна." } });
      await route.continue();
    });
    await page.goto(topicUrl);
    await expectDraftSaved(page);
    const chosen = active.quiz.questions[0]!.options[0]!;
    await page.getByLabel(chosen.text, { exact: true }).check();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Запись недоступна.");
    await expect(page.getByText("Временный черновик сохранён в этой вкладке браузера.", { exact: true })).toBeVisible();
    expect(await page.evaluate((key) => JSON.parse(sessionStorage.getItem(key)!).active.answers, recoveryStorageKey))
      .toEqual({ [active.quiz.questions[0]!.id]: [chosen.id] });
    await page.getByRole("tab", { name: "Конспект", exact: true }).click();
    await expect(page.getByRole("tab", { name: "Конспект", exact: true })).toHaveAttribute("aria-selected", "true");
    await page.reload();
    await page.getByRole("tab", { name: "Тест", exact: true }).click();
    await expect(page.getByLabel(chosen.text, { exact: true })).toBeChecked();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("ещё не записаны.");
    failSave = false;
    await page.getByRole("button", { name: "Повторить сохранение", exact: true }).click();
    await expectDraftSaved(page);
    expect(await page.evaluate((key) => sessionStorage.getItem(key), recoveryStorageKey)).toBeNull();
    await page.reload();
    await expect(page.getByLabel(chosen.text, { exact: true })).toBeChecked();
  });

  test("две вкладки не затирают ответы: конфликт переживает reload и разрешается явно", async ({ page, context, request }) => {
    const active = draft({ unlimited: true });
    await storeDraft(request, active);
    const second = await context.newPage();
    second.on("dialog", (dialog) => dialog.accept());
    await Promise.all([page.goto(topicUrl), second.goto(topicUrl)]);
    await Promise.all([expectDraftSaved(page), expectDraftSaved(second)]);
    const question = active.quiz.questions[0]!;
    const firstChoice = question.options[0]!;
    const localChoice = question.options[1]!;
    await page.getByLabel(firstChoice.text, { exact: true }).check();
    await expectDraftSaved(page);
    await page.getByRole("button", { name: "Ответить", exact: true }).click();
    await expectDraftSaved(page);
    const serverWinner = await readStored(request);
    await second.getByLabel(localChoice.text, { exact: true }).check();
    await expect(second.getByRole("main").getByRole("alert")).toContainText("Конфликт сохранения попытки");
    await expect(second.getByLabel(localChoice.text, { exact: true })).toBeChecked();
    await expect(second.getByRole("button", { name: "Повторить сохранение", exact: true })).toHaveCount(0);
    expect(await readStored(request)).toEqual(serverWinner);
    await second.reload();
    await expect(second.getByRole("main").getByRole("alert")).toContainText("Конфликт сохранения попытки");
    await expect(second.getByLabel(localChoice.text, { exact: true })).toBeChecked();
    const downloaded = second.waitForEvent("download");
    await second.getByRole("button", { name: "Скачать локальные ответы", exact: true }).click();
    const download = await downloaded;
    expect(download.suggestedFilename()).toBe("lektoriy-quiz-topic-photosynthesis.json");
    const stream = await download.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
    expect(JSON.parse(Buffer.concat(chunks).toString("utf8")).active.answers[question.id]).toEqual([localChoice.id]);
    await second.getByRole("button", { name: "Загрузить актуальное состояние", exact: true }).click();
    await second.getByRole("dialog").getByRole("button", { name: "Оставить локальные ответы", exact: true }).click();
    await expect(second.getByLabel(localChoice.text, { exact: true })).toBeChecked();
    await second.getByRole("button", { name: "Загрузить актуальное состояние", exact: true }).click();
    await second.getByRole("dialog").getByRole("button", { name: "Отказаться от локальных и загрузить", exact: true }).click();
    await expect(second.getByRole("dialog")).toHaveCount(0);
    await expect(second.getByText("Вопрос 2 из 2", { exact: true })).toBeVisible();
    await expect(second.getByRole("main").getByRole("alert")).toHaveCount(0);
    expect(await second.evaluate((key) => sessionStorage.getItem(key), recoveryStorageKey)).toBeNull();
    expect(await readStored(request)).toEqual(serverWinner);
    // This tab now owns the freshly loaded revision and can continue normally.
    await second.locator('input[type="checkbox"]').first().check();
    await expectDraftSaved(second);
    expect((await readStored(request)).active!.answers[question.id]).toEqual([firstChoice.id]);
    await second.close();
  });

  test("ошибка загрузки при разрешении конфликта не удаляет локальный ответ", async ({ page, request }) => {
    const active = draft({ unlimited: true });
    await storeDraft(request, active);
    await page.goto(topicUrl);
    await expectDraftSaved(page);
    await storeDraft(request, { ...active, index: 1 });
    const chosen = active.quiz.questions[0]!.options[0]!;
    await page.getByLabel(chosen.text, { exact: true }).check();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Конфликт сохранения попытки");
    await page.route(`**${attemptsUrl}`, async (route) => {
      if (route.request().method() === "GET") return route.fulfill({ status: 500, json: { message: "Сервер недоступен." } });
      await route.continue();
    });
    await page.getByRole("button", { name: "Загрузить актуальное состояние", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Отказаться от локальных и загрузить", exact: true }).click();
    await expect(page.getByRole("dialog").getByRole("status")).toContainText("Локальные ответы оставлены.");
    await page.getByRole("dialog").getByRole("button", { name: "Оставить локальные ответы", exact: true }).click();
    await expect(page.getByLabel(chosen.text, { exact: true })).toBeChecked();
    expect(await page.evaluate((key) => JSON.parse(sessionStorage.getItem(key)!).active.answers, recoveryStorageKey))
      .toEqual({ [active.quiz.questions[0]!.id]: [chosen.id] });
  });

  test("при недоступном sessionStorage предупреждение остаётся после ухода из теста", async ({ page, request }) => {
    await page.addInitScript(() => {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function(key, value) {
        if (key.startsWith("lektoriy:quiz-recovery:")) throw new DOMException("Storage disabled", "QuotaExceededError");
        return original.call(this, key, value);
      };
    });
    const active = draft({ unlimited: true });
    await storeDraft(request, active);
    await page.route(`**${attemptsUrl}`, async (route) => {
      if (route.request().method() === "PUT") return route.fulfill({ status: 500, json: { message: "Нет записи." } });
      await route.continue();
    });
    await page.goto(topicUrl);
    await expectDraftSaved(page);
    await page.getByLabel(active.quiz.questions[0]!.options[0]!.text, { exact: true }).check();
    await expect(page.getByText(/Временное хранилище браузера недоступно/)).toBeVisible();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Нет записи.");
    await page.getByRole("tab", { name: "Конспект", exact: true }).click();
    await expect(page.getByRole("tab", { name: "Конспект", exact: true })).toHaveAttribute("aria-selected", "true");
    const warning = page.waitForEvent("dialog").then(async (dialog) => {
      expect(dialog.type()).toBe("beforeunload");
      await dialog.dismiss();
    });
    await page.evaluate(() => { window.setTimeout(() => window.location.reload(), 0); });
    await warning;
    await page.getByRole("tab", { name: "Тест", exact: true }).click();
    await expect(page.getByLabel(active.quiz.questions[0]!.options[0]!.text, { exact: true })).toBeChecked();
    await page.unroute(`**${attemptsUrl}`);
    await page.getByRole("button", { name: "Повторить сохранение", exact: true }).click();
    await expectDraftSaved(page);
  });

  test("потерянное подтверждение PUT восстанавливается после reload без ложного конфликта", async ({ page, request }) => {
    const active = draft({ unlimited: true });
    await storeDraft(request, active);
    page.on("dialog", (dialog) => dialog.accept());
    let first = true;
    await page.route(`**${attemptsUrl}`, async (route) => {
      if (route.request().method() === "PUT" && first) {
        first = false;
        expect((await route.fetch()).ok()).toBeTruthy();
        return route.fulfill({ status: 503, json: { message: "Подтверждение потеряно." } });
      }
      await route.continue();
    });
    await page.goto(topicUrl);
    await expectDraftSaved(page);
    const [firstChoice, secondChoice] = active.quiz.questions[0]!.options;
    await page.getByLabel(firstChoice!.text, { exact: true }).check();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Подтверждение потеряно.");
    await page.reload();
    await expectDraftSaved(page);
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
    await expect(page.getByLabel(firstChoice!.text, { exact: true })).toBeChecked();
    await page.getByLabel(secondChoice!.text, { exact: true }).check();
    await expectDraftSaved(page);
    expect((await readStored(request)).active!.answers[active.quiz.questions[0]!.id]).toEqual([secondChoice!.id]);
  });

  test("несохранённый результат восстанавливается после reload без двойного завершения", async ({ page, request }) => {
    const active = draft({ count: 1, unlimited: true });
    await storeDraft(request, active);
    page.on("dialog", (dialog) => dialog.accept());
    let failCompletion = true;
    await page.route(`**${attemptsUrl}`, async (route) => {
      if (route.request().method() === "POST" && failCompletion) return route.fulfill({ status: 500, json: { message: "Результат пока не записан." } });
      await route.continue();
    });
    await page.goto(topicUrl);
    await expectDraftSaved(page);
    await page.getByRole("button", { name: "Пропустить", exact: true }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Результат пока не записан.");
    await page.getByRole("tab", { name: "Конспект", exact: true }).click();
    await expect(page.getByRole("tab", { name: "Конспект", exact: true })).toHaveAttribute("aria-selected", "true");
    await page.reload();
    await page.getByRole("tab", { name: "Тест", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Результат теста", exact: true })).toBeVisible();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("ещё не записаны.");
    failCompletion = false;
    await page.getByRole("button", { name: "Повторить сохранение", exact: true }).click();
    await expectResultSaved(page);
    expect((await readStored(request)).history.filter((record) => record.attemptId === active.attemptId)).toHaveLength(1);
    expect(await page.evaluate((key) => sessionStorage.getItem(key), recoveryStorageKey)).toBeNull();
  });

  test("задержанный GET блокирует создание до загрузки сохранённой попытки", async ({ page }) => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    let writes = 0;
    await page.route(`**${attemptsUrl}`, async (route) => {
      if (route.request().method() === "GET") {
        await gate;
      } else {
        writes += 1;
      }
      await route.continue();
    });
    try {
      await page.goto(topicUrl);
      await expect(page.getByText("Загружаем сохранённую попытку…", { exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: /Настроить и создать/ })).toBeDisabled();
      await page.getByRole("button", { name: "Создать тест", exact: true }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      expect(writes).toBe(0);
    } finally {
      release();
    }
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Создать тест", exact: true }).click();
    await expect(page.getByText("Вопрос 1 из 15", { exact: true })).toBeVisible();
    await expectDraftSaved(page);
    expect(writes).toBe(1);
  });

  test("ошибка GET не выдаёт пустую историю и позволяет повторить загрузку", async ({ page }) => {
    let failLoad = true;
    await page.route(`**${attemptsUrl}`, async (route) => {
      if (route.request().method() === "GET" && failLoad) {
        return route.fulfill({ status: 500, json: { code: "read_failed", message: "История недоступна." } });
      }
      await route.continue();
    });
    await page.goto(topicUrl);
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Не удалось загрузить попытку.");
    await expect(page.getByRole("button", { name: /Настроить и создать/ })).toBeDisabled();
    failLoad = false;
    await page.getByRole("button", { name: "Повторить загрузку", exact: true }).click();
    await expect(page.getByRole("button", { name: /Настроить и создать/ })).toBeEnabled();
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  });

  test("успешный HTTP без подтверждённого состояния не считается сохранением", async ({ page, request }) => {
    const active = draft();
    await storeDraft(request, active);
    await page.goto(topicUrl);
    await expectDraftSaved(page);
    await page.route(`**${attemptsUrl}`, async (route) => {
      if (route.request().method() === "PUT") return route.fulfill({ status: 200, json: {} });
      await route.continue();
    });
    await page.getByLabel(active.quiz.questions[0]!.options[0]!.text, { exact: true }).check();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Сервер не подтвердил сохранённое состояние теста.");
    await expect(page.getByText("Ответы сохранены.", { exact: true })).toHaveCount(0);
    await page.unroute(`**${attemptsUrl}`);
    await page.getByRole("button", { name: "Повторить сохранение", exact: true }).click();
    await expectDraftSaved(page);
  });

  test("тема без банка не предлагает вопросы по фотосинтезу", async ({ page }) => {
    await page.goto("/topics/topic-respiration?tab=test");
    await expect(page.getByRole("heading", { name: "Тест пока недоступен", exact: true })).toBeVisible();
    await expect(page.getByText("Сначала нужны материалы и вопросы именно по этой теме.", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Создать тест", exact: true })).toBeDisabled();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText(/Вопрос 1 из/)).toHaveCount(0);
  });

  test("пустой сохранённый вариант показывает объяснение без NaN и деления на ноль", async ({ page }) => {
    const active = draft();
    active.quiz.questions = [];
    await page.route(`**${attemptsUrl}`, async (route) => {
      if (route.request().method() === "GET") return route.fulfill({ json: { active, history: [], updatedAt: "" } });
      await route.continue();
    });
    await page.goto(topicUrl);
    await expect(page.getByText("Сохранённый вариант не содержит доступных вопросов. Можно создать новый тест.", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /Настроить и создать/ })).toBeEnabled();
    await expect(page.getByText(/NaN|Вопрос 1 из 0/)).toHaveCount(0);
  });
});
