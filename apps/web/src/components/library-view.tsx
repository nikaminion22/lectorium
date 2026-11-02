"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  FileText,
  FolderPlus,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Lock,
  PlayCircle,
  Plus,
  Search,
  Users,
  X,
} from "lucide-react";

import type {
  LibraryFolder,
  LibraryItem,
  LibraryVisibility,
  ProcessingStatus,
  SourceKind,
  StudyProgramme,
  Subject,
} from "@zachetka/contracts";
import {
  CURRENT_USER,
  LIBRARY_FOLDERS,
  LIBRARY_ITEMS,
  SOURCES,
  TOPICS,
} from "@zachetka/demo-content";

import { useProgrammes } from "@/hooks/use-programmes";
import { useSubjects } from "@/hooks/use-subjects";

import { AddSourceButton } from "./add-source-button";
import { Dialog } from "./dialog";
import { Button, Card, Chip, ProgressBar, StatusChip, cx, plural } from "./ui";

const SOURCE_ICON = {
  video: PlayCircle,
  audio: PlayCircle,
  pdf: FileText,
  document: FileText,
  image: ImageIcon,
  link: FileText,
} as const;

const KIND_LABEL: Record<SourceKind, string> = {
  video: "Видео",
  audio: "Аудио",
  pdf: "PDF",
  document: "Документ",
  image: "Изображение",
  link: "Ссылка",
};

/** Demo filtering only; this local application does not enforce access control. */
function isVisibleToCurrentUser(entry: { visibility: LibraryVisibility; ownerId: string }): boolean {
  return entry.visibility === "public" || entry.ownerId === CURRENT_USER.id;
}

/* ----------------------------- Создание папки ----------------------------- */

