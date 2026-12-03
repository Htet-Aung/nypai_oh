import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { ProjectorDisplay } from "@/components/admin/ProjectorDisplay";

export default function ProjectorPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center bg-slate-950 text-white">
          <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
        </main>
      }
    >
      <ProjectorDisplay />
    </Suspense>
  );
}
