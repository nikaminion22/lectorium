"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { AddSourceModal } from "./add-source-modal";
import { Button } from "./ui";

export function AddSourceButton({
  label = "Добавить источник",
  variant = "secondary",
}: {
  label?: string;
  variant?: "primary" | "secondary";
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>
        <Plus size={15} strokeWidth={1.75} />
        {label}
      </Button>
      {open && <AddSourceModal onClose={() => setOpen(false)} />}
    </>
  );
}
