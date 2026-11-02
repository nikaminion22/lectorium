import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { CURRENT_USER, SUBJECTS } from "@zachetka/demo-content";

let directory: string;
let subjects: typeof import("../app/api/v1/subjects/route");
let programmes: typeof import("../app/api/v1/programmes/route");
let programme: typeof import("../app/api/v1/programmes/[programmeId]/route");
let store: typeof import("./store");
const subjectInput = { id: "sub-custom-retry", title: "Теория восстановления" };
const programmeInput = { id: "prog-retry", title: "Подготовка к экзамену", description: "Первый семестр", subjectIds: ["sub-bio"] };
const request = (value: unknown) => new Request("http://localhost/api/v1/test", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(value),
});
const snapshot = (file: string) => fs.readFile(path.join(directory, file), "utf8");

beforeAll(async () => {
  directory = await fs.mkdtemp(path.join(os.tmpdir(), "lektoriy-create-retry-"));
  vi.stubEnv("ZACHETKA_DATA_DIR", directory);
  store = await import("./store");
  subjects = await import("../app/api/v1/subjects/route");
  programmes = await import("../app/api/v1/programmes/route");
  programme = await import("../app/api/v1/programmes/[programmeId]/route");
});

beforeEach(async () => {
  for (const name of await fs.readdir(directory)) await fs.unlink(path.join(directory, name));
});

afterAll(async () => {
  vi.unstubAllEnvs();
  if (path.dirname(directory) !== path.resolve(os.tmpdir()) || !path.basename(directory).startsWith("lektoriy-create-retry-")) throw new Error("Unexpected test directory");
  await fs.rm(directory, { recursive: true, force: true });
});

describe.each([
  { name: "subjects", file: "subjects.json", input: subjectInput, post: (req: Request) => subjects.POST(req) },
  { name: "programmes", file: "programmes.json", input: programmeInput, post: (req: Request) => programmes.POST(req) },
])("$name creation retries", ({ name, file, input, post }) => {
  it("returns the same saved record for a normalized identical retry without rewriting the file", async () => {
    const first = await post(request({ ...input, title: ` ${input.title} ` }));
    expect(first.status).toBe(201);
    const created = await first.json();
    expect(created).toMatchObject(input);
    const before = await snapshot(file);
    const target = path.join(directory, file);
    const past = new Date("2000-01-01T00:00:00Z");
    await fs.utimes(target, past, past);
    const modifiedAt = (await fs.stat(target)).mtimeMs;

    const retry = await post(request(input));
    expect(retry.status).toBe(200);
    expect(await retry.json()).toEqual(created);
    expect(await snapshot(file)).toBe(before);
    expect((await fs.stat(target)).mtimeMs).toBe(modifiedAt);
  });

  it("creates once for competing identical requests", async () => {
    const responses = await Promise.all(Array.from({ length: 4 }, () => post(request(input))));
    expect(responses.map((response) => response.status).sort()).toEqual([200, 200, 200, 201]);
    const records = await Promise.all(responses.map((response) => response.json()));
    expect(records.every((record) => JSON.stringify(record) === JSON.stringify(records[0]))).toBe(true);
    expect(JSON.parse(await snapshot(file))[name]).toHaveLength(1);
  });

  it("keeps legacy creation without an id returning 201", async () => {
    const response = await post(request({ ...input, id: undefined }));
    expect(response.status).toBe(201);
    const created = await response.json();
    expect(created.id).toEqual(expect.any(String));
    expect(created.id).not.toBe(input.id);
    expect(created.title).toBe(input.title);
    expect(JSON.parse(await snapshot(file))[name]).toEqual([created]);
  });
});

it("treats programme subjects as a set and an empty description as omitted on retry", async () => {
  const input = { ...programmeInput, description: " ", subjectIds: ["sub-math", "sub-bio"] };
  const first = await programmes.POST(request(input));
  expect(first.status).toBe(201);
  const created = await first.json();
  expect(created.description).toBeUndefined();
  const before = await snapshot("programmes.json");
  const retry = await programmes.POST(request({ ...input, description: undefined, subjectIds: ["sub-bio", "sub-math"] }));
  expect(retry.status).toBe(200);
  expect(await retry.json()).toEqual(created);
  expect(await snapshot("programmes.json")).toBe(before);
});

describe("creation conflicts", () => {
  it.each([
    { ...subjectInput, title: "Изменённый предмет" },
    { ...subjectInput, id: "sub-custom-other", title: subjectInput.title.toUpperCase() },
  ])("rejects changed subject payloads and duplicate titles with another id: %j", async (retry) => {
    expect((await subjects.POST(request(subjectInput))).status).toBe(201);
    const before = await snapshot("subjects.json");
    expect((await subjects.POST(request(retry))).status).toBe(409);
    expect(await snapshot("subjects.json")).toBe(before);
  });

  it("reserves seed subject identifiers even when the title is new", async () => {
    expect((await subjects.POST(request({ ...subjectInput, id: SUBJECTS[0]!.id }))).status).toBe(409);
    expect(await fs.readdir(directory)).toEqual([]);
  });

  it.each([
    { title: "Другая программа" }, { description: "Другой семестр" }, { subjectIds: ["sub-math"] },
  ])("rejects a changed programme payload under the same id: %j", async (changed) => {
    expect((await programmes.POST(request(programmeInput))).status).toBe(201);
    const before = await snapshot("programmes.json");
    expect((await programmes.POST(request({ ...programmeInput, ...changed }))).status).toBe(409);
    expect(await snapshot("programmes.json")).toBe(before);
  });

  it("does not adopt another owner's programme on an otherwise identical retry", async () => {
    await store.writeJson("programmes.json", {
      programmes: [{ ...programmeInput, ownerId: "other-user", ownerName: CURRENT_USER.name }],
      activeId: null, updatedAt: "unchanged",
    });
    const before = await snapshot("programmes.json");
    expect((await programmes.POST(request({ ...programmeInput, ownerId: "other-user" }))).status).toBe(409);
    expect(await snapshot("programmes.json")).toBe(before);
  });
});

it("keeps a repeated programme DELETE as 404 while GET confirms absence", async () => {
  const created = await programmes.POST(request(programmeInput));
  expect(created.status).toBe(201);
  const { id } = await created.json() as { id: string };
  const context = () => ({ params: Promise.resolve({ programmeId: id }) });
  const remove = () => programme.DELETE(new Request(`http://localhost/api/v1/programmes/${id}`, { method: "DELETE" }), context());
  expect((await remove()).status).toBe(200);
  const before = await snapshot("programmes.json");
  expect((await remove()).status).toBe(404);
  expect(await snapshot("programmes.json")).toBe(before);
  expect((await (await programmes.GET()).json()).programmes).toEqual([]);
});
