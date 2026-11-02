import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { TRANSCRIPT_SEGMENTS } from "@zachetka/demo-content";

let directory: string;
let store: typeof import("./store");
let notes: typeof import("../app/api/v1/notes/[topicId]/route");
let favorites: typeof import("../app/api/v1/favorites/route");
let transcripts: typeof import("../app/api/v1/transcripts/[topicId]/route");
const topicId = "topic-photosynthesis";
const context = () => ({ params: Promise.resolve({ topicId }) });
const getRequest = () => new Request("http://localhost/api/v1/test");
const request = (value: unknown, method = "PUT") => new Request("http://localhost/api/v1/test", {
  method, headers: { "content-type": "application/json" }, body: JSON.stringify(value),
});

beforeAll(async () => {
  directory = await fs.mkdtemp(path.join(os.tmpdir(), "lektoriy-concurrent-edits-"));
  vi.stubEnv("ZACHETKA_DATA_DIR", directory);
  store = await import("./store");
  notes = await import("../app/api/v1/notes/[topicId]/route");
  favorites = await import("../app/api/v1/favorites/route");
  transcripts = await import("../app/api/v1/transcripts/[topicId]/route");
});
beforeEach(async () => {
  for (const name of await fs.readdir(directory)) await fs.unlink(path.join(directory, name));
});
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  vi.unstubAllEnvs();
  if (path.dirname(directory) !== path.resolve(os.tmpdir()) || !path.basename(directory).startsWith("lektoriy-concurrent-edits-")) {
    throw new Error("Unexpected test directory");
  }
  await fs.rm(directory, { recursive: true, force: true });
});

const cases = [
  {
    name: "notes", file: `note-${topicId}.json`,
    get: () => notes.GET(getRequest(), context()),
    put: (value: unknown) => notes.PUT(request(value), context()),
    first: { sections: { "sec-light": ["Первая вкладка."] } },
    second: { sections: { "sec-dark": ["Вторая вкладка."] } },
  },
  {
    name: "favorites", file: "favorites.json",
    get: () => favorites.GET(), put: (value: unknown) => favorites.PUT(request(value)),
    first: { removedIds: ["fav-2"] }, second: { removedIds: ["fav-4"] },
  },
  {
    name: "transcripts", file: `transcript-${topicId}.json`,
    get: () => transcripts.GET(getRequest(), context()),
    put: (value: unknown) => transcripts.PUT(request(value), context()),
    first: { fileName: "Лекция.mp3", segments: [{ ...TRANSCRIPT_SEGMENTS[0]!, text: "Первая вкладка." }] },
    second: { fileName: "Лекция.mp3", segments: [{ ...TRANSCRIPT_SEGMENTS[0]!, text: "Вторая вкладка." }] },
  },
];

