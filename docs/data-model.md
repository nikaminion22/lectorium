# Модель данных

Схема ещё не реализована — база отключена по решению заказчика. Документ фиксирует целевое
состояние, а типы в `packages/contracts` намеренно повторяют его формы, чтобы переход
на репозитории не потребовал переписывать интерфейс.

## Общие правила

- Первичные ключи — UUIDv7 (индекс-дружественный порядок).
- Все временные метки — `timestamptz`.
- Все основные таблицы несут `workspace_id`, хотя сейчас workspace один.
- Уникальные ограничения объявляются вместе с `workspace_id`.
- `created_at` и `updated_at` обязательны; `deleted_at` — только там, где нужен soft delete
  (`sources`, `topics`, `notes`).
- Миграции генерируются и коммитятся как SQL. `schema push` в production запрещён.

## Identity

`users`, `workspaces`, `workspace_members`, `user_preferences`.

Seed: пользователь «Анна К.», один workspace, предмет «Биология».

## Учебный контент

`subjects`, `topics`, `topic_progress`, `sources`, `source_assets`, `topic_sources`,
`processing_jobs`, `processing_job_steps`, `transcripts`, `transcript_segments`,
`notes`, `note_versions`, `note_sections`, `citations`, `favorites`.

Решения:

- `topics.progress_percent` — **денормализованное** значение, обновляется транзакционно
  вместе с записью в `topic_progress`. Единственный источник истины — `topic_progress`;
  колонка существует ради списков без агрегатов.
- `citations` хранит `source_id` и опционально `page_number`, `start_ms`, `end_ms`,
  `segment_id`, `label`. Цитата — самостоятельная сущность, а не подстрока в тексте:
  в интерфейсе она уже отрисована отдельным интерактивным чипом.
- Каждое изменение конспекта создаёт запись в `note_versions`. Правка раздела не затирает
  предыдущую версию.
- Бинарные файлы в PostgreSQL не хранятся: `source_assets` держит только метаданные и путь
  в storage-адаптере.

## Предметы и программы обучения

`subjects` пополняется пользователями: базовый набор приходит из seed, добавленные предметы
лежат в том же справочнике. Уникальность названия проверяется в пределах `workspace_id`.

`study_programmes` — именованный набор предметов («Прикладная информатика, 1 курс»):
`id`, `title`, `description`, `owner_id`, `workspace_id`. Связь с предметами —
через `programme_subjects (programme_id, subject_id)`, а не массивом в колонке.

Активная программа пользователя — `user_preferences.active_programme_id`. Она не ограничивает
доступ к материалам, только фильтрует выдачу библиотеки: лекции по-прежнему открыты всем.

## Общая библиотека

`library_folders`, `library_items`, `library_saves`.

Решения:

- `library_items.visibility` — `public` по умолчанию: лекция открыта всем пользователям сайта.
- `library_folders.visibility = 'private'` скрывает папку и все её материалы от всех, кроме
  владельца. Приватность материала наследуется от папки — отдельного «скрытого материала
  в публичной папке» не существует.
- `library_items` ссылается на `sources` владельца, но живёт отдельно: удаление материала
  из личных источников не должно молча ломать чужие сохранения.
- `library_saves` (кто забрал лекцию себе) даёт счётчик «сохранили N» и связь с `sources`
  того, кто забрал.
- Запросы к библиотеке фильтруются предикатом
  `visibility = 'public' OR owner_id = :currentUserId` — это единственное место, где
  workspace-изоляция сознательно ослаблена ради совместного доступа.

## Тесты

`quizzes`, `quiz_versions`, `questions`, `question_options`, `quiz_attempts`,
`attempt_questions`, `attempt_answers`.

Решения:

- `quiz_versions` неизменяема после начала первой попытки.
- Фактический порядок вопросов и вариантов конкретной попытки сохраняется в
  `attempt_questions` — результат не должен меняться после обновления страницы.
- `quiz_versions.seed` хранит seed рандомизации, чтобы вариант можно было воспроизвести.

## Помощник и аудит

`assistant_threads`, `assistant_messages`, `assistant_message_citations`, `audit_events`.

`audit_events` пишется при удалении источника, правке конспекта, создании и завершении
попытки, изменении настроек.

## Соответствие текущим типам

| Таблица | Тип в `@zachetka/contracts` |
|---|---|
| `subjects` | `Subject` |
| `topics` + `topic_progress` | `Topic` |
| `sources` + `processing_jobs` | `Source` |
| `notes` + `note_sections` | `Note`, `NoteSection` |
| `citations` | `Citation` |
| `transcript_segments` | `TranscriptSegment` |
| `questions` + `question_options` | `Question`, `QuestionOption` |
| `quizzes` + `quiz_versions` | `Quiz`, `QuizSettings` |
| `quiz_attempts` + `attempt_answers` | `AttemptResult`, `AttemptAnswer` |
| `assistant_messages` | `AssistantMessage` |
| `favorites` | `FavoriteEntry` |
