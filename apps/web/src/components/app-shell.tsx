"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BookOpen,
  CheckSquare,
  FolderClosed,
  Home,
  LayoutGrid,
  Menu,
  Mic,
  Search,
  Settings,
  Star,
  X,
} from "lucide-react";

import { CURRENT_USER } from "@zachetka/demo-content";

import { cx } from "./ui";
import { Dialog } from "./dialog";

const NAV_ITEMS = [
  { href: "/", label: "Главная", icon: Home },
  { href: "/library", label: "Библиотека", icon: FolderClosed },
  { href: "/topics", label: "Темы", icon: LayoutGrid },
  { href: "/notes", label: "Конспекты", icon: BookOpen },
  { href: "/tests", label: "Тесты", icon: CheckSquare },
  { href: "/tutor", label: "Голосовой репетитор", icon: Mic },
  { href: "/favorites", label: "Избранное", icon: Star },
] as const;

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  // Рабочее пространство темы открывается из «Конспектов» - по референсу активен именно он.
  if (href === "/notes") return pathname.startsWith("/notes") || pathname.startsWith("/topics/");
  if (href === "/topics") return pathname === "/topics";
  return pathname.startsWith(href);
}

function NavList({ pathname, compact, onNavigate }: { pathname: string; compact: boolean; onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-0.5 px-3" aria-label="Основная навигация">
      {NAV_ITEMS.map((item) => {
        const active = isActive(pathname, item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-label={compact ? item.label : undefined}
            aria-current={active ? "page" : undefined}
            title={compact ? item.label : undefined}
            className={cx(
              "flex min-h-11 items-center gap-3 rounded-[10px] px-3 text-[14px] transition-colors",
              compact && "justify-center px-0",
              active
                ? "bg-primary-soft font-medium text-primary"
                : "text-ink-secondary hover:bg-surface-muted hover:text-ink",
            )}
          >
            <Icon size={19} strokeWidth={1.75} className="shrink-0" />
            {!compact && <span>{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarInner({ pathname, compact, onNavigate }: { pathname: string; compact: boolean; onNavigate?: () => void }) {
  const settingsActive = pathname.startsWith("/settings");
  return (
    <div className="flex h-full flex-col bg-surface-muted">
      <Link
        href="/"
        onClick={onNavigate}
        aria-label="Лекторий - на главную"
        className={cx(
          "flex min-h-16 items-center gap-2.5 px-6",
          compact && "justify-center px-0",
        )}
      >
        <span className="flex size-8 items-center justify-center rounded-[9px] bg-primary text-white">
          <BookOpen size={18} strokeWidth={2} />
        </span>
        {!compact && (
          <span className="text-[16px] font-semibold tracking-[-0.01em] text-ink">Лекторий</span>
        )}
      </Link>

      <div className="mt-3 flex-1 overflow-y-auto thin-scroll">
        <NavList pathname={pathname} compact={compact} onNavigate={onNavigate} />
      </div>

      <div className="border-t border-line px-3 py-3">
        <Link
          href="/settings"
          onClick={onNavigate}
          aria-label={compact ? "Настройки" : undefined}
          aria-current={settingsActive ? "page" : undefined}
          title={compact ? "Настройки" : undefined}
          className={cx(
            "flex min-h-11 items-center gap-3 rounded-[10px] px-3 transition-colors",
            compact && "justify-center px-0",
            settingsActive
              ? "bg-primary-soft text-primary"
              : "text-ink-secondary hover:bg-surface-muted hover:text-ink",
          )}
        >
          <Settings size={19} strokeWidth={1.75} className="shrink-0" />
          {!compact && (
            <span className="leading-tight">
              <span className="block text-[14px] text-ink">Настройки</span>
              <span className="block text-[12px] text-ink-tertiary">{CURRENT_USER.caption}</span>
            </span>
          )}
        </Link>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [drawerPath, setDrawerPath] = useState<string | null>(null);
  const drawerOpen = drawerPath === pathname;

  return (
    <div className="flex min-h-screen">
      {/* >=1280: полная навигация 220px. 768-1279: icon rail 64px. */}
      <aside className="hidden shrink-0 border-r border-line md:block md:w-16 xl:w-[220px]">
        <div className="sticky top-0 h-screen">
          <div className="hidden h-full xl:block">
            <SidebarInner pathname={pathname} compact={false} />
          </div>
          <div className="h-full xl:hidden">
            <SidebarInner pathname={pathname} compact />
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* <768: верхняя панель и выдвижная навигация. */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface px-4 md:hidden">
          <button
            type="button"
            onClick={() => setDrawerPath(pathname)}
            aria-label="Открыть навигацию"
            className="inline-flex size-11 items-center justify-center rounded-[10px] text-ink-secondary hover:bg-surface-muted"
          >
            <Menu size={20} strokeWidth={1.75} />
          </button>
          <span className="text-[15px] font-semibold text-ink">Лекторий</span>
          <Link
            href="/library"
            aria-label="Поиск в библиотеке"
            className="inline-flex size-11 items-center justify-center rounded-[10px] text-ink-secondary hover:bg-surface-muted"
          >
            <Search size={20} strokeWidth={1.75} />
          </Link>
        </header>

        {drawerOpen && (
          <Dialog onClose={() => setDrawerPath(null)} labelledBy="navigation-title" className="w-full max-w-[320px]">
              <div className="flex items-center justify-between p-2">
                <h2 id="navigation-title" className="px-3 font-semibold">Навигация</h2>
                <button
                  type="button"
                  onClick={() => setDrawerPath(null)}
                  aria-label="Закрыть"
                  className="inline-flex size-11 items-center justify-center rounded-[10px] text-ink-secondary hover:bg-surface"
                >
                  <X size={20} strokeWidth={1.75} />
                </button>
              </div>
              <SidebarInner pathname={pathname} compact={false} onNavigate={() => setDrawerPath(null)} />
          </Dialog>
        )}

        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
