import { promises as fs } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";

/**
 * Временное хранилище на файлах в папке проекта.
 *
 * PostgreSQL ещё не подключён, но состояние обязано переживать перезагрузку
 * страницы. Формат файлов сознательно повторяет будущие таблицы, чтобы перенос
 * в Drizzle свёлся к замене реализации, а не к переписыванию интерфейса.
 */
const DATA_DIR = process.env.ZACHETKA_DATA_DIR
  ? path.resolve(process.env.ZACHETKA_DATA_DIR)
  : path.resolve(process.cwd(), "../../data");

function filePath(name: string): string {
  // Имена приходят из кода, но проверка дешёвая и защищает от path traversal.
  if (!/^[a-z0-9][a-z0-9._-]{0,179}$/i.test(name) || name.endsWith(".")) {
    throw new Error("Недопустимое имя файла");
  }
  return path.join(DATA_DIR, name);
}

// Shared across route bundles and development reloads in this Node process.
// The local JSON demo supports one server process per data directory.
const shared = globalThis as typeof globalThis & {
  __lektoriyFileQueues?: Map<string, Promise<unknown>>;
};
const queues = (shared.__lektoriyFileQueues ??= new Map());

async function serialize<T>(target: string, operation: () => Promise<T>): Promise<T> {
  const key = process.platform === "win32" ? target.toLowerCase() : target;
  const previous = queues.get(key) ?? Promise.resolve();
  const pending = previous.catch(() => undefined).then(operation);
  queues.set(key, pending);
  try {
    return await pending;
  } finally {
    if (queues.get(key) === pending) queues.delete(key);
  }
}

function missing(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}

async function readFile<T>(target: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(target, "utf8");
    return JSON.parse(raw) as T;
  } catch (error) {
    if (missing(error)) return structuredClone(fallback);
    throw error;
  }
}

async function writeFile(target: string, value: unknown): Promise<void> {
  const json = JSON.stringify(value, null, 2);
  if (json === undefined) throw new Error("Значение не является JSON");
  await fs.mkdir(DATA_DIR, { recursive: true });
  const temporary = `${target}.${process.pid}.${randomUUID()}.tmp`;
  const handle = await fs.open(temporary, "wx");
  try {
    await handle.writeFile(`${json}\n`, "utf8");
    await handle.close();
    await fs.rename(temporary, target);
  } catch (error) {
    // Only clean up the temporary file this operation successfully created.
    await handle.close().catch(() => undefined);
    await fs.unlink(temporary).catch(() => undefined);
    throw error;
  }
}

export async function readJson<T>(name: string, fallback: T): Promise<T> {
  const target = filePath(name);
  return serialize(target, () => readFile(target, fallback));
}

export async function writeJson(name: string, value: unknown): Promise<void> {
  const target = filePath(name);
  return serialize(target, () => writeFile(target, value));
}

/** Keep the whole read-modify-write operation in the same per-file queue. */
export async function updateJson<T>(
  name: string,
  fallback: T,
  update: (current: T) => T | Promise<T>,
): Promise<T> {
  const target = filePath(name);
  return serialize(target, async () => {
    const current = await readFile(target, fallback);
    const next = await update(current);
    if (next !== current) await writeFile(target, next);
    return next;
  });
}

export async function removeJson(name: string): Promise<void> {
  const target = filePath(name);
  return serialize(target, async () => {
    try {
      await fs.unlink(target);
    } catch (error) {
      if (!missing(error)) throw error;
    }
  });
}

export function dataDirectory(): string {
  return DATA_DIR;
}
