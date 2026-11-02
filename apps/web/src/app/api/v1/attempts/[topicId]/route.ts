import { NextResponse } from "next/server";
import { api, body, conflict, text, timestamp } from "@/server/api";
import { readJson, updateJson } from "@/server/store";
import {
  activeAttempt, attemptsState, completion, sameAttempt, topic,
  type ActiveAttempt, type AttemptRecord, type StoredAttempts,
} from "@/server/validation";

export type { ActiveAttempt, AttemptRecord, StoredAttempts } from "@/server/validation";
export const dynamic = "force-dynamic";

function fileName(topicId: string): string { return `attempts-${topicId}.json`; }
function empty(topicId: string): StoredAttempts {
  return { topicId, active: null, history: [], updatedAt: "" };
}

function expectedVersion(input: Record<string, unknown>): string | undefined {
  if (input.expectedUpdatedAt === undefined) return undefined; // Legacy clients.
  const value = text(input.expectedUpdatedAt, "expectedUpdatedAt", 64, true);
  if (value !== "") timestamp(value, "expectedUpdatedAt");
  return value;
}

function requireVersion(current: StoredAttempts, expected: string | undefined): void {
  if (expected !== undefined && expected !== current.updatedAt) {
    conflict("Попытка изменена в другой вкладке. Сохраните локальные ответы отдельно и загрузите актуальное состояние.");
  }
}

// A revision must change even for two writes within one millisecond.
function nextVersion(previous: string): string {
  return new Date(Math.max(Date.now(), (Date.parse(previous) || 0) + 1)).toISOString();
}

function matchesActive(active: ActiveAttempt, completed: AttemptRecord): boolean {
  return active.quiz.id === completed.quizId && active.quiz.seed === completed.seed
    && active.attemptId === completed.attemptId;
}

export async function GET(_request: Request, { params }: { params: Promise<{ topicId: string }> }) {
  return api(async () => {
    const topicId = topic((await params).topicId);
    return NextResponse.json(attemptsState(await readJson(fileName(topicId), empty(topicId)), topicId));
  });
}

export async function PUT(request: Request, { params }: { params: Promise<{ topicId: string }> }) {
  return api(async () => {
    const topicId = topic((await params).topicId);
    const input = await body(request);
    const expected = expectedVersion(input);
    const active = input.active === null ? null : activeAttempt(input.active, topicId);
    const next = await updateJson(fileName(topicId), empty(topicId), (value) => {
      const current = attemptsState(value, topicId);
      if (active && current.history.some((record) => active.attemptId === undefined
        ? record.attemptId === undefined && record.quizId === active.quiz.id && record.seed === active.quiz.seed
        : record.attemptId === active.attemptId)) {
        conflict("Попытка уже завершена. Начните новую попытку.");
      }
      const previous = current.active;
      if (active && previous && active.attemptId === previous.attemptId && active.quiz.id === previous.quiz.id
        && active.quiz.seed === previous.quiz.seed && !(input.active as Record<string, unknown>).startedAt) {
        active.startedAt = previous.startedAt;
      }
      // A lost acknowledgement may replay the exact PUT. Do not rewrite it or
      // weaken the revision check for a different snapshot.
      if (active && previous && JSON.stringify(active) === JSON.stringify(activeAttempt(previous, topicId))) return current;
      requireVersion(current, expected);
      return { ...current, topicId, active, updatedAt: nextVersion(current.updatedAt) };
    });
    return NextResponse.json(next);
  });
}

export async function POST(request: Request, { params }: { params: Promise<{ topicId: string }> }) {
  return api(async () => {
    const topicId = topic((await params).topicId);
    const input = await body(request);
    const expected = expectedVersion(input);
    const completed = completion(input);
    const next = await updateJson(fileName(topicId), empty(topicId), (value) => {
      const current = attemptsState(value, topicId);
      const existing = current.history.find((record) => sameAttempt(record, completed));
      if (existing) {
        if (existing.quizId !== completed.quizId || existing.seed !== completed.seed) conflict("Идентификатор попытки уже использован для другого теста");
        return current;
      }
      requireVersion(current, expected);
      if (current.active) {
        if (!matchesActive(current.active, completed)) conflict("Активна другая попытка теста");
        if (current.active.quiz.questions.length !== completed.totalCount) conflict("Результат не соответствует активному тесту");
      }
      return {
        ...current, topicId, active: null,
        history: [completed, ...current.history],
        updatedAt: nextVersion(current.updatedAt),
      };
    });
    return NextResponse.json(next);
  });
}
