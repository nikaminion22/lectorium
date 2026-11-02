import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { QuizSettings } from "@zachetka/contracts";
import {
  CURRENT_USER, LIBRARY_FOLDERS, PHOTOSYNTHESIS_NOTE, TOPICS, TRANSCRIPT_SEGMENTS,
  demoContentProvider, scoreAttempt,
} from "@zachetka/demo-content";
import type { ActiveAttempt } from "./validation";

let directory: string;
let store: typeof import("./store");
let subjects: typeof import("../app/api/v1/subjects/route");
let folders: typeof import("../app/api/v1/library/folders/route");
let programmes: typeof import("../app/api/v1/programmes/route");
let programme: typeof import("../app/api/v1/programmes/[programmeId]/route");
let favorites: typeof import("../app/api/v1/favorites/route");
let notes: typeof import("../app/api/v1/notes/[topicId]/route");
let transcripts: typeof import("../app/api/v1/transcripts/[topicId]/route");
let attempts: typeof import("../app/api/v1/attempts/[topicId]/route");

const TOPIC = "topic-photosynthesis";
const context = (topicId = TOPIC) => ({ params: Promise.resolve({ topicId }) });
const request = (value: unknown, method = "POST") => new Request("http://localhost/api/v1/test", {
  method, headers: { "content-type": "application/json" }, body: JSON.stringify(value),
});
const getRequest = () => new Request("http://localhost/api/v1/test");
const programmeContext = (programmeId: string) => ({ params: Promise.resolve({ programmeId }) });
const settings: QuizSettings = {
  subtopics: [], questionCount: 15, difficulty: "medium", timeLimitMinutes: 20,
  showAnswerImmediately: false, shuffleOptions: true, shuffleQuestions: true, newVariantEachRun: true,
};

async function active(seed = "test-seed", attemptId?: string, topicId = TOPIC): Promise<ActiveAttempt> {
  return {
    quiz: await demoContentProvider.generateQuiz({ topicId, seed, settings }),
    answers: {}, index: 0, elapsedSeconds: 3, startedAt: "2026-10-04T10:00:00.000Z",
    ...(attemptId ? { attemptId } : {}),
  };
}

function result(draft: ActiveAttempt) {
  return {
    quizId: draft.quiz.id, seed: draft.quiz.seed, elapsedSeconds: draft.elapsedSeconds,
    ...scoreAttempt(draft.quiz.questions, draft.answers),
    ...(draft.attemptId ? { attemptId: draft.attemptId } : {}),
  };
}

beforeAll(async () => {
  directory = await fs.mkdtemp(path.join(os.tmpdir(), "lektoriy-api-"));
  vi.stubEnv("ZACHETKA_DATA_DIR", directory);
  store = await import("./store");
  subjects = await import("../app/api/v1/subjects/route");
  folders = await import("../app/api/v1/library/folders/route");
  programmes = await import("../app/api/v1/programmes/route");
  programme = await import("../app/api/v1/programmes/[programmeId]/route");
  favorites = await import("../app/api/v1/favorites/route");
  notes = await import("../app/api/v1/notes/[topicId]/route");
  transcripts = await import("../app/api/v1/transcripts/[topicId]/route");
  attempts = await import("../app/api/v1/attempts/[topicId]/route");
});

beforeEach(async () => {
  for (const name of await fs.readdir(directory)) await fs.unlink(path.join(directory, name));
});
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  vi.unstubAllEnvs();
  if (path.dirname(directory) !== path.resolve(os.tmpdir()) || !path.basename(directory).startsWith("lektoriy-api-")) throw new Error("Unexpected test directory");
  await fs.rm(directory, { recursive: true, force: true });
});

const writers: [string, (request: Request) => Promise<Response>][] = [
  ["subjects POST", (req) => subjects.POST(req)],
  ["folders POST", (req) => folders.POST(req)],
  ["programmes POST", (req) => programmes.POST(req)],
  ["programmes PATCH", (req) => programmes.PATCH(req)],
  ["favorites PUT", (req) => favorites.PUT(req)],
  ["notes PUT", (req) => notes.PUT(req, context())],
  ["transcripts PUT", (req) => transcripts.PUT(req, context())],
  ["attempts PUT", (req) => attempts.PUT(req, context())],
  ["attempts POST", (req) => attempts.POST(req, context())],
];

