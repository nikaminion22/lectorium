# Master prompt для Claude Code: «Зачётка AI»

> Использование: передай Claude Code этот промпт вместе с приложенным референсом интерфейса. Референс — визуальный источник истины. Текущий этап — интерфейс, реальные взаимодействия и PostgreSQL. Внешние интеграции, публичный API, транскрибация и реальные AI-провайдеры выполняются позднее.

---

## Роль Claude

Ты — principal product engineer, senior frontend engineer, UX/UI designer и архитектор данных. Твоя задача — создать production-quality проект веб-приложения «Зачётка AI» по приложенному визуальному референсу.

Не ограничивайся статическим макетом. Создай рабочее приложение, в котором интерфейсные действия корректно проходят через backend и сохраняются в PostgreSQL. При этом на текущем этапе **не подключай внешние AI/API-сервисы, SaaS-интеграции, webhooks, публичные SDK и провайдеров транскрибации**.

Ключевая цель текущего этапа:

> Точно воспроизвести дизайн и пользовательские сценарии, сделать все основные кнопки и состояния рабочими, связать их с базой данных и подготовить архитектурные границы для будущего AI/API-слоя без преждевременной реализации интеграций.

## Непереговорные ограничения

1. Сначала открой и визуально изучи приложенный референс. Не делай выводы только по имени файла.
2. Если изображение недоступно, остановись и попроси пользователя приложить его повторно. Не выдумывай визуальную систему.
3. Референс определяет композицию, плотность, типографику, палитру, размеры зон и визуальную иерархию.
4. Не создавай маркетинговый лендинг. Нужен интерфейс самого продукта.
5. Язык интерфейса по умолчанию — русский. Не используй Lorem Ipsum.
6. Не добавляй роли преподавателя, ученика, администратора, электронный журнал, социальную ленту, оценки класса или LMS-функции.
7. Продукт сейчас персональный, но схема данных должна быть готова к нескольким workspace в будущем.
8. Не делай «мёртвые» кнопки. Каждый интерактивный элемент должен:
   - выполнять реальное действие;
   - открывать реальный экран, меню или модальное окно;
   - менять и сохранять состояние в PostgreSQL;
   - либо быть явно disabled с понятным объяснением.
9. Не имитируй подключённый AI. Для UX-проверки используй только явно названный `DemoContentProvider`, который детерминированно создаёт демонстрационные данные и сохраняет их в БД.
10. Не подключай Anthropic, OpenAI, Google, Deepgram, AssemblyAI, облачный OCR, внешние webhooks и публичный API на этом этапе.
11. Не переходи к микросервисам без реальной необходимости. Начни с модульного монолита и отдельно разворачиваемых `web` и `api`.
12. Не меняй выбранный стек молча. Сначала выполни архитектурную проверку из раздела ниже.
13. После плана продолжай реализацию. Не останавливайся на scaffold, README или статических экранах.

---

## 1. Проверка стека до начала реализации

Основной рекомендуемый стек:

### TypeScript-first modular monorepo

- Node.js: актуальная Active LTS-версия, совместимая с выбранными пакетами; зафиксировать точную версию.
- Monorepo: `pnpm workspaces` + Turborepo.
- Web: Next.js 16.3.x Active LTS, App Router, React 19.2.x, TypeScript strict.
- UI: Tailwind CSS 4.3.x, Radix UI primitives/shadcn-style local components, Lucide Icons.
- Работа с серверным состоянием: TanStack Query.
- Формы и валидация: React Hook Form + Zod.
- API: NestJS с Fastify adapter, REST `/api/v1`, OpenAPI-спецификация.
- База: PostgreSQL 18.x.
- ORM: Drizzle ORM + versioned SQL migrations через Drizzle Kit.
- Тесты web: Vitest, React Testing Library, Playwright.
- Тесты API: Vitest или Jest + Supertest/Fastify inject + Testcontainers.
- Локальная среда: Docker Compose.
- Наблюдаемость на текущем этапе: структурированные логи, request ID, health/readiness endpoints.

Почему это основной вариант:

