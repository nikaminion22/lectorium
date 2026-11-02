import { NextResponse } from "next/server";

export class ApiError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string) {
    super(message);
  }
}

export function invalid(message = "Некорректные данные запроса"): never {
  throw new ApiError(400, "invalid_body", message);
}

export function conflict(message: string): never {
  throw new ApiError(409, "conflict", message);
}

export function notFound(message = "Запись не найдена"): never {
  throw new ApiError(404, "not_found", message);
}

/** Route boundaries never expose file paths, stack traces or filesystem errors. */
export async function api(action: () => Promise<Response>): Promise<Response> {
  try {
    const response = await action();
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    const safe = error instanceof ApiError
      ? error
      : new ApiError(500, "storage_error", "Не удалось прочитать или сохранить данные. Повторите попытку.");
    return NextResponse.json({ code: safe.code, message: safe.message }, {
      status: safe.status,
      headers: { "Cache-Control": "no-store" },
    });
  }
}

export function object(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) invalid("Ожидается объект");
  return value as Record<string, unknown>;
}

/** Browser-origin guard for the local demo, not authentication or user sessions. */
export function sameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  const target = new URL(request.url);
  // Next may construct request.url using its bind address. Use the browser's
  // Host for origin comparison, allowing only explicit loopback authorities.
  const host = request.headers.get("host") ?? target.host;
  let expectedOrigin: string | undefined;
  if (/^(localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i.test(host)) {
    try { expectedOrigin = new URL(`${target.protocol}//${host}`).origin; } catch { /* Invalid port. */ }
  }
  if (!expectedOrigin || site === "cross-site" || (origin !== null && origin !== expectedOrigin)) {
    throw new ApiError(403, "forbidden_origin", "Изменения разрешены только со страницы локального приложения");
  }
}

export async function body(request: Request): Promise<Record<string, unknown>> {
  sameOrigin(request);
  // Enough for long local transcripts; bound both advertised and actual bytes.
  const limit = 8 * 1024 * 1024;
  if (Number(request.headers.get("content-length")) > limit) {
    throw new ApiError(413, "body_too_large", "Запрос слишком большой");
  }
  if (!request.body) invalid("Ожидается JSON");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      length += chunk.value.byteLength;
      if (length > limit) {
        await reader.cancel();
        throw new ApiError(413, "body_too_large", "Запрос слишком большой");
      }
      chunks.push(chunk.value);
    }
  } finally {
    reader.releaseLock();
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    invalid("Некорректный JSON");
  }
  return object(parsed);
}

export function text(value: unknown, label: string, max = 200, allowEmpty = false): string {
  if (typeof value !== "string" || value.length > max || (!allowEmpty && !value.trim())) {
    invalid(`Некорректное поле ${label}`);
  }
  return value;
}

export function id(value: unknown, label = "id"): string {
  const result = text(value, label, 128);
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(result) || ["constructor", "prototype"].includes(result)) {
    invalid(`Некорректное поле ${label}`);
  }
  return result;
}

export function number(value: unknown, label: string, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > max) {
    invalid(`Некорректное поле ${label}`);
  }
  return value;
}

export function integer(value: unknown, label: string, max = Number.MAX_SAFE_INTEGER): number {
  const result = number(value, label, max);
  if (!Number.isSafeInteger(result)) invalid(`Некорректное поле ${label}`);
  return result;
}

export function boolean(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") invalid(`Некорректное поле ${label}`);
  return value;
}

export function array(value: unknown, label: string, max = 1000): unknown[] {
  if (!Array.isArray(value) || value.length > max) invalid(`Некорректное поле ${label}`);
  return value;
}

export function ids(value: unknown, label: string, max = 1000): string[] {
  const result = array(value, label, max).map((item) => id(item, label));
  if (new Set(result).size !== result.length) invalid(`Повторяющиеся значения ${label}`);
  return result;
}

/** Existing malformed files are server errors, never empty or client errors. */
export function stored<T>(value: T, check: (value: T) => void): T {
  try {
    check(value);
    return value;
  } catch {
    throw new Error("Invalid stored data");
  }
}

export function timestamp(value: unknown, label: string): string {
  const result = text(value, label, 64);
  if (!Number.isFinite(Date.parse(result))) invalid(`Некорректное поле ${label}`);
  return result;
}