describe.each(writers)("%s input errors", (_name, write) => {
  it.each(["{", "null", "[]", "42", '"text"', "{}"])("rejects %s with safe JSON", async (payload) => {
    const response = await write(new Request("http://localhost/api", { method: "POST", body: payload }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ code: "invalid_body", message: expect.any(String) });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await fs.readdir(directory)).toEqual([]);
  });

  it("rejects browser writes from another origin before parsing the body", async () => {
    const response = await write(new Request("http://localhost/api", {
      method: "POST", headers: { Origin: "https://foreign.example" }, body: "{}",
    }));
    expect(response.status).toBe(403);
    expect((await response.json()).code).toBe("forbidden_origin");
    expect(await fs.readdir(directory)).toEqual([]);
  });
});

describe("validation and UI compatibility", () => {
  it("accepts same-origin browser writes and rejects cross-site or opaque-origin writes", async () => {
    const write = (headers: Record<string, string>) => subjects.POST(new Request("http://localhost:3000/api", {
      method: "POST", headers, body: JSON.stringify({ title: "Browser subject" }),
    }));
    expect((await write({ origin: "http://localhost:3000", "sec-fetch-site": "same-origin" })).status).toBe(201);
    expect((await write({ origin: "http://localhost:3001" })).status).toBe(403);
    expect((await write({ origin: "null" })).status).toBe(403);
    expect((await write({ "sec-fetch-site": "cross-site" })).status).toBe(403);
    const foreign = new Request("http://localhost/api", { method: "DELETE", headers: { origin: "https://foreign.example" } });
    expect((await transcripts.DELETE(foreign, context())).status).toBe(403);
    expect((await programme.DELETE(foreign, programmeContext("any-programme"))).status).toBe(403);
  });

  it("supports localhost on a loopback-bound Next server and rejects nonlocal Host headers", async () => {
    const write = (host: string, origin: string) => subjects.POST(new Request("http://127.0.0.1:3000/api", {
      method: "POST", headers: { host, origin }, body: JSON.stringify({ title: host }),
    }));
    expect((await write("localhost:3000", "http://localhost:3000")).status).toBe(201);
    expect((await write("127.0.0.1:3000", "http://127.0.0.1:3000")).status).toBe(201);
    expect((await write("[::1]:3000", "http://[::1]:3000")).status).toBe(201);
    expect((await write("foreign.example:3000", "http://foreign.example:3000")).status).toBe(403);
    expect((await write("localhost:3000", "http://127.0.0.1:3000")).status).toBe(403);
    expect((await write("localhost:65536", "http://localhost:65536")).status).toBe(403);
  });

  it("rejects wrong types and relationships without saving", async () => {
    const cases: [() => Promise<Response>, number][] = [
      [() => subjects.POST(request({ title: 3 })), 400],
      [() => subjects.POST(request({ title: "x".repeat(201) })), 400],
      [() => folders.POST(request({ title: "Folder", subjectId: "missing" })), 400],
      [() => folders.POST(request({ title: "Folder", subjectId: "sub-bio", visibility: null })), 400],
      [() => folders.POST(request({ title: "Folder", subjectId: "sub-bio", ownerId: [] })), 400],
      [() => folders.POST(request({ title: "Folder", subjectId: "sub-bio", id: "x".repeat(129) })), 400],
      [() => programmes.POST(request({ title: "Programme", subjectIds: [false] })), 400],
      [() => programmes.POST(request({ title: "Programme", subjectIds: ["missing"] })), 400],
      [() => programmes.POST(request({ title: "Programme", subjectIds: ["sub-bio", "sub-bio"] })), 400],
      [() => programmes.PATCH(request({ activeId: false })), 400],
      [() => favorites.PUT(request({ removedIds: [false] })), 400],
      [() => favorites.PUT(request({ removedIds: ["missing"] })), 400],
      [() => notes.PUT(request({ sections: [] }), context()), 400],
      [() => notes.PUT(request({ sections: { "sec-light": [false] } }), context()), 400],
      [() => notes.PUT(request({ sections: { unknown: ["text"] } }), context()), 400],
      [() => transcripts.PUT(request({ segments: [null] }), context()), 400],
      [() => transcripts.PUT(request({ segments: [{ ...TRANSCRIPT_SEGMENTS[0], sourceId: "src-scan" }] }), context()), 400],
      [() => transcripts.PUT(request({ segments: [{ ...TRANSCRIPT_SEGMENTS[0], endMs: -1 }] }), context()), 400],
      [() => transcripts.PUT(request({ segments: [{ ...TRANSCRIPT_SEGMENTS[0], lowConfidence: "false" }] }), context()), 400],
      [() => notes.GET(getRequest(), context("../escape")), 400],
      [() => attempts.GET(getRequest(), context("x".repeat(129))), 400],
      [() => transcripts.DELETE(getRequest(), context("topic-missing")), 404],
      [() => programme.DELETE(getRequest(), programmeContext("../escape")), 400],
    ];
    for (const [run, status] of cases) expect((await run()).status).toBe(status);
    expect(await fs.readdir(directory)).toEqual([]);
  });

  it("bounds body bytes independently of a Content-Length header", async () => {
    const response = await subjects.POST(new Request("http://localhost/api", {
      method: "POST", body: JSON.stringify({ title: "x".repeat(8 * 1024 * 1024) }),
    }));
    expect(response.status).toBe(413);
    expect((await response.json()).code).toBe("body_too_large");
  });

  it("accepts actual notes, local recordings and shared transcript fixtures for every topic", async () => {
    const sections = Object.fromEntries(PHOTOSYNTHESIS_NOTE.sections.filter((section) => section.paragraphs).map((section) => [section.id, section.paragraphs]));
    for (const { id: topicId } of TOPICS) {
      expect((await notes.PUT(request({ sections }), context(topicId))).status).toBe(200);
      expect((await transcripts.PUT(request({ segments: TRANSCRIPT_SEGMENTS }), context(topicId))).status).toBe(200);
      const local = { id: "local-0", sourceId: "local-upload", speaker: "Запись", startMs: 0, endMs: 100, text: "Запись" };
      expect((await transcripts.PUT(request({ fileName: "Лекция.m4a", segments: [local] }), context(topicId))).status).toBe(200);
      const draft = await active("fixtures", undefined, topicId);
      expect((await attempts.PUT(request({ active: draft }), context(topicId))).status).toBe(200);
    }
    expect((await favorites.PUT(request({ removedIds: ["fav-2", "fav-4"] }))).status).toBe(200);
  });

  it("accepts custom subjects in folders and programmes", async () => {
    const subject = await (await subjects.POST(request({ title: "Custom" }))).json();
    expect((await folders.POST(request({ title: "Folder", subjectId: subject.id }))).status).toBe(201);
    expect((await programmes.POST(request({ title: "Programme", subjectIds: [subject.id] }))).status).toBe(201);
  });

  it("keeps safe JSON defaults and transcript deletion", async () => {
    expect(await (await notes.GET(getRequest(), context())).json()).toBeNull();
    expect(await (await transcripts.GET(getRequest(), context())).json()).toBeNull();
    expect(await (await attempts.GET(getRequest(), context())).json()).toMatchObject({ topicId: TOPIC, active: null, history: [] });
    await transcripts.PUT(request({ segments: TRANSCRIPT_SEGMENTS }), context());
    expect(await (await transcripts.DELETE(getRequest(), context())).json()).toEqual({ ok: true });
    expect(await (await transcripts.GET(getRequest(), context())).json()).toBeNull();
  });
});

