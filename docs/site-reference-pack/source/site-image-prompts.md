# GPT Image 2 — промты для мокапов «Зачётка AI» (web, desktop)

> Источник истины: `zachetka_ai_claude_master_prompt.md` + `Референс1.jpg`.
> Все промты описывают **веб-сайт в окне браузера**, не мобильное приложение.
> Целевой viewport визуальной проверки — **1440 × 1024**.

---

## 0. Как пользоваться

1. Генерируй **по одному экрану за раз** — мелкий текст держится чище.
2. В каждый промт вставляй блок `STYLE CONTRACT` (§1) и блок `NEGATIVE` (§2) без изменений.
3. Для серии добавляй в конец: `Keep the exact same design system, sidebar, grid, colors and typography as the previous image.`
4. Если кириллица рендерится с артефактами — прогони тот же промт с английскими подписями (§16), верстка не изменится.
5. Референс `Референс1.jpg` подавай как image input, где это возможно, с формулировкой:
   `Match the attached reference exactly for composition, density, column widths and typography.`

---

## 1. STYLE CONTRACT (вставлять в каждый промт)

```
STYLE CONTRACT — Zachetka AI design system:
- Ultra-detailed UI mockup of a DESKTOP WEB APPLICATION, viewport 1440x1024,
  shown as a clean browser window, straight-on front view, no perspective, no tilt.
- One continuous working surface split by thin 1px vertical dividers — NOT three floating cards.
- Grid: 220px left navigation | flexible workspace column | 320px right assistant panel.
- Colors: page background #F8F8F6, surfaces #FFFFFF, primary text #18191D,
  secondary text #71717A, borders #E7E7E4 (1px, hairline),
  accent indigo #4F46E5, indigo hover #4338CA, soft indigo fill #EEF0FF,
  success green #22C55E, warning amber #F59E0B, danger red #DC2626.
- Typography: Inter, base 14-16px, headings 20-30px semibold, tight but calm leading.
- 8px spacing grid, corner radii 10-14px only where needed, borders thin and neutral,
  shadows almost absent, generous white space, pixel-perfect alignment.
- Icons: single consistent thin line icon set (Lucide style), 20px stroke weight, monochrome.
- Interface language: Russian, real meaningful content about biology and photosynthesis.
- Restrained, calm, document-like product UI in the spirit of Notion / Linear / Craft.
```

---

## 2. NEGATIVE (вставлять в каждый промт)

```
NEGATIVE: no mobile phone frame, no tablet, no device chassis, no isometric or 3D view,
no dark theme, no bright gradients, no glassmorphism, no heavy drop shadows,
no decorative illustrations, no stock photos of people, no emoji, no ASCII icons,
no marketing landing page, no hero section, no pricing block,
no Lorem Ipsum, no garbled or invented letterforms, no duplicated panels,
no cropped or overflowing elements, no horizontal scrollbars,
no grid of identical uniform cards, no watermarks.
```

---

## 3. Эталонный экран — Конспект (регенерация референса)

Используй, чтобы «заякорить» стиль перед остальными экранами.

