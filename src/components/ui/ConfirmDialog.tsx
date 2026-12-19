"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "primary" | "danger" | "amber";
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "primary",
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  const confirmClasses =
    tone === "danger"
      ? "bg-[#b02a37] text-white hover:bg-[#8a1c30] active:bg-[#6e1525]"
      : tone === "amber"
        ? "bg-[#b45309] text-white hover:bg-[#92400e] active:bg-[#78350f]"
        : "passport-btn-primary";

  return (
    <dialog
      ref={dialogRef}
      onCancel={(event) => {
        event.preventDefault();
        if (!loading) onCancel();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current && !loading) {
          onCancel();
        }
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-[#e5dac7] bg-[#fdfbf7] p-0 text-[#1c1514] shadow-2xl backdrop:bg-[#1c1514]/60"
    >
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-passport-display text-lg font-bold tracking-tight text-[#1c1514]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            aria-label="Close dialog"
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl text-[#6f615b] hover:bg-[#f3ece0] hover:text-[#1c1514] disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-2 text-sm leading-relaxed text-[#4a3e3a]">
          {description}
        </p>

        <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="min-h-11 rounded-xl border border-[#d8cbb8] bg-white px-4 py-2.5 text-sm font-semibold text-[#4a3e3a] hover:bg-[#f3ece0] disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`min-h-11 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50 ${confirmClasses}`}
          >
            {loading ? "Working..." : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
