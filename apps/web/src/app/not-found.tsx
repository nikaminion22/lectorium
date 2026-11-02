import Link from "next/link";

export default function NotFound() {
  return <section className="mx-auto max-w-xl space-y-4 px-6 py-16">
    <p className="text-sm text-ink-secondary">404</p>
    <h1 className="text-2xl font-semibold">Страница не найдена</h1>
    <p className="text-ink-secondary">Такой темы или раздела нет. Проверьте ссылку или выберите материал в библиотеке.</p>
    <div className="flex flex-wrap gap-4">
      <Link href="/" className="inline-flex min-h-11 items-center text-primary underline">На главную</Link>
      <Link href="/library" className="inline-flex min-h-11 items-center text-primary underline">В библиотеку</Link>
    </div>
  </section>;
}
