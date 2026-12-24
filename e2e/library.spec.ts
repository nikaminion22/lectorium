import { expect, test } from "@playwright/test";

test.describe("Библиотека", () => {
  test("лекции сгруппированы по предметам", async ({ page }) => {
    await page.goto("/library");

    await expect(page.getByRole("heading", { name: "Биология", level: 2 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Экономика", level: 2 })).toBeVisible();
    await expect(
      page.getByText("Аналитика больших данных в экономике. Лекция 7"),
    ).toBeVisible();
    await expect(page.getByText(/Микроорганизмы\. Лекция 2/)).toBeVisible();
  });

  test("скрытая папка создаётся и переживает перезагрузку", async ({ page }) => {
    await page.goto("/library");

    await page.getByRole("button", { name: /Создать папку/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Название").fill("Коллоквиум по генетике");
    await dialog.getByLabel("Отметить папку как скрытую").check();
    await expect(dialog.getByText(/публикация и защита доступа не реализованы/)).toBeVisible();
    await dialog.getByRole("button", { name: "Создать", exact: true }).click();

    const card = page.locator("div", { hasText: "Коллоквиум по генетике" }).last();
    await expect(card).toBeVisible();

    await page.reload();

    await expect(page.getByText("Коллоквиум по генетике")).toBeVisible();
    await expect(page.getByText("Коллоквиум по генетике").locator("xpath=../..")).toContainText(
      "Скрытая (демо)",
    );
  });

  test("поиск по общей библиотеке фильтрует список", async ({ page }) => {
    await page.goto("/library");

    await page.getByLabel("Поиск по общей библиотеке").fill("эконометрика");

    await expect(page.getByText("Эконометрика: панельные данные")).toBeVisible();
    await expect(page.getByText(/Микроорганизмы\. Лекция 2/)).toHaveCount(0);
  });

  test("вкладка «Мои материалы» показывает личные загрузки", async ({ page }) => {
    await page.goto("/library");

    await page.getByRole("tab", { name: "Мои материалы" }).click();

    await expect(page.getByRole("columnheader", { name: "Статус" })).toBeVisible();
    await expect(
      page.getByRole("cell", { name: "Лекция 4 - Дыхание.mp4", exact: true }),
    ).toBeVisible();
  });

  test("недоступные сохранение и массовые действия отключены с объяснением", async ({ page }) => {
    await page.goto("/library");
    const saveButtons = page.getByRole("button", { name: "К себе", exact: true });
    await expect(saveButtons.first()).toBeVisible();
    expect(await saveButtons.count()).toBeGreaterThan(0);
    for (const button of await saveButtons.all()) await expect(button).toBeDisabled();
    await expect(page.getByText(/Сохранение «К себе» пока недоступно/)).toBeVisible();

    await page.getByRole("tab", { name: "Мои материалы" }).click();
    await page.getByRole("checkbox", { name: /^Выбрать / }).first().check();
    for (const name of ["Объединить в тему", "Переместить", "Удалить"]) {
      await expect(page.getByRole("button", { name, exact: true })).toBeDisabled();
    }
    await expect(page.getByText(/Объединение, перемещение и удаление материалов пока недоступны/)).toBeVisible();
    await page.getByLabel("Поиск материалов").fill("нет такого материала");
    await expect(page.getByText("Ничего не найдено. Измените запрос или фильтр.")).toBeVisible();
  });

  test("вкладки переключаются стрелками/Home/End и имеют один Tab-стоп", async ({ page }) => {
    await page.goto("/library");
    const shared = page.getByRole("tab", { name: "Общая библиотека", exact: true });
    const mine = page.getByRole("tab", { name: "Мои материалы", exact: true });
    await expect(shared).toHaveAttribute("tabindex", "0");
    await expect(mine).toHaveAttribute("tabindex", "-1");
    await shared.focus();
    await page.keyboard.press("ArrowRight");
    await expect(mine).toBeFocused();
    await expect(mine).toHaveAttribute("aria-selected", "true");
    await expect(shared).toHaveAttribute("tabindex", "-1");
    await expect(page.getByRole("tabpanel", { name: "Мои материалы", exact: true })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Статус", exact: true })).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("tabpanel", { name: "Мои материалы", exact: true })).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(mine).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(shared).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(mine).toBeFocused();
    await page.keyboard.press("Home");
    await expect(shared).toBeFocused();
    await expect(page.getByRole("tabpanel", { name: "Общая библиотека", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Биология", level: 2 })).toBeVisible();
    await page.keyboard.press("End");
    await expect(mine).toBeFocused();
    await expect(mine).toHaveAttribute("tabindex", "0");
    await expect(mine).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tabpanel")).toHaveCount(1);
  });

  test("выбор файла, ссылки и текста не имитирует импорт", async ({ page }) => {
    const writes: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/v1/") && request.method() !== "GET") writes.push(request.url());
    });
    await page.goto("/library");
    await page.getByRole("button", { name: "Добавить источник", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Добавить источник" });
    await expect(dialog.getByText(/Импорт файлов, ссылок и текста пока недоступен/)).toBeVisible();
    await dialog.locator('input[type="file"]').setInputFiles({
      name: "проверка-импорта.txt", mimeType: "text/plain", buffer: Buffer.from("Учебный материал"),
    });
    await expect(dialog.getByText("Выбран на устройстве - не загружен")).toBeVisible();
    await expect(dialog.getByRole("progressbar")).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: "Добавить 1 файл", exact: true })).toBeDisabled();

    await dialog.getByRole("button", { name: "Ссылка", exact: true }).click();
    await dialog.getByLabel("Ссылка на лекцию").fill("https://example.com/lecture");
    await expect(dialog.getByRole("button", { name: "Добавить", exact: true })).toBeDisabled();
    await dialog.getByRole("button", { name: "Текст", exact: true }).click();
    await dialog.getByLabel("Текст лекции").fill("Фотосинтез преобразует энергию света.");
    await expect(dialog.getByRole("button", { name: "Добавить", exact: true })).toBeDisabled();
    await dialog.getByRole("button", { name: "Файлы", exact: true }).click();
    await dialog.getByRole("button", { name: "Убрать проверка-импорта.txt" }).click();
    await expect(dialog.getByText("проверка-импорта.txt")).toHaveCount(0);
    await dialog.getByRole("button", { name: "Отмена", exact: true }).click();
    await page.reload();
    await expect(page.getByText("проверка-импорта.txt")).toHaveCount(0);
    expect(writes).toEqual([]);
  });

  for (const name of ["Добавить источник", "Создать папку", "Новый предмет"]) {
    test(`диалог «${name}» удерживает фокус и возвращает его после закрытия`, async ({ page }) => {
      await page.goto("/library");
      const initiator = page.getByRole("button", { name, exact: true });
      const previousOverflow = await page.evaluate(() => document.body.style.overflow);
      await initiator.click();
      const dialog = page.getByRole("dialog", { name, exact: true });
      await expect(dialog).toBeVisible();
      await expect(dialog).toHaveAttribute("aria-modal", "true");
      expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
      expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");

      const first = dialog.getByRole("button", { name: "Закрыть", exact: true });
      const last = dialog.getByRole("button", { name: "Отмена", exact: true });
      await first.focus();
      await page.keyboard.press("Shift+Tab");
      await expect(last).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(first).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      await expect(initiator).toBeFocused();
      expect(await page.evaluate(() => document.body.style.overflow)).toBe(previousOverflow);

      await initiator.click();
      await page.mouse.click(2, 2);
      await expect(dialog).toHaveCount(0);
      await expect(initiator).toBeFocused();
    });
  }

  test("папка не появляется до записи, ошибка сохраняет ввод и допускает повтор", async ({ page }) => {
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    let posts = 0;
    await page.route("**/api/v1/library/folders", async (route) => {
      if (route.request().method() !== "POST" || ++posts > 1) return route.continue();
      await pending;
      await route.fulfill({ status: 503, json: { code: "storage_error", message: "Ошибка записи" } });
    });
    await page.goto("/library");
    await page.getByRole("button", { name: "Создать папку", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Создать папку", exact: true });
    const title = "Папка после повторной записи";
    await dialog.getByLabel("Название").fill(title);
    await dialog.getByRole("button", { name: "Создать", exact: true }).click();
    try {
      await expect(dialog.getByRole("button", { name: "Закрыть", exact: true })).toBeDisabled();
      await expect(dialog.getByRole("button", { name: "Отмена", exact: true })).toBeDisabled();
      await expect(dialog.getByLabel("Название")).toBeDisabled();
      await page.keyboard.press("Tab");
      expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
      await page.keyboard.press("Shift+Tab");
      expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
      await page.keyboard.press("Escape");
      await page.mouse.click(2, 2);
      await expect(dialog).toBeVisible();
      await expect(page.getByText(title, { exact: true })).toHaveCount(0);
    } finally {
      release();
    }
    await expect(dialog.getByRole("alert")).toContainText("Не удалось сохранить папку");
    await expect(dialog.getByLabel("Название")).toHaveValue(title);
    await dialog.getByRole("button", { name: "Повторить сохранение" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText(title, { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText(title, { exact: true })).toHaveCount(1);
    expect(posts).toBe(2);
  });

  test("ошибка чтения папок требует повтора до создания", async ({ page }) => {
    let fail = true;
    await page.route("**/api/v1/library/folders", async (route) => {
      if (fail && route.request().method() === "GET") return route.fulfill({ status: 503, json: {} });
      return route.continue();
    });
    await page.goto("/library");
    await expect(page.getByText("Не удалось загрузить сохранённые папки.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Создать папку", exact: true })).toBeDisabled();
    fail = false;
    await page.getByRole("button", { name: "Повторить загрузку папок" }).click();
    await expect(page.getByRole("button", { name: "Создать папку", exact: true })).toBeEnabled();
  });

  test("потерянный ответ создания папки восстанавливается повтором без дубля", async ({ page, request }) => {
    let posts = 0;
    let folderId = "";
    await page.route("**/api/v1/library/folders", async (route) => {
      if (route.request().method() !== "POST" || ++posts > 1) return route.continue();
      folderId = (route.request().postDataJSON() as { id: string }).id;
      const committed = await route.fetch();
      expect(committed.status()).toBe(201);
      await route.abort("failed");
    });
    await page.goto("/library");
    await page.getByRole("button", { name: "Создать папку", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Создать папку", exact: true });
    const title = "Папка с потерянным подтверждением";
    await dialog.getByLabel("Название").fill(title);
    await dialog.getByRole("button", { name: "Создать", exact: true }).click();
    await expect(dialog.getByRole("alert")).toContainText("Не удалось сохранить папку");
    await expect(dialog.getByLabel("Название")).toHaveValue(title);
    const before = await (await request.get("/api/v1/library/folders")).json();
    expect(before.folders.filter((folder: { id: string }) => folder.id === folderId)).toHaveLength(1);
    await dialog.getByRole("button", { name: "Повторить сохранение" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText(title, { exact: true })).toHaveCount(1);
    expect(await (await request.get("/api/v1/library/folders")).json()).toEqual(before);
    await page.reload();
    await expect(page.getByText(title, { exact: true })).toHaveCount(1);
    expect(posts).toBe(2);
  });

  test("длинный диалог источника помещается на мобильном экране", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/library");
    await page.getByRole("button", { name: "Добавить источник", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Добавить источник" });
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    await dialog.getByRole("button", { name: "Отмена", exact: true }).click();
    await expect(dialog).toHaveCount(0);
  });
});
