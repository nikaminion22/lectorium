"use client";

import { useRef, useState } from "react";
import { GraduationCap, Plus, Trash2, X } from "lucide-react";

import { useProgrammes } from "@/hooks/use-programmes";
import { useSubjects } from "@/hooks/use-subjects";

import { Dialog } from "./dialog";
import { Button, Chip, EmptyState, cx, plural } from "./ui";

function CreateProgrammeModal({
  subjects,
  onClose,
  onCreate,
}: {
  subjects: { id: string; title: string }[];
  onClose: () => void;
  onCreate: (input: { title: string; description?: string; subjectIds: string[] }) => Promise<{
    ok: boolean;
    error?: string;
  }>;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function toggle(id: string) {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  async function submit() {
    if (saving || !title.trim() || selected.length === 0) return;
    setSaving(true);
    setError("");
    try {
      const result = await onCreate({ title, description, subjectIds: selected });
      if (result.ok) onClose();
      else setError(result.error ?? "Не удалось сохранить программу");
    } catch {
      setError("Не удалось сохранить программу");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      onClose={onClose}
      labelledBy="create-programme-title"
      describedBy="create-programme-description"
      closeDisabled={saving}
      className="max-w-[560px]"
    >
      <form onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}>
        <div className="flex items-start justify-between border-b border-line px-6 py-5">
          <div>
            <h2 id="create-programme-title" className="text-[18px] font-semibold text-ink">
              Новая программа обучения
            </h2>
            <p id="create-programme-description" className="mt-0.5 text-[13px] text-ink-secondary">
              Набор предметов, по которому вы учитесь в этом семестре. Сохраняется на диске.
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

        <fieldset disabled={saving} className="space-y-4 px-6 py-5">
          <label className="block text-[13px] font-medium text-ink">
            Название
            <input
              data-dialog-initial-focus
              required
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Например, «Прикладная информатика, 1 курс»"
              className="mt-1.5 h-9 w-full rounded-[10px] border border-line px-3 text-[13.5px] font-normal outline-none focus:border-primary"
            />
          </label>

          <label className="block text-[13px] font-medium text-ink">
            Описание (необязательно)
            <input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="mt-1.5 h-9 w-full rounded-[10px] border border-line px-3 text-[13.5px] font-normal outline-none focus:border-primary"
            />
          </label>

          <fieldset>
            <legend className="text-[13px] font-medium text-ink">Предметы программы</legend>
            <div className="mt-2 grid gap-1 sm:grid-cols-2">
              {subjects.map((subject) => (
                <label
                  key={subject.id}
                  className="flex min-h-11 cursor-pointer items-center gap-2.5 text-[13.5px] text-ink"
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(subject.id)}
                    onChange={() => toggle(subject.id)}
                    className="size-4 accent-[#4f46e5]"
                  />
                  {subject.title}
                </label>
              ))}
            </div>
            <p className="mt-2 text-[12px] text-ink-secondary">
              Выбрано: {plural(selected.length, "предмет", "предмета", "предметов")}
            </p>
          </fieldset>

          <p className="text-[12px] text-ink-secondary">Для создания укажите название и выберите хотя бы один предмет.</p>
        </fieldset>
        {error ? <p role="alert" className="px-6 pb-3 text-[12.5px] text-danger">{error}. Ввод сохранён в форме - повторите попытку.</p> : null}
        {saving ? <p role="status" className="px-6 pb-3 text-[12.5px] text-ink-secondary">Сохраняем программу на диск. Дождитесь завершения перед закрытием.</p> : null}

        <div className="flex items-center justify-end gap-2 border-t border-line px-6 py-4">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            Отмена
          </Button>
          <Button
            variant="primary"
            type="submit"
            disabled={!title.trim() || selected.length === 0 || saving}
          >
            {saving ? "Сохраняем…" : error ? "Повторить сохранение" : "Создать программу"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function ProgrammesSection() {
  const {
    subjects, loaded: subjectsReady, loading: subjectsLoading,
    loadError: subjectsError, retry: retrySubjects,
  } = useSubjects();
  const {
    programmes, activeId, createProgramme, selectProgramme, removeProgramme,
    loaded, loading, loadError, retryLoad, saving, mutationError, message, retryMutation,
  } = useProgrammes();
  const [open, setOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const [failedDelete, setFailedDelete] = useState<{ id: string; title: string } | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const deletingRef = useRef(false);

  async function confirmDelete() {
    if (!deleteTarget || saving || deletingRef.current) return;
    deletingRef.current = true;
    setDeleteError("");
    try {
      const result = await removeProgramme(deleteTarget.id);
      if (result.ok) {
        setDeleteTarget(null);
        setFailedDelete(null);
      } else {
        setFailedDelete(deleteTarget);
        setDeleteError(result.error ?? "Не удалось удалить программу");
      }
    } catch {
      setFailedDelete(deleteTarget);
      setDeleteError("Не удалось удалить программу");
    } finally {
      deletingRef.current = false;
    }
  }

  function closeDelete() {
    if (!saving && !deletingRef.current) setDeleteTarget(null);
  }

  const titleById = new Map(subjects.map((subject) => [subject.id, subject.title]));

  return (
    <section id="programmes">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-semibold text-ink">Программы обучения</h2>
          <p className="mt-0.5 text-[13px] text-ink-secondary">
            Набор предметов, по которому вы учитесь. Активная программа фильтрует библиотеку.
          </p>
        </div>
        <Button onClick={() => setOpen(true)} disabled={!loaded || !subjectsReady || saving} aria-describedby="programmes-request-status">
          <Plus size={15} strokeWidth={1.75} />
          Создать программу
        </Button>
      </div>
      <div id="programmes-request-status" className="mt-3 space-y-2 text-[12.5px] text-ink-secondary">
        {loading || subjectsLoading ? <p role="status">Загружаем сохранённые программы и предметы…</p> : null}
        {loadError ? (
          <>
            <p role="alert">{loadError}</p>
            <Button onClick={retryLoad}>Повторить загрузку программ</Button>
          </>
        ) : null}
        {subjectsError ? (
          <>
            <p role="alert">{subjectsError}</p>
            <Button onClick={retrySubjects}>Повторить загрузку предметов</Button>
          </>
        ) : null}
        {mutationError && !deleteTarget ? (
          <>
            <p role="alert">{mutationError}</p>
            <Button onClick={() => {
              if (failedDelete) {
                setDeleteError("");
                setDeleteTarget(failedDelete);
              } else retryMutation();
            }} disabled={saving}>Повторить изменение программы</Button>
          </>
        ) : null}
        <p role="status">{saving ? "Сохраняем изменения программы…" : message}</p>
      </div>

      {!loaded ? null : programmes.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            icon={<GraduationCap size={26} strokeWidth={1.75} />}
            title="Программ пока нет"
            description="Соберите предметы своего курса в программу, чтобы библиотека показывала только их."
          />
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-line rounded-[12px] border border-line bg-surface">
          {programmes.map((programme) => {
            const isActive = programme.id === activeId;
            return (
              <li key={programme.id} className="flex flex-wrap items-start gap-3 px-4 py-3.5">
                <label className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-[10px] hover:bg-surface-muted">
                  <span className="sr-only">Сделать «{programme.title}» активной программой</span>
                  <input
                    type="radio"
                    name="active-programme"
                    checked={isActive}
                    disabled={saving || !loaded}
                    aria-describedby="programmes-request-status"
                    onChange={() => {
                      setFailedDelete(null);
                      void selectProgramme(programme.id);
                    }}
                    className="size-4 accent-[#4f46e5]"
                  />
                </label>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className={cx("text-[14.5px] text-ink", isActive && "font-medium")}>
                      {programme.title}
                    </p>
                    {isActive ? <Chip tone="primary">Активная</Chip> : null}
                  </div>
                  {programme.description ? (
                    <p className="mt-0.5 text-[12.5px] text-ink-secondary">
                      {programme.description}
                    </p>
                  ) : null}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {programme.subjectIds.map((subjectId) => (
                      <Chip key={subjectId}>{titleById.get(subjectId) ?? (subjectsReady ? "Предмет недоступен" : "Название предмета не загружено")}</Chip>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={saving || !loaded}
                  aria-describedby="programmes-request-status"
                  onClick={() => {
                    setDeleteError("");
                    setDeleteTarget({ id: programme.id, title: programme.title });
                  }}
                  aria-label={`Удалить программу «${programme.title}»`}
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-[10px] text-ink-tertiary transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                >
                  <Trash2 size={16} strokeWidth={1.75} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {open && (
        <CreateProgrammeModal
          subjects={subjects}
          onClose={() => setOpen(false)}
          onCreate={(input) => {
            setFailedDelete(null);
            return createProgramme(input);
          }}
        />
      )}
      {deleteTarget ? (
        <Dialog
          onClose={closeDelete}
          labelledBy="delete-programme-title"
          describedBy="delete-programme-description"
          closeDisabled={saving}
          className="max-w-[480px] p-6"
        >
          <h2 id="delete-programme-title" className="text-[18px] font-semibold text-ink">Удалить программу?</h2>
          <p id="delete-programme-description" className="mt-3 text-[13px] text-ink-secondary">
            Программа «{deleteTarget.title}» будет удалена с диска. Предметы и материалы останутся. Это действие нельзя отменить.
          </p>
          {deleteError ? <p role="alert" className="mt-3 text-[13px] text-danger">{deleteError}. Программа остаётся в списке; можно повторить удаление.</p> : null}
          {saving ? <p role="status" className="mt-3 text-[13px] text-ink-secondary">Удаляем программу…</p> : null}
          <div className="mt-5 flex flex-wrap gap-2">
            <Button data-dialog-initial-focus disabled={saving} onClick={closeDelete}>Отмена</Button>
            <Button variant="danger" disabled={saving} onClick={confirmDelete}>
              {saving ? "Удаляем…" : deleteError ? "Повторить удаление" : "Удалить программу"}
            </Button>
          </div>
        </Dialog>
      ) : null}
    </section>
  );
}
