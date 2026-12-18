import type { ReactNode } from "react";

export default function PlayLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh w-full overflow-x-clip bg-slate-50 text-slate-950">
      {children}
    </div>
  );
}
