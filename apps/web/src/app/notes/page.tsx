import Link from "next/link";
import { ChevronRight, FileText } from "lucide-react";

import { PHOTOSYNTHESIS_NOTE, TOPICS } from "@zachetka/demo-content";

import { DemoBadge, PageTitle, ProgressBar } from "@/components/ui";
import { WithAssistant } from "@/components/with-assistant";

export default function NotesPage() {
  return (
    <WithAssistant>
    <div className="px-6 pb-24 pt-6 lg:px-8 xl:pb-16">
      <div className="flex items-center gap-3">
        <PageTitle sub="Конспекты собираются из загруженных материалов и хранят ссылки на источники">
          Конспекты
        </PageTitle>
      </div>
      <div className="mt-3">
        <DemoBadge />
      </div>

      <ul className="mt-6 max-w-[860px] divide-y divide-line rounded-[12px] border border-line bg-surface">
        {TOPICS.map((topic) => {
          const ready = topic.status === "ready";
          return (
            <li key={topic.id}>
              <Link
                href={`/topics/${topic.id}?tab=note`}
                className="flex flex-wrap items-center gap-4 px-4 py-4 transition-colors hover:bg-surface-muted"
              >
                <FileText size={18} strokeWidth={1.75} className="shrink-0 text-ink-tertiary" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium text-ink">
                    {topic.title} — конспект
                  </span>
                  <span className="block text-[12.5px] text-ink-secondary">
                    {ready
                      ? `${PHOTOSYNTHESIS_NOTE.sections.length} разделов · версия ${PHOTOSYNTHESIS_NOTE.version} · ${PHOTOSYNTHESIS_NOTE.updatedAt}`
                      : "Конспект появится после обработки материалов"}
                  </span>
                </span>
                <ProgressBar percent={topic.progressPercent} className="w-[110px]" />
                <ChevronRight size={16} strokeWidth={1.75} className="text-ink-tertiary" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
    </WithAssistant>
  );
}