```
[STYLE CONTRACT]

SCREEN: topic workspace, tab "Конспект" — the canonical screen of the product.

LEFT NAV (220px, near-white):
- Logo: indigo open-book glyph + wordmark "Зачётка AI"
- Items with thin line icons: "Главная", "Библиотека", "Темы", "Конспекты", "Тесты", "Избранное"
- Active item "Конспекты": soft indigo #EEF0FF pill background, indigo text and icon
- Bottom block, separated by a hairline: "Настройки" with sub-caption "Профиль и данные"

CENTER WORKSPACE:
- Breadcrumb "Биология / Фотосинтез" (secondary text, thin slash separator)
- H1 "Фотосинтез", 30px semibold
- Progress row: short green bar + label "68% изучено"
- Right-aligned action row: primary indigo button "Создать тест" with a small sparkle icon,
  secondary outlined button "+ Добавить источник", square overflow "..." button
- Tab row: "Обзор", "Источники", "Транскрипция", "Конспект", "Тест";
  "Конспект" is active with a 2px indigo underline
- Below the tabs the workspace splits: narrow 150px table of contents | hairline divider | note column

TABLE OF CONTENTS (150px, left aligned, small text):
label "Оглавление", then links "Кратко", "Световая фаза", "Темновая фаза",
"Ключевые термины", "Самопроверка"; "Кратко" is active in indigo.

NOTE COLUMN (comfortable reading width about 560px):
- Tiny muted badge with a sparkle icon: "Создано ИИ"
- H2 "Кратко" plus 4 lines of real Russian long-form text about photosynthesis
- A row of small citation chips with tiny icons: "Лекция 3 · 12:42", "Глава 5 · стр. 86", "Фото конспекта"
- H2 "Световая фаза" plus 3 lines of text and citation chips "Лекция 3 · 15:03", "Глава 5 · стр. 87"
- Under it an inline action group in a bordered pill: "Редактировать | Сократить | Подробнее"
- H2 "Темновая фаза" plus 3 lines and citations "Лекция 3 · 18:47", "Глава 5 · стр. 89"
- H2 "Ключевые термины": 3 bullet rows, bold term plus definition plus a small indigo citation link
- H2 "Самопроверка": a numbered list of 3 questions

RIGHT ASSISTANT PANEL (320px, hairline left border):
- Header with a book icon: "Помощник по теме"
- Two-line muted caption: "Отвечает только по материалам темы. Показывает источники для каждого утверждения."
- A user question bubble, light gray, right aligned
- An answer block, light gray surface, 5 lines of Russian text
- Two source rows in bordered boxes: "Глава 5 — Биология растений.pdf / стр. 88"
  and "Лекция 3 — Фотосинтез.mp4 / 18:47–19:35"
- Two full-width outlined buttons: "Скопировать ответ", and "Это полезно?" with thumbs up and down icons
- An input field at the bottom: placeholder "Спросить по материалам…" with an indigo send icon,
  muted hint below "Ответы основаны на источниках темы"
- Section "Источники темы": three file rows with type icons and meta
  ("Лекция 3 — Фотосинтез.mp4 · 24:15", "Глава 5 — Биология растений.pdf · стр. 84–92", "Фото конспекта.jpg")
- Footer link in indigo: "Все источники (3)" with a chevron

[NEGATIVE]
```

---

## 4. Главная (Dashboard)

```
[STYLE CONTRACT]

SCREEN: "Главная" — dashboard. Same left nav, active item "Главная".
The right 320px column here is a compact activity rail, not the assistant.

CENTER WORKSPACE:
- Greeting H1 "С возвращением, Анна" plus muted subline "3 темы в работе · 1 материал обрабатывается"
- Full-width search field with a magnifier icon, placeholder "Поиск по конспектам, темам и источникам"
- Primary indigo button "Загрузить материалы" next to an outlined "Создать тему"
- Card "Продолжить изучение": a wide horizontal card with subject label "Биология",
  title "Фотосинтез", a green progress bar at 68% with "68% изучено",
  and an outlined button "Продолжить"
- Section "Недавние темы": 3 horizontal rows, not identical square tiles —
  each row has a subject chip, a topic title ("Фотосинтез", "Клеточное дыхание", "Митоз и мейоз"),
  meta "3 источника · обновлено вчера", a thin progress bar and a chevron
- Section "Последние конспекты": 2 compact rows with a document icon, title and timestamp

RIGHT RAIL (320px):
- Header "Очередь обработки"
- Job card: file name "Лекция 4 — Дыхание.mp4", amber status chip "Транскрибируется",
  and a 4-step vertical stepper with completed steps as green checks and the current step highlighted:
  "В очереди", "Извлекается текст", "Транскрибируется", "Создаётся конспект"
- Second job row: "Глава 6.pdf" with a green chip "Готово"
- Third job row: "Скан лекции.jpg" with a red chip "Требуется внимание" and a small text link "Повторить"
- Below, section "Избранное" with two short note rows and star icons

[NEGATIVE]
```

---

## 5. Библиотека