describe("serialized route mutations", () => {
  it("does not lose concurrent subjects and detects concurrent duplicates", async () => {
    const responses = await Promise.all(Array.from({ length: 24 }, (_, i) => subjects.POST(request({ title: `Subject ${i}` }))));
    expect(responses.every((response) => response.status === 201)).toBe(true);
    const saved = await (await subjects.GET()).json();
    expect(saved.subjects).toHaveLength(24);
    expect(new Set(saved.subjects.map((subject: { id: string }) => subject.id)).size).toBe(24);
    const duplicates = await Promise.all([subjects.POST(request({ title: "Duplicate" })), subjects.POST(request({ title: " duplicate " }))]);
    expect(duplicates.map((response) => response.status).sort()).toEqual([201, 409]);
  });

  it("does not lose concurrent folders or programmes", async () => {
    const folderResponses = await Promise.all(Array.from({ length: 12 }, (_, i) => folders.POST(request({ title: `Folder ${i}`, subjectId: "sub-bio" }))));
    const programmeResponses = await Promise.all(Array.from({ length: 12 }, (_, i) => programmes.POST(request({ title: `Programme ${i}`, subjectIds: ["sub-bio"] }))));
    expect([...folderResponses, ...programmeResponses].every((response) => response.status === 201)).toBe(true);
    expect((await (await folders.GET()).json()).folders).toHaveLength(12);
    const before = await (await programmes.GET()).json();
    expect(before.programmes).toHaveLength(12);
    const target = before.programmes[1].id;
    const [remove, select] = await Promise.all([
      programme.DELETE(getRequest(), programmeContext(before.activeId)), programmes.PATCH(request({ activeId: target })),
    ]);
    expect(remove.status).toBe(200); expect(select.status).toBe(200);
    const after = await (await programmes.GET()).json();
    expect(after.programmes).toHaveLength(11);
    expect(after.activeId).toBe(target);
  });
});