function CreateFolderModal({
  subjects,
  onClose,
  onCreate,
}: {
  subjects: Subject[];
  onClose: () => void;
  onCreate: (folder: LibraryFolder) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "sub-bio");
  const [hidden, setHidden] = useState(false);
  const [id] = useState(() => `fold-${crypto.randomUUID()}`);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const savingRef = useRef(false);

  async function submit() {
    if (!title.trim() || !subjectId || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      const result = await onCreate({
        id, title: title.trim(), subjectId,
        ownerId: CURRENT_USER.id, ownerName: CURRENT_USER.name,
        visibility: hidden ? "private" : "public",
      });
      if (result.ok) onClose();
      else setError(result.error ?? "Не удалось сохранить папку");
    } catch {
      setError("Не удалось сохранить папку");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <Dialog
      onClose={onClose}
      labelledBy="create-folder-title"
      describedBy="folder-visibility-description"
      closeDisabled={saving}
      className="max-w-[520px]"
    >
      <form onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}>
        <div className="flex items-start justify-between border-b border-line px-6 py-5">
          <h2 id="create-folder-title" className="text-[18px] font-semibold text-ink">
            Создать папку
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Закрыть"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-[10px] text-ink-secondary hover:bg-surface-muted disabled:opacity-50"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        <fieldset disabled={saving} className="space-y-4 px-6 py-5">
          <label className="block text-[13px] font-medium text-ink">
            Название
            <input
              data-dialog-initial-focus
              required
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Например, «Подготовка к сессии»"
              className="mt-1.5 h-9 w-full rounded-[10px] border border-line px-3 text-[13.5px] font-normal outline-none focus:border-primary"
            />
          </label>

          <label className="block text-[13px] font-medium text-ink">
            Предмет
            <select
              value={subjectId}
              onChange={(event) => setSubjectId(event.target.value)}
              className="mt-1.5 h-9 w-full rounded-[10px] border border-line bg-surface px-3 text-[13.5px] font-normal outline-none focus:border-primary"
            >
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.title}
                </option>
              ))}
            </select>
          </label>

          <div className="rounded-[10px] border border-line">
            <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 px-3.5">
              <span className="text-[13.5px] text-ink">Отметить папку как скрытую</span>
              <input
                type="checkbox"
                checked={hidden}
                onChange={() => setHidden((value) => !value)}
                className="size-4 shrink-0 accent-[#4f46e5]"
              />
            </label>
            <p id="folder-visibility-description" className="border-t border-line px-3.5 py-2 text-[12px] text-ink-secondary">
              {hidden
                ? "На диске сохранится отметка «Скрытая»."
                : "На диске сохранится отметка «Общая»."}{" "}
              Это локальное демо для одного пользователя - публикация и защита доступа не реализованы.
            </p>
          </div>
        </fieldset>
        {error ? <p role="alert" className="px-6 pb-3 text-[12.5px] text-danger">{error}. Ввод сохранён в форме - повторите попытку.</p> : null}
        {saving ? <p role="status" className="px-6 pb-3 text-[12.5px] text-ink-secondary">Сохраняем папку на диск. Дождитесь завершения перед закрытием.</p> : null}

        <div className="flex items-center justify-end gap-2 border-t border-line px-6 py-4">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            Отмена
          </Button>
          <Button
            variant="primary"
            type="submit"
            disabled={!title.trim() || !subjectId || saving}
          >
            {saving ? "Сохраняем…" : error ? "Повторить сохранение" : "Создать"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/* ---------------------------- Создание предмета ---------------------------- */

function CreateSubjectModal({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (title: string) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (!title.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      const result = await onCreate(title);
      if (result.ok) onClose();
      else setError(result.error ?? "Не удалось сохранить предмет");
    } catch {
      setError("Не удалось сохранить предмет");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      onClose={onClose}
      labelledBy="create-subject-title"
      describedBy="create-subject-description"
      closeDisabled={saving}
      className="max-w-[480px]"
    >
      <form onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}>
        <div className="flex items-start justify-between border-b border-line px-6 py-5">
          <div>
            <h2 id="create-subject-title" className="text-[18px] font-semibold text-ink">
              Новый предмет
            </h2>
            <p id="create-subject-description" className="mt-0.5 text-[13px] text-ink-secondary">
              Сохранится на диске и появится в фильтре библиотеки и программах обучения.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Закрыть"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-[10px] text-ink-secondary hover:bg-surface-muted disabled:opacity-50"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        <div className="px-6 py-5">
          <label className="block text-[13px] font-medium text-ink">
            Название
            <input
              data-dialog-initial-focus
              required
              disabled={saving}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Например, «Теория вероятностей»"
              className="mt-1.5 h-9 w-full rounded-[10px] border border-line px-3 text-[13.5px] font-normal outline-none focus:border-primary"
            />
          </label>
          {error ? <p role="alert" className="mt-2 text-[12.5px] text-danger">{error}</p> : null}
          {saving ? <p role="status" className="mt-2 text-[12.5px] text-ink-secondary">Сохраняем предмет на диск. Дождитесь завершения перед закрытием.</p> : null}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-line px-6 py-4">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            Отмена
          </Button>
          <Button type="submit" variant="primary" disabled={!title.trim() || saving}>
            {saving ? "Сохраняем…" : error ? "Повторить сохранение" : "Добавить"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/* ------------------------------ Общая лента ------------------------------ */

function SharedLibrary({
  subjects,
  customSubjectIds,
  activeProgramme,
  folders,
  items,
  onCreateFolder,
  onCreateSubject,
  foldersReady,
  subjectsReady,
}: {
  subjects: Subject[];
  customSubjectIds: ReadonlySet<string>;
  activeProgramme: StudyProgramme | null;
  folders: LibraryFolder[];
  items: LibraryItem[];
  onCreateFolder: () => void;
  onCreateSubject: () => void;
  foldersReady: boolean;
  subjectsReady: boolean;
}) {
  const [query, setQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [collapsed, setCollapsed] = useState<string[]>([]);

  const programmeSubjects = useMemo(
    () => new Set(activeProgramme?.subjectIds ?? []),
    [activeProgramme],
  );

  const visibleItems = useMemo(
    () =>
      items.filter((item) => {
        if (!isVisibleToCurrentUser(item)) return false;
        if (subjectFilter === "programme" && !programmeSubjects.has(item.subjectId)) return false;
        if (subjectFilter !== "all" && subjectFilter !== "programme" && item.subjectId !== subjectFilter) {
          return false;
        }
        if (!query.trim()) return true;
        return item.title.toLowerCase().includes(query.trim().toLowerCase());
      }),
    [items, query, subjectFilter, programmeSubjects],
  );

  const grouped = useMemo(() => {
    const bySubject = new Map<string, LibraryItem[]>();
    for (const item of visibleItems) {
      const bucket = bySubject.get(item.subjectId) ?? [];
      bucket.push(item);
      bySubject.set(item.subjectId, bucket);
    }

    return subjects
      .filter((subject) => {
        if (subjectFilter === "programme" && !programmeSubjects.has(subject.id)) return false;
        if (subjectFilter !== "all" && subjectFilter !== "programme" && subject.id !== subjectFilter) {
          return false;
        }
        // Свой только что созданный предмет показываем даже пустым — иначе кажется,
        // что кнопка ничего не сделала.
        return bySubject.has(subject.id) || (!query.trim() && (
          customSubjectIds.has(subject.id) ||
          folders.some((folder) => folder.subjectId === subject.id && isVisibleToCurrentUser(folder))
        ));
      })
      .map((subject) => ({
        subject,
        items: bySubject.get(subject.id) ?? [],
        folders: folders.filter(
          (folder) => folder.subjectId === subject.id && isVisibleToCurrentUser(folder),
        ),
      }));
  }, [visibleItems, folders, subjects, customSubjectIds, subjectFilter, programmeSubjects, query]);

  return (
    <>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="flex h-9 min-w-[220px] flex-1 items-center gap-2 rounded-[10px] border border-line bg-surface px-3 focus-within:border-primary">
          <Search size={15} strokeWidth={1.75} className="text-ink-tertiary" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Поиск по демо-библиотеке"
            aria-label="Поиск по общей библиотеке"
            className="h-full flex-1 bg-transparent text-[13px] outline-none placeholder:text-ink-tertiary"
          />
        </div>

        <select
          value={subjectFilter}
          onChange={(event) => setSubjectFilter(event.target.value)}
          aria-label="Фильтр по предмету"
          className="h-9 rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-primary"
        >
          <option value="all">Предмет: Все</option>
          {activeProgramme ? (
            <option value="programme">Моя программа: {activeProgramme.title}</option>
          ) : null}
          {subjects.map((subject) => (
            <option key={subject.id} value={subject.id}>
              {subject.title}
            </option>
          ))}
        </select>

        <Button
          onClick={onCreateSubject}
          disabled={!subjectsReady}
          aria-describedby={!subjectsReady ? "library-subjects-status" : undefined}
        >
          <Plus size={15} strokeWidth={1.75} />
          Новый предмет
        </Button>

        <Button
          onClick={onCreateFolder}
          disabled={!subjectsReady || !foldersReady}
          aria-describedby={!subjectsReady ? "library-subjects-status" : !foldersReady ? "library-folders-status" : undefined}
        >
          <FolderPlus size={15} strokeWidth={1.75} />
          Создать папку
        </Button>
      </div>
      <p id="library-save-unavailable" className="mt-3 text-[12.5px] text-ink-secondary">
        Сохранение «К себе» пока недоступно. Материалы и счётчики ниже - демонстрационные данные.
      </p>

      {activeProgramme ? (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-[12.5px] text-ink-secondary">
          <GraduationCap size={14} strokeWidth={1.75} className="text-ink-tertiary" />
          Ваша программа обучения: <span className="text-ink">{activeProgramme.title}</span>
          <span className="text-ink-tertiary">
            · {plural(activeProgramme.subjectIds.length, "предмет", "предмета", "предметов")}
          </span>
        </p>
      ) : null}

      {grouped.length === 0 ? (
        <p className="mt-10 text-center text-[14px] text-ink-secondary">
          Ничего не найдено. Измените запрос или снимите фильтр по предмету.
        </p>
      ) : (
        <div className="mt-6 space-y-8">
          {grouped.map(({ subject, items: subjectItems, folders: subjectFolders }) => {
            const isCollapsed = collapsed.includes(subject.id);
            return (
              <section key={subject.id}>
                <button
                  type="button"
                  aria-expanded={!isCollapsed}
                  onClick={() =>
                    setCollapsed((current) =>
                      current.includes(subject.id)
                        ? current.filter((id) => id !== subject.id)
                        : [...current, subject.id],
                    )
                  }
                  className="flex w-full items-center gap-2 border-b border-line pb-2 text-left"
                >
                  <ChevronDown
                    size={16}
                    strokeWidth={2}
                    className={cx(
                      "text-ink-tertiary transition-transform",
                      isCollapsed && "-rotate-90",
                    )}
                  />
                  <h2 className="text-[16px] font-semibold text-ink">{subject.title}</h2>
                  <span className="text-[13px] text-ink-tertiary">{subjectItems.length}</span>
                </button>

                {!isCollapsed && (
                  <>
                    {subjectFolders.length > 0 && (
                      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                        {subjectFolders.map((folder) => {
                          const count = subjectItems.filter(
                            (item) => item.folderId === folder.id,
                          ).length;
                          const isPrivate = folder.visibility === "private";
                          return (
                            <Card key={folder.id} className="p-4">
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-[14px] font-medium text-ink">{folder.title}</p>
                                <Chip tone={isPrivate ? "warning" : "neutral"}>
                                  {isPrivate ? (
                                    <>
                                      <Lock size={11} strokeWidth={2} />
                                      Скрытая (демо)
                                    </>
                                  ) : (
                                    <>
                                      <Globe size={11} strokeWidth={2} />
                                      Общая (демо)
                                    </>
                                  )}
                                </Chip>
                              </div>
                              {folder.description ? (
                                <p className="mt-1.5 text-[12.5px] leading-[1.5] text-ink-secondary">
                                  {folder.description}
                                </p>
                              ) : null}
                              <p className="mt-2.5 text-[12px] text-ink-tertiary">
                                {folder.ownerId === CURRENT_USER.id ? "Ваша папка" : folder.ownerName}{" "}
                                · {plural(count, "материал", "материала", "материалов")}
                              </p>
                            </Card>
                          );
                        })}
                      </div>
                    )}

                    <ul className="mt-4 divide-y divide-line rounded-[12px] border border-line bg-surface">
                      {subjectItems.length === 0 ? (
                        <li className="px-4 py-6 text-center text-[13px] text-ink-secondary">
                          В предмете пока нет лекций. Импорт новых материалов пока недоступен.
                        </li>
                      ) : null}
                      {subjectItems.map((item) => {
                        const Icon = SOURCE_ICON[item.kind];
                        const folder = folders.find((entry) => entry.id === item.folderId);
                        return (
                          <li key={item.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
                            <Icon
                              size={17}
                              strokeWidth={1.75}
                              className="shrink-0 text-ink-tertiary"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-[14px] text-ink sm:truncate">{item.title}</p>
                              <p className="mt-0.5 text-[12px] text-ink-secondary">
                                {[
                                  item.ownerId === CURRENT_USER.id
                                    ? "Вы"
                                    : `Автор: ${item.ownerName}`,
                                  KIND_LABEL[item.kind],
                                  item.meta,
                                  folder?.title,
                                  item.addedAt,
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            </div>
                            {item.visibility === "private" ? (
                              <Chip tone="warning">
                                <Lock size={11} strokeWidth={2} />
                                Скрыто
                              </Chip>
                            ) : (
                              <span className="hidden text-[12px] text-ink-tertiary sm:inline">
                                сохранений в демо: {item.savedCount}
                              </span>
                            )}
                            <Button disabled aria-describedby="library-save-unavailable">
                              <Plus size={14} strokeWidth={2} />
                              К себе
                            </Button>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}

/* ----------------------------- Мои материалы ----------------------------- */

function MyMaterials() {
  const [view, setView] = useState<"table" | "cards">("table");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ProcessingStatus | "all">("all");
  const [selected, setSelected] = useState<string[]>([]);

  const rows = useMemo(
    () =>
      SOURCES.filter((source) => {
        if (status !== "all" && source.status !== status) return false;
        if (!query.trim()) return true;
        return source.title.toLowerCase().includes(query.trim().toLowerCase());
      }),
    [query, status],
  );

  function toggle(id: string) {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  return (
    <>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="flex h-9 min-w-[220px] flex-1 items-center gap-2 rounded-[10px] border border-line bg-surface px-3 focus-within:border-primary">
          <Search size={15} strokeWidth={1.75} className="text-ink-tertiary" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Поиск материалов"
            aria-label="Поиск материалов"
            className="h-full flex-1 bg-transparent text-[13px] outline-none placeholder:text-ink-tertiary"
          />
        </div>

        <select
          value={status}
          onChange={(event) => setStatus(event.target.value as ProcessingStatus | "all")}
          aria-label="Фильтр по статусу"
          className="h-9 rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-primary"
        >
          <option value="all">Статус: Все</option>
          <option value="ready">Готово</option>
          <option value="transcribing">Транскрибируется</option>
          <option value="queued">В очереди</option>
          <option value="needs_attention">Требуется внимание</option>
        </select>

        <div className="inline-flex overflow-hidden rounded-[10px] border border-line">
          <button
            type="button"
            aria-label="Табличный вид"
            aria-pressed={view === "table"}
            onClick={() => setView("table")}
            className={cx(
              "flex size-9 items-center justify-center border-r border-line",
              view === "table" ? "bg-primary-soft text-primary" : "bg-surface text-ink-secondary",
            )}
          >
            <List size={16} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            aria-label="Карточный вид"
            aria-pressed={view === "cards"}
            onClick={() => setView("cards")}
            className={cx(
              "flex size-9 items-center justify-center",
              view === "cards" ? "bg-primary-soft text-primary" : "bg-surface text-ink-secondary",
            )}
          >
            <LayoutGrid size={16} strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="mt-10 text-center text-[14px] text-ink-secondary">
          Ничего не найдено. Измените запрос или фильтр.
        </p>
      ) : view === "table" ? (
        <div className="mt-5 overflow-x-auto rounded-[12px] border border-line bg-surface">
          <table className="w-full min-w-[820px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line text-[12px] text-ink-secondary">
                <th className="w-10 px-4 py-2.5" />
                <th className="px-2 py-2.5 font-medium">Название</th>
                <th className="px-2 py-2.5 font-medium">Тип</th>
                <th className="px-2 py-2.5 font-medium">Тема</th>
                <th className="px-2 py-2.5 font-medium">Размер</th>
                <th className="px-2 py-2.5 font-medium">Статус</th>
                <th className="px-4 py-2.5 font-medium">Добавлен</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((source) => {
                const Icon = SOURCE_ICON[source.kind];
                const topic = TOPICS.find((item) => item.id === source.topicId);
                return (
                  <tr key={source.id} className="border-b border-line last:border-b-0">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selected.includes(source.id)}
                        onChange={() => toggle(source.id)}
                        aria-label={`Выбрать ${source.title}`}
                        className="size-4 accent-[#4f46e5]"
                      />
                    </td>
                    <td className="px-2 py-3">
                      <span className="flex items-center gap-2.5">
                        <Icon size={16} strokeWidth={1.75} className="shrink-0 text-ink-tertiary" />
                        <span className="text-[13.5px] text-ink">{source.title}</span>
                      </span>
                    </td>
                    <td className="px-2 py-3 text-[13px] text-ink-secondary">
                      {KIND_LABEL[source.kind]}
                    </td>
                    <td className="px-2 py-3 text-[13px] text-ink-secondary">
                      {topic?.title ?? "—"}
                    </td>
                    <td className="px-2 py-3 text-[13px] text-ink-secondary">
                      {source.meta || source.sizeLabel}
                    </td>
                    <td className="px-2 py-3">
                      <StatusChip status={source.status} />
                      {typeof source.progressPercent === "number" ? (
                        <ProgressBar
                          percent={source.progressPercent}
                          tone="warning"
                          className="mt-1.5 w-24"
                        />
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-[13px] text-ink-secondary">{source.addedAt}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((source) => {
            const Icon = SOURCE_ICON[source.kind];
            return (
              <Card key={source.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <Icon size={18} strokeWidth={1.75} className="text-ink-tertiary" />
                  <StatusChip status={source.status} />
                </div>
                <p className="mt-3 text-[14px] font-medium text-ink">{source.title}</p>
                <p className="mt-1 text-[12px] text-ink-secondary">
                  {KIND_LABEL[source.kind]} · {source.meta || source.sizeLabel} · {source.addedAt}
                </p>
              </Card>
            );
          })}
        </div>
      )}

      {selected.length > 0 && (
        <div className="sticky bottom-4 z-30 mt-4 flex flex-wrap items-center gap-3 rounded-[12px] border border-line bg-surface px-4 py-2.5 shadow-sm">
          <span className="text-[13px] text-ink">Выбрано: {selected.length}</span>
          <Button disabled aria-describedby="bulk-actions-unavailable">Объединить в тему</Button>
          <Button disabled aria-describedby="bulk-actions-unavailable">Переместить</Button>
          <Button variant="danger" disabled aria-describedby="bulk-actions-unavailable">Удалить</Button>
          <p id="bulk-actions-unavailable" className="w-full text-[12px] text-ink-secondary">
            Объединение, перемещение и удаление материалов пока недоступны. Выбор строк действует только в этой вкладке.
          </p>
        </div>
      )}
    </>
  );
}

/* --------------------------------- Экран --------------------------------- */

const LIBRARY_TABS = [
  ["shared", "Общая библиотека"],
  ["mine", "Мои материалы"],
] as const;

export function LibraryView() {
  const [tab, setTab] = useState<"shared" | "mine">("shared");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [folders, setFolders] = useState<LibraryFolder[]>(LIBRARY_FOLDERS);
  const [createOpen, setCreateOpen] = useState(false);
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const {
    subjects, customIds, createSubject, loaded: subjectsReady,
    loading: subjectsLoading, loadError: subjectsError, retry: retrySubjects,
  } = useSubjects();
  const {
    active: activeProgramme, loading: programmesLoading,
    loadError: programmesError, retryLoad: retryProgrammes,
  } = useProgrammes();
  const [foldersReady, setFoldersReady] = useState(false);
  const [foldersLoading, setFoldersLoading] = useState(true);
  const [foldersError, setFoldersError] = useState("");
  const [foldersRevision, setFoldersRevision] = useState(0);
  const [message, setMessage] = useState("");

  // Созданные папки лежат файлом в папке проекта и подмешиваются к seed-данным.
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/v1/library/folders", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("folders_load_failed");
        const stored = (await response.json()) as { folders?: LibraryFolder[] };
        if (!Array.isArray(stored.folders)) throw new Error("invalid_folders");
        return stored.folders;
      })
      .then((stored) => {
        if (controller.signal.aborted) return;
        setFolders([...LIBRARY_FOLDERS, ...stored]);
        setFoldersReady(true);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFoldersError("Не удалось загрузить сохранённые папки.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setFoldersLoading(false);
      });
    return () => controller.abort();
  }, [foldersRevision]);

  async function createFolder(folder: LibraryFolder) {
    setMessage("");
    try {
      const response = await fetch("/api/v1/library/folders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(folder),
      });
      if (!response.ok) return { ok: false, error: "Не удалось сохранить папку" };
      const created = (await response.json()) as LibraryFolder;
      if (!created.id || !created.title) return { ok: false, error: "Не удалось подтвердить сохранение папки" };
      setFolders((current) => [...current.filter((item) => item.id !== created.id), created]);
      setTab("shared");
      setMessage("Папка сохранена на диске.");
      return { ok: true };
    } catch {
      return { ok: false, error: "Не удалось сохранить папку" };
    }
  }

  const sharedCount = LIBRARY_ITEMS.filter(isVisibleToCurrentUser).length;

  return (
    <div className="px-6 pb-24 pt-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[30px] font-semibold leading-tight tracking-[-0.02em] text-ink">
            Библиотека
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-[13px] text-ink-secondary">
            <Users size={14} strokeWidth={1.75} />
            Демо-библиотека · {plural(sharedCount, "материал", "материала", "материалов")}{" "}
            в {plural(subjects.length, "предмете", "предметах", "предметах")}
          </p>
        </div>
        <AddSourceButton variant="primary" />
      </div>
      <p className="mt-3 text-[12.5px] text-ink-secondary">
        Локальное демо для одного пользователя. Папки, предметы и программы сохраняются на диске.
        Отметки «Общая» и «Скрытая» демонстрируют модель видимости - публикация и защита доступа не реализованы.
      </p>
      <div id="library-subjects-status" className="mt-2 text-[12.5px] text-ink-secondary">
        {subjectsLoading ? <p role="status">Загружаем сохранённые предметы…</p> : null}
        {subjectsError ? (
          <>
            <p role="alert">{subjectsError}</p>
            <Button onClick={retrySubjects}>Повторить загрузку предметов</Button>
          </>
        ) : null}
      </div>
      <div id="library-folders-status" className="mt-2 text-[12.5px] text-ink-secondary">
        {foldersLoading ? <p role="status">Загружаем сохранённые папки…</p> : null}
        {foldersError ? (
          <>
            <p role="alert">{foldersError}</p>
            <Button onClick={() => {
              setFoldersLoading(true);
              setFoldersError("");
              setFoldersRevision((current) => current + 1);
            }}>Повторить загрузку папок</Button>
          </>
        ) : null}
      </div>
      {programmesLoading ? <p role="status" className="mt-2 text-[12.5px] text-ink-secondary">Загружаем программу для фильтра…</p> : null}
      {programmesError ? (
        <div className="mt-2 text-[12.5px] text-ink-secondary">
          <p role="alert">{programmesError}</p>
          <Button onClick={retryProgrammes}>Повторить загрузку программ</Button>
        </div>
      ) : null}
      <p role="status" className="mt-2 text-[12.5px] text-ink-secondary">{message}</p>

      <div
        role="tablist"
        aria-label="Разделы библиотеки"
        className="mt-6 flex gap-6 border-b border-line"
      >
        {LIBRARY_TABS.map(([id, label], index) => (
          <button
            key={id}
            type="button"
            ref={(element) => { tabRefs.current[index] = element; }}
            id={`library-tab-${id}`}
            role="tab"
            aria-selected={tab === id}
            aria-controls={`library-panel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            onKeyDown={(event) => {
              let next: number;
              if (event.key === "ArrowRight") next = (index + 1) % LIBRARY_TABS.length;
              else if (event.key === "ArrowLeft") next = (index - 1 + LIBRARY_TABS.length) % LIBRARY_TABS.length;
              else if (event.key === "Home") next = 0;
              else if (event.key === "End") next = LIBRARY_TABS.length - 1;
              else return;
              event.preventDefault();
              setTab(LIBRARY_TABS[next]![0]);
              tabRefs.current[next]?.focus();
            }}
            className={cx(
              "-mb-px min-h-11 shrink-0 border-b-2 px-0.5 pb-3 text-[14px] transition-colors",
              tab === id
                ? "border-primary font-medium text-primary"
                : "border-transparent text-ink-secondary hover:text-ink",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="library-panel-shared" aria-labelledby="library-tab-shared" hidden={tab !== "shared"} tabIndex={0}>
        {tab === "shared" ? (
          <SharedLibrary
            subjects={subjects}
            customSubjectIds={customIds}
            activeProgramme={activeProgramme}
            folders={folders}
            items={LIBRARY_ITEMS}
            onCreateFolder={() => setCreateOpen(true)}
            onCreateSubject={() => setSubjectModalOpen(true)}
            foldersReady={foldersReady}
            subjectsReady={subjectsReady}
          />
        ) : null}
      </div>
      <div role="tabpanel" id="library-panel-mine" aria-labelledby="library-tab-mine" hidden={tab !== "mine"} tabIndex={0}>
        {tab === "mine" ? <MyMaterials /> : null}
      </div>

      {createOpen && (
        <CreateFolderModal
          subjects={subjects}
          onClose={() => setCreateOpen(false)}
          onCreate={createFolder}
        />
      )}

      {subjectModalOpen && (
        <CreateSubjectModal
          onClose={() => setSubjectModalOpen(false)}
          onCreate={async (title) => {
            setMessage("");
            const result = await createSubject(title);
            if (result.ok) setMessage("Предмет сохранён на диске.");
            return result;
          }}
        />
      )}
    </div>
  );
}
