import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { ProjectorDisplay } from "@/components/admin/ProjectorDisplay";

export default function ProjectorPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center bg-[#0b1430] text-[#ffcf3f]">
          <Loader2 className="h-8 w-8 animate-spin text-[#ffcf3f]" />
        </main>
      }
    >
      <ProjectorDisplay />
    </Suspense>
  );
}
