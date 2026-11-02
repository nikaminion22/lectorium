import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

let store: typeof import("./store");
let directory: string;

beforeAll(async () => {
  directory = await fs.mkdtemp(path.join(os.tmpdir(), "lektoriy-store-"));
  vi.stubEnv("ZACHETKA_DATA_DIR", directory);
  // Каталог читается на импорте, поэтому модуль подключаем после подмены env.
  store = await import("./store");
});

afterAll(async () => {
  vi.unstubAllEnvs();
  if (path.dirname(directory) !== path.resolve(os.tmpdir()) || !path.basename(directory).startsWith("lektoriy-store-")) throw new Error("Unexpected test directory");
  await fs.rm(directory, { recursive: true, force: true });
});

afterEach(() => vi.restoreAllMocks());

describe("файловое хранилище", () => {
  it("возвращает fallback, когда файла нет", async () => {
    expect(await store.readJson("missing.json", { empty: true })).toEqual({ empty: true });
  });

  it("переживает круг записи и чтения", async () => {
    const value = { segments: [{ text: "Темновая фаза" }], updatedAt: "2026-01-01" };
    await store.writeJson("roundtrip.json", value);
    expect(await store.readJson("roundtrip.json", null)).toEqual(value);
  });

  it("не оставляет временных файлов после записи", async () => {
    await store.writeJson("clean.json", { ok: true });
    const files = await fs.readdir(directory);
    expect(files.some((name) => name.endsWith(".tmp"))).toBe(false);
  });

  it("перезаписывает существующий файл целиком", async () => {
    await store.writeJson("overwrite.json", { a: 1, b: 2 });
    await store.writeJson("overwrite.json", { a: 9 });
    expect(await store.readJson("overwrite.json", null)).toEqual({ a: 9 });
  });

  it("удаление несуществующего файла не падает", async () => {
    await expect(store.removeJson("never-existed.json")).resolves.toBeUndefined();
  });

  it("удаляет файл", async () => {
    await store.writeJson("doomed.json", { x: 1 });
    await store.removeJson("doomed.json");
    expect(await store.readJson("doomed.json", "gone")).toBe("gone");
  });

  it("отклоняет выход за пределы каталога", async () => {
    await expect(store.writeJson("../escape.json", {})).rejects.toThrow(/Недопустимое имя файла/);
    await expect(store.writeJson("sub/dir.json", {})).rejects.toThrow(/Недопустимое имя файла/);
  });

  it("не скрывает повреждённый JSON и не заменяет его fallback", async () => {
    await fs.writeFile(path.join(directory, "broken.json"), "{ это не json", "utf8");
    await expect(store.readJson("broken.json", { fallback: true })).rejects.toThrow();
    await expect(store.updateJson<Record<string, unknown>>("broken.json", {}, () => ({ replaced: true }))).rejects.toThrow();
    expect(await fs.readFile(path.join(directory, "broken.json"), "utf8")).toBe("{ это не json");
  });

  it("сохраняет все параллельные изменения одного файла", async () => {
    await Promise.all(Array.from({ length: 60 }, (_, index) =>
      store.updateJson<number[]>("concurrent.json", [], async (current) => {
        await new Promise((resolve) => setTimeout(resolve, index % 3));
        return [...current, index];
      }),
    ));
    expect(await store.readJson("concurrent.json", [])).toEqual(Array.from({ length: 60 }, (_, index) => index));
  });

  it("ошибка одной операции не блокирует следующие записи", async () => {
    const failed = store.updateJson("recover.json", 0, () => { throw new Error("failed"); });
    const successful = store.updateJson("recover.json", 0, (value) => value + 1);
    await expect(failed).rejects.toThrow("failed");
    expect(await successful).toBe(1);
  });

  it("сериализует удаление с записью и чтением", async () => {
    const pending = store.updateJson("ordered.json", 0, async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return 1;
    });
    const deletion = store.removeJson("ordered.json");
    const read = store.readJson("ordered.json", "missing");
    await Promise.all([pending, deletion]);
    expect(await read).toBe("missing");
  });

  it("создаёт уникальные временные файлы эксклюзивно", async () => {
    const open = vi.spyOn(fs, "open");
    await Promise.all(Array.from({ length: 15 }, (_, index) => store.writeJson("unique.json", { index })));
    const paths = open.mock.calls.map(([file]) => String(file));
    expect(new Set(paths).size).toBe(15);
    expect(open.mock.calls.every(([, flags]) => flags === "wx")).toBe(true);
    expect((await fs.readdir(directory)).filter((name) => name.endsWith(".tmp"))).toEqual([]);
  });

  it("сохраняет исходный файл при ошибке атомарной замены", async () => {
    await store.writeJson("rename-failed.json", { original: true });
    vi.spyOn(fs, "rename").mockRejectedValueOnce(Object.assign(new Error("access denied"), { code: "EACCES" }));
    await expect(store.writeJson("rename-failed.json", { original: false })).rejects.toThrow();
    expect(await store.readJson("rename-failed.json", null)).toEqual({ original: true });
    expect((await fs.readdir(directory)).filter((name) => name.endsWith(".tmp"))).toEqual([]);
  });

  it("не скрывает ошибки доступа при чтении и удалении", async () => {
    const denied = Object.assign(new Error("permission denied"), { code: "EACCES" });
    vi.spyOn(fs, "readFile").mockRejectedValueOnce(denied);
    await expect(store.readJson("denied.json", {})).rejects.toBe(denied);
    vi.spyOn(fs, "unlink").mockRejectedValueOnce(denied);
    await expect(store.removeJson("denied.json")).rejects.toBe(denied);
  });

  it("отклоняет точки, длинные имена и чтение вне каталога", async () => {
    for (const name of [".", "..", "x".repeat(181), "file.", "../escape.json"]) {
      await expect(store.readJson(name, null)).rejects.toThrow("Недопустимое имя файла");
    }
  });
});
