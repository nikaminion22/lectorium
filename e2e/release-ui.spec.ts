import { expect, test } from "@playwright/test";

const routes = ["/", "/library", "/topics", "/notes", "/tests", "/favorites", "/settings", "/tutor", "/topics/topic-photosynthesis?tab=note", "/topics/topic-photosynthesis?tab=transcript", "/topics/topic-photosynthesis?tab=test"];

for (const width of [1440, 1280, 1024, 768, 390]) {
  test(`release routes fit viewport ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height:width === 390 ? 844 : 1024 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    for (const route of routes) {
      const response = await page.goto(route);
      expect(response?.status(), route).toBe(200);
      await expect(page.locator("h1"), route).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), { message:`Horizontal overflow on ${route} at ${width}` }).toBe(true);
    }
    expect(errors).toEqual([]);
  });
}

test("topic URL, keyboard tabs and browser history agree", async ({ page }) => {
  await page.goto("/topics/topic-photosynthesis?tab=note");
  await page.getByRole("tab", {name:"Конспект",exact:true}).press("Home");
  await expect(page.getByRole("tab", {name:"Обзор",exact:true})).toHaveAttribute("aria-selected","true");
  await expect(page).toHaveURL(/tab=overview$/);
  await page.getByRole("tab", {name:"Источники",exact:true}).click();
  await expect(page).toHaveURL(/tab=sources$/);
  await expect(page.getByRole("tab", {name:"Источники",exact:true})).toHaveAttribute("aria-selected","true");
  await page.reload();
  await expect(page.getByRole("tab", {name:"Источники",exact:true})).toHaveAttribute("aria-selected","true");
  await page.goBack();
  await expect(page.getByRole("tab", {name:"Обзор",exact:true})).toHaveAttribute("aria-selected","true");
});

test("dashboard title search and custom missing-page route", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Глобальный поиск").fill("фотосинтез");
  await page.getByRole("link", { name:"Фотосинтез Тема",exact:true }).click();
  await expect(page.getByRole("heading", { name:"Фотосинтез",level:1 })).toBeVisible();
  await page.goto("/topics/does-not-exist");
  await expect(page.getByRole("heading", { name:"Страница не найдена" })).toBeVisible();
});

test("mobile navigation closes by keyboard and after selecting a route", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tutor");
  const open = page.getByRole("button", { name: "Открыть навигацию", exact: true });
  await open.click();
  const navigation = page.getByRole("dialog", { name: "Навигация", exact: true });
  await expect(navigation).toBeVisible();
  const close = navigation.getByRole("button", { name: "Закрыть", exact: true });
  await expect(close).toBeFocused();
  await close.press("Shift+Tab");
  await expect(navigation.getByRole("link", { name: /Настройки/ })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await close.press("Escape");
  await expect(navigation).toHaveCount(0);
  await expect(open).toBeFocused();
  await open.click();
  await navigation.getByRole("link", { name: "Библиотека", exact: true }).click();
  await expect(page).toHaveURL(/\/library$/);
  await expect(navigation).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Библиотека", level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.body.style.overflow)).not.toBe("hidden");
});

test("local pages make no third-party browser requests", async ({ page, baseURL }) => {
  const external: string[] = [];
  const origin = new URL(baseURL!).origin;
  page.on("request", (request) => {
    const url = new URL(request.url());
    if ((url.protocol === "http:" || url.protocol === "https:") && url.origin !== origin) external.push(url.origin);
  });
  for (const route of routes) {
    await page.goto(route);
    await expect(page.locator("h1")).toBeVisible();
    await page.waitForLoadState("networkidle");
  }
  expect(external).toEqual([]);
});

test("important helper text is readable and progress has an accessible name", async ({ page }) => {
  const contrast = (element: HTMLElement | SVGElement) => {
    const rgb = (color: string) => color.match(/[\d.]+/g)!.slice(0, 3).map(Number);
    const luminance = (color: number[]) => color.map((value) => {
      const channel = value / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    }).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index]!, 0);
    let parent: Element | null = element;
    let background = "rgb(255, 255, 255)";
    while (parent) {
      const color = getComputedStyle(parent).backgroundColor;
      if (color !== "rgba(0, 0, 0, 0)" && color !== "transparent") { background = color; break; }
      parent = parent.parentElement;
    }
    const values = [luminance(rgb(getComputedStyle(element).color)), luminance(rgb(background))].sort((a, b) => b - a);
    return (values[0]! + 0.05) / (values[1]! + 0.05);
  };
  await page.goto("/tutor");
  expect(await page.getByText(/Поле подготовлено для будущего ИИ-провайдера/).evaluate(contrast)).toBeGreaterThanOrEqual(4.5);
  await page.goto("/topics/topic-photosynthesis?tab=note");
  expect(await page.getByText("Демонстрационный конспект, без ИИ", { exact: true }).evaluate(contrast)).toBeGreaterThanOrEqual(4.5);
  expect(await page.getByText("68% изучено", { exact: true }).evaluate(contrast)).toBeGreaterThanOrEqual(4.5);
  await expect(page.getByRole("progressbar")).toHaveAccessibleName("Прогресс");
});

test("copy failure is recoverable and successful retry clears the error", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1024 });
  await page.addInitScript(() => {
    let calls = 0;
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
      writeText: async () => {
        calls += 1;
        if (calls === 1) throw new DOMException("Test clipboard denial", "NotAllowedError");
      },
    } });
  });
  await page.goto("/topics/topic-photosynthesis?tab=note");
  await page.getByRole("button", { name: "Скопировать ответ", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Браузер не разрешил копирование");
  await page.getByRole("button", { name: "Скопировать ответ", exact: true }).click();
  await expect(page.getByRole("button", { name: "Скопировано", exact: true })).toBeVisible();
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
});