describe("fixed demo owner", () => {
  it("replaces forged owner fields with CURRENT_USER and rejects duplicate seed folder IDs", async () => {
    const folder = await folders.POST(request({ title: "Private", subjectId: "sub-bio", visibility: "private", ownerId: "someone-else", ownerName: "Forged" }));
    expect(folder.status).toBe(201);
    expect(await folder.json()).toMatchObject({ ownerId: CURRENT_USER.id, ownerName: CURRENT_USER.name, visibility: "private" });
    const created = await programmes.POST(request({ title: "Programme", subjectIds: ["sub-bio"], ownerId: "other", ownerName: "Forged" }));
    expect(await created.json()).toMatchObject({ ownerId: CURRENT_USER.id, ownerName: CURRENT_USER.name });
    const duplicate = await folders.POST(request({ id: LIBRARY_FOLDERS[0]!.id, title: "Collision", subjectId: "sub-bio" }));
    expect(duplicate.status).toBe(409);
  });

  it("filters foreign private folders without deleting them from disk", async () => {
    const base = { title: "Folder", subjectId: "sub-bio", ownerName: "Other" };
    const records = [
      { ...base, id: "foreign-private", ownerId: "other", visibility: "private" },
      { ...base, id: "foreign-public", ownerId: "other", visibility: "public" },
      { ...base, id: "own-private", ownerId: CURRENT_USER.id, visibility: "private" },
    ];
    await store.writeJson("library-folders.json", { folders: records, updatedAt: "" });
    const visible = await (await folders.GET()).json();
    expect(visible.folders.map((item: { id: string }) => item.id)).toEqual(["foreign-public", "own-private"]);
    await folders.POST(request({ title: "New", subjectId: "sub-bio" }));
    expect((await store.readJson<{ folders: unknown[] }>("library-folders.json", { folders: [] })).folders).toEqual([...records, expect.any(Object)]);
  });

  it("hides foreign programmes and cannot select or delete them", async () => {
    const foreign = { id: "foreign", title: "Foreign", subjectIds: ["sub-bio"], ownerId: "other", ownerName: "Other" };
    await store.writeJson("programmes.json", { programmes: [foreign], activeId: foreign.id, updatedAt: "" });
    expect(await (await programmes.GET()).json()).toMatchObject({ programmes: [], activeId: null });
    expect((await programmes.PATCH(request({ activeId: foreign.id }))).status).toBe(404);
    expect((await programme.DELETE(getRequest(), programmeContext(foreign.id))).status).toBe(404);
    const own = await (await programmes.POST(request({ title: "Own", subjectIds: ["sub-bio"] }))).json();
    const deleted = await (await programme.DELETE(getRequest(), programmeContext(own.id))).json();
    expect(deleted).toMatchObject({ programmes: [], activeId: null });
    expect((await store.readJson<{ programmes: unknown[] }>("programmes.json", { programmes: [] })).programmes).toEqual([foreign]);
  });
});

