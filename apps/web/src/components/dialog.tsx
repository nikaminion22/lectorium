"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { cx } from "./ui";

export interface DialogProps {
  onClose: () => void;
  labelledBy: string;
  children: ReactNode;
  /** Classes for the content panel, including its width and vertical margins. */
  className?: string;
  describedBy?: string;
  closeDisabled?: boolean;
}

let scrollLocks = 0;
let previousOverflow = "";

function focusableElements(dialog: HTMLDialogElement) {
  return Array.from(
    dialog.querySelectorAll<HTMLElement>(
      'a[href], button, input, select, textarea, [tabindex], [contenteditable="true"]',
    ),
  ).filter(
    (element) =>
      element.tabIndex >= 0 &&
      !element.matches(":disabled") &&
      !element.closest("[inert]") &&
      element.getClientRects().length > 0 &&
      getComputedStyle(element).visibility !== "hidden",
  );
}

/** Native modality makes the page inert; explicit Tab wrapping keeps focus in the panel. */
export function Dialog({
  onClose,
  labelledBy,
  children,
  className,
  describedBy,
  closeDisabled = false,
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const backdropPress = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const initiator = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (scrollLocks === 0) {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    scrollLocks += 1;
    dialog.showModal();
    const initial = dialog.querySelector<HTMLElement>("[data-dialog-initial-focus]");
    (initial ?? focusableElements(dialog)[0] ?? dialog).focus({ preventScroll: true });

    return () => {
      dialog.close();
      scrollLocks -= 1;
      if (scrollLocks === 0) document.body.style.overflow = previousOverflow;
      if (initiator?.isConnected) initiator.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog?.open) return;
    // A saving form can disable every control, including the previously focused input.
    if (closeDisabled) {
      dialog.focus({ preventScroll: true });
    } else if (document.activeElement === dialog) {
      const initial = dialog.querySelector<HTMLElement>("[data-dialog-initial-focus]");
      (initial ?? focusableElements(dialog)[0] ?? dialog).focus({ preventScroll: true });
    }
  }, [closeDisabled]);

  return (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      tabIndex={-1}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto border-0 bg-transparent p-4 text-ink backdrop:bg-ink/20 open:flex open:items-start open:justify-center sm:p-6"
      onCancel={(event) => {
        event.preventDefault();
        if (!closeDisabled) onClose();
      }}
      onPointerDown={(event) => {
        backdropPress.current = event.target === event.currentTarget;
      }}
      onPointerCancel={() => { backdropPress.current = false; }}
      onClick={(event) => {
        if (backdropPress.current && event.target === event.currentTarget && !closeDisabled) {
          onClose();
        }
        backdropPress.current = false;
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab" || event.defaultPrevented) return;
        if (event.target instanceof Element && event.target.closest("dialog") !== event.currentTarget) return;
        const elements = focusableElements(event.currentTarget);
        const first = elements[0];
        const last = elements.at(-1);
        const active = document.activeElement;
        if (!first || !last) {
          event.preventDefault();
          event.currentTarget.focus();
        } else if (event.shiftKey && (active === first || !elements.includes(active as HTMLElement))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (active === last || !elements.includes(active as HTMLElement))) {
          event.preventDefault();
          first.focus();
        }
      }}
    >
      <div
        className={cx(
          "my-8 w-full shrink-0 rounded-[14px] border border-line bg-surface",
          className,
        )}
      >
        {children}
      </div>
    </dialog>
  );
}
