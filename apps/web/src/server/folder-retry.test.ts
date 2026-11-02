import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { CURRENT_USER, LIBRARY_FOLDERS } from "@zachetka/demo-content";

let directory: string;
let folders: typeof import("../app/api/v1/library/folders/route");
let store: typeof import("./store");
const input = { id: "fold-retry", title: "Подготовка", subjectId: "sub-bio", visibility: "private", description: "Экзамен" };
const request = (value: unknown) => new Request("http://localhost/api/v1/library/folders", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(value),
});
const snapshot = () => fs.readFile(path.join(directory, "library-folders.json"), "utf8");

beforeAll(async () => {
  directory = await fs.mkdtemp(path.join(os.tmpdir(), "lektoriy-folder-retry-"));
  vi.stubEnv("ZACHETKA_DATA_DIR", directory);
  store = await import("./store");
  folders = await import("../app/api/v1/library/folders/route");
});

beforeEach(async () => {
  for (const name of await fs.readdir(directory)) await fs.unlink(path.join(directory, name));
});

afterAll(async () => {
  vi.unstubAllEnvs();
  if (path.dirname(directory) !== path.resolve(os.tmpdir()) || !path.basename(directory).startsWith("lektoriy-folder-retry-")) throw new Error("Unexpected test directory");
  await fs.rm(directory, { recursive: true, force: true });
});

describe("folder POST retries", () => {
  it("confirms an identical retry without another record or disk write", async () => {
    const first = await folders.POST(request(input));
    expect(first.status).toBe(201);
    const created = await first.json();
    const before = await snapshot();
    const retry = await folders.POST(request(input));
    expect(retry.status).toBe(200);
    expect(await retry.json()).toEqual(created);
    expect(await snapshot()).toBe(before);
    expect((await (await folders.GET()).json()).folders).toHaveLength(1);
  });

  it("serializes competing identical requests into one creation", async () => {
    const responses = await Promise.all(Array.from({ length: 8 }, () => folders.POST(request(input))));
    expect(responses.filter((response) => response.status === 201)).toHaveLength(1);
    expect(responses.filter((response) => response.status === 200)).toHaveLength(7);
    expect((await (await folders.GET()).json()).folders).toHaveLength(1);
  });

  it.each([
    { title: "Другой заголовок" }, { subjectId: "sub-math" },
    { visibility: "public" }, { description: "Другой текст" }, { description: "" },
  ])("keeps a changed payload in conflict: %j", async (changed) => {
    expect((await folders.POST(request(input))).status).toBe(201);
    const before = await snapshot();
    const retry = await folders.POST(request({ ...input, ...changed }));
    expect(retry.status).toBe(409);
    expect((await retry.json()).code).toBe("conflict");
    expect(await snapshot()).toBe(before);
  });

  it("compares normalized fields and visibility defaults", async () => {
    const original = { id: input.id, title: ` ${input.title} `, subjectId: input.subjectId, description: " " };
    expect((await folders.POST(request(original))).status).toBe(201);
    const before = await snapshot();
    const retry = await folders.POST(request({ ...original, title: input.title, description: undefined, visibility: "public" }));
    expect(retry.status).toBe(200);
    expect(await snapshot()).toBe(before);
  });

  it("does not claim another owner's record with an identical payload", async () => {
    await store.writeJson("library-folders.json", {
      folders: [{ ...input, ownerId: "other-user", ownerName: CURRENT_USER.name }], updatedAt: "unchanged",
    });
    const before = await snapshot();
    expect((await folders.POST(request({ ...input, ownerId: "other-user" }))).status).toBe(409);
    expect(await snapshot()).toBe(before);
  });

  it("keeps seed identifiers reserved", async () => {
    expect((await folders.POST(request(LIBRARY_FOLDERS[0]!))).status).toBe(409);
    expect(await fs.readdir(directory)).toEqual([]);
  });
});
