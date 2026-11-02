"use client";

import { useRef, useState } from "react";
import { FileText, UploadCloud, X } from "lucide-react";

import { TOPICS } from "@zachetka/demo-content";

import { useSubjects } from "@/hooks/use-subjects";

import { Dialog } from "./dialog";
import { Button, Chip, DemoBadge, cx } from "./ui";

/** Planned formats are shown as a preview until import is implemented. */
const ACCEPTED_FORMATS = [
  "PDF",
  "DOCX",
  "PPTX",
  "TXT",
  "MD",
  "EPUB",
  "MP3",
  "M4A",
  "WAV",
  "MP4",
  "MOV",
  "JPG",
  "PNG",
  "HEIC",
  "Скан",
  "YouTube",
  "Ссылка",
];

type Mode = "files" | "link" | "text";

interface QueuedFile {
  id: string;
  name: string;
  sizeLabel: string;
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} ГБ`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} МБ`;
  return `${Math.max(1, Math.round(bytes / 1024))} КБ`;
}

export function AddSourceModal({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<Mode>("files");
  const [dragActive, setDragActive] = useState(false);
  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const { subjects, loading, loadError, retry } = useSubjects();
  const [link, setLink] = useState("");
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  function enqueue(files: FileList | null) {
    if (!files) return;
    const added: QueuedFile[] = Array.from(files).map((file, index) => ({
      id: `${Date.now()}-${index}-${file.name}`,
      name: file.name,
      sizeLabel: formatSize(file.size),
    }));
    setQueue((current) => [...current, ...added]);
  }

  return (
    <Dialog
      onClose={onClose}
      labelledBy="add-source-title"
      describedBy="source-import-unavailable"
      className="max-w-[640px]"
    >
        <div className="flex items-start justify-between border-b border-line px-6 py-5">
          <h2 id="add-source-title" className="text-[18px] font-semibold text-ink">
            Добавить источник
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-[10px] text-ink-secondary hover:bg-surface-muted"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        <div className="px-6 py-5">
          <p id="source-import-unavailable" className="mb-4 text-[13px] leading-relaxed text-ink-secondary">
            Импорт файлов, ссылок и текста пока недоступен. Здесь можно проверить выбор -
            источники не загружаются, не сохраняются и не обрабатываются. При закрытии выбор будет сброшен.
          </p>
          <div role="group" aria-label="Способ добавления" className="inline-flex overflow-hidden rounded-[10px] border border-line">
            {(
              [
                ["files", "Файлы"],
                ["link", "Ссылка"],
                ["text", "Текст"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                onClick={() => setMode(value)}
                className={cx(
                  "min-h-11 border-r border-line px-4 py-2 text-[13px] last:border-r-0 transition-colors",
                  mode === value
                    ? "bg-primary-soft font-medium text-primary"
                    : "bg-surface text-ink-secondary hover:bg-surface-muted",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {mode === "files" && (
            <>
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragActive(false);
                  enqueue(event.dataTransfer.files);
                }}
                className={cx(
                  "mt-5 flex h-[180px] flex-col items-center justify-center rounded-[12px] border-[1.5px] border-dashed px-6 text-center transition-colors",
                  dragActive ? "border-primary bg-primary-soft/50" : "border-line bg-surface-muted",
                )}
              >
                <UploadCloud size={26} strokeWidth={1.75} className="text-ink-tertiary" />
                <p className="mt-3 text-[15px] font-medium text-ink">Перетащите файлы сюда</p>
                <p className="mt-1 text-[13px] text-ink-secondary">
                  или{" "}
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="min-h-11 font-medium text-primary hover:underline"
                  >
                    выберите на устройстве
                  </button>
                </p>
                <input
                  ref={inputRef}
                  type="file"
                  multiple
                  hidden
                  onChange={(event) => {
                    enqueue(event.target.files);
                    event.target.value = "";
                  }}
                />
              </div>

              <p className="mt-3 text-[12px] text-ink-secondary">Планируемые форматы импорта:</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {ACCEPTED_FORMATS.map((format) => (
                  <Chip key={format}>{format}</Chip>
                ))}
              </div>

              {queue.length > 0 && (
                <ul aria-label="Выбранные файлы" aria-live="polite" className="mt-4 space-y-2">
                  {queue.map((file) => (
                    <li
                      key={file.id}
                      className="flex items-center gap-3 rounded-[10px] border border-line px-3 py-2.5"
                    >
                      <FileText size={18} strokeWidth={1.75} className="shrink-0 text-ink-tertiary" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] text-ink">{file.name}</span>
                        <span className="mt-1 block text-[12px] text-ink-secondary">Выбран на устройстве - не загружен</span>
                      </span>
                      <span className="shrink-0 text-[12px] text-ink-tertiary">
                        {file.sizeLabel}
                      </span>
                      <button
                        type="button"
                        aria-label={`Убрать ${file.name}`}
                        onClick={() =>
                          setQueue((current) => current.filter((item) => item.id !== file.id))
                        }
                        className="inline-flex size-11 shrink-0 items-center justify-center text-ink-tertiary hover:text-danger"
                      >
                        <X size={15} strokeWidth={1.75} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {mode === "link" && (
            <div className="mt-5">
              <label htmlFor="source-link" className="text-[13px] font-medium text-ink">
                Ссылка на лекцию
              </label>
              <input
                id="source-link"
                type="url"
                value={link}
                onChange={(event) => setLink(event.target.value)}
                placeholder="https://www.youtube.com/watch?v=…"
                className="mt-2 h-10 w-full rounded-[10px] border border-line px-3 text-[13px] outline-none focus:border-primary"
              />
              <p className="mt-2 text-[12px] text-ink-tertiary">
                Ссылка остаётся в этой форме. Загрузка по ссылке пока недоступна.
              </p>
            </div>
          )}

          {mode === "text" && (
            <div className="mt-5">
              <label htmlFor="source-text" className="text-[13px] font-medium text-ink">
                Текст лекции
              </label>
              <textarea
                id="source-text"
                rows={6}
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder="Вставьте конспект, расшифровку или фрагмент учебника"
                className="mt-2 w-full resize-y rounded-[10px] border border-line px-3 py-2.5 text-[13px] outline-none focus:border-primary"
              />
            </div>
          )}

          {loading ? <p role="status" className="mt-3 text-[12px] text-ink-secondary">Загружаем список предметов…</p> : null}
          {loadError ? (
            <div className="mt-3 space-y-2">
              <p role="alert" className="text-[12px] text-danger">{loadError}</p>
              <Button onClick={retry}>Повторить загрузку предметов</Button>
            </div>
          ) : null}
          <p id="source-options-unavailable" className="mt-5 text-[12px] text-ink-secondary">
            Настройки источника, обработка и публикация будут доступны после реализации импорта.
            Локальное демо не публикует материалы и не разграничивает доступ между пользователями.
          </p>
          <fieldset disabled aria-describedby="source-options-unavailable" className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="text-[13px] text-ink">
              Предмет
              <select
                defaultValue="sub-bio"
                className="mt-1.5 h-9 w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] outline-none focus:border-primary"
              >
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-[13px] text-ink">
              Тема
              <select className="mt-1.5 h-9 w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] outline-none focus:border-primary">
                {TOPICS.filter((topic) => topic.subjectId === "sub-bio").map((topic) => (
                  <option key={topic.id}>{topic.title}</option>
                ))}
                <option>Новая тема…</option>
              </select>
            </label>
            <label className="text-[13px] text-ink">
              Язык
              <select className="mt-1.5 h-9 w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] outline-none focus:border-primary">
                <option>Русский</option>
                <option>English</option>
              </select>
            </label>
            <label className="text-[13px] text-ink">
              Описание (необязательно)
              <input className="mt-1.5 h-9 w-full rounded-[10px] border border-line px-3 text-[13px] outline-none focus:border-primary" />
            </label>
          </fieldset>

          <label className="mt-4 flex items-center gap-2.5 text-[13.5px] text-ink-secondary">
            <input
              type="checkbox"
              disabled
              aria-describedby="source-options-unavailable"
              className="size-4 accent-[#4f46e5]"
            />
            Начать обработку сразу после загрузки
          </label>

          <label className="mt-3 flex min-h-11 items-center gap-2.5 text-[13.5px] text-ink-secondary">
            <input type="checkbox" disabled aria-describedby="source-options-unavailable" className="size-4 accent-[#4f46e5]" />
            Добавить в общую библиотеку
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-6 py-4">
          <DemoBadge />
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={onClose}>
              Отмена
            </Button>
            <Button
              variant="primary"
              disabled
              aria-describedby="source-import-unavailable"
            >
              {mode === "files" && queue.length > 0
                ? `Добавить ${queue.length} ${queue.length === 1 ? "файл" : "файла"}`
                : "Добавить"}
            </Button>
          </div>
        </div>
    </Dialog>
  );
}
