"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Gamepad2,
  MapPin,
  RefreshCw,
} from "lucide-react";
import { ReturnPassCard } from "@/components/player/ReturnPassCard";
import { formatClockTime } from "@/components/ui/format";
import { useQuestState } from "@/hooks/use-quest-state";

export default function SummaryPage() {
  const router = useRouter();
  const { state, loading, errorCode, liveServerNow, refresh } = useQuestState();

  useEffect(() => {
    if (!loading && errorCode === "UNAUTHORIZED") {
      router.replace("/");
    }
  }, [loading, errorCode, router]);

  if (loading && !state) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-4 py-12">
        <RefreshCw className="h-6 w-6 animate-spin text-[#6b1426]" />
        <p className="text-sm font-medium text-[#6f615b]">
          Loading your Return Pass...
        </p>
      </main>
    );
  }

  if (!state) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-12 text-center">
        <div className="rounded-2xl border border-[#e5dac7] bg-[#fdfbf7] p-6 shadow-xs">
          <p className="font-passport-display text-base font-bold text-[#1c1514]">
            Unable to load summary
          </p>
          <button
            type="button"
            onClick={() => void refresh()}
            className="passport-btn-primary mt-4 min-h-11 w-full rounded-xl px-4 py-2.5 text-sm font-semibold"
          >
            Retry
          </button>
        </div>
      </main>
    );
  }

  const { session, player, progress, assignments } = state;
  const { scoreBreakdown, tierEvaluation } = progress;

  const discoveredCourses = Array.from(
    new Map(
      assignments.map((a) => [
        a.courseCode,
        {
          courseCode: a.courseCode,
          courseName: a.courseName,
          jaeRange: a.jaeRange,
          courseUrl: a.courseUrl,
          isSolved: a.isSolved,
        },
      ])
    ).values()
  );

  const canStillPlay =
    player.runStatus === "running" && session.status === "active";

  return (
    <main className="mx-auto max-w-md space-y-5 px-4 py-6 pb-12">
      <section className="rounded-2xl border-2 border-[#d4a843] bg-[#4a0c1b] p-4 text-[#faf6f0] shadow-sm">
        <div className="flex items-start gap-3">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#f2cf78]" />
          <div>
            <p className="font-passport-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#f2cf78]">
              RETURN TERMINAL
            </p>
            <p className="font-passport-display mt-0.5 text-lg font-extrabold text-white">
              {session.returnRoomLocation}
            </p>
            <p className="mt-1 text-sm text-[#f3e6cf]">
              Return by{" "}
              <span className="font-passport-mono font-bold text-[#f2cf78] tabular-nums">
                {formatClockTime(session.returnByAt)}
              </span>{" "}
              for prize verification and group activities.
            </p>
          </div>
        </div>
      </section>

      <ReturnPassCard
        player={player}
        currentTier={tierEvaluation.currentTier}
        totalPoints={scoreBreakdown.totalPoints}
        liveServerNow={liveServerNow}
      />

      <Link
        href="/play/party"
        className="passport-btn-primary flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl px-5 py-3.5 text-base font-bold shadow-sm"
      >
        <Gamepad2 className="h-5 w-5 shrink-0" />
        <span>Join Waiting-Room Party Games</span>
      </Link>

      {canStillPlay ? (
        <Link
          href="/play"
          className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-[#d8cbb8] bg-[#fdfbf7] px-4 py-2.5 text-sm font-semibold text-[#1c1514] hover:bg-[#f3ece0]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Return to Active Quest</span>
        </Link>
      ) : null}

      <section className="rounded-2xl border border-[#e5dac7] bg-[#fdfbf7] p-5 shadow-xs">
        <h2 className="font-passport-mono text-xs font-bold uppercase tracking-[0.16em] text-[#8c6b32]">
          PASSPORT SCORE LEDGER
        </h2>

        <dl className="mt-3 divide-y divide-[#efe5d5] text-sm">
          <div className="flex items-center justify-between py-2.5">
            <dt className="text-[#6f615b]">Booth Questions</dt>
            <dd className="font-passport-mono font-bold text-[#1c1514] tabular-nums">
              {scoreBreakdown.questionPointsTotal} pts
            </dd>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <dt className="text-[#6f615b]">Completion Bonus</dt>
            <dd className="font-passport-mono font-bold text-[#1c1514] tabular-nums">
              +{scoreBreakdown.completionBonus} pts
            </dd>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <dt className="text-[#6f615b]">Speed / Time Bonus</dt>
            <dd className="font-passport-mono font-bold text-[#1c1514] tabular-nums">
              +{scoreBreakdown.timeBonus} pts
            </dd>
          </div>
          {scoreBreakdown.seededPoints > 0 ? (
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-[#6f615b]">Rescue Credited Points</dt>
              <dd className="font-passport-mono font-bold text-[#1c1514] tabular-nums">
                +{scoreBreakdown.seededPoints} pts
              </dd>
            </div>
          ) : null}
          {scoreBreakdown.waitingRoomBonusPoints > 0 ? (
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-[#6f615b]">Waiting-Room Bonus</dt>
              <dd className="font-passport-mono font-bold text-[#1c1514] tabular-nums">
                +{scoreBreakdown.waitingRoomBonusPoints} pts
              </dd>
            </div>
          ) : null}
          <div className="flex items-center justify-between py-2.5">
            <dt className="text-[#6f615b]">Booths Stamped</dt>
            <dd className="font-passport-mono font-bold text-[#1c1514] tabular-nums">
              {scoreBreakdown.solvedTotalCount} / {scoreBreakdown.totalAssignedBooths}
            </dd>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <dt className="text-[#6f615b]">AI-Assisted Booths</dt>
            <dd className="font-passport-mono font-bold text-[#1c1514] tabular-nums">
              {scoreBreakdown.aiAssistedCluesCount}
            </dd>
          </div>
          <div className="flex items-center justify-between pt-3 text-base">
            <dt className="font-passport-display font-extrabold text-[#1c1514]">
              Total Score
            </dt>
            <dd className="font-passport-mono font-extrabold text-[#6b1426] tabular-nums">
              {scoreBreakdown.totalPoints} pts
            </dd>
          </div>
        </dl>
      </section>

      {discoveredCourses.length > 0 ? (
        <section className="space-y-2.5">
          <h2 className="font-passport-mono text-xs font-bold uppercase tracking-[0.16em] text-[#6b1426]">
            SIT PROGRAMMES STAMPED
          </h2>
          <div className="space-y-2.5">
            {discoveredCourses.map((course) => (
              <div
                key={course.courseCode}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#e5dac7] bg-[#fdfbf7] p-4 shadow-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-passport-mono rounded-md bg-[#6b1426]/10 px-2 py-0.5 text-xs font-bold text-[#6b1426]">
                      {course.courseCode}
                    </span>
                    {course.isSolved ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#166534]">
                        <CheckCircle2 className="h-3 w-3" />
                        Stamped
                      </span>
                    ) : null}
                    {course.jaeRange ? (
                      <span className="font-passport-mono text-xs font-medium text-[#6f615b] tabular-nums">
                        JAE {course.jaeRange}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-sm font-bold text-[#1c1514]">
                    {course.courseName}
                  </p>
                </div>

                {course.courseUrl ? (
                  <a
                    href={course.courseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-11 shrink-0 items-center gap-1 rounded-xl border border-[#d8cbb8] bg-[#f3ece0] px-3 py-2 text-xs font-semibold text-[#6b1426] hover:bg-[#eadcc8]"
                  >
                    <span>Explore</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