```
[STYLE CONTRACT]

SCREEN: "Библиотека". Left nav active item "Библиотека". No right assistant panel —
the workspace spans the full width up to a 24px right padding.

- H1 "Библиотека" plus muted count "24 материала"
- Toolbar row: search field "Поиск материалов",
  filter dropdown chips "Предмет: Биология", "Тип: Все", "Статус: Все", "За всё время",
  a sort dropdown "Сначала новые",
  and a segmented view switcher on the right with two icons, cards and table, table active
- TABLE view, hairline row separators, no zebra striping:
  columns "Название", "Тип", "Тема", "Размер", "Статус", "Добавлен", plus an overflow column.
  Rows with type icons and real values:
  "Лекция 3 — Фотосинтез.mp4 | Видео | Фотосинтез | 24:15 | Готово (green chip) | 12 мая"
  "Глава 5 — Биология растений.pdf | PDF | Фотосинтез | 8.4 МБ | Готово | 12 мая"
  "Фото конспекта.jpg | Изображение | Фотосинтез | 1.2 МБ | Готово | 12 мая"
  "Лекция 4 — Дыхание.mp4 | Видео | Клеточное дыхание | 31:08 | Транскрибируется (amber chip with a thin progress bar) | сегодня"
  "Семинар.m4a | Аудио | — | 47:02 | В очереди (gray chip) | сегодня"
  "Конспект.docx | Документ | Митоз | 240 КБ | Требуется внимание (red chip) | вчера"
- The first two rows have checked checkboxes, which reveals a floating selection bar at the bottom:
  "Выбрано: 2" with buttons "Объединить в тему", "Переместить", "Удалить"

[NEGATIVE]
```

---

## 6. Добавление источника — поддержка любых форматов

```
[STYLE CONTRACT]

SCREEN: the "Библиотека" page dimmed behind a centered MODAL DIALOG.
Backdrop: a subtle neutral scrim, no blur artifacts. Modal 640px wide, white, radius 14px,
hairline border, a very soft shadow.

MODAL CONTENT:
- Title "Добавить источник" plus a close X in the corner
- Segmented control at the top: "Файлы" (active) | "Ссылка" | "Текст"
- DROP ZONE: 1.5px dashed #E7E7E4 border, radius 12px, height 180px, soft #FDFDFC fill,
  a centered thin upload icon, headline "Перетащите файлы сюда",
  sub-line "или" plus an indigo text button "выберите на устройстве"
- Under the drop zone, a wrapped row of small neutral format chips:
  "PDF", "DOCX", "PPTX", "TXT", "MD", "EPUB", "MP3", "M4A", "WAV", "MP4", "MOV",
  "JPG", "PNG", "HEIC", "Скан", "YouTube", "Ссылка"
  and a muted caption "До 2 ГБ на файл"
- Two queued file rows with a type icon, name, size, a thin indigo progress bar and an X:
  "Лекция 3 — Фотосинтез.mp4 · 480 МБ · 62%",
  "Глава 5 — Биология растений.pdf · 8.4 МБ · загружено (green check)"
- A compact two-column form: select "Предмет: Биология", select "Тема: Фотосинтез",
  select "Язык: Русский", input "Описание (необязательно)"
- A checked checkbox row: "Начать обработку сразу после загрузки"
- Footer: text button "Отмена" and primary indigo button "Добавить 2 файла"

[NEGATIVE]
```

---

## 7. Обработка материала

```
[STYLE CONTRACT]

SCREEN: topic workspace, tab "Обзор", showing an in-progress processing state.
Left nav active "Темы". The right assistant panel is present but in a waiting state.

CENTER:
- Breadcrumb "Биология / Клеточное дыхание", H1 "Клеточное дыхание"
- An amber status chip next to the title: "Обрабатывается"
- A wide processing card, white, hairline border:
  a file row "Лекция 4 — Дыхание.mp4 · 31:08"
  and a VERTICAL STEPPER, each state a row with an icon, a label and right-side meta:
  "В очереди" green check, "Извлекается текст" green check,
  "Транскрибируется" — active, indigo spinner icon, thin indigo progress bar at 74%, meta "≈ 2 мин",
  then upcoming muted rows "Определяются темы", "Создаётся конспект", "Создаётся тест", "Готово"
- A second collapsed card: "Скан лекции.jpg" with a red chip "Ошибка",
  error text "Не удалось распознать текст" and an outlined button "Повторить шаг"
- A muted footnote line with a tiny tag: "Demo provider"

RIGHT PANEL:
- "Помощник по теме" header with an empty state: a thin icon,
  text "Помощник появится, когда материалы будут обработаны", and a disabled input field

[NEGATIVE]
```

---

## 8. Транскрипция

