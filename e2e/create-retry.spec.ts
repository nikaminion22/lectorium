import { expect, test } from "@playwright/test";
import type { StudyProgramme, Subject } from "@zachetka/contracts";

test("потерянный ответ создания предмета восстанавливается с тем же ID без дублей", async ({ page, request }) => {
  const sent: { id?: string; title: string }[] = [];
  await page.route("**/api/v1/subjects", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    sent.push(route.request().postDataJSON() as { id?: string; title: string });
    const response = await route.fetch();
    if (sent.length === 1) {
      expect(response.status()).toBe(201);
      return route.abort("failed");
    }
    expect(response.status()).toBe(200);
    return route.fulfill({ response });
  });
  await page.goto("/library");
  await page.getByRole("button", { name: "Новый предмет", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Новый предмет", exact: true });
  const title = "Надёжность локальных приложений";
  await dialog.getByLabel("Название").fill(` ${title} `);
  await dialog.getByRole("button", { name: "Добавить", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("Не удалось сохранить предмет");
  await expect(dialog.getByLabel("Название")).toHaveValue(` ${title} `);
  const before = await (await request.get("/api/v1/subjects")).json() as { subjects: Subject[]; updatedAt: string };
  const saved = before.subjects.filter((subject) => subject.title === title);
  expect(saved).toHaveLength(1);
  expect(sent[0]?.id).toBeTruthy();
  expect(saved[0]!.id).toBe(sent[0]!.id);

  // Whitespace does not change the normalized creation intent or its retry id.
  await dialog.getByLabel("Название").fill(title);
  await dialog.getByRole("button", { name: "Повторить сохранение", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(sent).toHaveLength(2);
  expect(sent[1]!.id).toBe(sent[0]!.id);
  expect(await (await request.get("/api/v1/subjects")).json()).toEqual(before);
  await expect(page.getByRole("heading", { name: title, exact: true })).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole("heading", { name: title, exact: true })).toHaveCount(1);
});

test("потерянный ответ создания программы восстанавливается с тем же ID без дублей", async ({ page, request }) => {
  const sent: { id?: string; title: string; description?: string; subjectIds: string[] }[] = [];
  await page.route("**/api/v1/programmes", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    sent.push(route.request().postDataJSON() as typeof sent[number]);
    const response = await route.fetch();
    if (sent.length === 1) {
      expect(response.status()).toBe(201);
      return route.abort("failed");
    }
    expect(response.status()).toBe(200);
    return route.fulfill({ response });
  });
  await page.goto("/settings");
  await page.getByRole("button", { name: "Создать программу", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Новая программа обучения", exact: true });
  const title = "Программа с восстановлением подтверждения";
  const description = "Повтор запроса без повторного создания";
  await dialog.getByLabel("Название").fill(` ${title} `);
  await dialog.getByLabel("Описание (необязательно)").fill(` ${description} `);
  await dialog.getByRole("checkbox", { name: "Биология", exact: true }).check();
  await dialog.getByRole("button", { name: "Создать программу", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("Не удалось сохранить программу");
  await expect(dialog.getByLabel("Название")).toHaveValue(` ${title} `);
  await expect(dialog.getByLabel("Описание (необязательно)")).toHaveValue(` ${description} `);
  await expect(dialog.getByRole("checkbox", { name: "Биология", exact: true })).toBeChecked();
  const before = await (await request.get("/api/v1/programmes")).json() as { programmes: StudyProgramme[]; activeId: string | null; updatedAt: string };
  const saved = before.programmes.filter((programme) => programme.title === title);
  expect(saved).toHaveLength(1);
  expect(sent[0]?.id).toBeTruthy();
  expect(saved[0]!.id).toBe(sent[0]!.id);

  await dialog.getByLabel("Название").fill(title);
  await dialog.getByLabel("Описание (необязательно)").fill(description);
  await dialog.getByRole("button", { name: "Повторить сохранение", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(sent).toHaveLength(2);
  expect(sent[1]!.id).toBe(sent[0]!.id);
  expect(await (await request.get("/api/v1/programmes")).json()).toEqual(before);
  await expect(page.getByText(title, { exact: true })).toHaveCount(1);
  await page.reload();
  await expect(page.getByText(title, { exact: true })).toHaveCount(1);
});

for (const failRecovery of [false, true]) {
  test(failRecovery
    ? "сбой GET после потерянного ответа удаления сохраняет строку и допускает повтор"
    : "потерянный ответ удаления программы подтверждается GET без вечного 404", async ({ page, request }) => {
    const title = failRecovery ? "Удаление с недоступным подтверждением" : "Удаление с потерянным ответом";
    const created = await request.post("/api/v1/programmes", { data: { title, subjectIds: ["sub-bio"] } });
    expect(created.status()).toBe(201);
    const target = await created.json() as StudyProgramme;
    let deleted = false;
    let recoveryReads = 0;
    let failGet = failRecovery;
    await page.route("**/api/v1/programmes", async (route) => {
      if (deleted && route.request().method() === "GET") {
        recoveryReads += 1;
        if (failGet) return route.fulfill({ status: 503, json: { code: "storage_error", message: "Не удалось проверить удаление" } });
      }
      return route.continue();
    });
    await page.route(`**/api/v1/programmes/${target.id}`, async (route) => {
      if (route.request().method() !== "DELETE") return route.continue();
      const response = await route.fetch();
      if (!deleted) {
        expect(response.status()).toBe(200);
        deleted = true;
        return route.abort("failed");
      }
      expect(response.status()).toBe(404);
      return route.fulfill({ response });
    });
    await page.goto("/settings");
    await page.getByRole("button", { name: `Удалить программу «${title}»`, exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Удалить программу?", exact: true });
    await dialog.getByRole("button", { name: "Удалить программу", exact: true }).click();
    await expect(dialog.getByRole("alert")).toContainText("Не удалось удалить программу");
    await expect(page.getByText(title, { exact: true })).toBeVisible();
    const afterDeletion = await (await request.get("/api/v1/programmes")).json() as { programmes: StudyProgramme[] };
    expect(afterDeletion.programmes.some((programme) => programme.id === target.id)).toBe(false);

    await dialog.getByRole("button", { name: "Повторить удаление", exact: true }).click();
    if (failRecovery) {
      await expect.poll(() => recoveryReads).toBeGreaterThan(0);
      await expect(dialog.getByRole("alert")).toContainText("Не удалось удалить программу");
      await expect(page.getByText(title, { exact: true })).toBeVisible();
      await expect(dialog.getByRole("button", { name: "Повторить удаление", exact: true })).toBeEnabled();
      failGet = false;
      await dialog.getByRole("button", { name: "Повторить удаление", exact: true }).click();
    }
    await expect(dialog).toHaveCount(0);
    expect(recoveryReads).toBeGreaterThan(0);
    await expect(page.getByText(title, { exact: true })).toHaveCount(0);
    expect(await (await request.get("/api/v1/programmes")).json()).toEqual(afterDeletion);
    await page.reload();
    await expect(page.getByText(title, { exact: true })).toHaveCount(0);
  });
}