describe.each(cases)("$name optimistic revisions", ({ file, get, put, first, second }) => {
  it("rejects the stale second tab and keeps the newer file byte for byte", async () => {
    await put(first);
    const snapshot = await (await get()).json();
    const saved = await put({ ...second, expectedUpdatedAt: snapshot.updatedAt });
    expect(saved.status).toBe(200);
    const before = await fs.readFile(path.join(directory, file), "utf8");
    const stale = await put({ ...first, expectedUpdatedAt: snapshot.updatedAt });
    expect(stale.status).toBe(409);
    expect(await stale.json()).toMatchObject({ code: "conflict" });
    expect(await fs.readFile(path.join(directory, file), "utf8")).toBe(before);
    expect(await (await get()).json()).toEqual(await saved.json());
  });

  it("checks the missing-file revision inside the queue so only one concurrent write wins", async () => {
    const snapshot = await (await get()).json();
    const expectedUpdatedAt = snapshot?.updatedAt ?? "";
    const results = await Promise.all([first, second].map((value) => put({ ...value, expectedUpdatedAt })));
    expect(results.map((response) => response.status).sort()).toEqual([200, 409]);
    const winner = await results.find((response) => response.status === 200)!.json();
    expect(await (await get()).json()).toEqual(winner);
  });

  it("advances the revision even in the same millisecond and preserves stored extension fields", async () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-10-04T12:00:00.000Z"));
    const initial = await (await put(first)).json();
    await store.writeJson(file, { ...initial, extension: { seedId: "keep-original-id" } });
    const saved = await put({ ...second, expectedUpdatedAt: initial.updatedAt });
    expect(saved.status).toBe(200);
    const next = await saved.json();
    expect(Date.parse(next.updatedAt)).toBe(Date.parse(initial.updatedAt) + 1);
    expect(next.extension).toEqual({ seedId: "keep-original-id" });
    expect((await put({ ...first, expectedUpdatedAt: initial.updatedAt })).status).toBe(409);
  });

  it.each([null, false, 42, [], {}, "invalid-date"].map((expectedUpdatedAt) => ({ expectedUpdatedAt })))("rejects invalid revision $expectedUpdatedAt without writing", async ({ expectedUpdatedAt }) => {
    expect((await put({ ...first, expectedUpdatedAt })).status).toBe(400);
    expect(await fs.readdir(directory)).toEqual([]);
  });

  it("keeps legacy clients without an expected revision compatible", async () => {
    expect((await put(first)).status).toBe(200);
    expect((await put(second)).status).toBe(200);
    expect(await (await get()).json()).toMatchObject(second);
  });

  it("reconciles a lost success acknowledgment without writing again or allowing a different stale payload", async () => {
    const initial = await (await get()).json();
    const expectedUpdatedAt = initial?.updatedAt ?? "";
    const payload = { ...first, expectedUpdatedAt };
    const committed = await (await put(payload)).json();
    const bytes = await fs.readFile(path.join(directory, file), "utf8");
    const retry = await put(payload);
    expect(retry.status).toBe(200);
    expect(await retry.json()).toEqual(committed);
    expect(await fs.readFile(path.join(directory, file), "utf8")).toBe(bytes);
    expect((await put({ ...second, expectedUpdatedAt })).status).toBe(409);
    const newer = await (await put({ ...second, expectedUpdatedAt: committed.updatedAt })).json();
    expect((await put(payload)).status).toBe(409);
    expect(await (await get()).json()).toEqual(newer);
  });
});

