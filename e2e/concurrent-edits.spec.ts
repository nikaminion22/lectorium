import { expect, test, type Page } from "@playwright/test";

const noteApi = "/api/v1/notes/topic-photosynthesis";
const favoritesApi = "/api/v1/favorites";
const transcriptApi = "/api/v1/transcripts/topic-photosynthesis";
const noteUrl = "/topics/topic-photosynthesis?tab=note";
const transcriptUrl = "/topics/topic-photosynthesis?tab=transcript";
const transcript = {
  fileName: "Проверка двух вкладок.wav",
  segments: [
    { id: "concurrent-one", sourceId: "local-upload", startMs: 0, endMs: 1_000, speaker: "Автор", text: "Исходный первый фрагмент.", lowConfidence: true },
    { id: "concurrent-two", sourceId: "local-upload", startMs: 1_000, endMs: 2_000, speaker: "Автор", text: "Исходный второй фрагмент." },
  ],
};

test.beforeEach(async ({ request }) => {
  // These requests use the parent's Playwright server and its isolated .e2e-data.
  expect((await request.put(noteApi, { data: { sections: { "sec-summary": ["Сохранённое введение."] } } })).ok()).toBeTruthy();
  expect((await request.put(favoritesApi, { data: { removedIds: [] } })).ok()).toBeTruthy();
  expect((await request.put(transcriptApi, { data: transcript })).ok()).toBeTruthy();
});

