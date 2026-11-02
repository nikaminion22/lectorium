import { expect, test } from "@playwright/test";

const favoritesApi = "/api/v1/favorites";
const transcriptApi = "/api/v1/transcripts/topic-photosynthesis";
const savedTranscript = {
  fileName: "Моя лекция.wav",
  segments: [
    { id: "saved-one", sourceId: "local-upload", startMs: 0, endMs: 1_000, speaker: "Запись", text: "Первый сохранённый фрагмент." },
    { id: "saved-two", sourceId: "local-upload", startMs: 1_000, endMs: 2_000, speaker: "Запись", text: "Второй сохранённый фрагмент." },
  ],
};

test.describe("Избранное", () => {
  test.beforeEach(async ({ request }) => {
    expect((await request.put(favoritesApi, { data: { removedIds: [] } })).ok()).toBeTruthy();
  });

  test("снятая отметка уходит в «Ранее отмеченные» и переживает перезагрузку", async ({ page }) => {
    await page.goto("/favorites");

    const target = page.getByText("Фотосинтез — конспект");
    await expect(target).toBeVisible();

    await page.getByRole("button", { name: /Убрать «Фотосинтез — конспект»/ }).click();
    await expect(target).toHaveCount(0);

    await page.getByRole("tab", { name: /Ранее отмеченные/ }).click();
    await expect(page.getByText("Фотосинтез — конспект")).toBeVisible();

    await page.reload();

    await expect(page.getByText("Фотосинтез — конспект")).toHaveCount(0);
    await page.getByRole("tab", { name: /Ранее отмеченные/ }).click();
    await expect(page.getByText("Фотосинтез — конспект")).toBeVisible();
  });

  test("запись возвращается из «Ранее отмеченные» обратно в избранное", async ({ page }) => {
    await page.goto("/favorites");

    await page.getByRole("button", { name: /Убрать «Лекция 3 — Фотосинтез.mp4»/ }).click();
    await page.getByRole("tab", { name: /Ранее отмеченные/ }).click();

    await page.getByRole("button", { name: /Вернуть «Лекция 3 — Фотосинтез.mp4»/ }).click();
    await expect(page.getByText("Лекция 3 — Фотосинтез.mp4")).toHaveCount(0);

    await page.getByRole("tab", { name: /^Избранное/ }).click();
    await expect(page.getByText("Лекция 3 — Фотосинтез.mp4")).toBeVisible();

    await page.reload();
    await expect(page.getByText("Лекция 3 — Фотосинтез.mp4")).toBeVisible();
  });

  test("фильтр по категории сужает список", async ({ page }) => {
    await page.goto("/favorites");

    await page.getByRole("button", { name: "Вопросы" }).click();

    await expect(page.getByText(/Какова роль фермента рубиско/)).toBeVisible();
    await expect(page.getByText("Лекция 3 — Фотосинтез.mp4")).toHaveCount(0);
  });

  test("отложенная загрузка сохраняет все прежние снятые отметки", async ({ page, request }) => {
    const previous = ["fav-2", "fav-5", "fav-4"];
    expect((await request.put(favoritesApi, { data: { removedIds: previous } })).ok()).toBeTruthy();
    let releaseLoad!: () => void;
    const loadGate = new Promise<void>((resolve) => { releaseLoad = resolve; });
    let writes = 0;
    await page.route(`**${favoritesApi}`, async (route) => {
      if (route.request().method() === "GET") await loadGate;
      else writes += 1;
      await route.continue();
    });
    await page.goto("/favorites");
    try {
      await expect(page.getByText("Загружаем избранное…")).toBeVisible();
      await expect(page.getByRole("button", { name: /Убрать «/ })).toHaveCount(0);
      expect(writes).toBe(0);
    } finally {
      releaseLoad();
    }
    await page.getByRole("button", { name: /Убрать «Фотосинтез — конспект»/ }).click();
    await expect(page.getByText("Отметка сохранена.")).toBeVisible();
    expect((await (await request.get(favoritesApi)).json()).removedIds).toEqual([...previous, "fav-1"]);
    await page.reload();
    await expect(page.getByText("Загружаем избранное…")).toHaveCount(0);
    await page.getByRole("tab", { name: /Ранее отмеченные/ }).click();
    await expect(page.getByText("Раздел: Темновая фаза", { exact: true })).toBeVisible();
    await expect(page.getByText("Клеточное дыхание — конспект", { exact: true })).toBeVisible();
    await expect(page.getByText("Фотосинтез — конспект", { exact: true })).toBeVisible();
  });

  test("ошибка записи сохраняет отметки и повторяет то же изменение", async ({ page, request }) => {
    expect((await request.put(favoritesApi, { data: { removedIds: ["fav-2"] } })).ok()).toBeTruthy();
    let puts = 0;
    await page.route(`**${favoritesApi}`, async (route) => {
      if (route.request().method() === "PUT" && ++puts === 1) {
        await route.fulfill({ status: 500, json: { code: "write_failed" } });
        return;
      }
      await route.continue();
    });
    await page.goto("/favorites");
    await page.getByRole("button", { name: /Убрать «Фотосинтез — конспект»/ }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Не удалось сохранить отметку");
    await expect(page.getByText("Фотосинтез — конспект", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /Убрать «Лекция 3/ })).toBeDisabled();
    expect((await (await request.get(favoritesApi)).json()).removedIds).toEqual(["fav-2"]);
    await page.getByRole("button", { name: "Повторить сохранение" }).click();
    await expect(page.getByText("Отметка сохранена.")).toBeVisible();
    expect(puts).toBe(2);
    expect((await (await request.get(favoritesApi)).json()).removedIds).toEqual(["fav-2", "fav-1"]);
  });

  test("медленная запись не скрывает запись раньше успеха и блокирует вторую мутацию", async ({ page, request }) => {
    let releaseSave!: () => void;
    const saveGate = new Promise<void>((resolve) => { releaseSave = resolve; });
    let writes = 0;
    await page.route(`**${favoritesApi}`, async (route) => {
      if (route.request().method() === "PUT") { writes += 1; await saveGate; }
      await route.continue();
    });
    await page.goto("/favorites");
    await page.getByRole("button", { name: /Убрать «Фотосинтез — конспект»/ }).click();
    try {
      await expect(page.getByText("Сохраняем отметку…")).toBeVisible();
      await expect(page.getByText("Фотосинтез — конспект", { exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: /Убрать «Лекция 3/ })).toBeDisabled();
      expect((await (await request.get(favoritesApi)).json()).removedIds).toEqual([]);
      await expect.poll(() => writes).toBe(1);
    } finally {
      releaseSave();
    }
    await expect(page.getByText("Отметка сохранена.")).toBeVisible();
    expect(writes).toBe(1);
  });

  test("ошибка загрузки требует повтора перед изменением отметок", async ({ page }) => {
    let failRead = true;
    await page.route(`**${favoritesApi}`, async (route) => {
      if (route.request().method() === "GET" && failRead) {
        await route.abort("failed");
        return;
      }
      await route.continue();
    });
    await page.goto("/favorites");
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Не удалось загрузить избранное");
    await expect(page.getByRole("button", { name: /Убрать «/ })).toHaveCount(0);
    failRead = false;
    await page.getByRole("button", { name: "Повторить загрузку" }).click();
    await expect(page.getByRole("button", { name: /Убрать «Фотосинтез — конспект»/ })).toBeEnabled();
  });
});

