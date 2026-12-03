"use client";

import { Suspense, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Compass, Eye, EyeOff, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import type { StaffRole } from "@/types/api";
import { adminFetch } from "@/components/admin/admin-fetch";

function StaffLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [credential, setCredential] = useState("");
  const [showCredential, setShowCredential] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;

    const trimmed = credential.trim();
    if (!trimmed) {
      setErrorMsg("Please enter the Admin Password or Lucky Draw Booth PIN.");
      inputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const res = await adminFetch<{ role: StaffRole }>("/api/admin/auth/login", {
      method: "POST",
      body: JSON.stringify({ credential: trimmed }),
    });

    if (!res.ok) {
      setSubmitting(false);
      setErrorMsg(res.message);
      inputRef.current?.focus();
      return;
    }

    if (res.data.role === "booth") {
      router.push("/admin/verify");
      router.refresh();
      return;
    }

    const nextParam = searchParams.get("next");
    const safeNext =
      nextParam && nextParam.startsWith("/admin") && !nextParam.startsWith("/admin/login")
        ? nextParam
        : "/admin";

    router.push(safeNext);
    router.refresh();
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-950 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-white p-7 shadow-2xl sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Compass className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Staff Sign In</h1>
            <p className="text-sm text-slate-600">
              NYP SIT Discovery Quest • Open House 2027
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div>
            <label
              htmlFor="staff-credential"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              Admin Password or Booth PIN
            </label>
            <div className="relative">
              <input
                ref={inputRef}
                id="staff-credential"
                name="credential"
                type={showCredential ? "text" : "password"}
                autoComplete="current-password"
                autoFocus
                required
                value={credential}
                onChange={(e) => {
                  setCredential(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                aria-invalid={errorMsg ? "true" : undefined}
                aria-describedby="staff-credential-help"
                placeholder="Enter Admin Password or 4-digit Booth PIN"
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-12 pl-4 text-base text-slate-900 shadow-xs placeholder:text-slate-400 focus:border-slate-900 focus:outline-2 focus:outline-offset-0 focus:outline-slate-900"
              />
              <button
                type="button"
                onClick={() => setShowCredential((v) => !v)}
                aria-pressed={showCredential}
                aria-label={showCredential ? "Hide credential" : "Show credential"}
                className="absolute top-1/2 right-1.5 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                {showCredential ? (
                  <EyeOff className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Eye className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            </div>
            <p id="staff-credential-help" className="mt-1.5 text-xs text-slate-500">
              Booth Helpers sign in with the Booth PIN for ID verification only. Conference Room IC &amp; NYP AI devs use the Admin Password.
            </p>
          </div>

          {errorMsg ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
            >
              {errorMsg}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-base font-semibold text-white shadow-sm transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                Verifying...
              </>
            ) : (
              <>
                <KeyRound className="h-5 w-5" aria-hidden="true" />
                Continue to Console
              </>
            )}
          </button>
        </form>

        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
          <div className="flex items-center gap-2 font-semibold text-slate-800">
            <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            Role-Isolated Access
          </div>
          <p className="mt-1">
            Booth PIN sessions are locked strictly to <code className="font-mono text-slate-800">/admin/verify</code> so Lucky Draw queues cannot accidentally edit clues or end live timers.
          </p>
        </div>
      </div>
    </main>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center bg-slate-950 text-white">
          <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
        </main>
      }
    >
      <StaffLoginForm />
    </Suspense>
  );
}