- один язык и общие типы на текущем UI/DB-этапе;
- отдельный backend не привязывает интерфейс к Next.js Server Actions;
- NestJS даёт модульные границы и готовый OpenAPI-контракт для будущих клиентов;
- Fastify обеспечивает лёгкий и быстрый HTTP-слой;
- PostgreSQL остаётся переносимым и не привязывает проект к конкретному BaaS;
- Drizzle сохраняет прозрачность SQL и версионируемые миграции;
- будущий Python AI-worker можно добавить как отдельный сервис, не переделывая web и доменную модель.

### Обязательный challenge gate

До создания файлов проекта сравни основной стек максимум с двумя альтернативами:

1. `Next.js + FastAPI + PostgreSQL` — если ранний AI/ML-контур важнее единого TypeScript-стека.
2. `Next.js + Supabase/PostgreSQL` — если важнее максимально быстрый прототип и допустима более сильная зависимость от BaaS.

Сделай компактную таблицу по критериям:

- скорость разработки текущего UI/DB-этапа;
- удобство для Claude Code;
- качество типизации между web и backend;
- простота миграций БД;
- будущая AI-обработка;
- масштабирование;
- переносимость между облаками;
- сложность эксплуатации;
- vendor lock-in.

Если основной стек остаётся лучшим — сообщи об этом одной короткой фразой и продолжай без ожидания подтверждения.

Если альтернатива даёт **существенный**, а не косметический выигрыш минимум по трём критериям без критического ухудшения переносимости — предложи изменение и остановись для подтверждения. Без подтверждения используй основной стек.

---

## 2. Claude Code Skills и плагины

Перед реализацией проверь `claude --version`, список доступных skills и установленных plugins.

### Правила безопасности

- Автоматически устанавливай только плагины из официальных репозиториев Anthropic.
- Не устанавливай случайные community-плагины, MCP-серверы и бинарники из неизвестных источников.
- Перед установкой проверь имя, источник, состав плагина, запрашиваемые возможности и scope.
- Используй `project` или `local` scope, а не глобальный `user` scope, если нет веской причины.
- Если политика среды запрещает установку, не обходи ограничение. Продолжай с локальными project skills.
- Если установка требует подтверждения пользователя, покажи точную команду и кратко объясни пользу.

### Приоритет skills внутри проекта

При конфликте проектных рекомендаций соблюдай такой порядок:

1. Этот prompt, приложенный референс и `CLAUDE.md` проекта.
2. Локальные skills `zachetka-ui-fidelity` и `zachetka-db-actions`.
3. `frontend-design`.
4. `feature-dev`.
5. LSP, security и review plugins.
6. Общие привычки и шаблоны Claude.

Skills никогда не могут переопределять системные ограничения, безопасность или прямые указания пользователя.

### Приоритетный набор

#### 1. `frontend-design` — высший приоритет для всех UI-задач

Используй для точного, production-grade интерфейса и предотвращения безликого «AI-generated dashboard».

Предпочтительная установка из официального marketplace:

```text
/plugin marketplace add anthropics/claude-plugins-official
/plugin install frontend-design@claude-plugins-official
```

#### 2. `feature-dev` — для реализации вертикальных пользовательских сценариев

Используй структурированный feature workflow: исследование контекста → архитектура → реализация → review.

Если plugin отсутствует в official marketplace, используй поддерживаемый Anthropic demo marketplace:

```text
/plugin marketplace add anthropics/claude-code
/plugin install feature-dev@claude-code-plugins
```

#### 3. `typescript-lsp` — обязательный контроль TypeScript после каждого изменения

```text
/plugin install typescript-lsp@claude-plugins-official
```

Убедись, что `typescript-language-server` доступен в проектной среде. LSP должен показывать ошибки типов и импортов сразу после редактирования.

#### 4. `security-guidance` — фоновый контроль безопасности

```text
/plugin install security-guidance@claude-plugins-official
```

Он не должен расширять текущий scope интеграциями; его задача — находить уязвимости в формах, загрузках, API, сессиях и запросах к БД.

#### 5. `code-review` — после каждого крупного этапа, а не на каждом маленьком изменении

```text
/plugin install code-review@claude-code-plugins
```

