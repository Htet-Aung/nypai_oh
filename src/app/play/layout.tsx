import type { ReactNode } from "react";
import { Particles } from "@/components/quest/QuestUi";

export default function PlayLayout({ children }: { children: ReactNode }) {
  return (
    <div className="dq">
      <Particles />
      {children}
    </div>
  );
}
