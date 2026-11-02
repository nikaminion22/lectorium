"use client";

import Link from "next/link";
import { Button } from "@/components/ui";

export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <section className="mx-auto max-w-xl space-y-4 px-6 py-16" role="alert">
    <h1 className="text-2xl font-semibold">Не удалось открыть страницу</h1>
    <p className="text-ink-secondary">Попробуйте ещё раз. Если ошибка повторяется, вернитесь на главную. Не сохранённые изменения могут потребовать повторного ввода.</p>
    <div className="flex flex-wrap items-center gap-4">
      <Button variant="primary" onClick={() => retry()}>Повторить</Button>
      <Link href="/" className="inline-flex min-h-11 items-center text-primary underline">На главную</Link>
    </div>
  </section>;
}