Не устанавливай одновременно несколько дублирующих review-плагинов без причины. Если `code-review` недоступен, используй `pr-review-toolkit` как замену.

#### 6. `skill-creator` — для создания двух проектных skills

```text
/plugin install skill-creator@claude-plugins-official
```

После установки выполни `/reload-plugins`, если Claude Code это потребует.

### Создай и проверь два project skills

Храни их в репозитории, чтобы правила работали у всей команды:

```text
.claude/skills/zachetka-ui-fidelity/SKILL.md
.claude/skills/zachetka-db-actions/SKILL.md
```

#### `zachetka-ui-fidelity`

Skill должен автоматически применяться при создании или изменении React/Next.js-компонентов и требовать:

- открывать референс перед визуальными решениями;
- сохранять трёхколоночную композицию и дизайн-токены;
- использовать реальный русский контент;
- не превращать интерфейс в сетку одинаковых карточек;
- делать screenshot QA при 1440×1024;
- проверять spacing, размеры колонок, типографику, границы, радиусы, focus/hover/active states;
- не использовать emoji, ASCII-иконки, самодельные SVG и случайные иллюстрации;
- использовать единый набор Lucide icons;
- проверять responsive-переходы на 1280, 1024, 768 и 390 px.

#### `zachetka-db-actions`

Skill должен автоматически применяться при добавлении кнопок, форм, меню, drag-and-drop, переключателей и mutations. Для каждого интерактивного элемента он обязан проверять:

- что существует явный action map;
- какой endpoint вызывается;
- какая таблица/агрегат изменяется;
- какая транзакция используется;
- есть ли loading, success, empty, disabled и error states;
- блокируются ли повторные отправки;
- есть ли optimistic update только там, где возможен безопасный rollback;
- сохраняется ли действие после обновления страницы;
- записывается ли audit event для существенных изменений;
- есть ли интеграционный или E2E-тест;
- отсутствуют ли мёртвые кнопки и ложные success-состояния.

Если `skill-creator` доступен, создай несколько should-trigger/should-not-trigger кейсов и проверь оба skills. Не трать время на сложный benchmark, если базовое срабатывание и качество уже подтверждены.

---

## 3. Визуальный контракт референса

Приложенный референс показывает основной экран темы «Фотосинтез» в desktop-приложении.

### Desktop-композиция

Целевой viewport для визуальной проверки: `1440 × 1024`.

Основная сетка при ширине от 1280 px:

```text
220px navigation | minmax(0, 1fr) workspace | 320px assistant
```

Это не три плавающие карточки, а единая рабочая поверхность с тонкими вертикальными разделителями.

### Левая навигация

- ширина около 220 px;
- фон почти белый;
- логотип: индиго-иконка открытой книги и текст «Зачётка AI»;
- пункты: «Главная», «Библиотека», «Темы», «Конспекты», «Тесты», «Избранное»;
- активный пункт «Конспекты» имеет светло-индиговую подложку, индиго-текст и иконку;
- внизу — «Настройки» и подпись «Профиль и данные»;
- спокойные line icons, без emoji;
- большие кликабельные области и мягкие hover/focus-состояния.

### Центральная рабочая область

Верхняя часть:

- breadcrumb: «Биология / Фотосинтез»;
- заголовок «Фотосинтез»;
- прогресс `68% изучено` с зелёной линией;
- справа основная кнопка «Создать тест»;
- вторичная кнопка «Добавить источник»;
- overflow-меню;
- вкладки: «Обзор», «Источники», «Транскрипция», «Конспект», «Тест»;
- активная вкладка «Конспект» подчёркнута индиго.

Ниже центральная зона делится на:

- узкое оглавление около 150 px;
- основную колонку конспекта комфортной ширины;
- тонкий вертикальный разделитель.

Оглавление:

- «Кратко»;
- «Световая фаза»;
- «Темновая фаза»;
- «Ключевые термины»;
- «Самопроверка».

Основной контент:

