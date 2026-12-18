"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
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
        <RefreshCw className="h-6 w-6 animate-spin text-indigo-600" />
        <p className="text-sm font-medium text-slate-600">
          Loading your Return Pass...
        </p>
      </main>
    );
  }

  if (!state) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-12 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <p className="text-base font-bold text-slate-950">
            Unable to load summary
          </p>
          <button
            type="button"
            onClick={() => void refresh()}
            className="mt-4 min-h-11 w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Retry
          </button>
        </div>
      </main>
    );
  }

  const { session, player, progress, assignments } = state;
  const { scoreBreakdown, tierEvaluation } = progress;

  // Deduplicate SIT courses discovered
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
      {/* Prominent Return-to-Room Banner */}
      <section className="rounded-2xl border-2 border-emerald-500 bg-emerald-950 p-4 text-white shadow-sm">
        <div className="flex items-start gap-3">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              Head Back to Return Room
            </p>
            <p className="mt-0.5 text-lg font-extrabold text-white">
              {session.returnRoomLocation}
            </p>
            <p className="mt-1 text-sm text-emerald-100">
              Return by{" "}
              <span className="font-bold text-white tabular-nums">
                {formatClockTime(session.returnByAt)}
              </span>{" "}
              for prize verification and group activities.
            </p>
          </div>
        </div>
      </section>

      {/* Live Return Pass Card */}
      <ReturnPassCard
        player={player}
        currentTier={tierEvaluation.currentTier}
        totalPoints={scoreBreakdown.totalPoints}
        liveServerNow={liveServerNow}
      />

      {/* Prominent Waiting-Room Party Games CTA */}
      <Link
        href="/play/party"
        className="flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl bg-indigo-600 px-5 py-3.5 text-base font-bold text-white shadow-sm transition-colors hover:bg-indigo-700 active:bg-indigo-800"
      >
        <Gamepad2 className="h-5 w-5 shrink-0" />
        <span>Join Waiting-Room Party Games</span>
      </Link>

      {canStillPlay ? (
        <Link
          href="/play"
          className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Return to Active Quest</span>
        </Link>
      ) : null}

      {/* Full Score Breakdown Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
          Score Breakdown
        </h2>

        <dl className="mt-3 divide-y divide-slate-100 text-sm">
          <div className="flex items-center justify-between py-2.5">
            <dt className="text-slate-600">Booth Questions</dt>
            <dd className="font-bold text-slate-950 tabular-nums">
              {scoreBreakdown.questionPointsTotal} pts
            </dd>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <dt className="text-slate-600">Completion Bonus</dt>
            <dd className="font-bold text-slate-950 tabular-nums">
              +{scoreBreakdown.completionBonus} pts
            </dd>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <dt className="text-slate-600">Speed / Time Bonus</dt>
            <dd className="font-bold text-slate-950 tabular-nums">
              +{scoreBreakdown.timeBonus} pts
            </dd>
          </div>
          {scoreBreakdown.seededPoints > 0 ? (
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-600">Rescue Credited Points</dt>
              <dd className="font-bold text-slate-950 tabular-nums">
                +{scoreBreakdown.seededPoints} pts
              </dd>
            </div>
          ) : null}
          {scoreBreakdown.waitingRoomBonusPoints > 0 ? (
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-600">Waiting-Room Bonus</dt>
              <dd className="font-bold text-slate-950 tabular-nums">
                +{scoreBreakdown.waitingRoomBonusPoints} pts
              </dd>
            </div>
          ) : null}
          <div className="flex items-center justify-between py-2.5">
            <dt className="text-slate-600">Booths Solved</dt>
            <dd className="font-bold text-slate-950 tabular-nums">
              {scoreBreakdown.solvedTotalCount} / {scoreBreakdown.totalAssignedBooths}
            </dd>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <dt className="text-slate-600">AI-Assisted Booths</dt>
            <dd className="font-bold text-slate-950 tabular-nums">
              {scoreBreakdown.aiAssistedCluesCount}
            </dd>
          </div>
          <div className="flex items-center justify-between pt-3 text-base">
            <dt className="font-extrabold text-slate-950">Total Score</dt>
            <dd className="font-extrabold text-indigo-700 tabular-nums">
              {scoreBreakdown.totalPoints} pts
            </dd>
          </div>
        </dl>
      </section>

      {/* SIT Courses Discovered */}
      {discoveredCourses.length > 0 ? (
        <section className="space-y-2.5">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
            SIT Courses Discovered
          </h2>
          <div className="space-y-2.5">
            {discoveredCourses.map((course) => (
              <div
                key={course.courseCode}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-800">
                      {course.courseCode}
                    </span>
                    {course.jaeRange ? (
                      <span className="text-xs font-medium text-slate-500 tabular-nums">
                        JAE {course.jaeRange}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-sm font-bold text-slate-950">
                    {course.courseName}
                  </p>
                </div>

                {course.courseUrl ? (
                  <a
                    href={course.courseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-11 shrink-0 items-center gap-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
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