```
[STYLE CONTRACT]

SCREEN: topic workspace, tab "Транскрипция" active with an indigo underline.
Header identical to the canonical screen: breadcrumb "Биология / Фотосинтез", H1 "Фотосинтез",
"68% изучено", buttons "Создать тест" and "+ Добавить источник".

CENTER:
- Toolbar row: a source selector chip "Лекция 3 — Фотосинтез.mp4",
  a search field "Поиск по транскрипции", a toggle "Только неуверенные фрагменты",
  and an outlined button "Экспорт" shown DISABLED with a small muted caption
- A slim audio scrubber line with current position 12:42 and duration 24:15
- Transcript rows, each with an indigo timecode on the left (08:21, 10:04, 12:42, 15:03, 18:47),
  a small muted speaker label "Преподаватель", and 2-3 lines of real Russian text
- The row at 12:42 is highlighted with a soft #EEF0FF background as the current position
- One row has an amber dotted underline on a phrase and a small amber chip "низкая уверенность"
- One row is in EDIT MODE: text inside a bordered input with an indigo focus ring,
  and two small buttons "Сохранить" and "Отмена"

RIGHT PANEL: the same "Помощник по теме" panel as the canonical screen, collapsed to
a header, one previous question and answer pair, and the input "Спросить по материалам…".

[NEGATIVE]
```

---

## 9. Создать тест — настройки

```
[STYLE CONTRACT]

SCREEN: topic workspace dimmed behind a centered MODAL, 640px wide, white, radius 14px.

MODAL "Настройки теста":
- Title "Создать тест" plus a muted subline "Тема: Фотосинтез"
- Block "Подтемы": four checkbox rows, three checked —
  "Световая фаза", "Темновая фаза", "Ключевые термины", "Хлоропласт и пигменты"
- Block "Количество вопросов": a segmented control 10 | 15 | 20 with 15 selected in indigo
- Block "Сложность": a segmented control "Базовая" | "Средняя" | "Высокая", "Средняя" selected
- Block "Типы заданий": checkbox rows "Один вариант", "Несколько вариантов",
  "Соответствие", "Короткий ответ"
- Block "Лимит времени": select "20 минут"
- Block "Дополнительно": toggle rows with right-aligned switches —
  "Подсказки" off, "Показывать ответ сразу" off,
  "Перемешивать вопросы" on in indigo, "Перемешивать варианты" on in indigo,
  "Создавать новый вариант при каждом запуске" on in indigo
- Footer: text button "Отмена" and primary indigo button "Создать тест"

[NEGATIVE]
```

---

## 10. Прохождение теста

```
[STYLE CONTRACT]

SCREEN: topic workspace, tab "Тест" active. A focused test-taking layout.

CENTER (max reading width about 640px, centered inside the workspace column):
- Breadcrumb "Биология / Фотосинтез / Тест"
- Header row: "Вопрос 7 из 15" on the left, a neutral timer chip with a clock icon "12:40" on the right
- A thin segmented progress bar: 6 segments filled indigo, 1 outlined as current, 8 light gray
- Question card, white, hairline border, radius 12px, padding 32px:
  question text at 20px "На каких структурах хлоропласта протекает световая фаза фотосинтеза?"
  and four answer rows, full width, radius 10px, hairline border, a radio circle on the left:
  "Строма", "Мембраны тилакоидов", "Наружная мембрана", "Матрикс"
  — one row is HOVERED with a soft #EEF0FF fill, one row is SELECTED with a 1.5px indigo border
- Footer row: ghost button "Пропустить" on the left,
  primary indigo button "Ответить" on the right
- A small indigo text link under the card: "Показать фрагмент конспекта"

RIGHT PANEL (320px):
- Header "Ход теста"
- A 5 by 3 grid of small numbered question squares: answered ones indigo-filled,
  skipped ones amber outlined, the current one with an indigo ring, upcoming ones light gray
- Below, section "Слабые темы" with three rows and accuracy badges:
  "Темновая фаза 41%" red, "Ключевые термины 63%" amber, "Световая фаза 88%" green

[NEGATIVE]
```

---

## 11. Результаты теста

```
[STYLE CONTRACT]

SCREEN: topic workspace, tab "Тест", results state.

CENTER:
- H1 "Результат теста" plus a muted subline "Фотосинтез · вариант от 12 мая"
- Result summary card: a large "12 / 15" with a thin circular progress ring at 80% in green,
  and three inline stat blocks separated by hairlines:
  "80% правильных", "Время 14:22", "Сложность: Средняя"
- Action row: primary indigo "Пройти ещё раз", outlined "Создать новый вариант",
  ghost "Вернуться к конспекту"
- Section "Разбор ошибок": three expandable blocks, the first one expanded —
  question text, the wrong answer marked with a red X chip "Ваш ответ",
  the correct answer marked with a green check chip "Правильно",
  a short explanation paragraph in Russian,
  and citation chips "Глава 5 · стр. 88", "Лекция 3 · 18:47".
  The other two blocks are collapsed rows with question text and a red or amber marker.
- Section "Рекомендации": two rows with thin icons —
  "Повторить раздел «Темновая фаза»" and "Пересмотреть Лекцию 3 · 18:47–21:10", each with a chevron

RIGHT PANEL: "Помощник по теме" with a suggested question chip
"Объясни цикл Кальвина проще" and the input "Спросить по материалам…".

[NEGATIVE]
```

