"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "./ui";

/** Modal confirmation using the native <dialog> element (focus handling and Esc for free). */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel = "אישור",
  cancelLabel = "ביטול",
  danger = false,
  pending = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  children?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  pending?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-line bg-surface p-0 text-ink shadow-xl"
    >
      <div className="p-6">
        <h2 className="mb-2 text-lg font-bold">{title}</h2>
        {children ? <div className="text-sm leading-relaxed text-muted">{children}</div> : null}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={pending}>
            {cancelLabel}
          </Button>
          <Button variant={danger ? "danger" : "primary"} onClick={onConfirm} disabled={pending} autoFocus>
            {pending ? "רגע..." : confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
