"use client";

import { useEffect, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Gamepad2, MapPin, RefreshCw } from "lucide-react";
import { CourseTrail } from "@/components/player/CourseTrail";
import { ReturnPassCard } from "@/components/player/ReturnPassCard";
import { ClayIcon } from "@/components/quest/ClayIcons";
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
    return <CenterState icon="trophy" title="Loading your Prize Pass…" loading />;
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

  const canStillPlay = player.runStatus === "running" && session.status === "active";
  const celebrate = !canStillPlay && scoreBreakdown.solvedTotalCount > 0;

  return (
    <main className="mx-auto max-w-md space-y-5 px-2.5 pb-[max(env(safe-area-inset-bottom),32px)] pt-[max(env(safe-area-inset-top),16px)]">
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
          <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink-muted">Return room</p>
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
            Back to quest map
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

      {assignments.length > 0 ? (
        <section className="space-y-3">
          <SectionTitle aside="Tap to learn more">Courses you met</SectionTitle>
          <CourseTrail assignments={assignments} />
        </section>
      ) : null}
    </main>
  );
}