test.describe("Помощник по сайту", () => {
  test("отвечает по материалам и показывает источник", async ({ page }) => {
    await page.goto("/notes");

    await page.getByRole("button", { name: "Что происходит в темновой фазе?" }).click();

    await expect(page.getByText(/цикл Кальвина/)).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Конспект «Фотосинтез» · Темновая фаза/ }),
    ).toBeVisible();
  });

  test("на вопрос про темновую фазу не подсовывает раздел «Темы»", async ({ page }) => {
    await page.goto("/notes");

    await page.getByRole("button", { name: "Что происходит в темновой фазе?" }).click();
    await expect(page.getByText(/цикл Кальвина/)).toBeVisible();

    // Раньше префикс «тем» ловил «темновой» и подсовывал ссылку на раздел «Темы».
    await expect(page.getByTestId("assistant-nav-link")).toHaveCount(0);
  });

  test("подсказывает, где загрузить лекцию", async ({ page }) => {
    await page.goto("/topics");

    await page.getByRole("button", { name: "Где загрузить лекцию?" }).click();

    const hint = page.getByTestId("assistant-nav-link").filter({ hasText: "Добавить источник" });
    await expect(hint).toBeVisible();
    await expect(hint).toContainText(/PDF/);
  });
});

test.describe("Транскрипция", () => {
  test.beforeEach(async ({ request }) => {
    // The configured test server stores these fixtures in .e2e-data only.
    expect((await request.delete(transcriptApi)).ok()).toBeTruthy();
  });

  test("экспорт отключён и объяснён", async ({ page }) => {
    await page.goto("/topics/topic-photosynthesis?tab=transcript");

    await expect(page.getByRole("button", { name: "Экспорт" })).toBeDisabled();
    await expect(page.getByText(/Экспорт будет добавлен на следующем этапе/)).toBeVisible();
  });

  test("поиск по расшифровке фильтрует сегменты", async ({ page }) => {
    await page.goto("/topics/topic-photosynthesis?tab=transcript");

    await page.getByPlaceholder("Поиск по транскрипции").fill("рубиско");
    await expect(page.getByText(/Ничего не найдено/)).toBeVisible();

    await page.getByPlaceholder("Поиск по транскрипции").fill("хлорофилл");
    await expect(page.getByText(/зелёный пигмент/)).toBeVisible();
  });

  test("ждёт загрузки перед редактированием или распознаванием", async ({ page, request }) => {
    expect((await request.put(transcriptApi, { data: savedTranscript })).ok()).toBeTruthy();
    let releaseLoad!: () => void;
    const loadGate = new Promise<void>((resolve) => { releaseLoad = resolve; });
    let writes = 0;
    await page.route(`**${transcriptApi}`, async (route) => {
      if (route.request().method() === "GET") await loadGate;
      else writes += 1;
      await route.continue();
    });
    await page.goto("/topics/topic-photosynthesis?tab=transcript");
    try {
      await expect(page.getByText("Загружаем сохранённую расшифровку…")).toBeVisible();
      await expect(page.getByRole("button", { name: "Транскрибировать файл" })).toBeDisabled();
      await expect(page.getByRole("button", { name: savedTranscript.segments[0]!.text, exact: true })).toHaveCount(0);
      expect(writes).toBe(0);
    } finally {
      releaseLoad();
    }
    await page.getByRole("button", { name: savedTranscript.segments[0]!.text, exact: true }).click();
    await page.getByRole("textbox", { name: "Текст фрагмента 00:00" }).fill("Новая правка первого фрагмента.");
    await page.getByRole("button", { name: "Сохранить", exact: true }).click();
    await expect(page.getByText(/Расшифровка сохранена в папке проекта/)).toBeVisible();
    const stored = await (await request.get(transcriptApi)).json();
    expect(stored.segments[1]).toEqual(savedTranscript.segments[1]);
    await page.reload();
    await expect(page.getByRole("button", { name: "Новая правка первого фрагмента.", exact: true })).toBeVisible();
  });

  test("ошибка записи не закрывает редактор и повтор сохраняет последний ввод", async ({ page, request }) => {
    expect((await request.put(transcriptApi, { data: savedTranscript })).ok()).toBeTruthy();
    let puts = 0;
    await page.route(`**${transcriptApi}`, async (route) => {
      if (route.request().method() === "PUT" && ++puts === 1) {
        await route.fulfill({ status: 500, json: { code: "write_failed" } });
        return;
      }
      await route.continue();
    });
    await page.goto("/topics/topic-photosynthesis?tab=transcript");
    await page.getByRole("button", { name: savedTranscript.segments[0]!.text, exact: true }).click();
    const editor = page.getByRole("textbox", { name: "Текст фрагмента 00:00" });
    await editor.fill("Моя правка расшифровки.");
    await page.getByRole("button", { name: "Сохранить", exact: true }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Не удалось сохранить расшифровку");
    await expect(editor).toHaveValue("Моя правка расшифровки.");
    await expect(page.getByRole("button", { name: savedTranscript.segments[1]!.text, exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Вернуть демо-запись" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Транскрибировать файл" })).toBeDisabled();
    expect((await (await request.get(transcriptApi)).json()).segments).toEqual(savedTranscript.segments);
    await editor.fill("Уточнённая правка расшифровки.");
    await page.getByRole("button", { name: "Повторить сохранение" }).click();
    await expect(page.getByText(/Расшифровка сохранена в папке проекта/)).toBeVisible();
    expect(puts).toBe(2);
    await page.getByRole("button", { name: savedTranscript.segments[1]!.text, exact: true }).click();
    await page.getByRole("textbox", { name: "Текст фрагмента 00:01" }).fill("Последующая правка второго фрагмента.");
    await page.getByRole("button", { name: "Сохранить", exact: true }).click();
    await expect(page.getByText(/Расшифровка сохранена в папке проекта/)).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: "Уточнённая правка расшифровки.", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Последующая правка второго фрагмента.", exact: true })).toBeVisible();
  });

  test("ошибка чтения требует повтора; сохранённый пустой список не заменяется демо", async ({ page, request }) => {
    expect((await request.put(transcriptApi, { data: { fileName: "Пустая расшифровка", segments: [] } })).ok()).toBeTruthy();
    let failRead = true;
    await page.route(`**${transcriptApi}`, async (route) => {
      if (route.request().method() === "GET" && failRead) {
        await route.fulfill({ status: 500, json: { code: "read_failed" } });
        return;
      }
      await route.continue();
    });
    await page.goto("/topics/topic-photosynthesis?tab=transcript");
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Не удалось загрузить расшифровку");
    await expect(page.getByRole("button", { name: "Транскрибировать файл" })).toBeDisabled();
    failRead = false;
    await page.getByRole("button", { name: "Повторить загрузку" }).click();
    await expect(page.getByText("Пустая расшифровка", { exact: true })).toBeVisible();
    await expect(page.getByText(/Расшифровки пока нет/)).toBeVisible();
    await expect(page.getByRole("button", { name: /Начнём с пигментов/ })).toHaveCount(0);
  });

  test("другая тема не получает демо-расшифровку фотосинтеза", async ({ page }) => {
    await page.route("**/api/v1/transcripts/topic-respiration", (route) => route.fulfill({ json: null }));
    await page.goto("/topics/topic-respiration?tab=transcript");
    await expect(page.getByText(/Расшифровки пока нет/)).toBeVisible();
    await expect(page.getByRole("button", { name: /Начнём с пигментов/ })).toHaveCount(0);
    await expect(page.getByText("Лекция 3 — Фотосинтез.mp4", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Вернуть демо-запись" })).toHaveCount(0);
  });

  test("удаление требует подтверждения, а отмена и ошибка сохраняют текст", async ({ page, request }) => {
    expect((await request.put(transcriptApi, { data: savedTranscript })).ok()).toBeTruthy();
    let deletes = 0;
    await page.route(`**${transcriptApi}`, async (route) => {
      if (route.request().method() === "DELETE" && ++deletes === 1) {
        await route.fulfill({ status: 500, json: { code: "delete_failed" } });
        return;
      }
      await route.continue();
    });
    await page.goto("/topics/topic-photosynthesis?tab=transcript");
    const reset = page.getByRole("button", { name: "Вернуть демо-запись" });
    await reset.click();
    const dialog = page.getByRole("dialog", { name: "Удалить сохранённую расшифровку?" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Отмена" })).toBeFocused();
    expect(deletes).toBe(0);
    await dialog.getByRole("button", { name: "Отмена" }).click();
    await expect(reset).toBeFocused();
    expect(deletes).toBe(0);
    expect((await (await request.get(transcriptApi)).json()).segments).toEqual(savedTranscript.segments);
    await reset.click();
    await dialog.getByRole("button", { name: "Удалить расшифровку", exact: true }).click();
    await expect(dialog.getByRole("alert")).toContainText("Не удалось удалить расшифровку");
    expect((await (await request.get(transcriptApi)).json()).segments).toEqual(savedTranscript.segments);
    await dialog.getByRole("button", { name: "Повторить удаление" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText("Демо-запись восстановлена.")).toBeVisible();
    expect(deletes).toBe(2);
    expect(await (await request.get(transcriptApi)).json()).toBeNull();
    await page.reload();
    await expect(page.getByRole("button", { name: /Начнём с пигментов/ })).toBeVisible();
  });

  test("таймкоды не обещают воспроизведение и окно распознавания управляется клавиатурой", async ({ page }) => {
    await page.goto("/topics/topic-photosynthesis?tab=transcript");
    await expect(page.getByText(/воспроизведение записи пока недоступно/)).toBeVisible();
    await expect(page.getByRole("link", { name: /^\d{2}:\d{2}$/ })).toHaveCount(0);
    const trigger = page.getByRole("button", { name: "Транскрибировать файл" });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Транскрибировать запись" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Закрыть", exact: true })).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(dialog.getByRole("button", { name: "Выбрать запись" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(dialog.getByRole("button", { name: "Закрыть", exact: true })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test("распознанный результат переживает ошибку записи и повтор без нового распознавания", async ({ page, request }) => {
    expect((await request.put(transcriptApi, { data: savedTranscript })).ok()).toBeTruthy();
    // Stub only browser recognition. Saving still goes through the real local API.
    await page.addInitScript(() => {
      class FakeWorker {
        onmessage: ((event: { data: unknown }) => void) | null = null;
        postMessage() {
          queueMicrotask(() => this.onmessage?.({ data: {
            type: "done",
            segments: [{ startMs: 0, endMs: 1_000, text: "Новый распознанный текст." }],
          } }));
        }
        terminate() {}
      }
      class FakeAudioContext {
        async decodeAudioData() {
          return { numberOfChannels: 1, getChannelData: () => new Float32Array(16) };
        }
        async close() {}
      }
      Object.defineProperty(window, "Worker", { value: FakeWorker });
      Object.defineProperty(window, "AudioContext", { value: FakeAudioContext });
    });
    let puts = 0;
    let releaseSave!: () => void;
    const saveGate = new Promise<void>((resolve) => { releaseSave = resolve; });
    await page.route(`**${transcriptApi}`, async (route) => {
      if (route.request().method() === "PUT" && ++puts === 1) {
        await saveGate;
        await route.fulfill({ status: 500, json: { code: "write_failed" } });
        return;
      }
      await route.continue();
    });
    await page.goto("/topics/topic-photosynthesis?tab=transcript");
    await page.getByRole("button", { name: "Транскрибировать файл" }).click();
    const dialog = page.getByRole("dialog", { name: "Транскрибировать запись" });
    await dialog.locator('input[type="file"]').setInputFiles({ name: "Запись.wav", mimeType: "audio/wav", buffer: Buffer.from("test-audio") });
    try {
      await expect(dialog.getByText("Сохраняем распознанный текст…")).toBeVisible();
      await expect(dialog.getByRole("button", { name: "Закрыть", exact: true })).toBeDisabled();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeVisible();
      expect((await (await request.get(transcriptApi)).json()).segments).toEqual(savedTranscript.segments);
    } finally {
      releaseSave();
    }
    await expect(dialog.getByRole("alert")).toContainText("Не удалось сохранить распознанный текст");
    await expect(dialog.getByText("Новый распознанный текст.", { exact: true })).toBeVisible();
    await dialog.getByRole("button", { name: "Закрыть", exact: true }).click();
    await expect(page.getByText(/Распознанный текст ещё не сохранён/)).toBeVisible();
    await page.getByRole("button", { name: "Транскрибировать файл" }).click();
    await expect(dialog.getByText("Новый распознанный текст.", { exact: true })).toBeVisible();
    await dialog.getByRole("button", { name: "Повторить сохранение" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Новый распознанный текст.", exact: true })).toBeVisible();
    expect(puts).toBe(2);
    await page.reload();
    await expect(page.getByRole("button", { name: "Новый распознанный текст.", exact: true })).toBeVisible();
  });
});