describe("attempt validation and idempotency", () => {
  it("checks a shared revision inside the queue: only one competing update wins", async () => {
    const draft = await active("revision", "revision-attempt");
    const initial = await (await attempts.PUT(request({ active: draft, expectedUpdatedAt: "" }), context())).json();
    const first = { ...draft, index: 1 };
    const second = { ...draft, index: 2 };
    const responses = await Promise.all([first, second].map((active) =>
      attempts.PUT(request({ active, expectedUpdatedAt: initial.updatedAt }), context())));
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    const winner = await responses.find((response) => response.status === 200)!.json();
    expect(await (await attempts.GET(getRequest(), context())).json()).toEqual(winner);
    expect(winner.updatedAt).not.toBe(initial.updatedAt);
  });

  it("does not let stale creation, deletion or completion overwrite a newer draft", async () => {
    const draft = await active("original", "original-attempt");
    const first = await (await attempts.PUT(request({ active: draft, expectedUpdatedAt: "" }), context())).json();
    const changed = { ...draft, index: 1 };
    const newer = await (await attempts.PUT(request({ active: changed, expectedUpdatedAt: first.updatedAt }), context())).json();
    const other = await active("other", "other-attempt");
    for (const active of [draft, other, null]) {
      expect((await attempts.PUT(request({ active, expectedUpdatedAt: first.updatedAt }), context())).status).toBe(409);
    }
    expect((await attempts.POST(request({ ...result(draft), expectedUpdatedAt: first.updatedAt }), context())).status).toBe(409);
    expect(await (await attempts.GET(getRequest(), context())).json()).toEqual(newer);
  });

  it("keeps exact PUT retries idempotent after a lost acknowledgement", async () => {
    const draft = await active("lost-put", "lost-put-attempt");
    const payload = { active: draft, expectedUpdatedAt: "" };
    const first = await (await attempts.PUT(request(payload), context())).json();
    const retry = await attempts.PUT(request(payload), context());
    expect(retry.status).toBe(200);
    expect(await retry.json()).toEqual(first);
    const changed = { ...draft, index: 1 };
    expect((await attempts.PUT(request({ ...payload, active: changed }), context())).status).toBe(409);
  });

  it("changes revisions even with a frozen millisecond clock", async () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-10-04T12:00:00.000Z"));
    const draft = await active("clock", "clock-attempt");
    const first = await (await attempts.PUT(request({ active: draft, expectedUpdatedAt: "" }), context())).json();
    const second = await (await attempts.PUT(request({ active: { ...draft, index: 1 }, expectedUpdatedAt: first.updatedAt }), context())).json();
    expect(Date.parse(second.updatedAt)).toBe(Date.parse(first.updatedAt) + 1);
    const completed = await (await attempts.POST(request({ ...result(draft), expectedUpdatedAt: second.updatedAt }), context())).json();
    expect(Date.parse(completed.updatedAt)).toBe(Date.parse(second.updatedAt) + 1);
  });

  it("accepts a completed POST retry despite an old revision without clearing a newer attempt", async () => {
    const draft = await active("idempotent-cas", "idempotent-cas-one");
    const saved = await (await attempts.PUT(request({ active: draft, expectedUpdatedAt: "" }), context())).json();
    const payload = { ...result(draft), expectedUpdatedAt: saved.updatedAt };
    const completed = await (await attempts.POST(request(payload), context())).json();
    const newer = await (await attempts.PUT(request({ active: { ...draft, attemptId: "idempotent-cas-two" }, expectedUpdatedAt: completed.updatedAt }), context())).json();
    const retry = await attempts.POST(request(payload), context());
    expect(retry.status).toBe(200);
    expect(await retry.json()).toEqual(newer);
    expect(newer.history).toHaveLength(1);
  });

  it.each([null, false, 42, [], {}, "not-a-date"])("validates the optional revision (%j)", async (expectedUpdatedAt) => {
    const draft = await active("invalid-revision", "invalid-revision-attempt");
    expect((await attempts.PUT(request({ active: draft, expectedUpdatedAt }), context())).status).toBe(400);
    expect((await attempts.POST(request({ ...result(draft), expectedUpdatedAt }), context())).status).toBe(400);
    expect(await fs.readdir(directory)).toEqual([]);
  });

  it("rejects mismatched quiz, question, option, index and completion shapes", async () => {
    const draft = await active();
    const first = draft.quiz.questions[0]!;
    const invalidDrafts = [
      { ...draft, quiz: { ...draft.quiz, topicId: "topic-respiration" } },
      { ...draft, quiz: { ...draft.quiz, questions: [null] } },
      { ...draft, answers: [] }, { ...draft, answers: { missing: [] } },
      { ...draft, answers: { [first.id]: ["missing-option"] } },
      { ...draft, index: 100 }, { ...draft, elapsedSeconds: "3" },
      { ...draft, startedAt: null }, { ...draft, attemptId: "x".repeat(129) },
      { ...draft, feedbackQuestionId: first.id },
    ];
    for (const value of invalidDrafts) expect((await attempts.PUT(request({ active: value }), context())).status).toBe(400);
    const validResult = result(draft);
    for (const value of [
      { ...validResult, correctCount: "1" }, { ...validResult, correctCount: -1 },
      { ...validResult, percent: 101 }, { ...validResult, percent: 50 },
      { ...validResult, totalCount: null }, { ...validResult, elapsedSeconds: null },
      { ...validResult, totalCount: 100 }, { ...validResult, correctCount: 1.5 },
    ]) expect((await attempts.POST(request(value), context())).status).toBe(400);
    expect(await fs.readdir(directory)).toEqual([]);
  });

  it("preserves legacy startedAt and the new immediate feedback state", async () => {
    const draft = await active("feedback", "attempt-feedback");
    draft.quiz.settings.showAnswerImmediately = true;
    const question = draft.quiz.questions[0]!;
    draft.answers = { [question.id]: [question.options[0]!.id] };
    draft.feedbackQuestionId = question.id;
    expect((await attempts.PUT(request({ active: draft }), context())).status).toBe(200);
    const legacyUpdate = { ...draft, startedAt: undefined };
    const saved = await (await attempts.PUT(request({ active: legacyUpdate }), context())).json();
    expect(saved.active).toEqual(draft);
    expect((await (await attempts.GET(getRequest(), context())).json()).active.feedbackQuestionId).toBe(question.id);
  });

  it.each([undefined, "attempt-stable"])("completes once under parallel retries (%s)", async (attemptId) => {
    const draft = await active("repeat", attemptId);
    await attempts.PUT(request({ active: draft }), context());
    const responses = await Promise.all(Array.from({ length: 16 }, () => attempts.POST(request(result(draft)), context())));
    expect(responses.every((response) => response.status === 200)).toBe(true);
    const bodies = await Promise.all(responses.map((response) => response.json()));
    expect(bodies.every((value) => JSON.stringify(value) === JSON.stringify(bodies[0]))).toBe(true);
    expect(bodies[0]).toMatchObject({ active: null, history: [expect.objectContaining(result(draft))] });
    expect(bodies[0].history).toHaveLength(1);
    expect((await attempts.PUT(request({ active: draft }), context())).status).toBe(409);
    expect((await (await attempts.GET(getRequest(), context())).json()).active).toBeNull();
  });

  it("new IDs allow repeating a variant and old retries do not clear a newer draft", async () => {
    const first = await active("fixed-seed", "attempt-one");
    await attempts.PUT(request({ active: first }), context());
    await attempts.POST(request(result(first)), context());
    const second = { ...first, attemptId: "attempt-two" };
    await attempts.PUT(request({ active: second }), context());
    const retry = await (await attempts.POST(request(result(first)), context())).json();
    expect(retry.active.attemptId).toBe(second.attemptId);
    expect((await attempts.POST(request({ ...result(first), seed: "different" }), context())).status).toBe(409);
    const unknown = { ...result(first), attemptId: "unknown-attempt" };
    expect((await attempts.POST(request(unknown), context())).status).toBe(409);
    const completed = await (await attempts.POST(request(result(second)), context())).json();
    expect(completed.active).toBeNull();
    expect(completed.history.map((entry: { attemptId: string }) => entry.attemptId)).toEqual(["attempt-two", "attempt-one"]);
  });

  it("keeps idempotency after more than twenty results", async () => {
    const draft = await active("retained", "old-attempt");
    await attempts.POST(request(result(draft)), context());
    for (let i = 0; i < 22; i += 1) {
      expect((await attempts.POST(request({ ...result(draft), attemptId: `attempt-${i}` }), context())).status).toBe(200);
    }
    const retried = await (await attempts.POST(request(result(draft)), context())).json();
    expect(retried.history).toHaveLength(23);
  });
});

