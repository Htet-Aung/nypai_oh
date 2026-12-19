import type { ReactNode } from "react";

export default function PlayLayout({ children }: { children: ReactNode }) {
  return (
    <div className="passport-scope passport-paper-bg font-passport-sans min-h-dvh w-full overflow-x-clip text-[#1c1514]">
      {children}
    </div>
  );
}
