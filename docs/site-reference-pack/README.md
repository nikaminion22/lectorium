# Референсы сайта «Лекторий»

Комплект собран для проектирования связанного приложения. Снимки показывают историческую локальную сборку до релизных исправлений 4 октября 2026, а папка `source/` хранит исходный визуальный референс и снимки документов. Текущие изменения и проверки описаны в `../release-report.md`; этот комплект не подтверждает готовность новой сборки.

Дополнено 4 октября 2026 года: 51 снимок интерфейса, 1 исходный визуальный макет, 5 исходных документов и 4 обзорных листа. Снимки 01-42 сохранены из предыдущего комплекта; 43-51 сняты 4 октября на изолированных данных. Это материалы сайта «Лекторий», а не утверждённый дизайн мобильного приложения.

Начните с [`index.html`](index.html) - локальной галереи с поиском и фильтрами. Она работает без сервера и подключения к интернету. Для передачи разработчику: [`VERIFIED_HANDOFF.md`](VERIFIED_HANDOFF.md), [`REVIEW_BACKLOG.md`](REVIEW_BACKLOG.md) и [`manifest.json`](manifest.json) с размерами и контрольными суммами изображений.

## Быстрый просмотр

![Основные desktop-экраны](00-contact-sheet-desktop.jpg)

![Диалоги и действия](00-contact-sheet-dialogs.jpg)

![Мобильные экраны](00-contact-sheet-mobile.jpg)

![Прохождение теста и результат](00-contact-sheet-quiz.jpg)

Полноразмерные снимки находятся в папке [`screenshots`](screenshots/). Заметки для переноса решений в приложение - в [`APP_BINDING_NOTES.md`](APP_BINDING_NOTES.md).

## Исходный референс

- [`source/topic-note-1440-original.jpg`](source/topic-note-1440-original.jpg) - исходный макет рабочего пространства темы. Файл `C:\Projects\Mindtest\Референс1.jpg` и каноническая копия проекта имели одинаковый SHA-256, поэтому в комплект положена одна копия.
- [`source/site-image-prompts.md`](source/site-image-prompts.md) - промты для экранов и responsive-вариантов.
- [`source/site-product-and-design-requirements.md`](source/site-product-and-design-requirements.md) - исходные продуктовые и визуальные требования.
- [`source/site-repository-rules.md`](source/site-repository-rules.md) - актуальные правила реализации сайта.
- [`source/site-action-map.md`](source/site-action-map.md) - карта элементов, действий и будущих API.
- [`source/site-passport-and-release-plan.md`](source/site-passport-and-release-plan.md) - паспорт сайта, тестирование и релизные критерии.

## Основные desktop-экраны

| Файл | Экран |
|---|---|
| [`01-home-desktop.jpg`](screenshots/01-home-desktop.jpg) | Главная, недавние темы, очередь обработки, избранное |
| [`02-library-desktop.jpg`](screenshots/02-library-desktop.jpg) | Общая библиотека по предметам и папкам |
| [`03-topics-desktop.jpg`](screenshots/03-topics-desktop.jpg) | Список тем |
| [`04-notes-desktop.jpg`](screenshots/04-notes-desktop.jpg) | Список конспектов и помощник |
| [`05-tests-desktop.jpg`](screenshots/05-tests-desktop.jpg) | Список тестов и слабые темы |
| [`06-favorites-desktop.jpg`](screenshots/06-favorites-desktop.jpg) | Текущее избранное |
| [`07-settings-desktop.jpg`](screenshots/07-settings-desktop.jpg) | Профиль, программы, обучение и хранилище |
| [`11-library-mine-table.jpg`](screenshots/11-library-mine-table.jpg) | Личные материалы в таблице |
| [`12-library-mine-cards.jpg`](screenshots/12-library-mine-cards.jpg) | Личные материалы в карточках |
| [`24-favorites-archived.jpg`](screenshots/24-favorites-archived.jpg) | Ранее отмеченные материалы |
| [`25-site-assistant-answer.jpg`](screenshots/25-site-assistant-answer.jpg) | Ответ помощника со ссылками на материалы |

## Рабочее пространство темы

| Файл | Экран или состояние |
|---|---|
| [`16-topic-note.jpg`](screenshots/16-topic-note.jpg) | Конспект, оглавление, цитаты и помощник |
| [`17-note-edit.jpg`](screenshots/17-note-edit.jpg) | Редактирование раздела конспекта |
| [`18-topic-overview.jpg`](screenshots/18-topic-overview.jpg) | Обзор темы |
| [`19-topic-sources.jpg`](screenshots/19-topic-sources.jpg) | Источники темы |
| [`20-topic-transcript.jpg`](screenshots/20-topic-transcript.jpg) | Транскрипция и поиск по ней |
| [`22-topic-test.jpg`](screenshots/22-topic-test.jpg) | Вкладка теста до создания варианта |
| [`26-note-pending.jpg`](screenshots/26-note-pending.jpg) | Текущий демо-конспект темы «Клеточное дыхание»; не использовать как образец корректного loading-состояния |

## Диалоги и формы

