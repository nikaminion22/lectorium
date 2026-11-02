import { expect, test } from "@playwright/test";

test.describe("Учебные предметы", () => {
  test("новый предмет появляется в фильтре и переживает перезагрузку", async ({ page }) => {
    await page.goto("/library");

    await page.getByRole("button", { name: /Новый предмет/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Название").fill("Теория вероятностей");
    await dialog.getByRole("button", { name: "Добавить", exact: true }).click();

    const filter = page.getByLabel("Фильтр по предмету");
    await expect(filter.getByRole("option", { name: "Теория вероятностей" })).toBeAttached();

    // Пустой предмет виден отдельной группой, иначе кнопка выглядит бесполезной.
    await expect(page.getByRole("heading", { name: "Теория вероятностей", level: 2 })).toBeVisible();
    await expect(page.locator("section").filter({ has: page.getByRole("heading", { name: "Теория вероятностей", level: 2 }) }).getByText(/В предмете пока нет лекций/)).toBeVisible();

    await page.reload();
    await expect(filter.getByRole("option", { name: "Теория вероятностей" })).toBeAttached();
  });

  test("повторное название предмета отклоняется", async ({ page }) => {
    await page.goto("/library");

    await page.getByRole("button", { name: /Новый предмет/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Название").fill("Биология");
    await dialog.getByRole("button", { name: "Добавить", exact: true }).click();

    await expect(dialog.getByText("Такой предмет уже есть")).toBeVisible();
  });

  test("новый предмет доступен при добавлении источника", async ({ page }) => {
    await page.goto("/library");

    await page.getByRole("button", { name: /Новый предмет/ }).click();
    let dialog = page.getByRole("dialog");
    await dialog.getByLabel("Название").fill("Философия науки");
    await dialog.getByRole("button", { name: "Добавить", exact: true }).click();
    await expect(dialog).toHaveCount(0);

    await page.getByRole("button", { name: /Добавить источник/ }).click();
    dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel("Предмет").getByRole("option", { name: "Философия науки" })).toBeAttached();
  });

  test("сбой чтения предметов показан и создание ждёт успешного повтора", async ({ page }) => {
    let fail = true;
    await page.route("**/api/v1/subjects", async (route) => {
      if (fail && route.request().method() === "GET") return route.fulfill({ status: 503, json: {} });
      return route.continue();
    });
    await page.goto("/library");
    await expect(page.getByText("Не удалось загрузить сохранённые предметы.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Новый предмет", exact: true })).toBeDisabled();
    fail = false;
    await page.getByRole("button", { name: "Повторить загрузку предметов" }).click();
    await expect(page.getByRole("button", { name: "Новый предмет", exact: true })).toBeEnabled();
  });

  test("предмет ждёт записи, сохраняет ввод после сбоя и повторяет запрос", async ({ page }) => {
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    let posts = 0;
    await page.route("**/api/v1/subjects", async (route) => {
      if (route.request().method() !== "POST" || ++posts > 1) return route.continue();
      await pending;
      await route.abort("failed");
    });
    await page.goto("/library");
    await page.getByRole("button", { name: "Новый предмет", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Новый предмет", exact: true });
    const title = "История вычислительной техники";
    await dialog.getByLabel("Название").fill(title);
    await dialog.getByRole("button", { name: "Добавить", exact: true }).click();
    try {
      await expect(dialog.getByLabel("Название")).toBeDisabled();
      await expect(dialog.getByRole("button", { name: "Закрыть", exact: true })).toBeDisabled();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeVisible();
      await expect(page.getByRole("heading", { name: title, includeHidden: true })).toHaveCount(0);
    } finally {
      release();
    }
    await expect(dialog.getByRole("alert")).toHaveText("Не удалось сохранить предмет");
    await expect(dialog.getByLabel("Название")).toHaveValue(title);
    await dialog.getByRole("button", { name: "Повторить сохранение" }).click();
    await expect(dialog).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    expect(posts).toBe(2);
  });
});

test.describe("Программы обучения", () => {
  test.beforeEach(async ({ request }) => {
    const response = await request.get("/api/v1/programmes");
    expect(response.ok()).toBe(true);
    const stored = await response.json() as { programmes: { id: string }[] };
    for (const programme of stored.programmes) {
      const removed = await request.delete(`/api/v1/programmes/${programme.id}`);
      expect(removed.ok()).toBe(true);
    }
  });

  test("программа создаётся, становится активной и фильтрует библиотеку", async ({ page }) => {
    await page.goto("/settings");

    await page.getByRole("button", { name: /Создать программу/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Название").fill("Прикладная информатика, 1 курс");
    await dialog.getByRole("checkbox", { name: "Информатика" }).check();
    await dialog.getByRole("checkbox", { name: "Математика" }).check();
    await dialog.getByRole("button", { name: "Создать программу", exact: true }).click();

    await expect(page.getByText("Прикладная информатика, 1 курс", { exact: true })).toBeVisible();
    await expect(page.getByText("Активная", { exact: true })).toBeVisible();

    await page.goto("/library");
    await page.getByLabel("Фильтр по предмету").selectOption({ value: "programme" });

    await expect(page.getByRole("heading", { name: "Информатика", level: 2 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Математика", level: 2 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Биология", level: 2 })).toHaveCount(0);
  });

  test("программа переживает перезагрузку и удаляется только после подтверждения", async ({ page, request }) => {
    let deletes = 0;
    page.on("request", (req) => { if (req.method() === "DELETE" && req.url().includes("/api/v1/programmes/")) deletes += 1; });
    await page.goto("/settings");

    await page.getByRole("button", { name: /Создать программу/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Название").fill("История искусств, 2 курс");
    await dialog.getByRole("checkbox", { name: "История", exact: true }).check();
    await dialog.getByRole("button", { name: "Создать программу", exact: true }).click();

    await expect(page.getByText("История искусств, 2 курс", { exact: true })).toBeVisible();

    await page.reload();
    await expect(page.getByText("История искусств, 2 курс", { exact: true })).toBeVisible();

    const initiator = page.getByRole("button", { name: /Удалить программу «История искусств, 2 курс»/ });
    const confirmation = page.getByRole("dialog", { name: "Удалить программу?", exact: true });
    const before = await (await request.get("/api/v1/programmes")).json();
    await initiator.click();
    await expect(confirmation.getByRole("button", { name: "Отмена", exact: true })).toBeFocused();
    await confirmation.getByRole("button", { name: "Отмена", exact: true }).click();
    await expect(confirmation).toHaveCount(0);
    await expect(initiator).toBeFocused();
    await initiator.press("Enter");
    await expect(confirmation).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(confirmation).toHaveCount(0);
    await expect(initiator).toBeFocused();
    expect(deletes).toBe(0);
    expect(await (await request.get("/api/v1/programmes")).json()).toEqual(before);
    await initiator.click();
    await confirmation.getByRole("button", { name: "Удалить программу", exact: true }).click();
    await expect(confirmation).toHaveCount(0);
    await expect(page.getByText("История искусств, 2 курс", { exact: true })).toHaveCount(0);
    expect(deletes).toBe(1);

    await page.reload();
    await expect(page.getByText("История искусств, 2 курс", { exact: true })).toHaveCount(0);
  });

  test("без выбранных предметов программу создать нельзя", async ({ page }) => {
    await page.goto("/settings");

    await page.getByRole("button", { name: /Создать программу/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Название").fill("Пустая программа");

    await expect(
      dialog.getByRole("button", { name: "Создать программу", exact: true }),
    ).toBeDisabled();
  });

  test("диалог программы удерживает фокус, закрывается по Escape и фону", async ({ page }) => {
    await page.goto("/settings");
    const initiator = page.getByRole("button", { name: "Создать программу", exact: true });
    await initiator.click();
    const dialog = page.getByRole("dialog", { name: "Новая программа обучения" });
    await expect(dialog.getByLabel("Название")).toBeFocused();
    await dialog.getByRole("button", { name: "Закрыть", exact: true }).focus();
    await page.keyboard.press("Shift+Tab");
    await expect(dialog.getByRole("button", { name: "Отмена", exact: true })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(dialog.getByRole("button", { name: "Закрыть", exact: true })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(initiator).toBeFocused();
    await initiator.click();
    await page.mouse.click(2, 2);
    await expect(dialog).toHaveCount(0);
    await expect(initiator).toBeFocused();
  });

  test("ошибка чтения программ не выглядит пустым списком", async ({ page }) => {
    let fail = true;
    await page.route("**/api/v1/programmes", async (route) => {
      if (fail && route.request().method() === "GET") return route.fulfill({ status: 503, json: {} });
      return route.continue();
    });
    await page.goto("/settings");
    await expect(page.getByText("Не удалось загрузить программы обучения.")).toBeVisible();
    await expect(page.getByText("Программ пока нет", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Создать программу", exact: true })).toBeDisabled();
    fail = false;
    await page.getByRole("button", { name: "Повторить загрузку программ" }).click();
    await expect(page.getByRole("button", { name: "Создать программу", exact: true })).toBeEnabled();
    await expect(page.getByText("Программ пока нет", { exact: true })).toBeVisible();
  });

  test("ошибка сохранения программы оставляет форму для повтора", async ({ page }) => {
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    let posts = 0;
    await page.route("**/api/v1/programmes", async (route) => {
      if (route.request().method() !== "POST" || ++posts > 1) return route.continue();
      await pending;
      await route.fulfill({ status: 503, json: { code: "storage_error", message: "Ошибка записи" } });
    });
    await page.goto("/settings");
    await page.getByRole("button", { name: "Создать программу", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Новая программа обучения" });
    await dialog.getByLabel("Название").fill("Программа с повтором записи");
    await dialog.getByLabel("Описание (необязательно)").fill("Подготовка к экзамену");
    await dialog.getByRole("checkbox", { name: "Биология", exact: true }).check();
    await dialog.getByRole("button", { name: "Создать программу", exact: true }).click();
    try {
      await expect(dialog.getByLabel("Название")).toBeDisabled();
      await expect(dialog.getByRole("button", { name: "Отмена", exact: true })).toBeDisabled();
      await expect(dialog.getByRole("button", { name: "Закрыть", exact: true })).toBeDisabled();
      await page.keyboard.press("Escape");
      await page.mouse.click(2, 2);
      await expect(dialog).toBeVisible();
    } finally {
      release();
    }
    await expect(dialog.getByRole("alert")).toContainText("Не удалось сохранить программу");
    await expect(dialog.getByLabel("Название")).toHaveValue("Программа с повтором записи");
    await expect(dialog.getByLabel("Описание (необязательно)")).toHaveValue("Подготовка к экзамену");
    await expect(dialog.getByRole("checkbox", { name: "Биология", exact: true })).toBeChecked();
    await dialog.getByRole("button", { name: "Повторить сохранение" }).click();
    await expect(dialog).toHaveCount(0);
    await page.reload();
    await expect(page.getByText("Программа с повтором записи", { exact: true })).toHaveCount(1);
    expect(posts).toBe(2);
  });

  test("смена активной программы подтверждается только после записи и повторяется", async ({ page, request }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const firstResponse = await request.post("/api/v1/programmes", { data: { title: "Базовая программа", subjectIds: ["sub-bio"] } });
    const secondResponse = await request.post("/api/v1/programmes", { data: { title: "Другая программа", subjectIds: ["sub-math"] } });
    expect(firstResponse.ok()).toBe(true);
    expect(secondResponse.ok()).toBe(true);
    const first = await firstResponse.json() as { id: string };
    const second = await secondResponse.json() as { id: string };
    let fail = true;
    await page.route("**/api/v1/programmes", async (route) => {
      if (fail && route.request().method() === "PATCH") return route.fulfill({ status: 503, json: {} });
      return route.continue();
    });
    await page.goto("/settings");
    const firstRadio = page.getByRole("radio", { name: "Сделать «Базовая программа» активной программой" });
    const secondRadio = page.getByRole("radio", { name: "Сделать «Другая программа» активной программой" });
    const target = secondRadio.locator("..");
    const targetBox = await target.boundingBox();
    expect(targetBox).not.toBeNull();
    expect(targetBox!.width).toBeGreaterThanOrEqual(44);
    expect(targetBox!.height).toBeGreaterThanOrEqual(44);
    await target.click({ position: { x: 2, y: 2 } });
    await expect(page.getByText("Не удалось сохранить активную программу", { exact: true })).toBeVisible();
    await expect(firstRadio).toBeChecked();
    await expect(secondRadio).not.toBeChecked();
    const unchanged = await request.get("/api/v1/programmes");
    expect((await unchanged.json()).activeId).toBe(first.id);
    fail = false;
    await page.getByRole("button", { name: "Повторить изменение программы" }).click();
    await expect(secondRadio).toBeChecked();
    await page.reload();
    await expect(secondRadio).toBeChecked();
    const saved = await request.get("/api/v1/programmes");
    expect((await saved.json()).activeId).toBe(second.id);
  });

  test("ошибка удаления программы сохраняет строку до успешного повтора", async ({ page, request }) => {
    const response = await request.post("/api/v1/programmes", { data: { title: "Удаление с повтором", subjectIds: ["sub-bio"] } });
    expect(response.ok()).toBe(true);
    const programme = await response.json() as { id: string };
    let fail = true;
    let deletes = 0;
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    await page.route("**/api/v1/programmes/*", async (route) => {
      if (route.request().method() === "DELETE") {
        deletes += 1;
        if (deletes === 1) await pending;
        if (fail) return route.abort("failed");
      }
      return route.continue();
    });
    await page.goto("/settings");
    await page.getByRole("button", { name: "Удалить программу «Удаление с повтором»" }).click();
    const dialog = page.getByRole("dialog", { name: "Удалить программу?", exact: true });
    await dialog.getByRole("button", { name: "Удалить программу", exact: true }).click();
    try {
      await expect(dialog.getByRole("button", { name: "Удаляем…", exact: true })).toBeDisabled();
      await expect(dialog.getByRole("button", { name: "Отмена", exact: true })).toBeDisabled();
      await page.keyboard.press("Escape");
      await page.mouse.click(2, 2);
      await expect(dialog).toBeVisible();
    } finally {
      release();
    }
    await expect(dialog.getByRole("alert")).toContainText("Не удалось удалить программу");
    await expect(page.getByText("Удаление с повтором", { exact: true })).toBeVisible();
    expect((await (await request.get("/api/v1/programmes")).json()).programmes).toContainEqual(expect.objectContaining({ id: programme.id }));
    await dialog.getByRole("button", { name: "Отмена", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await page.getByRole("button", { name: "Повторить изменение программы" }).click();
    await expect(dialog).toBeVisible();
    expect(deletes).toBe(1);
    await dialog.getByRole("button", { name: "Удалить программу", exact: true }).click();
    await expect(dialog.getByRole("alert")).toContainText("Не удалось удалить программу");
    fail = false;
    await dialog.getByRole("button", { name: "Повторить удаление", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText("Удаление с повтором", { exact: true })).toHaveCount(0);
    expect(deletes).toBe(3);
    await page.reload();
    await expect(page.getByText("Программ пока нет", { exact: true })).toBeVisible();
  });
});

test("настройки честно показывают недоступные действия и демонстрационный профиль", async ({ page }) => {
  await page.goto("/settings");
  for (const name of ["Заменить", "Экспортировать данные", "Импортировать", "Удалить"]) {
    await expect(page.getByRole("button", { name, exact: true })).toBeDisabled();
  }
  for (const label of ["Имя", "Почта", "Язык интерфейса", "Показывать прогресс на главной", "Перемешивать вопросы по умолчанию", "Показывать источники в конспекте"]) {
    await expect(page.getByLabel(label, { exact: true })).toBeDisabled();
  }
  await expect(page.getByText(/Изменение имени, почты, языка и аватара пока недоступно/)).toBeVisible();
  await expect(page.getByText(/Изменение и сохранение этих предпочтений пока недоступны/)).toBeVisible();
  await expect(page.getByText("Экспорт и импорт данных пока недоступны.")).toBeVisible();
  await expect(page.getByText(/В локальном демо нет учётных записей/)).toBeVisible();
  await expect(page.getByText("2.4 ГБ из 10 ГБ")).toHaveCount(0);
});
