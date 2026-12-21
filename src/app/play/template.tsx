import type { ReactNode } from "react";
import { QuestStage } from "@/components/quest/QuestNav";

// A template remounts on every navigation, so each page gets its enter animation.
export default function PlayTemplate({ children }: { children: ReactNode }) {
  return <QuestStage>{children}</QuestStage>;
}
