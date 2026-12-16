import type {
  PlayerRunStatus,
  SessionStatus,
  StartWarningLevel,
  TimerMetaDTO,
} from "@/types/api";

const MS_PER_MINUTE = 60_000;
const DEFAULT_SOON_THRESHOLD_MS = 10 * MS_PER_MINUTE;

export function computeHardPlayCutoffAt(
  returnByAt: number | null | undefined,
  walkBackBufferMinutes: number
): number | null {
  if (returnByAt === null || returnByAt === undefined) {
    return null;
  }
  const safeBufferMins = Math.max(0, walkBackBufferMinutes);
  return returnByAt - safeBufferMins * MS_PER_MINUTE;
}

export function computeLatestFullRunStartAt(
  hardPlayCutoffAt: number | null | undefined,
  playerDurationMinutes: number
): number | null {
  if (hardPlayCutoffAt === null || hardPlayCutoffAt === undefined) {
    return null;
  }
  const safeDurationMins = Math.max(1, playerDurationMinutes);
  return hardPlayCutoffAt - safeDurationMins * MS_PER_MINUTE;
}

export function computeProjectedDurationMs(args: {
  playerDurationMinutes: number;
  hardPlayCutoffAt: number | null | undefined;
  serverNow: number;
}): number {
  const defaultMs = Math.max(1, args.playerDurationMinutes) * MS_PER_MINUTE;
  if (args.hardPlayCutoffAt === null || args.hardPlayCutoffAt === undefined) {
    return defaultMs;
  }
  return Math.max(0, Math.min(defaultMs, args.hardPlayCutoffAt - args.serverNow));
}

export function getStartWarningLevel(args: {
  playerDurationMinutes: number;
  hardPlayCutoffAt: number | null | undefined;
  serverNow: number;
  soonThresholdMs?: number;
}): StartWarningLevel {
  const projectedDurationMs = computeProjectedDurationMs({
    playerDurationMinutes: args.playerDurationMinutes,
    hardPlayCutoffAt: args.hardPlayCutoffAt,
    serverNow: args.serverNow,
  });

  if (projectedDurationMs <= 0) {
    return "blocked";
  }

  const latestFullRunStartAt = computeLatestFullRunStartAt(
    args.hardPlayCutoffAt,
    args.playerDurationMinutes
  );
  if (latestFullRunStartAt === null) {
    return "none";
  }

  if (args.serverNow > latestFullRunStartAt) {
    return "capped";
  }

  const threshold = args.soonThresholdMs ?? DEFAULT_SOON_THRESHOLD_MS;
  if (latestFullRunStartAt - args.serverNow <= threshold) {
    return "soon";
  }

  return "none";
}

export function computePersonalRemainingMs(args: {
  runStatus: PlayerRunStatus;
  runEndsAt: number | null;
  pausedRemainingMs: number | null;
  allocatedDurationMs: number;
  projectedDurationMs?: number;
  serverNow: number;
}): number {
  if (args.runStatus === "not_started") {
    return Math.max(0, args.projectedDurationMs ?? args.allocatedDurationMs);
  }
  if (args.runStatus === "paused") {
    return Math.max(0, args.pausedRemainingMs ?? 0);
  }
  if (args.runStatus === "ended" || args.runStatus === "superseded") {
    return 0;
  }
  if (args.runEndsAt === null) {
    return 0;
  }
  return Math.max(0, args.runEndsAt - args.serverNow);
}

