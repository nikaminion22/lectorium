import { expect, test } from "@playwright/test";

const noteApi = "/api/v1/notes/topic-photosynthesis";

test.describe("Конспект", () => {
  test.beforeEach(async ({ request }) => {
    // Playwright uses the isolated .e2e-data store, never the working data directory.
    expect((await request.put(noteApi, { data: { sections: {} } })).ok()).toBeTruthy();
  });

  test("правка раздела переживает перезагрузку", async ({ page }) => {
    await page.goto("/topics/topic-photosynthesis?tab=note");

    const section = page.locator("#svetovaya-faza");
    const paragraph = section.locator("p").first();
    const original = (await paragraph.innerText()).trim();

    await section.getByRole("button", { name: "Сократить" }).click();
    await expect(section.getByText(/Предпросмотр сокращения без ИИ/)).toBeVisible();
    await section.getByRole("button", { name: "Сохранить", exact: true }).click();

    await expect(section.getByText(/Сохранено в папке проекта/)).toBeVisible();
    const shortened = (await paragraph.innerText()).trim();
    expect(shortened.length).toBeLessThan(original.length);

    await page.reload();

    await expect(page.locator("#svetovaya-faza").locator("p").first()).toHaveText(shortened);
  });

  test("остальные разделы правка не задевает", async ({ page }) => {
    await page.goto("/topics/topic-photosynthesis?tab=note");

    await expect(page.locator("#kratko").locator("p").first()).toContainText(
      "Фотосинтез — процесс",
    );
  });

  test("ссылка-цитата ведёт к источнику", async ({ page }) => {
    await page.goto("/topics/topic-photosynthesis?tab=note");

    const citation = page.getByRole("link", { name: /Глава 5 · стр\. 86/ }).first();
    await expect(citation).toBeVisible();
    await expect(citation).toHaveAttribute("href", "?tab=sources#source-src-chapter-5");
    await citation.click();
    await expect(page).toHaveURL(/\?tab=sources#source-src-chapter-5$/);
    await expect(page.getByRole("tab", { name: "Источники", exact: true })).toHaveAttribute("aria-selected", "true");
    const source = page.locator("#source-src-chapter-5");
    await expect(source).toBeVisible();
    await expect(source.getByRole("button", { name: /Удалить источник/ })).toBeDisabled();
    await expect(page.getByText(/Удаление источников пока недоступно/)).toBeVisible();
    await page.reload();
    await expect(source).toBeVisible();
  });

  test("оглавление содержит все разделы", async ({ page }) => {
    await page.goto("/topics/topic-photosynthesis?tab=note");

    for (const heading of [
      "Кратко",
      "Световая фаза",
      "Темновая фаза",
      "Ключевые термины",
      "Самопроверка",
    ]) {
      await expect(page.getByRole("heading", { name: heading, level: 2 })).toBeVisible();
    }
  });

  test("ждёт отложенную загрузку и сохраняет остальные правки", async ({ page, request }) => {
    const previous = {
      "sec-summary": ["Сохранённое введение."],
      "sec-dark": ["Моя правка темновой фазы."],
    };
    expect((await request.put(noteApi, { data: { sections: previous } })).ok()).toBeTruthy();
    let releaseLoad!: () => void;
    const loadGate = new Promise<void>((resolve) => { releaseLoad = resolve; });
    let writes = 0;
    await page.route(`**${noteApi}`, async (route) => {
      if (route.request().method() === "GET") await loadGate;
      else writes += 1;
      await route.continue();
    });
    await page.goto("/topics/topic-photosynthesis?tab=note");
    try {
      await expect(page.getByText("Загружаем сохранённые правки…")).toBeVisible();
      for (const button of await page.getByRole("button", { name: /^(Редактировать|Сократить)$/ }).all()) {
        await expect(button).toBeDisabled();
      }
      expect(writes).toBe(0);
    } finally {
      releaseLoad();
    }
    await expect(page.locator("#temnovaya-faza")).toContainText(previous["sec-dark"][0]!);
    const light = page.locator("#svetovaya-faza");
    await light.getByRole("button", { name: "Редактировать", exact: true }).click();
    await light.getByRole("textbox").fill("Новая правка световой фазы.");
    await light.getByRole("button", { name: "Сохранить", exact: true }).click();
    await expect(light.getByText(/Сохранено в папке проекта/)).toBeVisible();
    const stored = await (await request.get(noteApi)).json();
    expect(stored.sections).toMatchObject({ ...previous, "sec-light": ["Новая правка световой фазы."] });
    await page.reload();
    await expect(light.locator("p").first()).toHaveText("Новая правка световой фазы.");
    await expect(page.locator("#temnovaya-faza")).toContainText(previous["sec-dark"][0]!);
  });

  for (const failure of ["http", "network"] as const) {
    test(`ошибка записи ${failure} сохраняет ввод и позволяет повторить`, async ({ page, request }) => {
      let puts = 0;
      await page.route(`**${noteApi}`, async (route) => {
        if (route.request().method() === "PUT" && ++puts === 1) {
          if (failure === "network") await route.abort("failed");
          else await route.fulfill({ status: 500, json: { code: "write_failed", message: "Ошибка записи" } });
          return;
        }
        await route.continue();
      });
      await page.goto("/topics/topic-photosynthesis?tab=note");
      const light = page.locator("#svetovaya-faza");
      await light.getByRole("button", { name: "Редактировать", exact: true }).click();
      await light.getByRole("textbox").fill("Мой несохранённый текст.");
      await light.getByRole("button", { name: "Сохранить", exact: true }).click();
      await expect(light.getByRole("alert")).toContainText("Не удалось сохранить правку");
      await expect(light.getByRole("textbox")).toHaveValue("Мой несохранённый текст.");
      await expect(light.getByText(/Сохранено в папке проекта/)).toHaveCount(0);
      await expect(page.locator("#temnovaya-faza").getByRole("button", { name: "Редактировать", exact: true })).toBeDisabled();
      expect((await (await request.get(noteApi)).json()).sections).toEqual({});
      await light.getByRole("textbox").fill("Мой текст, уточнённый перед повтором.");
      await light.getByRole("button", { name: "Повторить сохранение" }).click();
      await expect(light.getByText(/Сохранено в папке проекта/)).toBeVisible();
      expect(puts).toBe(2);
      await page.reload();
      await expect(light.locator("p").first()).toHaveText("Мой текст, уточнённый перед повтором.");
    });
  }

  test("не показывает успех и не разрешает вторую мутацию до ответа сервера", async ({ page, request }) => {
    let releaseSave!: () => void;
    const saveGate = new Promise<void>((resolve) => { releaseSave = resolve; });
    let writes = 0;
    await page.route(`**${noteApi}`, async (route) => {
      if (route.request().method() === "PUT") { writes += 1; await saveGate; }
      await route.continue();
    });
    await page.goto("/topics/topic-photosynthesis?tab=note");
    const light = page.locator("#svetovaya-faza");
    await light.getByRole("button", { name: "Редактировать", exact: true }).click();
    await light.getByRole("textbox").fill("Правка с медленной записью.");
    await light.getByRole("button", { name: "Сохранить", exact: true }).click();
    try {
      await expect(light.getByText("Сохраняем правку…")).toBeVisible();
      await expect(light.getByRole("textbox")).toBeDisabled();
      await expect(light.getByRole("button", { name: "Сохраняем…" })).toBeDisabled();
      await expect(light.getByRole("button", { name: "Отмена" })).toBeDisabled();
      await expect(page.locator("#temnovaya-faza").getByRole("button", { name: "Сократить", exact: true })).toBeDisabled();
      await expect(light.getByText(/Сохранено в папке проекта/)).toHaveCount(0);
      expect((await (await request.get(noteApi)).json()).sections).toEqual({});
      await expect.poll(() => writes).toBe(1);
    } finally {
      releaseSave();
    }
    await expect(light.getByText(/Сохранено в папке проекта/)).toBeVisible();
    expect(writes).toBe(1);
    const dark = page.locator("#temnovaya-faza");
    await dark.getByRole("button", { name: "Редактировать", exact: true }).click();
    await dark.getByRole("textbox").fill("Следующая правка другого раздела.");
    await dark.getByRole("button", { name: "Сохранить", exact: true }).click();
    await expect(dark.getByText(/Сохранено в папке проекта/)).toBeVisible();
    expect((await (await request.get(noteApi)).json()).sections).toMatchObject({
      "sec-light": ["Правка с медленной записью."],
      "sec-dark": ["Следующая правка другого раздела."],
    });
  });

  test("сокращение использует текущий текст и требует сохранения предпросмотра", async ({ page, request }) => {
    const custom = "Моё собственное объяснение. Его дополнительная часть.\n\nВторой абзац автора. Важная деталь.";
    expect((await request.put(noteApi, { data: { sections: { "sec-light": custom.split("\n\n") } } })).ok()).toBeTruthy();
    await page.goto("/topics/topic-photosynthesis?tab=note");
    const light = page.locator("#svetovaya-faza");
    await light.getByRole("button", { name: "Сократить", exact: true }).click();
    await expect(light.getByRole("textbox")).toHaveValue("Моё собственное объяснение.\n\nВторой абзац автора.");
    expect((await (await request.get(noteApi)).json()).sections["sec-light"]).toEqual(custom.split("\n\n"));
    await light.getByRole("button", { name: "Отмена" }).click();
    await expect(light.locator("p").first()).toHaveText(custom.split("\n\n")[0]!);
    await expect(light.getByRole("button", { name: "Подробнее", exact: true })).toBeDisabled();
    await expect(page.getByText(/Автоматическое дополнение пока недоступно/)).toBeVisible();
  });

  test("ошибка чтения не разрешает затереть сохранённый конспект", async ({ page }) => {
    let failRead = true;
    let writes = 0;
    await page.route(`**${noteApi}`, async (route) => {
      if (route.request().method() === "GET" && failRead) {
        await route.fulfill({ status: 500, json: { code: "read_failed" } });
        return;
      }
      if (route.request().method() === "PUT") writes += 1;
      await route.continue();
    });
    await page.goto("/topics/topic-photosynthesis?tab=note");
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Не удалось загрузить правки");
    await expect(page.locator("#svetovaya-faza").getByRole("button", { name: "Редактировать", exact: true })).toBeDisabled();
    expect(writes).toBe(0);
    failRead = false;
    await page.getByRole("button", { name: "Повторить загрузку" }).click();
    await expect(page.locator("#svetovaya-faza").getByRole("button", { name: "Редактировать", exact: true })).toBeEnabled();
  });
});
