import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { PROCESSING_STATUS_LABEL, type ProcessingStatus } from "@zachetka/contracts";

export function cx(...values: (string | false | null | undefined)[]): string {
  return values.filter(Boolean).join(" ");
}

/** Русское склонение: 1 материал, 2 материала, 5 материалов. */
export function plural(count: number, one: string, few: string, many: string): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} ${one}`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} ${few}`;
  return `${count} ${many}`;
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-white border border-primary hover:bg-primary-hover active:bg-primary-hover disabled:bg-primary/40 disabled:border-primary/40",
  secondary:
    "bg-surface text-ink border border-line hover:bg-surface-muted active:bg-background disabled:text-ink-tertiary",
  ghost:
    "bg-transparent text-ink-secondary border border-transparent hover:bg-surface-muted hover:text-ink",
  danger:
    "bg-surface text-danger border border-danger/30 hover:bg-danger-soft active:bg-danger-soft",
};

export function Button({
  variant = "secondary",
  className,
  ...props
}: ComponentPropsWithoutRef<"button"> & { variant?: ButtonVariant }) {
  return (
    <button
      {...props}
      className={cx(
        "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[10px] px-3.5 py-2 text-[13px] font-medium transition-colors",
        "disabled:cursor-not-allowed",
        BUTTON_VARIANTS[variant],
        className,
      )}
    />
  );
}

export function IconButton({ className, ...props }: ComponentPropsWithoutRef<"button">) {
  return (
    <button
      {...props}
      className={cx(
        "inline-flex size-11 shrink-0 items-center justify-center rounded-[10px] border border-line bg-surface text-ink-secondary transition-colors hover:bg-surface-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
    />
  );
}

export function Card({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      {...props}
      className={cx("rounded-[12px] border border-line bg-surface", className)}
    />
  );
}

export function PageTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div>
      <h1 className="text-[30px] font-semibold leading-tight tracking-[-0.02em] text-ink">
        {children}
      </h1>
      {sub ? <p className="mt-1 text-[13px] text-ink-secondary">{sub}</p> : null}
    </div>
  );
}

export function ProgressBar({
  percent,
  tone = "success",
  className,
  label = "Прогресс",
}: {
  percent: number;
  tone?: "success" | "primary" | "warning";
  className?: string;
  label?: string;
}) {
  const toneClass =
    tone === "success" ? "bg-success" : tone === "warning" ? "bg-warning" : "bg-primary";
  return (
    <div
      // Ширину задаёт вызывающая сторона: `w-full` в базовом классе конфликтовал
      // с точечными `w-[…]` и выигрывал по порядку в таблице стилей.
      className={cx("h-1.5 overflow-hidden rounded-full bg-line", className ?? "w-full")}
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className={cx("h-full rounded-full transition-[width]", toneClass)} style={{ width: `${percent}%` }} />
    </div>
  );
}

type ChipTone = "neutral" | "primary" | "success" | "warning" | "danger";

const CHIP_TONES: Record<ChipTone, string> = {
  neutral: "border-line bg-surface text-ink-secondary",
  primary: "border-primary/20 bg-primary-soft text-primary",
  success: "border-success/25 bg-success-soft text-success-ink",
  warning: "border-warning/30 bg-warning-soft text-warning-ink",
  danger: "border-danger/25 bg-danger-soft text-danger",
};

export function Chip({
  tone = "neutral",
  className,
  children,
}: {
  tone?: ChipTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-medium whitespace-nowrap",
        CHIP_TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const STATUS_TONE: Record<ProcessingStatus, ChipTone> = {
  queued: "neutral",
  extracting: "warning",
  transcribing: "warning",
  classifying: "warning",
  generating_note: "warning",
  generating_quiz: "warning",
  ready: "success",
  needs_attention: "danger",
  failed: "danger",
};

/** Статус дублируется текстом, а не только цветом — требование §12. */
export function StatusChip({ status }: { status: ProcessingStatus }) {
  return <Chip tone={STATUS_TONE[status]}>{PROCESSING_STATUS_LABEL[status]}</Chip>;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[12px] border border-dashed border-line bg-surface-muted px-6 py-12 text-center">
      <div className="text-ink-tertiary">{icon}</div>
      <h2 className="mt-3 text-[14px] font-medium text-ink">{title}</h2>
      <p className="mt-1 max-w-sm text-[13px] text-ink-secondary">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

/** Тонкая метка demo-режима. Интерфейс не должен выдавать провайдер за ИИ. */
export function DemoBadge({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-ink-tertiary",
        className,
      )}
      title="Данные создаёт локальный детерминированный DemoContentProvider, а не ИИ"
    >
      <span className="size-1.5 rounded-full bg-ink-tertiary" />
      Demo provider
    </span>
  );
}