export function buildTimerMeta(args: {
  session: {
    status: SessionStatus;
    playerDurationMinutes: number;
    returnByAt: number | null;
    hardPlayCutoffAt: number | null;
  };
  player: {
    runStatus: PlayerRunStatus;
    allocatedDurationMs: number;
    runEndsAt: number | null;
    pausedRemainingMs: number | null;
  };
  serverNow: number;
}): TimerMetaDTO {
  const projectedDurationMs = computeProjectedDurationMs({
    playerDurationMinutes: args.session.playerDurationMinutes,
    hardPlayCutoffAt: args.session.hardPlayCutoffAt,
    serverNow: args.serverNow,
  });
  const latestFullRunStartAt = computeLatestFullRunStartAt(
    args.session.hardPlayCutoffAt,
    args.session.playerDurationMinutes
  );
  const startWarningLevel = getStartWarningLevel({
    playerDurationMinutes: args.session.playerDurationMinutes,
    hardPlayCutoffAt: args.session.hardPlayCutoffAt,
    serverNow: args.serverNow,
  });
  const remainingMs = computePersonalRemainingMs({
    runStatus: args.player.runStatus,
    runEndsAt: args.player.runEndsAt,
    pausedRemainingMs: args.player.pausedRemainingMs,
    allocatedDurationMs: args.player.allocatedDurationMs,
    projectedDurationMs,
    serverNow: args.serverNow,
  });

  const isPaused = args.player.runStatus === "paused";
  const isExpired = isPlayerTimerExpired({
    runStatus: args.player.runStatus,
    runEndsAt: args.player.runEndsAt,
    now: args.serverNow,
    graceMs: 0,
  });
  const canStart =
    args.session.status === "active" &&
    args.player.runStatus === "not_started" &&
    projectedDurationMs > 0;

  return {
    serverNow: args.serverNow,
    runStatus: args.player.runStatus,
    allocatedDurationMs: args.player.allocatedDurationMs,
    projectedDurationMs,
    remainingMs,
    latestFullRunStartAt,
    hardPlayCutoffAt: args.session.hardPlayCutoffAt,
    returnByAt: args.session.returnByAt,
    startWarningLevel,
    canStart,
    isPaused,
    isExpired,
  };
}

export function computeStartRunTimestamps(args: {
  playerDurationMinutes: number;
  hardPlayCutoffAt: number | null | undefined;
  now: number;
}):
  | {
      ok: true;
      allocatedDurationMs: number;
      runStartedAt: number;
      runEndsAt: number;
    }
  | {
      ok: false;
      code: "PLAY_CUTOFF_PASSED";
      message: string;
    } {
  const allocatedDurationMs = computeProjectedDurationMs({
    playerDurationMinutes: args.playerDurationMinutes,
    hardPlayCutoffAt: args.hardPlayCutoffAt,
    serverNow: args.now,
  });

  if (allocatedDurationMs <= 0) {
    return {
      ok: false,
      code: "PLAY_CUTOFF_PASSED",
      message: "The play cutoff has passed for this session.",
    };
  }

  return {
    ok: true,
    allocatedDurationMs,
    runStartedAt: args.now,
    runEndsAt: args.now + allocatedDurationMs,
  };
}

export function computePauseTransition(args: {
  runStatus: PlayerRunStatus;
  runEndsAt: number | null;
  now: number;
}):
  | {
      ok: true;
      runStatus: "paused";
      pausedAt: number;
      pausedRemainingMs: number;
    }
  | {
      ok: false;
      code: string;
      message: string;
    } {
  if (args.runStatus !== "running" || args.runEndsAt === null) {
    return {
      ok: false,
      code: "INVALID_STATE",
      message: "Only a currently running player can be paused.",
    };
  }

  return {
    ok: true,
    runStatus: "paused",
    pausedAt: args.now,
    pausedRemainingMs: Math.max(0, args.runEndsAt - args.now),
  };
}

export function computeResumeTransition(args: {
  runStatus: PlayerRunStatus;
  pausedAt: number | null;
  pausedRemainingMs: number | null;
  totalPausedMs: number;
  hardPlayCutoffAt?: number | null;
  respectHardCutoff?: boolean;
  now: number;
}):
  | {
      ok: true;
      runStatus: "running";
      pausedAt: null;
      pausedRemainingMs: null;
      totalPausedMs: number;
      runEndsAt: number;
    }
  | {
      ok: false;
      code: string;
      message: string;
    } {
  if (args.runStatus !== "paused") {
    return {
      ok: false,
      code: "INVALID_STATE",
      message: "Only a paused player can be resumed.",
    };
  }

  const pauseDelta =
    args.pausedAt !== null ? Math.max(0, args.now - args.pausedAt) : 0;
  const remaining = Math.max(0, args.pausedRemainingMs ?? 0);
  const rawEndsAt = args.now + remaining;

  const runEndsAt =
    args.respectHardCutoff &&
    args.hardPlayCutoffAt !== null &&
    args.hardPlayCutoffAt !== undefined
      ? Math.max(args.now, Math.min(rawEndsAt, args.hardPlayCutoffAt))
      : rawEndsAt;

  return {
    ok: true,
    runStatus: "running",
    pausedAt: null,
    pausedRemainingMs: null,
    totalPausedMs: Math.max(0, args.totalPausedMs) + pauseDelta,
    runEndsAt,
  };
}