- метка «Создано ИИ», но без визуального шума;
- заголовки и читаемый long-form текст;
- ссылки-цитаты на источники: «Лекция 3 · 12:42», «Глава 5 · стр. 86», «Фото конспекта»;
- inline-actions: «Редактировать», «Сократить», «Подробнее»;
- разделы «Кратко», «Световая фаза», «Темновая фаза», «Ключевые термины», «Самопроверка»;
- цитаты должны быть отдельными интерактивными сущностями, а не частью произвольной строки.

### Правая панель помощника

- ширина около 320 px;
- заголовок «Помощник по теме»;
- подпись о том, что ответы основаны на материалах темы;
- история вопроса и ответа;
- источники ответа с названием файла, страницей или таймкодом;
- действия «Скопировать ответ» и оценка полезности;
- поле «Спросить по материалам…»;
- ниже список «Источники темы».

На текущем этапе помощник использует `DemoContentProvider`. Интерфейс обязан явно показывать demo-режим в developer environment и не выдавать его за подключённый AI.

### Дизайн-токены

Используй референс как финальный источник. Начальная калибровка:

```css
--background: #f8f8f6;
--surface: #ffffff;
--text-primary: #18191d;
--text-secondary: #71717a;
--border: #e7e7e4;
--primary: #4f46e5;
--primary-hover: #4338ca;
--primary-soft: #eef0ff;
--success: #22c55e;
--warning: #f59e0b;
--danger: #dc2626;
```

- шрифт: Inter или визуально максимально близкий системный fallback;
- базовый размер текста: 14–16 px;
- сетка: 8 px;
- радиусы: 10–14 px только там, где нужны;
- границы тонкие и нейтральные;
- тени почти отсутствуют;
- основной CTA может иметь очень сдержанный индиго-переход, как в референсе;
- не добавляй яркие градиенты, glassmorphism, 3D, тяжёлые тени или декоративные иллюстрации.

### Responsive

- `>= 1280`: три постоянные колонки.
- `1024–1279`: правая панель открывается как drawer; левый sidebar остаётся компактным.
- `768–1023`: sidebar схлопывается; оглавление становится горизонтальным/выдвижным.
- `< 768`: одна колонка; вкладки прокручиваются горизонтально; помощник — bottom sheet; основные CTA закреплены удобно, но не перекрывают контент.
- Проверить также 390×844 без имитации корпуса телефона.

---

## 4. Текущий продуктовый scope

### Реализовать сейчас

1. Dashboard.
2. Библиотека материалов.
3. Создание темы.
4. Добавление источника и сохранение его метаданных.
5. Экран обработки и реальные статусы jobs в БД.
6. Рабочее пространство темы.
7. Вкладки «Обзор», «Источники», «Транскрипция», «Конспект», «Тест».
8. Редактирование и версионирование конспекта.
9. Демо-генерация конспекта через локальный `DemoContentProvider`.
10. Создание, настройка и прохождение теста.
11. Рандомизация вопросов и вариантов ответа.
12. Сохранение попыток и результатов.
13. Избранное.
14. Настройки профиля и данных.
15. Пустые, loading, success, disabled и error states.

### Не реализовывать сейчас

- внешние LLM API;
- реальную транскрибацию;
- облачный OCR;
- embeddings и vector search;
- RAG;
- публичные API keys;
- webhooks;
- OAuth для сторонних приложений;
- SDK для внешних клиентов;
- Kafka/NATS/Temporal/Redis без доказанной необходимости;
- биллинг и подписки;
- командные workspace и роли в UI;
- production Kubernetes/Terraform;
- внешние системы аналитики и мониторинга.

Архитектурные интерфейсы для этих функций можно объявить, но не нужно писать фиктивные интеграции или добавлять неиспользуемую инфраструктуру.

---

## 5. Архитектура проекта

Используй Turborepo и pnpm workspaces:

```text
zachetka-ai/
├─ apps/
│  ├─ web/                    # Next.js App Router
│  └─ api/                    # NestJS + Fastify
├─ packages/
│  ├─ ui/                     # компоненты и design tokens
│  ├─ db/                     # Drizzle schema, client, migrations, seeds
│  ├─ contracts/              # DTO/Zod/OpenAPI-derived contracts
│  ├─ api-client/             # типизированный клиент web → api
│  ├─ config/                 # shared ESLint/TS/Tailwind configuration
│  └─ testing/                # fixtures и test utilities
├─ .claude/
│  └─ skills/
├─ docs/
│  ├─ reference/
│  ├─ architecture.md
│  ├─ data-model.md
│  └─ action-map.md
├─ docker-compose.yml
├─ pnpm-workspace.yaml
├─ turbo.json
├─ CLAUDE.md
├─ .env.example
└─ README.md
```