---

## 12. Избранное

```
[STYLE CONTRACT]

SCREEN: "Избранное". Left nav active "Избранное". Full-width workspace, no assistant panel.

- H1 "Избранное" plus muted "9 сохранённых"
- A filter chip row: "Всё" active on soft indigo, then "Конспекты", "Разделы", "Вопросы", "Источники"
- A vertical list of VARIED rows, not a uniform card grid:
  * Note row: document icon, title "Фотосинтез — конспект", subject chip "Биология",
    two lines of preview text, meta "обновлён вчера", a filled indigo star on the right
  * Section row, slightly indented: "Раздел: Темновая фаза" with one preview line
    and a citation chip "Глава 5 · стр. 89"
  * Question row: "Какова роль фермента рубиско в темновой фазе?"
    with a small red badge "Ошибались 2 раза"
  * Source row: video icon "Лекция 3 — Фотосинтез.mp4 · 24:15"
  * Note row: "Клеточное дыхание — конспект" with a progress bar at 34%
- At the bottom of the list an inline muted hint:
  "Добавляйте в избранное разделы конспекта и вопросы, чтобы вернуться к ним перед тестом"

[NEGATIVE]
```

---

## 13. Настройки

```
[STYLE CONTRACT]

SCREEN: "Настройки". Left nav present with the bottom "Настройки" item active.
The workspace splits into a 200px settings sub-nav and a content column.

SETTINGS SUB-NAV: "Профиль", "Данные и хранилище", "Обучение", "Уведомления", "Внешний вид",
with "Профиль" active.

CONTENT COLUMN (max 640px):
- H1 "Профиль и данные"
- Profile block: a round avatar with the initials "АК" on a soft indigo circle,
  an outlined button "Заменить", fields "Имя: Анна К.", "Почта: anna@example.com",
  and a select "Язык интерфейса: Русский"
- Divider. Block "Обучение": select "Цель в неделю: 5 тем",
  toggle rows "Показывать прогресс на главной" on,
  "Перемешивать вопросы по умолчанию" on,
  "Показывать источники в конспекте" on
- Divider. Block "Данные и хранилище": a thin horizontal usage bar
  with an indigo fill and the label "2.4 ГБ из 10 ГБ",
  three legend dots "Видео", "PDF", "Изображения",
  an outlined button "Экспортировать данные" and a DISABLED outlined button
  with the muted caption "Будет добавлено на следующем этапе"
- Divider. A danger block with a hairline red-tinted border:
  the line "Удалить аккаунт" and an outlined red button "Удалить"

[NEGATIVE]
```

---

## 14. Опционально — подписки на темы

> ⚠️ В `zachetka_ai_claude_master_prompt.md`, §4, биллинг и подписки явно исключены из текущего
> scope. Этот экран — про **подписку на тему** (регулярная выдача индивидуальных конспектов),
> а не про оплату. Генерируй только как сознательное расширение scope и не смешивай с тарифами.

```
[STYLE CONTRACT]

SCREEN: topic workspace, tab "Обзор", with the right-side panel switched to "Подписки на темы"
instead of the assistant.

CENTER: the standard topic header for "Фотосинтез" plus an overview grid:
- Card "Материалы": 3 source rows with type icons
- Card "Прогресс": a green ring at 68% and three stat lines
  "Конспект готов", "Тестов пройдено: 4", "Средний балл: 78%"
- Card "Слабые места": three rows with accuracy badges

RIGHT PANEL (320px), header "Подписки на темы", muted caption
"Присылаем короткий конспект по выбранной теме":
- Three subscription rows, each with a topic name, a frequency chip and a right-aligned toggle:
  "Световая фаза · 1 раз в неделю" on in indigo,
  "Темновая фаза · 2 раза в неделю" on in indigo,
  "Ключевые термины · раз в месяц" off
- A full-width outlined button "+ Добавить тему"
- Divider, then a small preview card "Следующий конспект — в понедельник"
  with two preview text lines and an indigo link "Посмотреть пример"

[NEGATIVE]
```

