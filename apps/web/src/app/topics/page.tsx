import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { TOPICS } from "@zachetka/demo-content";

import { PageTitle, ProgressBar, StatusChip } from "@/components/ui";
import { WithAssistant } from "@/components/with-assistant";

export default function TopicsPage() {
  return (
    <WithAssistant>
    <div className="px-6 pb-24 pt-6 lg:px-8 xl:pb-16">
      <PageTitle sub={`${TOPICS.length} темы`}>Темы</PageTitle>

      <ul className="mt-6 max-w-[860px] divide-y divide-line rounded-[12px] border border-line bg-surface">
        {TOPICS.map((topic) => (
          <li key={topic.id}>
            <Link
              href={`/topics/${topic.id}?tab=note`}
              className="flex flex-wrap items-center gap-4 px-4 py-4 transition-colors hover:bg-surface-muted"
            >
              <span className="rounded-full border border-line px-2.5 py-0.5 text-[12px] text-ink-secondary">
                {topic.subjectTitle}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium text-ink">{topic.title}</span>
                <span className="block text-[12px] text-ink-secondary">
                  {topic.sourceIds.length} источника · {topic.updatedAt}
                </span>
              </span>
              <StatusChip status={topic.status} />
              <ProgressBar percent={topic.progressPercent} className="w-[110px]" />
              <ChevronRight size={16} strokeWidth={1.75} className="text-ink-tertiary" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
    </WithAssistant>
  );
}