describe("transcript reset", () => {
  const payload = { fileName: "Лекция.mp3", segments: TRANSCRIPT_SEGMENTS };
  it("does not let a stale reset delete newer text", async () => {
    const initial = await (await transcripts.PUT(request(payload), context())).json();
    const newer = await (await transcripts.PUT(request({ ...payload, expectedUpdatedAt: initial.updatedAt }), context())).json();
    const reset = await transcripts.DELETE(request({ expectedUpdatedAt: initial.updatedAt }, "DELETE"), context());
    expect(reset.status).toBe(409);
    expect(await (await transcripts.GET(getRequest(), context())).json()).toEqual(newer);
  });

  it("serializes a reset competing with a save using the same revision", async () => {
    const initial = await (await transcripts.PUT(request(payload), context())).json();
    const results = await Promise.all([
      transcripts.DELETE(request({ expectedUpdatedAt: initial.updatedAt }, "DELETE"), context()),
      transcripts.PUT(request({ ...payload, expectedUpdatedAt: initial.updatedAt }), context()),
    ]);
    expect(results.map((response) => response.status).sort()).toEqual([200, 409]);
    const read = await transcripts.GET(getRequest(), context());
    if (results[0]!.status === 200) expect(await read.json()).toBeNull();
    else expect(await read.json()).toMatchObject(payload);
  });

  it("retains a reset revision even when GET returns null, blocking stale resurrection", async () => {
    const initial = await (await transcripts.PUT(request({ ...payload, expectedUpdatedAt: "" }), context())).json();
    const reset = await transcripts.DELETE(request({ expectedUpdatedAt: initial.updatedAt }, "DELETE"), context());
    expect(reset.status).toBe(200);
    expect(await reset.json()).toEqual({ ok: true });
    const read = await transcripts.GET(getRequest(), context());
    expect(await read.json()).toBeNull();
    const revision = read.headers.get("X-Updated-At");
    expect(revision).toBeTruthy();
    expect(revision).toBe(reset.headers.get("X-Updated-At"));
    expect(revision).not.toBe(initial.updatedAt);
    for (const expectedUpdatedAt of ["", initial.updatedAt]) {
      expect((await transcripts.PUT(request({ ...payload, expectedUpdatedAt }), context())).status).toBe(409);
    }
    expect((await transcripts.PUT(request({ ...payload, expectedUpdatedAt: revision }), context())).status).toBe(200);
    expect(await (await transcripts.GET(getRequest(), context())).json()).toMatchObject(payload);
  });

  it("reconciles a lost reset acknowledgment but never deletes a later save", async () => {
    const initial = await (await transcripts.PUT(request(payload), context())).json();
    const resetBody = { expectedUpdatedAt: initial.updatedAt };
    const reset = await transcripts.DELETE(request(resetBody, "DELETE"), context());
    const revision = reset.headers.get("X-Updated-At");
    const bytes = await fs.readFile(path.join(directory, `transcript-${topicId}.json`), "utf8");
    const retry = await transcripts.DELETE(request(resetBody, "DELETE"), context());
    expect(retry.status).toBe(200);
    expect(retry.headers.get("X-Updated-At")).toBe(revision);
    expect(await fs.readFile(path.join(directory, `transcript-${topicId}.json`), "utf8")).toBe(bytes);
    const newer = await (await transcripts.PUT(request({ ...payload, expectedUpdatedAt: revision }), context())).json();
    expect((await transcripts.DELETE(request(resetBody, "DELETE"), context())).status).toBe(409);
    expect(await (await transcripts.GET(getRequest(), context())).json()).toEqual(newer);
  });

  it("keeps a revision after legacy body-less deletion as well", async () => {
    await transcripts.PUT(request(payload), context());
    expect((await transcripts.DELETE(getRequest(), context())).status).toBe(200);
    const read = await transcripts.GET(getRequest(), context());
    expect(await read.json()).toBeNull();
    expect(read.headers.get("X-Updated-At")).toBeTruthy();
    expect((await transcripts.PUT(request({ ...payload, expectedUpdatedAt: "" }), context())).status).toBe(409);
  });

  it.each([undefined, "0"])("accepts a legacy DELETE with a non-null empty stream (content-length %s)", async (length) => {
    await transcripts.PUT(request(payload), context());
    const empty = new Request("http://localhost/api/v1/test", {
      method: "DELETE", body: "", ...(length === undefined ? {} : { headers: { "content-length": length } }),
    });
    expect(empty.body).not.toBeNull();
    const reset = await transcripts.DELETE(empty, context());
    expect(reset.status).toBe(200);
    expect(await reset.json()).toEqual({ ok: true });
    const read = await transcripts.GET(getRequest(), context());
    expect(await read.json()).toBeNull();
    expect(read.headers.get("X-Updated-At")).toBeTruthy();
    expect((await transcripts.PUT(request({ ...payload, expectedUpdatedAt: "" }), context())).status).toBe(409);
  });

  it.each(["{", " ", "null", "[]"])("does not treat malformed nonempty DELETE %j as a legacy reset", async (raw) => {
    const original = await (await transcripts.PUT(request(payload), context())).json();
    const reset = await transcripts.DELETE(new Request("http://localhost/api/v1/test", {
      method: "DELETE", body: raw,
    }), context());
    expect(reset.status).toBe(400);
    expect(await (await transcripts.GET(getRequest(), context())).json()).toEqual(original);
  });

  it("still checks actual DELETE bytes, declared size and stale revisions", async () => {
    const original = await (await transcripts.PUT(request(payload), context())).json();
    for (const [raw, length, status] of [
      [JSON.stringify({ expectedUpdatedAt: "" }), "0", 409],
      ["", String(8 * 1024 * 1024 + 1), 413],
      [JSON.stringify({ padding: "x".repeat(8 * 1024 * 1024) }), "0", 413],
    ] as const) {
      const reset = await transcripts.DELETE(new Request("http://localhost/api/v1/test", {
        method: "DELETE", headers: { "content-length": length }, body: raw,
      }), context());
      expect(reset.status).toBe(status);
      expect(await (await transcripts.GET(getRequest(), context())).json()).toEqual(original);
    }
  });
});