| Файл | Экран или состояние |
|---|---|
| [`08-programme-dialog.jpg`](screenshots/08-programme-dialog.jpg) | Новая программа обучения |
| [`09-folder-dialog.jpg`](screenshots/09-folder-dialog.jpg) | Новая папка и настройка приватности |
| [`10-subject-dialog.jpg`](screenshots/10-subject-dialog.jpg) | Новый учебный предмет |
| [`13-upload-files.jpg`](screenshots/13-upload-files.jpg) | Добавление файлов |
| [`14-upload-link.jpg`](screenshots/14-upload-link.jpg) | Добавление ссылки |
| [`15-upload-text.jpg`](screenshots/15-upload-text.jpg) | Добавление текста |
| [`21-transcribe-dialog.jpg`](screenshots/21-transcribe-dialog.jpg) | Выбор локальной модели транскрибации |
| [`23-quiz-settings.jpg`](screenshots/23-quiz-settings.jpg) | Настройки варианта теста |

## Мобильные экраны - 390 × 844

| Файл | Экран или состояние |
|---|---|
| [`27-mobile-home.jpg`](screenshots/27-mobile-home.jpg) | Главная |
| [`28-mobile-navigation.jpg`](screenshots/28-mobile-navigation.jpg) | Мобильная навигация |
| [`29-mobile-library.jpg`](screenshots/29-mobile-library.jpg) | Общая библиотека |
| [`30-mobile-note.jpg`](screenshots/30-mobile-note.jpg) | Конспект |
| [`31-mobile-assistant.jpg`](screenshots/31-mobile-assistant.jpg) | Помощник темы |
| [`32-mobile-upload.jpg`](screenshots/32-mobile-upload.jpg) | Добавление материала |
| [`33-mobile-test.jpg`](screenshots/33-mobile-test.jpg) | Вкладка теста |
| [`34-mobile-quiz-settings.jpg`](screenshots/34-mobile-quiz-settings.jpg) | Настройки теста |
| [`35-mobile-topics.jpg`](screenshots/35-mobile-topics.jpg) | Темы |
| [`36-mobile-notes.jpg`](screenshots/36-mobile-notes.jpg) | Конспекты |
| [`37-mobile-tests.jpg`](screenshots/37-mobile-tests.jpg) | Тесты |
| [`38-mobile-favorites.jpg`](screenshots/38-mobile-favorites.jpg) | Избранное |
| [`39-mobile-settings.jpg`](screenshots/39-mobile-settings.jpg) | Настройки |
| [`40-mobile-transcript.jpg`](screenshots/40-mobile-transcript.jpg) | Транскрипция |
| [`41-mobile-sources.jpg`](screenshots/41-mobile-sources.jpg) | Источники |

## Планшетная ширина

- [`42-tablet-note.jpg`](screenshots/42-tablet-note.jpg) - рабочее пространство конспекта на 1024 × 768.

## Прохождение теста и результат

Снято на отдельном хранилище `.reference-data-20261004`, без изменения рабочей папки `data/`. Настройки: 10 вопросов, средняя сложность, без ограничения времени, без перемешивания. Включённый флаг «Показывать ответ сразу» не отрабатывает - это дефект, не показанная на снимках функция.

| Файл | Экран или состояние |
|---|---|
| [`43-quiz-question-desktop.jpg`](screenshots/43-quiz-question-desktop.jpg) | Первый вопрос с одним вариантом ответа, 1440 × 1024 |
| [`44-quiz-question-mobile.jpg`](screenshots/44-quiz-question-mobile.jpg) | Тот же вопрос, мобильный viewport 390 × 844 |
| [`45-quiz-multiple-desktop.jpg`](screenshots/45-quiz-multiple-desktop.jpg) | Вопрос с несколькими правильными вариантами |
| [`46-quiz-resumed-desktop.jpg`](screenshots/46-quiz-resumed-desktop.jpg) | Восстановленная после перезагрузки попытка, вопрос 7 из 10 |
| [`47-quiz-result-desktop.jpg`](screenshots/47-quiz-result-desktop.jpg) | Результат 8 из 10, 80%, время 02:10 |
| [`48-quiz-review-desktop.jpg`](screenshots/48-quiz-review-desktop.jpg) | Раскрытый разбор ошибочного ответа |
| [`49-quiz-review-mobile.jpg`](screenshots/49-quiz-review-mobile.jpg) | Разбор ошибки на мобильной ширине |
| [`50-quiz-result-mobile.jpg`](screenshots/50-quiz-result-mobile.jpg) | Результат на мобильной ширине |
| [`51-quiz-history-desktop.jpg`](screenshots/51-quiz-history-desktop.jpg) | История с результатом 80% после повторной загрузки |

Все снимки сохранены без ретуши. Снимок всей страницы может быть выше viewport. Фактические размеры файлов приведены в `manifest.json`; на мобильном захвате полоса прокрутки может уменьшать ширину изображения относительно viewport.

## Ограничения комплекта

- Снимки отражают локальную демоверсию сайта на момент сборки, а не утверждённый дизайн приложения.
- В интерфейсе есть демоданные и элементы, для которых действие ещё не реализовано. Их нельзя автоматически переносить в приложение как готовые сценарии.
- Прохождение теста, восстановление попытки и история проверены 4 октября; это не заменяет полный прогон e2e, проверку всех настроек и релизную приёмку.
- При новом запуске Inter не скачался из Google Fonts, сервер использовал запасной шрифт. Снимки 43-51 не являются эталоном точных метрик Inter.
- Плавающий «Помощник» перекрывает часть содержимого на мобильных снимках. Индикатор Next.js внизу относится к среде разработки. Эти элементы не нужно переносить в приложение как требования.
- Исходные документы в `source/` сохранены как контекст и могут содержать планы или устаревшие утверждения. Фактический статус на 4 октября отделён от них в `VERIFIED_HANDOFF.md`.
- Внешние брендовые материалы, макеты Figma и экраны Telegram-бота в проекте не найдены.
