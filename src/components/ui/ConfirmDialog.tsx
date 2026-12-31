"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { ClayIcon, type ClayIconName } from "@/components/quest/ClayIcons";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "primary" | "danger" | "amber";
  icon?: ClayIconName;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Bottom-sheet style clay dialog that springs up from the bottom of the phone. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "primary",
  icon,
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

  const confirmClass =
    tone === "danger" ? "btn3d-coral" : tone === "amber" ? "btn3d-gold" : "btn3d-gold btn-shine";
  const art: ClayIconName = icon ?? (tone === "danger" ? "skull" : tone === "amber" ? "flame" : "rocket");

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
      className="dq-sheet m-0 mt-auto max-h-none w-full max-w-none overflow-visible bg-transparent p-0 text-ink backdrop:bg-night-950/70 backdrop:backdrop-blur-sm sm:m-auto sm:max-w-sm"
    >
      <div className="mx-auto w-full max-w-md px-2.5 pb-[max(env(safe-area-inset-bottom),12px)] pt-12">
        <div className="clay relative px-5 pb-5 pt-12">
          <div className="dq-float absolute -top-11 left-1/2 -translate-x-1/2">
            <ClayIcon name={art} size={84} />
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            aria-label="Close dialog"
            className="btn3d btn3d-ghost btn-round absolute right-3 top-3"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>

          <h2 className="text-center text-2xl font-semibold text-ink">{title}</h2>
          <p className="mt-2 text-center text-sm leading-relaxed text-ink-soft">{description}</p>

          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              onClick={onConfirm}
              disabled={loading}
              className={`btn3d ${confirmClass} w-full text-lg`}
            >
              {loading ? "Working…" : confirmLabel}
            </button>
            <button type="button" onClick={onCancel} disabled={loading} className="btn3d btn3d-ghost w-full">
              {cancelLabel}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