### Модули API

- `identity` — текущий пользователь и workspace boundary;
- `subjects` — предметы;
- `topics` — темы и прогресс;
- `sources` — метаданные источников;
- `processing-jobs` — этапы и статусы demo-обработки;
- `transcripts` — сегменты и правки;
- `notes` — конспекты, разделы и версии;
- `citations` — связи контента с источниками;
- `quizzes` — тесты и версии;
- `attempts` — прохождения и ответы;
- `favorites` — избранное;
- `assistant` — demo-вопросы и ответы;
- `audit` — существенные пользовательские действия.

Не связывай модули через прямой импорт внутренних repository-классов. Используй публичные application services и явные контракты.

---

## 6. Модель данных PostgreSQL

Используй UUIDv7 или другой индекс-дружественный UUID, timestamptz, внешние ключи, ограничения и индексы. Все основные таблицы должны содержать `workspace_id`, даже если сейчас используется один workspace.

Минимальные таблицы:

### Identity

- `users`
- `workspaces`
- `workspace_members`
- `user_preferences`

### Learning content

- `subjects`
- `topics`
- `topic_progress`
- `sources`
- `source_assets`
- `topic_sources`
- `processing_jobs`
- `processing_job_steps`
- `transcripts`
- `transcript_segments`
- `notes`
- `note_versions`
- `note_sections`
- `citations`
- `favorites`

### Quiz

- `quizzes`
- `quiz_versions`
- `questions`
- `question_options`
- `quiz_attempts`
- `attempt_questions`
- `attempt_answers`

### Assistant and audit

- `assistant_threads`
- `assistant_messages`
- `assistant_message_citations`
- `audit_events`

### Требования к данным

- хранить `created_at`, `updated_at`; `deleted_at` только там, где нужен soft delete;
- уникальные ограничения должны учитывать `workspace_id`;
- `topics.progress_percent` либо вычислять, либо обновлять транзакционно — выбери один источник истины и документируй;
- citations должны хранить `source_id`, опционально `page_number`, `start_ms`, `end_ms`, `segment_id`, `label`;
- версии теста неизменяемы после начала попытки;
- порядок вопросов и ответов конкретной попытки сохраняется в БД;
- randomization использует сохраняемый seed, чтобы результат можно было воспроизвести;
- каждое изменение конспекта создаёт версию или контролируемую ревизию;
- миграции генерируются и коммитятся как SQL; не используй schema push в production.

Добавь seed для пользователя «Анна К.», предмета «Биология» и темы «Фотосинтез».

Источники seed:

- «Лекция 3 — Фотосинтез.mp4»;
- «Глава 5 — Биология растений.pdf»;
- «Фото конспекта.jpg».

---

## 7. DemoContentProvider

Создай доменный интерфейс, который в будущем можно заменить AI-провайдером, но сейчас реализуй только локальную детерминированную версию.

```ts
interface ContentGenerationProvider {
  generateTranscript(input: GenerateTranscriptInput): Promise<TranscriptDraft>;
  generateNote(input: GenerateNoteInput): Promise<NoteDraft>;
  generateQuiz(input: GenerateQuizInput): Promise<QuizDraft>;
  answerFromTopic(input: TopicQuestionInput): Promise<TopicAnswer>;
}
```

`DemoContentProvider` должен:

- работать без сети и API keys;
- генерировать одинаковый результат для одинакового seed/input;
- использовать реалистичный русский контент по фотосинтезу;
- создавать корректные citations;
- сохранять результаты через те же application services и repositories, которые позже будет использовать реальный provider;
- искусственно показывать короткие этапы прогресса только в developer/demo mode;
- никогда не называться «Anthropic», «OpenAI» или «настоящий ИИ»;
- отображать в dev-интерфейсе тонкую метку `Demo provider`.

