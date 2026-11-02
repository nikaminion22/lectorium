import { CURRENT_USER } from "@zachetka/demo-content";

import { ProgrammesSection } from "@/components/programmes-section";
import { Button, PageTitle } from "@/components/ui";

const SUB_NAV = [
  { label: "Профиль", href: "#profile" },
  { label: "Программы обучения", href: "#programmes" },
  { label: "Данные и хранилище", href: "#storage" },
  { label: "Обучение", href: "#learning" },
] as const;

export default function SettingsPage() {
  return (
    <div className="flex gap-8 px-6 pb-16 pt-6 lg:px-8">
      <aside className="hidden w-[200px] shrink-0 lg:block">
        <ul className="space-y-0.5">
          {SUB_NAV.map((item, index) => (
            <li key={item.href}>
              <a
                href={item.href}
                className={
                  index === 0
                    ? "block rounded-[10px] bg-primary-soft px-3 py-2 text-[13.5px] font-medium text-primary"
                    : "block rounded-[10px] px-3 py-2 text-[13.5px] text-ink-secondary hover:bg-surface-muted hover:text-ink"
                }
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </aside>

      <div className="min-w-0 max-w-[640px] flex-1" id="profile">
        <PageTitle>Профиль и данные</PageTitle>

        <section className="mt-6">
          <div className="flex items-center gap-4">
            <span className="flex size-14 items-center justify-center rounded-full bg-primary-soft text-[16px] font-semibold text-primary">
              {CURRENT_USER.initials}
            </span>
            <Button disabled aria-describedby="profile-unavailable">Заменить</Button>
          </div>
          <p id="profile-unavailable" className="mt-3 text-[12.5px] text-ink-secondary">
            Это демонстрационный профиль. Изменение имени, почты, языка и аватара пока недоступно.
          </p>

          <fieldset disabled aria-describedby="profile-unavailable" className="mt-5 space-y-4">
            <label className="block text-[13px] font-medium text-ink">
              Имя
              <input
                defaultValue={CURRENT_USER.name}
                className="mt-1.5 h-9 w-full rounded-[10px] border border-line px-3 text-[13.5px] font-normal outline-none focus:border-primary"
              />
            </label>
            <label className="block text-[13px] font-medium text-ink">
              Почта
              <input
                defaultValue={CURRENT_USER.email}
                className="mt-1.5 h-9 w-full rounded-[10px] border border-line px-3 text-[13.5px] font-normal outline-none focus:border-primary"
              />
            </label>
            <label className="block text-[13px] font-medium text-ink">
              Язык интерфейса
              <select aria-label="Язык интерфейса" className="mt-1.5 min-h-11 w-full rounded-[10px] border border-line bg-surface px-3 text-[13.5px] font-normal outline-none focus:border-primary">
                <option>Русский</option>
                <option>English</option>
              </select>
            </label>
          </fieldset>
        </section>

        <hr className="my-8 border-line" />

        <ProgrammesSection />

        <hr className="my-8 border-line" />

        <section id="learning">
          <h2 className="text-[16px] font-semibold text-ink">Обучение</h2>
          <p id="learning-unavailable" className="mt-2 text-[12.5px] text-ink-secondary">
            Настройки обучения показаны для ознакомления. Изменение и сохранение этих предпочтений пока недоступны.
          </p>
          <div className="mt-3 divide-y divide-line rounded-[12px] border border-line bg-surface">
            {[
              "Показывать прогресс на главной",
              "Перемешивать вопросы по умолчанию",
              "Показывать источники в конспекте",
            ].map((label) => (
              <label
                key={label}
                className="flex min-h-11 items-center justify-between gap-3 px-4 text-[14px] text-ink-secondary"
              >
                {label}
                <input type="checkbox" disabled aria-describedby="learning-unavailable" defaultChecked className="size-4 shrink-0 accent-[#4f46e5]" />
              </label>
            ))}
          </div>
        </section>

        <hr className="my-8 border-line" />

        <section id="storage">
          <h2 className="text-[16px] font-semibold text-ink">Данные и хранилище</h2>
          <p className="mt-2 text-[13px] text-ink-secondary">Данные демо сохраняются локально на диске. Объём хранилища сейчас не измеряется.</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button disabled aria-describedby="data-transfer-unavailable">Экспортировать данные</Button>
            <Button disabled aria-describedby="data-transfer-unavailable">
              Импортировать
            </Button>
          </div>
          <p id="data-transfer-unavailable" className="mt-2 text-[12px] text-ink-secondary">
            Экспорт и импорт данных пока недоступны.
          </p>
        </section>

        <hr className="my-8 border-line" />

        <section className="rounded-[12px] border border-danger/25 bg-danger-soft/40 p-5">
          <h2 className="text-[15px] font-semibold text-ink">Удалить аккаунт</h2>
          <p id="account-delete-unavailable" className="mt-1 text-[13px] text-ink-secondary">
            В локальном демо нет учётных записей. Удаление аккаунта недоступно.
          </p>
          <Button variant="danger" className="mt-4" disabled aria-describedby="account-delete-unavailable">
            Удалить
          </Button>
        </section>
      </div>
    </div>
  );
}
