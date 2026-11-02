import { notFound } from "next/navigation";

import { PHOTOSYNTHESIS_NOTE, SOURCES, TOPICS } from "@zachetka/demo-content";

import { TopicWorkspace, type TabId } from "@/components/topic-workspace";

const VALID_TABS: TabId[] = ["overview", "sources", "transcript", "note", "test"];

export default async function TopicPage({
  params,
  searchParams,
}: {
  params: Promise<{ topicId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { topicId } = await params;
  const { tab } = await searchParams;

  const topic = TOPICS.find((item) => item.id === topicId);
  if (!topic) notFound();

  const sources = SOURCES.filter((source) => topic.sourceIds.includes(source.id));
  const initialTab = VALID_TABS.includes(tab as TabId) ? (tab as TabId) : "note";

  return (
    <TopicWorkspace
      key={topic.id}
      topic={topic}
      sources={sources}
      note={topic.id === PHOTOSYNTHESIS_NOTE.topicId ? PHOTOSYNTHESIS_NOTE : null}
      initialTab={initialTab}
    />
  );
}