---

## 8. REST API текущего этапа

Создай внутренний REST API `/api/v1` и OpenAPI-документ. Публичным API продукт пока не является.

Минимальные endpoints:

```text
GET    /api/v1/me
GET    /api/v1/dashboard

GET    /api/v1/subjects
POST   /api/v1/subjects

GET    /api/v1/topics
POST   /api/v1/topics
GET    /api/v1/topics/:topicId
PATCH  /api/v1/topics/:topicId
DELETE /api/v1/topics/:topicId

GET    /api/v1/topics/:topicId/sources
POST   /api/v1/topics/:topicId/sources
PATCH  /api/v1/sources/:sourceId
DELETE /api/v1/sources/:sourceId
POST   /api/v1/sources/:sourceId/retry

GET    /api/v1/topics/:topicId/jobs
POST   /api/v1/topics/:topicId/demo-process

GET    /api/v1/topics/:topicId/transcript
PATCH  /api/v1/transcript-segments/:segmentId

GET    /api/v1/topics/:topicId/note
POST   /api/v1/topics/:topicId/note/demo-generate
PATCH  /api/v1/note-sections/:sectionId
POST   /api/v1/note-sections/:sectionId/rewrite-demo
GET    /api/v1/notes/:noteId/versions

POST   /api/v1/topics/:topicId/quizzes/demo-generate
GET    /api/v1/quizzes/:quizId
POST   /api/v1/quizzes/:quizId/attempts
PUT    /api/v1/attempts/:attemptId/answers/:attemptQuestionId
POST   /api/v1/attempts/:attemptId/complete
GET    /api/v1/attempts/:attemptId/result

POST   /api/v1/topics/:topicId/assistant/demo-message

POST   /api/v1/favorites
DELETE /api/v1/favorites/:favoriteId

GET    /api/v1/settings
PATCH  /api/v1/settings
```

Требования:

- DTO с runtime validation;
- единый формат ошибок с `code`, `message`, `details`, `requestId`;
- корректные HTTP status codes;
- pagination для списков;
- транзакции для составных mutations;
- защита от двойной отправки;
- optimistic concurrency/version для редактируемых конспектов;
- request ID;
- Swagger UI только в development;
- сгенерированный типизированный клиент для web;
- web не импортирует repository/db напрямую.

---

## 9. Action map: кнопки и база данных

До реализации создай `docs/action-map.md`. Для каждого элемента укажи:

```text
Screen → Control → User intent → API endpoint → DB mutation/query → UI states → Test
```

Обязательно включи:

- навигацию sidebar;
- глобальный поиск;
- «Добавить источник»;
- удаление и замена источника;
- «Начать обработку»;
- retry processing step;
- вкладки темы;
- переход по citation к странице/таймкоду/сегменту;
- «Редактировать»;
- «Сократить» и «Подробнее» через demo provider;
- «Скопировать»;
- «В избранное»;
- «Создать тест»;
- настройки теста;
- выбор ответа;
- пропуск вопроса;
- завершение теста;
- повторное прохождение;
- новый рандомизированный вариант;
- вопрос помощнику в demo mode;
- оценку полезности ответа;
- настройки профиля.

Ни одна кнопка не считается готовой без записи в action map и проверки persistence после перезагрузки страницы.

---

## 10. Экраны и сценарии

### Dashboard

- приветствие;
- глобальный поиск;
- «Загрузить материалы»;
- «Продолжить изучение»;
- недавние темы;
- очередь обработки;
- последние конспекты;
- данные загружаются из API.

### Библиотека

- карточный и табличный режим;
- фильтры по предмету, типу, дате и статусу;
- сортировка;
- поиск;
- массовое выделение;
- объединение источников в тему;
- empty/loading/error states.

### Добавление источника

Текущий этап должен сохранять метаданные в БД. Если реализуется локальная загрузка файла, используй безопасный dev storage adapter и лимиты; не храни бинарные файлы в PostgreSQL.

Поля:

- название;
- формат;
- размер или продолжительность;
- язык;
- предмет;
- тема;
- статус;
- описание;
- demo processing mode.

