"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  ClipboardCheck,
  Compass,
  ExternalLink,
  FileSpreadsheet,
  Gamepad2,
  LayoutDashboard,
  LogOut,
  Monitor,
  QrCode,
  Settings2,
  ShieldCheck,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/admin", label: "Live Ops", icon: LayoutDashboard },
  { href: "/admin/config", label: "Booths & Questions", icon: Settings2 },
  { href: "/admin/grading", label: "Grading & Scoring", icon: ClipboardCheck },
  { href: "/admin/logs", label: "Logs & Export", icon: FileSpreadsheet },
  { href: "/admin/cards", label: "Join Cards", icon: QrCode },
];

export function AdminNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/admin/auth/logout", { method: "POST" });
    } finally {
      router.push("/admin/login");
      router.refresh();
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs print:hidden">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-bold leading-tight text-slate-900">
              Discovery Quest
            </p>
            <p className="text-xs font-medium text-slate-500">
              NYP SIT Open House 2027 • Admin Console
            </p>
          </div>
        </div>

        <nav aria-label="Admin sections" className="flex flex-wrap items-center gap-1.5">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition ${
                  active
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/playground"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[#ffcf3f]/50 bg-[#15224b] px-3 text-sm font-semibold text-[#ffcf3f] transition hover:bg-[#1d2e5f]"
          >
            <Gamepad2 className="h-4 w-4 text-[#ffcf3f]" aria-hidden="true" />
            Playground
          </Link>

          <Link
            href="/admin/projector"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
          >
            <Monitor className="h-4 w-4 text-blue-600" aria-hidden="true" />
            Projector
            <ExternalLink className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          </Link>

          <Link
            href="/admin/verify"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-sm font-semibold text-emerald-900 transition hover:bg-emerald-100"
          >
            <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            Booth Verify
          </Link>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-600 transition hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            {signingOut ? "Signing out..." : "Sign Out"}
          </button>
        </div>
      </div>
    </header>
  );
}
