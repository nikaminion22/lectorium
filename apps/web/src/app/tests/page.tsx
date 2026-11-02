import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { TOPICS, WEAK_SUBTOPICS } from "@zachetka/demo-content";

import { Card, Chip, DemoBadge, PageTitle } from "@/components/ui";

export default function TestsPage() {
  return (
    <div className="px-6 pb-16 pt-6 lg:px-8">
      <PageTitle sub="Вопросы собираются по разделам конспекта, порядок задаётся сохраняемым seed">
        Тесты
      </PageTitle>
      <div className="mt-3">
        <DemoBadge />
      </div>

      <div className="mt-6 grid max-w-[860px] gap-4 sm:grid-cols-2">
        {TOPICS.map((topic) => (
          <Card key={topic.id} className="p-5">
            <p className="text-[12px] text-ink-secondary">{topic.subjectTitle}</p>
            <h2 className="mt-0.5 text-[16px] font-semibold text-ink">{topic.title}</h2>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Chip tone="primary">15 вопросов</Chip>
              <Chip>Средняя</Chip>
            </div>
            <Link
              href={`/topics/${topic.id}?tab=test`}
              className="mt-4 inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline"
            >
              Перейти к тесту
              <ChevronRight size={15} strokeWidth={2} />
            </Link>
          </Card>
        ))}
      </div>

      <section className="mt-8 max-w-[860px]">
        <h2 className="text-[16px] font-semibold text-ink">Слабые темы</h2>
        <ul className="mt-3 divide-y divide-line rounded-[12px] border border-line bg-surface">
          {WEAK_SUBTOPICS.map((item) => (
            <li key={item.title} className="flex items-center justify-between px-4 py-3">
              <span className="text-[14px] text-ink">{item.title}</span>
              <Chip
                tone={item.accuracy < 50 ? "danger" : item.accuracy < 70 ? "warning" : "success"}
              >
                {item.accuracy}%
              </Chip>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
