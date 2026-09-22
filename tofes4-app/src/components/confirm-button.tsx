"use client";

import { useState, useTransition, type ReactNode } from "react";
import { ConfirmDialog } from "./confirm-dialog";
import { Button } from "./ui";

/** A button that asks for confirmation and then runs a Server Action. */
export function ConfirmButton({
  action,
  children,
  title,
  description,
  confirmLabel,
  variant = "outline",
  size = "sm",
  danger = false,
  className,
}: {
  action: () => Promise<unknown>;
  children: ReactNode;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  danger?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <>
      <Button variant={variant} size={size} className={className} onClick={() => setOpen(true)} disabled={pending}>
        {children}
      </Button>
      <ConfirmDialog
        open={open}
        title={title}
        confirmLabel={confirmLabel}
        danger={danger}
        pending={pending}
        onClose={() => setOpen(false)}
        onConfirm={() =>
          startTransition(async () => {
            await action();
            setOpen(false);
          })
        }
      >
        {description}
      </ConfirmDialog>
    </>
  );
}