### Обработка

Статусы:

- `queued` — «В очереди»;
- `extracting` — «Извлекается текст»;
- `transcribing` — «Транскрибируется»;
- `classifying` — «Определяются темы»;
- `generating_note` — «Создаётся конспект»;
- `generating_quiz` — «Создаётся тест»;
- `ready` — «Готово»;
- `needs_attention` — «Требуется внимание»;
- `failed` — «Ошибка».

В demo mode статусы должны последовательно записываться в `processing_job_steps`; UI должен получать актуальное состояние polling или SSE. Не добавляй Redis только ради demo-прогресса.

### Рабочее пространство темы

Максимально близко к приложенному референсу. Реализуй все вкладки:

- «Обзор»;
- «Источники»;
- «Транскрипция»;
- «Конспект»;
- «Тест».

### Транскрипция

- сегменты;
- говорящий;
- start/end timestamps;
- редактирование;
- поиск;
- отметка low confidence;
- переход по таймкоду;
- demo-данные сохраняются в БД.

### Конспект

- оглавление;
- sections;
- citations;
- edit mode;
- version history;
- действия «Сократить» и «Подробнее» через demo provider;
- copy;
- favorite;
- переход к source context;
- экспорт может быть disabled с подписью «Будет добавлено на следующем этапе», если полноценный экспорт не входит в текущую итерацию.

### Тест

Настройки:

- подтемы;
- 10/15/20 вопросов;
- базовая/средняя/высокая сложность;
- типы заданий;
- лимит времени;
- подсказки;
- показывать ответ сразу;
- перемешивать вопросы;
- перемешивать варианты;
- создавать новый вариант при каждом запуске.

Рандомизация выполняется на backend. Сохраняй seed и фактический порядок. Результат не должен меняться после обновления страницы.

### Результаты

- процент;
- правильные ответы;
- время;
- разбор ошибок;
- объяснение;
- citations;
- рекомендации;
- «Пройти ещё раз»;
- «Создать новый вариант».

---

## 11. UX-состояния

Для всех mutations:

- hover;
- keyboard focus;
- pressed;
- loading;
- success;
- validation error;
- server error;
- retry;
- disabled;
- empty;
- stale/concurrent edit conflict, если применимо.

Правила:

- не показывай success до подтверждения backend;
- предотвращай double-submit;
- при optimistic update обеспечь rollback;
- toast не должен быть единственным подтверждением — состояние экрана тоже обновляется;
- ошибки сохраняют введённые данные;
- destructive actions требуют подтверждения;
- после мутации данные корректны после hard refresh.

---

## 12. Доступность и качество интерфейса

- WCAG 2.2 AA по контрасту и клавиатурной навигации;
- semantic HTML;
- корректные labels и descriptions;
- focus visible;
- touch targets не менее 44×44 px;
- reduced motion;
- aria-live для processing/progress;
- модальные окна удерживают focus и возвращают его инициатору;
- tabs, menus, tooltips и dialogs используют доступные Radix primitives;
- никакой зависимости от цвета как единственного носителя статуса.

---

## 13. Безопасность текущего этапа

- в development можно использовать seeded owner session;
- production build не должен молча запускаться с dev-auth bypass;
- валидируй все DTO;
- параметризованные запросы через Drizzle;
- workspace isolation во всех repositories;
- ограничения MIME, размера и имени файла;
- защита от path traversal;
- не логируй содержимое материалов и чувствительные данные;
- secrets только через environment variables;
- `.env.example` без реальных ключей;
- CSRF/CORS/session strategy документировать;
- rate limiting можно добавить на mutation endpoints без Redis для single-instance dev;
- audit events для delete, edit note, create/complete attempt и settings changes.

---

## 14. Тестирование

### Unit

- randomization с seed;
- scoring;
- progress calculation;
- citation mapping;
- demo provider;
- validation schemas;
- workspace scoping.

### Integration

- repositories с реальным PostgreSQL через Testcontainers;
- API endpoints;
- транзакции;
- migrations up/down или forward-only verification;
- optimistic concurrency;
- persistence после повторного чтения.

### E2E Playwright

Минимальные сценарии:

