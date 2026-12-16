"use client";

import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { Check, Copy, QrCode } from "lucide-react";
import type { ReconnectTokenResponseDTO } from "@/types/api";
import { AdminDialog } from "@/components/admin/AdminDialog";

interface ReconnectQrModalProps {
  open: boolean;
  onClose: () => void;
  data: ReconnectTokenResponseDTO | null;
}

export function ReconnectQrModal({ open, onClose, data }: ReconnectQrModalProps) {
  const [copied, setCopied] = useState(false);

  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const fullUrl = data ? `${origin}${data.recoverUrl}` : "";

  async function handleCopy() {
    if (!fullUrl) return;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  }

  return (
    <AdminDialog
      open={open}
      onClose={onClose}
      title="1-Click Reconnect QR"
      description="Have the participant scan this QR code (or open the link) on their phone to restore their exact run."
      maxWidthClass="max-w-md"
    >
      {data ? (
        <div className="space-y-4 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-4 py-1.5 text-sm font-bold text-blue-950">
            <QrCode className="h-4 w-4 text-blue-600" aria-hidden="true" />
            #{data.playerCode} • {data.nickname}
          </div>

          <div className="mx-auto inline-block rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <QRCodeSVG
              value={fullUrl}
              size={220}
              level="M"
              bgColor="#ffffff"
              fgColor="#0f172a"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-left">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Magic Recovery URL
            </p>
            <p className="mt-1 break-all font-mono text-xs text-slate-800">{fullUrl}</p>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  Copied Link
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  Copy Recovery Link
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-5 text-sm font-bold text-white hover:bg-slate-800"
            >
              Done
            </button>
          </div>
        </div>
      ) : null}
    </AdminDialog>
  );
}
