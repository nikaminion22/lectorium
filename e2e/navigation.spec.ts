import { expect, test } from "@playwright/test";

test.describe("Навигация", () => {
  test("все пункты меню открывают свой раздел", async ({ page }) => {
    await page.goto("/");

    const items: [string, RegExp, RegExp][] = [
      ["Библиотека", /\/library$/, /Библиотека/],
      ["Темы", /\/topics$/, /^Темы$/m],
      ["Конспекты", /\/notes$/, /Конспекты/],
      ["Тесты", /\/tests$/, /^Тесты$/m],
      ["Избранное", /\/favorites$/, /Избранное/],
      ["Настройки", /\/settings$/, /Профиль и данные/],
    ];

    for (const [label, url, heading] of items) {
      await page.getByRole("complementary").getByRole("link", { name: label, exact: false }).first().click();
      await expect(page).toHaveURL(url);
      await expect(page.locator("h1")).toContainText(heading, { useInnerText: true });
    }
  });

  test("с главной можно дойти до темы «Фотосинтез»", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("link", { name: /Фотосинтез/ }).first().click();

    await expect(page).toHaveURL(/\/topics\/topic-photosynthesis/);
    await expect(page.getByRole("heading", { name: "Фотосинтез", level: 1 })).toBeVisible();
    await expect(page.getByText("68% изучено")).toBeVisible();
  });

  test("вкладки темы переключаются", async ({ page }) => {
    await page.goto("/topics/topic-photosynthesis?tab=note");

    for (const tab of ["Обзор", "Источники", "Транскрипция", "Тест", "Конспект"]) {
      await page.getByRole("tab", { name: tab }).click();
      await expect(page.getByRole("tab", { name: tab })).toHaveAttribute("aria-selected", "true");
    }
  });
});