describe("safe storage failures", () => {
  it.each([
    ["subjects.json", () => subjects.GET(), () => subjects.POST(request({ title: "New" }))],
    ["library-folders.json", () => folders.GET(), () => folders.POST(request({ title: "New", subjectId: "sub-bio" }))],
    ["programmes.json", () => programmes.GET(), () => programmes.POST(request({ title: "New", subjectIds: ["sub-bio"] }))],
    ["favorites.json", () => favorites.GET(), () => favorites.PUT(request({ removedIds: [] }))],
    ["note-topic-photosynthesis.json", () => notes.GET(getRequest(), context()), () => notes.PUT(request({ sections: {} }), context())],
    ["transcript-topic-photosynthesis.json", () => transcripts.GET(getRequest(), context()), () => transcripts.PUT(request({ segments: [] }), context())],
    ["attempts-topic-photosynthesis.json", () => attempts.GET(getRequest(), context()), () => attempts.PUT(request({ active: null }), context())],
  ] as const)("does not mask or overwrite corrupt %s", async (name, get, write) => {
    for (const raw of ["{ damaged", "[]"]) {
      await fs.writeFile(path.join(directory, name), raw);
      for (const run of [get, write]) {
        const response = await run();
        expect(response.status).toBe(500);
        const error = await response.json();
        expect(error).toEqual({ code: "storage_error", message: expect.any(String) });
        expect(JSON.stringify(error)).not.toContain(directory);
      }
      expect(await fs.readFile(path.join(directory, name), "utf8")).toBe(raw);
    }
  });

  it("returns safe errors on permission and failed transcript-reset writes", async () => {
    const denied = Object.assign(new Error(`EACCES: ${directory}`), { code: "EACCES" });
    vi.spyOn(fs, "readFile").mockRejectedValueOnce(denied);
    const read = await subjects.GET();
    expect(read.status).toBe(500);
    expect(JSON.stringify(await read.json())).not.toContain(directory);
    const original = await (await transcripts.PUT(request({ fileName: "Лекция.wav", segments: TRANSCRIPT_SEGMENTS }), context())).json();
    // Reset now atomically writes a tombstone so its revision survives deletion.
    vi.spyOn(fs, "rename").mockRejectedValueOnce(denied);
    const reset = await transcripts.DELETE(request({ expectedUpdatedAt: original.updatedAt }, "DELETE"), context());
    expect(reset.status).toBe(500);
    const error = await reset.json();
    expect(error).toEqual({ code: "storage_error", message: expect.any(String) });
    expect(JSON.stringify(error)).not.toContain(directory);
    expect(await (await transcripts.GET(getRequest(), context())).json()).toEqual(original);
  });
});