---

## 15. Responsive-варианты (тот же сайт, узкие ширины)

MD требует проверки на 1280 / 1024 / 768 / 390. Мокапы — **без корпуса телефона**.

### 15.1 — 1024px, помощник как drawer

```
[STYLE CONTRACT — override viewport to 1024x900]

SCREEN: the same "Конспект" screen at a 1024px-wide browser viewport.
- The left nav collapses to a 64px icon rail: the logo glyph on top, six icons in a column,
  the active "Конспекты" icon on a soft indigo square, a settings icon at the bottom.
- The workspace takes the remaining width.
- The assistant is NOT a permanent column: it is an overlay DRAWER sliding in from the right,
  320px wide, white, hairline left border, a soft scrim over the workspace,
  with a close X in its header "Помощник по теме".
- A small floating indigo circular button with a book icon sits at the bottom right
  of the workspace to reopen the drawer.

[NEGATIVE]
```

### 15.2 — 390px, мобильный веб в браузере

```
[STYLE CONTRACT — override viewport to 390x844]

SCREEN: the same website rendered in a MOBILE BROWSER VIEWPORT — show only the page canvas
at 390px wide, WITHOUT any phone body, bezel, notch, hand or device mockup.

- Top bar: a hamburger icon, the wordmark "Зачётка AI", a search icon
- Breadcrumb "Биология / Фотосинтез", H1 "Фотосинтез" at 24px, "68% изучено" with a green bar
- A horizontally scrollable tab strip "Обзор", "Источники", "Транскрипция", "Конспект", "Тест"
  with "Конспект" active and the last tab partially cut at the right edge to imply scrolling
- A collapsible "Оглавление" row with a chevron
- Note sections stacked full width with citation chips wrapping to two lines
- A bottom sheet handle peeking from the bottom edge labeled "Помощник по теме"
- A sticky bottom action bar with the primary indigo button "Создать тест",
  which does NOT cover the last line of text

[NEGATIVE]
```

---

## 16. Английский fallback для подписей

Если кириллица «плывёт», подмени строки, оставив верстку без изменений.

| RU | EN |
|---|---|
| Зачётка AI | Zachetka AI |
| Главная / Библиотека / Темы / Конспекты / Тесты / Избранное | Home / Library / Topics / Notes / Tests / Saved |
| Настройки · Профиль и данные | Settings · Profile & data |
| Создать тест / Добавить источник | Create test / Add source |
| Обзор / Источники / Транскрипция / Конспект / Тест | Overview / Sources / Transcript / Note / Test |
| Оглавление | Contents |
| Кратко / Световая фаза / Темновая фаза / Ключевые термины / Самопроверка | Summary / Light phase / Dark phase / Key terms / Self-check |
| Создано ИИ | AI-generated |
| Редактировать / Сократить / Подробнее | Edit / Shorten / Expand |
| Помощник по теме | Topic assistant |
| Спросить по материалам… | Ask about your materials… |
| Источники темы / Все источники (3) | Topic sources / All sources (3) |
| 68% изучено | 68% studied |
| Вопрос 7 из 15 / Ответить / Пропустить | Question 7 of 15 / Answer / Skip |

---

## 17. Чек-лист приёмки мокапа

Отбраковывай генерацию, если нарушено хотя бы одно:

- [ ] Ширины колонок читаются как 220 / flex / 320 px, разделители — волосяные линии, а не карточки с тенями.
- [ ] Фон страницы тёплый светло-серый `#F8F8F6`, поверхности белые, тёмной темы нет.
- [ ] Индиго `#4F46E5` используется только для primary CTA, активного пункта, активной вкладки, ссылок-цитат и фокуса.
- [ ] Активная вкладка подчёркнута, активный пункт навигации — на подложке `#EEF0FF`.
- [ ] Цитаты выглядят как отдельные интерактивные чипы, а не как часть абзаца.
- [ ] Нет ни одного emoji, самодельного значка или разностильной иконки.
- [ ] Текст осмысленный и по теме, без Lorem Ipsum и «псевдобукв».
- [ ] Ни один блок не обрезан, нет горизонтального overflow.
- [ ] Экран не похож на сетку одинаковых карточек и не похож на лендинг.
- [ ] Прогресс зелёный `#22C55E`, статусы зелёный / янтарный / красный, и статус дублируется текстом, а не только цветом.
