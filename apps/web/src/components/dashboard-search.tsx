"use client";

import Link from "next/link";
import { useState } from "react";
import { Search } from "lucide-react";
import { SOURCES, TOPICS } from "@zachetka/demo-content";

const entries = [
  ...TOPICS.map((topic) => ({ id: topic.id, title: topic.title, label: "Тема", href: `/topics/${topic.id}?tab=note` })),
  ...SOURCES.filter((source) => source.topicId).map((source) => ({ id: source.id, title: source.title, label: "Источник", href: `/topics/${source.topicId}?tab=sources#source-${source.id}` })),
];

export function DashboardSearch() {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLocaleLowerCase("ru");
  const results = needle ? entries.filter((entry) => entry.title.toLocaleLowerCase("ru").includes(needle)) : [];
  return (
    <div className="relative min-w-0 basis-full xl:flex-1">
      <div className="flex min-h-11 items-center gap-2 rounded-[10px] border border-line bg-surface px-3 focus-within:border-primary">
        <Search size={16} strokeWidth={1.75} className="shrink-0 text-ink-secondary" />
        <input aria-label="Глобальный поиск" aria-describedby="dashboard-search-help" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Поиск по названиям тем и источников" className="min-w-0 flex-1 bg-transparent py-3 text-[13px] outline-none" />
      </div>
      <p id="dashboard-search-help" className="sr-only">Поиск по названиям демонстрационных тем и источников.</p>
      {needle && <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-[10px] border border-line bg-surface p-2">
        <p role="status" className="px-2 py-1 text-[12px] text-ink-secondary">{results.length ? `Найдено: ${results.length}` : "Ничего не найдено"}</p>
        <ul>{results.map((entry) => <li key={entry.id}><Link href={entry.href} className="block min-h-11 rounded-md px-2 py-2 text-[13px] hover:bg-primary-soft"><span className="block font-medium">{entry.title}</span><span className="text-[12px] text-ink-secondary">{entry.label}</span></Link></li>)}</ul>
        <button type="button" onClick={() => setQuery("")} className="min-h-11 px-2 text-[13px] text-primary">Закрыть результаты</button>
      </div>}
    </div>
  );
}
