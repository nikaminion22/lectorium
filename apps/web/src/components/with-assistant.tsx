"use client";

import { useState, type ReactNode } from "react";
import { Sparkles, X } from "lucide-react";

import { SiteAssistant } from "./site-assistant";
import { Button, IconButton } from "./ui";
import { Dialog } from "./dialog";

/**
 * Раскладка страницы с постоянной колонкой помощника справа - та же сетка,
 * что и в рабочем пространстве темы. Ниже 1280 px помощник становится drawer.
 */
export function WithAssistant({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-screen">
      <div className="min-w-0 flex-1">
        <div className="px-6 pt-4 xl:hidden"><Button onClick={() => setOpen(true)}><Sparkles size={16} strokeWidth={1.75} />Помощник по сайту</Button></div>
        {children}
      </div>

      <aside className="hidden w-[320px] shrink-0 border-l border-line bg-surface xl:block">
        <div className="sticky top-0 flex h-screen flex-col overflow-y-auto thin-scroll">
          <SiteAssistant />
        </div>
      </aside>

      {open && (
        <Dialog onClose={() => setOpen(false)} labelledBy="site-panel-title" className="w-full max-w-[380px]">
            <div className="flex items-center justify-between p-2">
              <h2 id="site-panel-title" className="px-3 font-semibold">Помощник по сайту</h2>
              <IconButton aria-label="Закрыть" onClick={() => setOpen(false)}>
                <X size={17} strokeWidth={1.75} />
              </IconButton>
            </div>
            <div className="flex-1 overflow-y-auto thin-scroll">
              <SiteAssistant />
            </div>
        </Dialog>
      )}
    </div>
  );
}