test("две вкладки конспекта: конфликт сохраняет ввод, неудачная загрузка тоже, явная загрузка восстанавливает новую версию", async ({ page, context, request }) => {
  const other = await context.newPage();
  await Promise.all([page.goto(noteUrl), other.goto(noteUrl)]);
  const light = page.locator("#svetovaya-faza");
  const dark = other.locator("#temnovaya-faza");
  await light.getByRole("button", { name: "Редактировать", exact: true }).click();
  await dark.getByRole("button", { name: "Редактировать", exact: true }).click();
  await light.getByRole("textbox").fill("Новая световая фаза из первой вкладки.");
  await dark.getByRole("textbox").fill("Мой черновик темновой фазы.");
  await light.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(light.getByText(/Сохранено в папке проекта/)).toBeVisible();
  const winner = await (await request.get(noteApi)).json();
  await dark.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(dark.getByRole("alert")).toContainText("Конспект изменён в другой вкладке");
  await expect(dark.getByRole("textbox")).toHaveValue("Мой черновик темновой фазы.");
  await expect(dark.getByRole("button", { name: "Сохранить", exact: true })).toBeDisabled();
  expect(await (await request.get(noteApi)).json()).toEqual(winner);

  let failReload = true;
  await other.route(`**${noteApi}`, async (route) => {
    if (route.request().method() === "GET" && failReload) await route.fulfill({ status: 500, json: { code: "read_failed" } });
    else await route.continue();
  });
  await other.getByRole("button", { name: "Загрузить сохранённую версию" }).click();
  const dialog = other.getByRole("dialog", { name: "Загрузить сохранённый конспект?" });
  await expect(dialog.getByRole("button", { name: "Оставить мой текст" })).toBeFocused();
  await dialog.getByRole("button", { name: "Отменить правку и загрузить" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Ваш текст остался в редакторе");
  await dialog.getByRole("button", { name: "Оставить мой текст" }).click();
  await expect(dark.getByRole("textbox")).toHaveValue("Мой черновик темновой фазы.");
  failReload = false;
  await other.getByRole("button", { name: "Загрузить сохранённую версию" }).click();
  await dialog.getByRole("button", { name: "Отменить правку и загрузить" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(other.locator("#svetovaya-faza").locator("p").first()).toHaveText("Новая световая фаза из первой вкладки.");
  await dark.getByRole("button", { name: "Редактировать", exact: true }).click();
  await dark.getByRole("textbox").fill("Повторно внесённая темновая фаза.");
  await dark.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(dark.getByText(/Сохранено в папке проекта/)).toBeVisible();
  await other.reload();
  await expect(dark.locator("p").first()).toHaveText("Повторно внесённая темновая фаза.");
  expect((await (await request.get(noteApi)).json()).sections).toMatchObject({
    "sec-summary": ["Сохранённое введение."], "sec-light": ["Новая световая фаза из первой вкладки."],
    "sec-dark": ["Повторно внесённая темновая фаза."],
  });
});

test("две вкладки избранного не возвращают чужую снятую отметку", async ({ page, context, request }) => {
  const other = await context.newPage();
  await Promise.all([page.goto("/favorites"), other.goto("/favorites")]);
  const secondAction = other.getByRole("button", { name: /Убрать «Лекция 3 — Фотосинтез.mp4»/ });
  await expect(secondAction).toBeEnabled();
  await page.getByRole("button", { name: /Убрать «Фотосинтез — конспект»/ }).click();
  await expect(page.getByText("Отметка сохранена.")).toBeVisible();
  const winner = await (await request.get(favoritesApi)).json();
  await secondAction.click();
  await expect(other.getByRole("main").getByRole("alert")).toContainText("Избранное изменено в другой вкладке");
  await expect(other.getByText("Не сохранено: убрать «Лекция 3 — Фотосинтез.mp4».")).toBeVisible();
  await expect(secondAction).toBeDisabled();
  expect(await (await request.get(favoritesApi)).json()).toEqual(winner);
  await other.getByRole("button", { name: "Загрузить сохранённую версию" }).click();
  const dialog = other.getByRole("dialog", { name: "Загрузить сохранённое избранное?" });
  await dialog.getByRole("button", { name: "Оставить моё изменение" }).click();
  await expect(other.getByText(/Не сохранено: убрать/)).toBeVisible();
  await other.getByRole("button", { name: "Загрузить сохранённую версию" }).click();
  await dialog.getByRole("button", { name: "Отменить изменение и загрузить" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(other.getByRole("button", { name: /Убрать «Фотосинтез — конспект»/ })).toHaveCount(0);
  await secondAction.click();
  await expect(other.getByText("Отметка сохранена.")).toBeVisible();
  expect((await (await request.get(favoritesApi)).json()).removedIds).toEqual(["fav-1", "fav-4"]);
  await other.reload();
  await other.getByRole("tab", { name: /Ранее отмеченные/ }).click();
  await expect(other.getByRole("button", { name: /Вернуть «Фотосинтез — конспект»/ })).toBeVisible();
  await expect(other.getByRole("button", { name: /Вернуть «Лекция 3 — Фотосинтез.mp4»/ })).toBeVisible();
});

test("две вкладки расшифровки сохраняют черновик при конфликте и остальные поля при восстановлении", async ({ page, context, request }) => {
  const other = await context.newPage();
  await Promise.all([page.goto(transcriptUrl), other.goto(transcriptUrl)]);
  await page.getByRole("button", { name: transcript.segments[0]!.text, exact: true }).click();
  await other.getByRole("button", { name: transcript.segments[1]!.text, exact: true }).click();
  await page.getByRole("textbox", { name: "Текст фрагмента 00:00" }).fill("Новый текст первой вкладки.");
  const draft = other.getByRole("textbox", { name: "Текст фрагмента 00:01" });
  await draft.fill("Несохранённый второй фрагмент.");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByText(/Расшифровка сохранена в папке проекта/)).toBeVisible();
  const winner = await (await request.get(transcriptApi)).json();
  await other.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(other.getByRole("main").getByRole("alert")).toContainText("Расшифровка изменена в другой вкладке");
  await expect(draft).toHaveValue("Несохранённый второй фрагмент.");
  await expect(other.getByRole("button", { name: "Сохранить", exact: true })).toBeDisabled();
  expect(await (await request.get(transcriptApi)).json()).toEqual(winner);
  await other.getByRole("button", { name: "Загрузить сохранённую версию" }).click();
  const dialog = other.getByRole("dialog", { name: "Загрузить сохранённую расшифровку?" });
  await dialog.getByRole("button", { name: "Оставить мой текст" }).click();
  await expect(draft).toHaveValue("Несохранённый второй фрагмент.");
  await other.getByRole("button", { name: "Загрузить сохранённую версию" }).click();
  await dialog.getByRole("button", { name: "Отменить правку и загрузить" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(other.getByRole("button", { name: "Новый текст первой вкладки.", exact: true })).toBeVisible();
  await other.getByRole("button", { name: transcript.segments[1]!.text, exact: true }).click();
  await draft.fill("Повторно внесённый второй фрагмент.");
  await other.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(other.getByText(/Расшифровка сохранена в папке проекта/)).toBeVisible();
  const saved = await (await request.get(transcriptApi)).json();
  expect(saved.fileName).toBe(transcript.fileName);
  expect(saved.segments).toEqual([
    { ...transcript.segments[0], text: "Новый текст первой вкладки." },
    { ...transcript.segments[1], text: "Повторно внесённый второй фрагмент." },
  ]);
  await other.reload();
  await expect(other.getByRole("button", { name: "Повторно внесённый второй фрагмент.", exact: true })).toBeVisible();
});

test("устаревший сброс не удаляет новую расшифровку, после явной загрузки сброс и новое сохранение работают", async ({ page, context, request }) => {
  const other = await context.newPage();
  await Promise.all([page.goto(transcriptUrl), other.goto(transcriptUrl)]);
  await expect(other.getByRole("button", { name: "Вернуть демо-запись" })).toBeEnabled();
  await page.getByRole("button", { name: transcript.segments[0]!.text, exact: true }).click();
  await page.getByRole("textbox", { name: "Текст фрагмента 00:00" }).fill("Эту новую запись нельзя удалить старой вкладкой.");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByText(/Расшифровка сохранена в папке проекта/)).toBeVisible();
  const winner = await (await request.get(transcriptApi)).json();
  await other.getByRole("button", { name: "Вернуть демо-запись" }).click();
  const reset = other.getByRole("dialog", { name: "Удалить сохранённую расшифровку?" });
  await reset.getByRole("button", { name: "Удалить расшифровку", exact: true }).click();
  await expect(reset).toHaveCount(0);
  await expect(other.getByRole("main").getByRole("alert")).toContainText("Расшифровка изменена в другой вкладке");
  expect(await (await request.get(transcriptApi)).json()).toEqual(winner);
  await other.getByRole("button", { name: "Загрузить сохранённую версию" }).click();
  await other.getByRole("dialog").getByRole("button", { name: "Отменить правку и загрузить" }).click();
  await expect(other.getByRole("dialog")).toHaveCount(0);
  await other.getByRole("button", { name: "Вернуть демо-запись" }).click();
  await reset.getByRole("button", { name: "Удалить расшифровку", exact: true }).click();
  await expect(other.getByText("Демо-запись восстановлена.")).toBeVisible();
  const deleted = await request.get(transcriptApi);
  expect(await deleted.json()).toBeNull();
  expect(deleted.headers()["x-updated-at"]).toBeTruthy();
  await other.getByRole("button", { name: /Начнём с пигментов/ }).click();
  await other.getByRole("textbox", { name: /^Текст фрагмента/ }).fill("Правка после сброса.");
  await other.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(other.getByText(/Расшифровка сохранена в папке проекта/)).toBeVisible();
  await other.reload();
  await expect(other.getByRole("button", { name: "Правка после сброса.", exact: true })).toBeVisible();
});

const lostAcknowledgmentCases = [
  {
    name: "конспект", api: noteApi, url: noteUrl, success: /Сохранено в папке проекта/,
    change: async (page: Page) => {
      const section = page.locator("#svetovaya-faza");
      await section.getByRole("button", { name: "Редактировать", exact: true }).click();
      await section.getByRole("textbox").fill("Правка с потерянным подтверждением.");
      await section.getByRole("button", { name: "Сохранить", exact: true }).click();
    },
  },
  {
    name: "избранное", api: favoritesApi, url: "/favorites", success: /Отметка сохранена\./,
    change: async (page: Page) => { await page.getByRole("button", { name: /Убрать «Фотосинтез — конспект»/ }).click(); },
  },
  {
    name: "расшифровка", api: transcriptApi, url: transcriptUrl, success: /Расшифровка сохранена в папке проекта/,
    change: async (page: Page) => {
      await page.getByRole("button", { name: transcript.segments[0]!.text, exact: true }).click();
      await page.getByRole("textbox", { name: "Текст фрагмента 00:00" }).fill("Правка с потерянным подтверждением.");
      await page.getByRole("button", { name: "Сохранить", exact: true }).click();
    },
  },
];

for (const scenario of lostAcknowledgmentCases) {
  test(`${scenario.name}: повтор после потерянного ответа подтверждает уже сохранённые данные`, async ({ page, request }) => {
    let writes = 0;
    await page.route(`**${scenario.api}`, async (route) => {
      if (route.request().method() === "PUT" && ++writes === 1) {
        // The server commits, but the browser never receives the success response.
        expect((await route.fetch()).ok()).toBeTruthy();
        await route.abort("failed");
      } else await route.continue();
    });
    await page.goto(scenario.url);
    await scenario.change(page);
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Не удалось сохранить");
    const committed = await (await request.get(scenario.api)).json();
    await page.getByRole("button", { name: "Повторить сохранение" }).click();
    await expect(page.getByText(scenario.success)).toBeVisible();
    expect(writes).toBe(2);
    expect(await (await request.get(scenario.api)).json()).toEqual(committed);
  });
}

test("сброс: повтор после потерянного подтверждения сохраняет ту же ревизию", async ({ page, request }) => {
  let deletes = 0;
  await page.route(`**${transcriptApi}`, async (route) => {
    if (route.request().method() === "DELETE" && ++deletes === 1) {
      expect((await route.fetch()).ok()).toBeTruthy();
      await route.abort("failed");
    } else await route.continue();
  });
  await page.goto(transcriptUrl);
  await page.getByRole("button", { name: "Вернуть демо-запись" }).click();
  const dialog = page.getByRole("dialog", { name: "Удалить сохранённую расшифровку?" });
  await dialog.getByRole("button", { name: "Удалить расшифровку", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("Не удалось удалить расшифровку");
  const before = await request.get(transcriptApi);
  expect(await before.json()).toBeNull();
  await dialog.getByRole("button", { name: "Повторить удаление" }).click();
  await expect(page.getByText("Демо-запись восстановлена.")).toBeVisible();
  expect(deletes).toBe(2);
  expect((await request.get(transcriptApi)).headers()["x-updated-at"]).toBe(before.headers()["x-updated-at"]);
});