1. Открыть Dashboard → перейти к теме «Фотосинтез».
2. Добавить источник → увидеть его после hard refresh.
3. Запустить demo processing → пройти статусы → получить конспект.
4. Отредактировать раздел → обновить страницу → увидеть сохранённый текст.
5. Перейти по citation → открыть правильный источник/сегмент.
6. Создать тест → пройти → получить результат.
7. Запустить новый вариант → убедиться, что порядок изменился и сохраняется.
8. Добавить конспект в избранное → проверить Library/Favorites.
9. Вызвать API error fixture → увидеть корректное recoverable error state.

### Visual QA

- сделать screenshot основного экрана при 1440×1024;
- открыть reference и screenshot вместе;
- сравнить композицию, пропорции колонок, padding, высоту header/tabs, типографику, цвета, границы и радиусы;
- исправить заметные расхождения;
- повторить сравнение;
- добавить стабильные visual snapshots для ключевых viewport;
- screenshot сам по себе не считается сравнением.

---

## 15. Порядок реализации

### Этап 0 — Preflight

1. Проверить окружение и reference.
2. Проверить/установить skills и plugins.
3. Выполнить challenge gate стека.
4. Создать `CLAUDE.md` с текущими ограничениями.
5. Создать два project skills.
6. Создать `docs/action-map.md`, `architecture.md`, `data-model.md`.

### Этап 1 — Foundation

1. Monorepo.
2. Web/API/db packages.
3. Design tokens.
4. PostgreSQL + migrations + seed.
5. API error format и typed client.
6. Основной app shell из референса.

### Этап 2 — Reference vertical slice

1. Тема «Фотосинтез».
2. Sources.
3. Demo processing.
4. Transcript.
5. Note + citations + editing/versioning.
6. Assistant demo panel.
7. Test generation, attempt, result.

### Этап 3 — Остальные экраны

1. Dashboard.
2. Library.
3. Topics.
4. Favorites.
5. Settings.
6. Responsive modes.

### Этап 4 — Verification

1. Unit/integration/E2E.
2. Lint/typecheck/build.
3. Visual comparison.
4. Security review.
5. Code review.
6. README и handoff.

### Этап 5 — Зарезервировано, сейчас не выполнять

1. Реальные AI/transcription/OCR providers.
2. Object storage production adapter.
3. RAG/embeddings.
4. Public API keys и OAuth clients.
5. Webhooks и SDK.
6. Temporal/queue infrastructure.
7. Observability exporters.
8. Production cloud deployment.

---

## 16. Команды и критерии готовности

Подготовь понятные команды, например:

```bash
pnpm install
docker compose up -d postgres
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm test:e2e
pnpm build
```

Точные команды могут отличаться, но должны запускаться из корня monorepo.

Проект считается готовым на текущем этапе, только если:

- приложение запускается одной документированной последовательностью;
- PostgreSQL поднимается локально;
- миграции применяются с чистой БД;
- seed создаёт reference-тему;
- основные кнопки работают через API и БД;
- нет мёртвых primary/secondary actions;
- состояние сохраняется после hard refresh;
- demo provider работает без внешних ключей;
- тесты проходят;
- lint/typecheck/build проходят;
- основной экран визуально сопоставлен с reference;
- нет горизонтального overflow на целевых viewport;
- OpenAPI документ генерируется, но внешние интеграции не реализованы;
- README объясняет архитектуру, запуск и границы текущего этапа.

---

## 17. Формат отчёта Claude после работы

В финале сообщи кратко:

1. какой стек выбран и почему;
2. какие skills/plugins установлены и применены;
3. какие экраны и действия готовы;
4. какие таблицы и миграции созданы;
5. какие проверки прошли;
6. какие расхождения с reference остались;
7. что сознательно отложено до этапа интеграций;
8. одну конкретную рекомендацию для следующего шага.

Не утверждай, что функция готова, если она является demo, mock или placeholder. Всегда явно различай:

- working production logic;
- deterministic demo logic;
- disabled future functionality.

Начни с изучения reference, preflight skills и challenge gate. Затем продолжай реализацию выбранного vertical slice до рабочего и проверенного состояния.