export function computeAdjustTimerTransition(args: {
  runStatus: PlayerRunStatus;
  allocatedDurationMs: number;
  runStartedAt: number | null;
  runEndsAt: number | null;
  pausedRemainingMs: number | null;
  finishedAt: number | null;
  deltaMinutes: number;
  now: number;
}):
  | {
      ok: true;
      runStatus: PlayerRunStatus;
      allocatedDurationMs: number;
      runStartedAt: number | null;
      runEndsAt: number | null;
      pausedRemainingMs: number | null;
      finishedAt: number | null;
    }
  | {
      ok: false;
      code: string;
      message: string;
    } {
  if (args.runStatus === "superseded") {
    return {
      ok: false,
      code: "PLAYER_SUPERSEDED",
      message: "Cannot adjust the timer of a superseded player record.",
    };
  }

  const deltaMs = Math.round(args.deltaMinutes * MS_PER_MINUTE);

  if (args.runStatus === "not_started") {
    return {
      ok: true,
      runStatus: "not_started",
      allocatedDurationMs: Math.max(MS_PER_MINUTE, args.allocatedDurationMs + deltaMs),
      runStartedAt: args.runStartedAt,
      runEndsAt: args.runEndsAt,
      pausedRemainingMs: args.pausedRemainingMs,
      finishedAt: args.finishedAt,
    };
  }

  if (args.runStatus === "paused") {
    const currentRemaining = Math.max(0, args.pausedRemainingMs ?? 0);
    const nextRemaining = Math.max(0, currentRemaining + deltaMs);
    const appliedDelta = nextRemaining - currentRemaining;
    return {
      ok: true,
      runStatus: "paused",
      allocatedDurationMs: Math.max(0, args.allocatedDurationMs + appliedDelta),
      runStartedAt: args.runStartedAt,
      runEndsAt: args.runEndsAt,
      pausedRemainingMs: nextRemaining,
      finishedAt: args.finishedAt,
    };
  }

  if (args.runStatus === "running") {
    const baseEndsAt = args.runEndsAt ?? args.now;
    const nextEndsAt = Math.max(args.now, baseEndsAt + deltaMs);
    const appliedDelta = nextEndsAt - baseEndsAt;
    return {
      ok: true,
      runStatus: "running",
      allocatedDurationMs: Math.max(0, args.allocatedDurationMs + appliedDelta),
      runStartedAt: args.runStartedAt,
      runEndsAt: nextEndsAt,
      pausedRemainingMs: null,
      finishedAt: args.finishedAt,
    };
  }

  // runStatus === "ended"
  if (deltaMs > 0) {
    return {
      ok: true,
      runStatus: "running",
      allocatedDurationMs: Math.max(0, args.allocatedDurationMs + deltaMs),
      runStartedAt: args.runStartedAt ?? args.now,
      runEndsAt: args.now + deltaMs,
      pausedRemainingMs: null,
      finishedAt: null,
    };
  }

  return {
    ok: true,
    runStatus: "ended",
    allocatedDurationMs: args.allocatedDurationMs,
    runStartedAt: args.runStartedAt,
    runEndsAt: args.runEndsAt,
    pausedRemainingMs: args.pausedRemainingMs,
    finishedAt: args.finishedAt,
  };
}

export function isPlayerTimerExpired(args: {
  runStatus: PlayerRunStatus;
  runEndsAt: number | null;
  now: number;
  graceMs?: number;
}): boolean {
  if (args.runStatus === "ended") {
    return true;
  }
  if (args.runStatus === "running" && args.runEndsAt !== null) {
    return args.now > args.runEndsAt + (args.graceMs ?? 1000);
  }
  return false;
}

export function isSubmissionWithinCutoff(args: {
  sessionStatus: SessionStatus;
  runStatus: PlayerRunStatus;
  runEndsAt: number | null;
  now: number;
  graceMs?: number;
}): boolean {
  return (
    args.sessionStatus === "active" &&
    args.runStatus === "running" &&
    args.runEndsAt !== null &&
    args.now <= args.runEndsAt + (args.graceMs ?? 0)
  );
}
