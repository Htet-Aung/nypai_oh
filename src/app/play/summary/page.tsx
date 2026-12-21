"use client";

import { useEffect, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, ExternalLink, Gamepad2, MapPin, RefreshCw } from "lucide-react";
import { ReturnPassCard } from "@/components/player/ReturnPassCard";
import { ClayIcon, getBoothTheme } from "@/components/quest/ClayIcons";
import { QuestLink } from "@/components/quest/QuestNav";
import { CenterState, Confetti, CountUpFromZero, SectionTitle, rise } from "@/components/quest/QuestUi";
import { formatClockTime } from "@/components/ui/format";
import { useQuestState } from "@/hooks/use-quest-state";

function LedgerRow({
  label,
  value,
  prefix = "",
  suffix = " pts",
  i,
}: {
  label: string;
  value: number;
  prefix?: string;
  suffix?: string;
  i: number;
}) {
  return (
    <div className="dq-rise flex items-center justify-between gap-3 py-2.5" style={rise(i)}>
      <dt className="text-sm font-bold text-ink-soft">{label}</dt>
      <dd className="dq-num text-base font-bold text-ink">
        {prefix}
        <CountUpFromZero value={value} />
        {suffix}
      </dd>
    </div>
  );
}

export default function SummaryPage() {
  const router = useRouter();
  const { state, loading, errorCode, liveServerNow, refresh } = useQuestState();

  useEffect(() => {
    if (!loading && errorCode === "UNAUTHORIZED") {
      router.replace("/");
    }
  }, [loading, errorCode, router]);

  if (loading && !state) {
    return <CenterState icon="trophy" title="Printing your Return Pass…" loading />;
  }

  if (!state) {
    return (
      <CenterState
        icon="cloud"
        title="Couldn't load your results"
        actions={
          <button type="button" onClick={() => void refresh()} className="btn3d btn3d-gold w-full">
            <RefreshCw className="h-5 w-5" aria-hidden="true" />
            Try again
          </button>
        }
      />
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

  const canStillPlay = player.runStatus === "running" && session.status === "active";
  const celebrate = !canStillPlay && scoreBreakdown.solvedTotalCount > 0;

  return (
    <main className="mx-auto max-w-md space-y-5 px-4 pb-[max(env(safe-area-inset-bottom),32px)] pt-[max(env(safe-area-inset-top),16px)]">
      {celebrate ? <Confetti count={40} /> : null}

      <section className="relative flex flex-col items-center pt-2 text-center">
        <div aria-hidden="true" className="absolute top-4 h-40 w-40 rounded-full bg-gold/30 blur-3xl" />
        <div className="dq-drop relative" style={rise(0)}>
          <div className="dq-float" style={{ "--fd": "4.6s", "--r": "-4deg" } as CSSProperties}>
            <ClayIcon name={canStillPlay ? "compass" : "trophy"} size={128} />
          </div>
        </div>
        <h1 className="dq-rise mt-1 text-[34px] font-bold leading-tight text-ink" style={rise(1)}>
          {canStillPlay ? "Your progress" : "Quest complete!"}
        </h1>
        <p className="dq-rise mt-1 text-[15px] font-semibold text-ink-soft" style={rise(2)}>
          {scoreBreakdown.solvedTotalCount} of {scoreBreakdown.totalAssignedBooths} booths cleared
        </p>
      </section>

      <div className="dq-drop" style={rise(3)}>
        <ReturnPassCard
          player={player}
          currentTier={tierEvaluation.currentTier}
          totalPoints={scoreBreakdown.totalPoints}
          liveServerNow={liveServerNow}
        />
      </div>

      <section className="clay dq-rise flex items-center gap-3 p-4" style={rise(4)}>
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-coral/20 shadow-[inset_0_2px_6px_rgba(0,0,0,0.4)]">
          <MapPin className="h-6 w-6 text-coral" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink-muted">Head back to</p>
          <p className="font-display text-lg font-semibold leading-tight text-ink">{session.returnRoomLocation}</p>
          <p className="mt-0.5 text-sm font-bold text-ink-soft">
            by <span className="dq-num text-gold">{formatClockTime(session.returnByAt)}</span> for prizes and games
          </p>
        </div>
      </section>

      <div className="dq-rise space-y-3" style={rise(5)}>
        <QuestLink href="/play/party" kind="flip" className="btn3d btn3d-coral btn-shine w-full py-4 text-lg">
          <Gamepad2 className="h-6 w-6" aria-hidden="true" />
          Play party games
        </QuestLink>

        {canStillPlay ? (
          <QuestLink href="/play" kind="back" className="btn3d btn3d-ghost w-full">
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            Back to my quest
          </QuestLink>
        ) : null}
      </div>

      <section className="clay p-5">
        <SectionTitle>Score breakdown</SectionTitle>
        <dl className="mt-1 divide-y divide-white/10">
          <LedgerRow i={6} label="Booth questions" value={scoreBreakdown.questionPointsTotal} />
          <LedgerRow i={7} label="All-booths bonus" prefix="+" value={scoreBreakdown.completionBonus} />
          <LedgerRow i={8} label="Speed bonus" prefix="+" value={scoreBreakdown.timeBonus} />
          {scoreBreakdown.seededPoints > 0 ? (
            <LedgerRow i={9} label="Points carried over by staff" prefix="+" value={scoreBreakdown.seededPoints} />
          ) : null}
          {scoreBreakdown.waitingRoomBonusPoints > 0 ? (
            <LedgerRow i={10} label="Party game bonus" prefix="+" value={scoreBreakdown.waitingRoomBonusPoints} />
          ) : null}
          <div className="dq-rise flex items-center justify-between gap-3 py-2.5" style={rise(11)}>
            <dt className="text-sm font-bold text-ink-soft">Booths cleared</dt>
            <dd className="dq-num text-base font-bold text-ink">
              {scoreBreakdown.solvedTotalCount} / {scoreBreakdown.totalAssignedBooths}
            </dd>
          </div>
          <div className="dq-rise flex items-center justify-between gap-3 py-2.5" style={rise(12)}>
            <dt className="text-sm font-bold text-ink-soft">Booths with AI hints</dt>
            <dd className="dq-num text-base font-bold text-ink">{scoreBreakdown.aiAssistedCluesCount}</dd>
          </div>
        </dl>
        <div className="clay-inset mt-3 flex items-center justify-between gap-3 px-4 py-3">
          <span className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
            <ClayIcon name="star" size={30} />
            Total
          </span>
          <span className="dq-num text-3xl font-bold text-gold drop-shadow-[0_2px_0_rgba(120,60,0,0.6)]">
            <CountUpFromZero value={scoreBreakdown.totalPoints} className="dq-count-glow" />
          </span>
        </div>
      </section>

      {discoveredCourses.length > 0 ? (
        <section className="space-y-3">
          <SectionTitle aside="Tap to learn more">Courses you met</SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            {discoveredCourses.map((course, idx) => {
              const theme = getBoothTheme(course.courseCode);
              const inner = (
                <>
                  {course.isSolved ? (
                    <span className="absolute right-2.5 top-2.5 grid h-7 w-7 place-items-center rounded-full bg-mint text-[#032a1b] shadow-[0_4px_10px_-2px_rgba(0,0,0,0.6)]">
                      <Check className="h-4 w-4" strokeWidth={3.5} aria-label="Cleared" />
                    </span>
                  ) : null}
                  <span className={course.isSolved ? "" : "opacity-60 grayscale"}>
                    <ClayIcon name={theme.icon} size={64} />
                  </span>
                  <span className="dq-num mt-1 text-sm font-bold" style={{ color: theme.accent }}>
                    {course.courseCode}
                  </span>
                  <span className="mt-0.5 line-clamp-3 text-[13px] font-bold leading-snug text-ink">{course.courseName}</span>
                  {course.jaeRange ? (
                    <span className="dq-num mt-1 text-[11px] font-bold text-ink-muted">JAE {course.jaeRange}</span>
                  ) : null}
                  {course.courseUrl ? (
                    <span className="mt-2 inline-flex items-center gap-1 text-xs font-extrabold text-sky">
                      Explore <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </span>
                  ) : null}
                </>
              );
              const cls = `clay-tile dq-drop relative flex min-h-[188px] flex-col items-center p-3.5 text-center ${course.isSolved ? "glow-mint" : ""}`;
              return course.courseUrl ? (
                <a
                  key={course.courseCode}
                  href={course.courseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${cls} transition-transform active:scale-95`}
                  style={rise(idx + 13)}
                >
                  {inner}
                </a>
              ) : (
                <div key={course.courseCode} className={cls} style={rise(idx + 13)}>
                  {inner}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
    </main>
  );
}
