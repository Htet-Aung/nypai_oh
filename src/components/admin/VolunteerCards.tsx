"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Printer, RefreshCw } from "lucide-react";
import type { AdminSessionSummaryDTO } from "@/types/api";
import { adminFetch, formatTimeOnly } from "@/components/admin/admin-fetch";

const PUBLIC_URL_STORAGE_KEY = "dq_projector_public_url";

interface VolunteerCardsProps {
  defaultPublicUrl: string;
}

export function VolunteerCards({ defaultPublicUrl }: VolunteerCardsProps) {
  const [sessions, setSessions] = useState<AdminSessionSummaryDTO[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [cardCount, setCardCount] = useState<4 | 8>(4);
  const [customPublicUrl, setCustomPublicUrl] = useState("");
  const [originFallback, setOriginFallback] = useState("http://localhost:3000");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOriginFallback(window.location.origin);
      const saved = window.localStorage.getItem(PUBLIC_URL_STORAGE_KEY);
      if (saved) setCustomPublicUrl(saved);
    }
  }, []);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const res = await adminFetch<{ sessions: AdminSessionSummaryDTO[] }>(
      "/api/admin/sessions"
    );
    if (!res.ok) {
      setErrorMsg(res.message);
      setLoading(false);
      return;
    }

    const list = res.data.sessions;
    setSessions(list);
    setSelectedSessionId((current) => {
      if (current && list.some((s) => s.id === current)) {
        return current;
      }
      const active = list.find((s) => s.status === "active");
      return active?.id ?? list[0]?.id ?? "";
    });
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const selectedSession = useMemo(
    () => sessions.find((s) => s.id === selectedSessionId) ?? null,
    [sessions, selectedSessionId]
  );

  const effectiveBaseUrl = useMemo(() => {
    const raw =
      customPublicUrl.trim() || defaultPublicUrl.trim() || originFallback;
    return raw.replace(/\/+$/, "");
  }, [customPublicUrl, defaultPublicUrl, originFallback]);

  const joinUrl = selectedSession
    ? `${effectiveBaseUrl}/?code=${encodeURIComponent(selectedSession.joinCode)}`
    : "";

  const returnTimeLabel = selectedSession?.returnByAt
    ? formatTimeOnly(selectedSession.returnByAt)
    : "TBD";

  const sheets = useMemo(
    () => (cardCount === 8 ? [0, 1] : [0]),
    [cardCount]
  );

  return (
    <div className="space-y-6">
      <section className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Printable Volunteer Join Cards
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Print 4 high-contrast A4 cards per sheet for outside volunteers.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadSessions()}
              disabled={loading}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={!selectedSession}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print A4 Cards
            </button>
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div>
            <label
              htmlFor="cards-session-select"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Session
            </label>
            <select
              id="cards-session-select"
              value={selectedSessionId}
              onChange={(e) => setSelectedSessionId(e.target.value)}
              disabled={sessions.length === 0}
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
            >
              {sessions.length === 0 ? (
                <option value="">No sessions available</option>
              ) : (
                sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.joinCode}) [{s.status.toUpperCase()}]
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="cards-count-select"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Card Count
            </label>
            <select
              id="cards-count-select"
              value={cardCount}
              onChange={(e) => setCardCount(Number(e.target.value) === 8 ? 8 : 4)}
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
            >
              <option value={4}>4 cards (1 A4 sheet)</option>
              <option value={8}>8 cards (2 A4 sheets)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="cards-public-url"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Public App URL Override
            </label>
            <input
              id="cards-public-url"
              type="url"
              value={customPublicUrl}
              onChange={(e) => {
                const val = e.target.value;
                setCustomPublicUrl(val);
                if (typeof window !== "undefined") {
                  window.localStorage.setItem(PUBLIC_URL_STORAGE_KEY, val);
                }
              }}
              placeholder={defaultPublicUrl || originFallback}
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400"
            />
          </div>
        </div>
      </section>

      {errorMsg ? (
        <div className="no-print rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800">
          {errorMsg}
        </div>
      ) : null}

      {loading ? (
        <div className="no-print rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading sessions...
        </div>
      ) : !selectedSession ? (
        <div className="no-print rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          Create a session in Live Ops to generate printable volunteer cards.
        </div>
      ) : (
        <div className="space-y-6 print:space-y-0">
          {sheets.map((sheetIndex) => (
            <div
              key={sheetIndex}
              className="volunteer-cards-sheet grid gap-4 md:grid-cols-2"
            >
              {[0, 1, 2, 3].map((slotIndex) => (
                <article
                  key={`${sheetIndex}-${slotIndex}`}
                  className="volunteer-card flex flex-col justify-between rounded-2xl border-2 border-dashed border-slate-400 bg-white p-5 text-slate-950"
                >
                  <div className="border-b-2 border-slate-900 pb-2 text-center">
                    <p className="text-[11px] font-bold uppercase tracking-widest text-slate-700">
                      NYP SIT Open House 2027
                    </p>
                    <h2 className="text-lg font-black tracking-tight text-slate-950">
                      Discovery Quest
                    </h2>
                  </div>

                  <div className="my-3 flex flex-col items-center">
                    <div className="rounded-xl border border-slate-300 bg-white p-2.5">
                      <QRCodeSVG
                        value={joinUrl}
                        size={156}
                        level="M"
                        bgColor="#ffffff"
                        fgColor="#000000"
                      />
                    </div>
                    <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-slate-600">
                      Room Code
                    </p>
                    <p className="font-mono text-4xl font-black tracking-[0.2em] text-slate-950">
                      {selectedSession.joinCode}
                    </p>
                    <p className="mt-1 break-all text-center font-mono text-[11px] font-semibold text-slate-800">
                      {joinUrl}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-900 bg-slate-100 px-3 py-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold uppercase text-slate-700">
                        Return Room
                      </span>
                      <span className="font-bold text-slate-950">
                        {selectedSession.returnRoomLocation || "TBD"}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="font-bold uppercase text-slate-700">
                        Return By
                      </span>
                      <span className="font-mono font-bold text-slate-950">
                        {returnTimeLabel}
                      </span>
                    </div>
                  </div>

                  <ol className="mt-3 list-decimal space-y-1 pl-4 text-xs font-medium text-slate-900">
                    <li>Scan the QR code or enter the room code on your phone.</li>
                    <li>Enter a nickname, note your 4-digit Player ID, and tap Start when ready.</li>
                    <li>
                      Return to {selectedSession.returnRoomLocation || "the starting room"} by{" "}
                      {returnTimeLabel} to claim prizes.
                    </li>
                  </ol>
                </article>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
