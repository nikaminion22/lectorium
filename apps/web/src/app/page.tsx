import Link from "next/link";
import {
  ChevronRight,
  FileText,
  Image as ImageIcon,
  PlayCircle,
  Star,
} from "lucide-react";

import { PROCESSING_STATUS_LABEL } from "@zachetka/contracts";
import { CURRENT_USER, FAVORITES, SOURCES, TOPICS } from "@zachetka/demo-content";

import { AddSourceButton } from "@/components/add-source-button";
import { DashboardSearch } from "@/components/dashboard-search";
import { Button, Card, DemoBadge, PageTitle, ProgressBar, StatusChip } from "@/components/ui";

const SOURCE_ICON = {
  video: PlayCircle,
  audio: PlayCircle,
  pdf: FileText,
  document: FileText,
  image: ImageIcon,
  link: FileText,
} as const;

export default function DashboardPage() {
  const continueTopic = TOPICS[0];
  const queue = SOURCES.filter((source) => source.status !== "ready");
  const processingCount = queue.filter((source) => source.status !== "needs_attention").length;

  return (
    <div className="flex min-h-screen">
      <div className="min-w-0 flex-1 px-6 pb-16 pt-6 lg:px-8">
        <PageTitle
          sub={`${TOPICS.length} темы в работе · ${processingCount} материала обрабатывается`}
        >
          С возвращением, {CURRENT_USER.name.split(" ")[0]}
        </PageTitle>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <DashboardSearch />
          <AddSourceButton label="Загрузить материалы" variant="primary" />
          <Button disabled aria-describedby="create-topic-unavailable">Создать тему</Button>
        </div>
        <p id="create-topic-unavailable" className="mt-2 text-[12px] text-ink-secondary">Локальная демоверсия. Создание тем и обработка новых источников пока недоступны.</p>

        {continueTopic ? (
          <Card className="mt-6 flex flex-wrap items-center gap-5 p-5">
            <div className="min-w-0 flex-1">
              <p className="text-[12px] text-ink-secondary">{continueTopic.subjectTitle}</p>
              <h2 className="mt-0.5 text-[18px] font-semibold text-ink">{continueTopic.title}</h2>
              <div className="mt-3 flex items-center gap-3">
                <ProgressBar percent={continueTopic.progressPercent} className="w-[180px]" />
                <span className="text-[13px] font-medium text-success-ink">
                  {continueTopic.progressPercent}% изучено
                </span>
              </div>
            </div>
            <Link href={`/topics/${continueTopic.id}?tab=note`} className="inline-flex min-h-11 items-center rounded-[10px] border border-line bg-surface px-4 text-[13px] font-medium hover:bg-surface-muted">
              Продолжить
            </Link>
          </Card>
        ) : null}

        <section className="mt-8">
          <h2 className="text-[16px] font-semibold text-ink">Недавние темы</h2>
          <ul className="mt-3 divide-y divide-line rounded-[12px] border border-line bg-surface">
            {TOPICS.map((topic) => (
              <li key={topic.id}>
                <Link
                  href={`/topics/${topic.id}?tab=note`}
                  className="flex flex-wrap items-center gap-4 px-4 py-3.5 transition-colors hover:bg-surface-muted"
                >
                  <span className="rounded-full border border-line px-2.5 py-0.5 text-[12px] text-ink-secondary">
                    {topic.subjectTitle}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium text-ink">
                      {topic.title}
                    </span>
                    <span className="block text-[12px] text-ink-secondary">
                      {topic.sourceIds.length} источника · {topic.updatedAt}
                    </span>
                  </span>
                  <ProgressBar percent={topic.progressPercent} className="w-[110px]" />
                  <ChevronRight size={16} strokeWidth={1.75} className="text-ink-tertiary" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-8">
          <h2 className="text-[16px] font-semibold text-ink">Последние конспекты</h2>
          <ul className="mt-3 divide-y divide-line rounded-[12px] border border-line bg-surface">
            {FAVORITES.filter((item) => item.kind === "note").map((item) => (
              <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                <FileText size={16} strokeWidth={1.75} className="text-ink-tertiary" />
                <span className="min-w-0 flex-1 truncate text-[14px] text-ink">{item.title}</span>
                <span className="text-[12px] text-ink-tertiary">{item.meta ?? "черновик"}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <aside className="hidden w-[320px] shrink-0 border-l border-line bg-surface xl:block">
        <div className="sticky top-0 max-h-screen overflow-y-auto px-5 py-6 thin-scroll">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-ink">Очередь обработки</h2>
            <DemoBadge />
          </div>

          <ul className="mt-4 space-y-3">
            {queue.map((source) => {
              const Icon = SOURCE_ICON[source.kind];
              return (
                <li key={source.id} className="rounded-[10px] border border-line p-3">
                  <div className="flex items-start gap-2.5">
                    <Icon size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-ink-tertiary" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] text-ink">{source.title}</span>
                      <span className="mt-1.5 block">
                        <StatusChip status={source.status} />
                      </span>
                    </span>
                  </div>
                  {typeof source.progressPercent === "number" ? (
                    <>
                      <ProgressBar
                        percent={source.progressPercent}
                        tone="primary"
                        className="mt-2.5"
                      />
                      <p className="mt-1.5 text-[12px] text-ink-secondary">
                        {PROCESSING_STATUS_LABEL[source.status]} · {source.progressPercent}%
                      </p>
                    </>
                  ) : null}
                  {source.errorMessage ? (
                    <p className="mt-2 text-[12px] text-danger">
                      {source.errorMessage} ·{" "}
                      <button type="button" disabled className="font-medium opacity-60">
                        Повторить
                      </button>
                      <span className="block text-ink-secondary">Обработка показана на демоданных; перезапуск недоступен.</span>
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>

          <div className="mt-7">
            <h3 className="text-[13px] font-semibold text-ink">Избранное</h3>
            <ul className="mt-2.5 space-y-2">
              {FAVORITES.slice(0, 2).map((item) => (
                <li key={item.id} className="flex items-center gap-2.5">
                  <Star size={15} strokeWidth={1.75} className="shrink-0 text-primary" />
                  <span className="min-w-0 flex-1 truncate text-[12.5px] text-ink">
                    {item.title}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </aside>
    </div>
  );
}
