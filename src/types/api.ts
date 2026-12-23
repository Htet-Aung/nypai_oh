import type {
  ActivePartyGameSummaryDTO,
  PartyEntryDTO,
} from "./party-game";
import type {
  ExplainableFeedbackDTO,
  FlagStatus,
  GradingAuditDTO,
  GradingStatus,
  ScoringConfig,
} from "./question";

export type SessionStatus = "draft" | "active" | "ended";
export type PlayerRunStatus =
  | "not_started"
  | "running"
  | "paused"
  | "ended"
  | "superseded";
export type StartWarningLevel = "none" | "soon" | "capped" | "blocked";
export type StaffRole = "admin" | "booth";
export type BadgeColor = "gold" | "silver" | "bronze" | "emerald" | "slate";

// ---------------------------------------------------------------------------
// Standard API Envelope
// ---------------------------------------------------------------------------

export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  retryAfterMs?: number;
}

export interface ApiError {
  ok: false;
  error: ApiErrorBody;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

// ---------------------------------------------------------------------------
// Public / Player-Facing DTOs (NEVER include secretConfig or aiHintContext)
// ---------------------------------------------------------------------------

export interface PublicSessionDTO {
  id: string;
  name: string;
  joinCode: string;
  status: SessionStatus;
  returnRoomLocation: string;
  playerDurationMinutes: number;
  walkBackBufferMinutes: number;
  returnByAt: number | null;
  hardPlayCutoffAt: number | null;
  scoringConfig: ScoringConfig;
  endedAt: number | null;
}

export interface PublicPlayerDTO {
  id: string;
  sessionId: string;
  playerCode: string; // 4-digit ID e.g. "1042"
  nickname: string;
  runStatus: PlayerRunStatus;
  allocatedDurationMs: number;
  runStartedAt: number | null;
  runEndsAt: number | null;
  pausedAt: number | null;
  pausedRemainingMs: number | null;
  totalPausedMs: number;
  finishedAt: number | null;
  inWaitingRoom: boolean;
  seededPoints: number;
  seededSolvedCount: number;
  waitingRoomBonusPoints: number;
  redeemedAt: number | null;
  redeemedTierName: string | null;
  joinedAt: number;
}

export interface TimerMetaDTO {
  serverNow: number;
  runStatus: PlayerRunStatus;
  allocatedDurationMs: number;
  projectedDurationMs: number;
  remainingMs: number;
  latestFullRunStartAt: number | null;
  hardPlayCutoffAt: number | null;
  returnByAt: number | null;
  startWarningLevel: StartWarningLevel;
  canStart: boolean;
  isPaused: boolean;
  isExpired: boolean;
}

export interface RewardTierDTO {
  id: string;
  tierName: string;
  description: string;
  badgeColor: BadgeColor;
  priority: number;
  minPoints: number;
  minCluesSolved: number;
  maxAiAssistedClues: number;
  isActive: boolean;
}

export interface TierEvaluationResult {
  currentTier: RewardTierDTO | null;
  nextTier: RewardTierDTO | null;
  pointsNeededForNextTier: number | null;
  cluesNeededForNextTier: number | null;
  topTierMaxAiClues: number | null;
  isEligibleForAnyTier: boolean;
}

export interface ScoreBreakdownDTO {
  questionPointsTotal: number;
  completionBonus: number;
  timeBonus: number;
  seededPoints: number;
  waitingRoomBonusPoints: number;
  totalPoints: number;
  solvedBeforeCutoffCount: number;
  solvedTotalCount: number;
  totalAssignedBooths: number;
  aiAssistedCluesCount: number;
  elapsedMs: number;
  allocatedMs: number;
}

export interface PublicAssignmentSummaryDTO {
  assignmentId: string;
  boothId: string;
  questionId: string;
  displayOrder: number;
  courseCode: string;
  courseName: string;
  jaeRange: string | null;
  courseUrl: string | null;
  boothTitle: string;
  locationHint: string;
  variantLabel: string;
  promptTitle: string;
  questionType: string;
  maxPoints: number;
  isExcludedByRescue: boolean;
  isSolved: boolean;
  solvedBeforeCutoff: boolean;
  gradingStatus: GradingStatus | null;
  flagStatus: FlagStatus | null;
  bestQualityScore: number;
  bestPointsAwarded: number;
  usedAiHint: boolean;
  attemptCount: number;
  attemptsLeft: number | null; // null = no limit
  lastAttemptAt: number | null;
}

export interface PublicAssignmentDetailDTO extends PublicAssignmentSummaryDTO {
  narrativeText: string;
  imageUrl: string | null;
  publicConfig: Record<string, unknown>;
  cooldownUntilMs: number | null;
  latestSubmissionId: string | null;
  latestSubmittedPayload: Record<string, unknown> | null;
  explainableFeedback: ExplainableFeedbackDTO | null;
  playerFlagReason: string | null;
}

export interface QuestProgressDTO {
  totalActiveBooths: number;
  solvedBeforeCutoffCount: number;
  solvedTotalCount: number;
  aiAssistedCluesCount: number;
  scoreBreakdown: ScoreBreakdownDTO;
  tierEvaluation: TierEvaluationResult;
}

export interface QuestStateDTO {
  serverNow: number;
  session: PublicSessionDTO;
  player: PublicPlayerDTO;
  timerMeta: TimerMetaDTO;
  progress: QuestProgressDTO;
  assignments: PublicAssignmentSummaryDTO[];
  tiers: RewardTierDTO[];
  activePartyGameSummary: ActivePartyGameSummaryDTO | null;
}

export interface JoinSessionResponseDTO {
  authToken: string;
  player: PublicPlayerDTO;
  session: PublicSessionDTO;
}

export interface RecoverSessionResponseDTO {
  authToken: string;
  player: PublicPlayerDTO;
  session: PublicSessionDTO;
}

export interface StartRunResponseDTO {
  serverNow: number;
  player: PublicPlayerDTO;
  timerMeta: TimerMetaDTO;
}

export interface FinishRunResponseDTO {
  serverNow: number;
  player: PublicPlayerDTO;
  progress: QuestProgressDTO;
}

export interface SubmitQuestionResponseDTO {
  submissionId: string;
  isCorrect: boolean;
  gradingStatus: GradingStatus;
  flagStatus: FlagStatus;
  qualityScore: number;
  pointsAwarded: number;
  explainableFeedback: ExplainableFeedbackDTO;
  cooldownUntilMs: number | null;
  progress: QuestProgressDTO;
}

export interface FlagSubmissionResponseDTO {
  submissionId: string;
  flagStatus: FlagStatus;
  playerFlagReason: string;
}

export interface AiHintMessageDTO {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
}

export interface AiHintThreadDTO {
  unlocked: boolean;
  messages: AiHintMessageDTO[];
  remainingMessagesOnQuestion: number;
  remainingMessagesForPlayer: number;
  aiAssistedCluesCount: number;
  topTierMaxAiClues: number | null;
}

export interface AskAiHintResponseDTO {
  reply: string;
  messageId: string;
  unlocked: boolean;
  aiAssistedCluesCount: number;
  remainingMessagesOnQuestion: number;
  remainingMessagesForPlayer: number;
  messages: AiHintMessageDTO[];
}

// ---------------------------------------------------------------------------
// Staff, Projector & Admin DTOs
// ---------------------------------------------------------------------------

export interface SessionTelemetryDTO {
  totalPlayers: number;
  notStartedCount: number;
  runningCount: number;
  pausedCount: number;
  endedCount: number;
  supersededCount: number;
  inWaitingRoomCount: number;
  redeemedCount: number;
  flaggedCount: number;
  pendingReviewCount: number;
}

export interface AdminSessionSummaryDTO extends PublicSessionDTO {
  createdAt: number;
  updatedAt: number;
  telemetry: SessionTelemetryDTO;
}

export interface AdminPlayerSummaryDTO {
  id: string;
  sessionId: string;
  playerCode: string;
  nickname: string;
  runStatus: PlayerRunStatus;
  allocatedDurationMs: number;
  remainingMs: number;
  runStartedAt: number | null;
  runEndsAt: number | null;
  pausedAt: number | null;
  pausedRemainingMs: number | null;
  totalPausedMs: number;
  finishedAt: number | null;
  inWaitingRoom: boolean;
  seededPoints: number;
  seededSolvedCount: number;
  waitingRoomBonusPoints: number;
  supersededFromPlayerId: string | null;
  rescueReason: string | null;
  solvedCount: number;
  totalAssignedBooths: number;
  totalPoints: number;
  aiAssistedCluesCount: number;
  currentTierName: string | null;
  redeemedAt: number | null;
  redeemedTierName: string | null;
  joinedAt: number;
  lastSeenAt: number;
}

export interface RescuePlayerResponseDTO {
  player: AdminPlayerSummaryDTO;
  reconnectToken: string;
  recoverUrl: string;
  supersededPlayerId: string | null;
}

export interface ReconnectTokenResponseDTO {
  playerId: string;
  playerCode: string;
  nickname: string;
  reconnectToken: string;
  recoverUrl: string;
}

export interface ProjectorStateDTO {
  serverNow: number;
  session: PublicSessionDTO | null;
  telemetry: SessionTelemetryDTO;
  activePartyGame: ActivePartyGameSummaryDTO | null;
  partyEntries: PartyEntryDTO[];
}

export interface AdminBoothDTO {
  id: string;
  courseCode: string;
  courseName: string;
  jaeRange: string | null;
  courseUrl: string | null;
  title: string;
  locationHint: string;
  sortOrder: number;
  isActive: boolean;
  questionCount: number;
  activeQuestionCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface AdminQuestionDTO {
  id: string;
  boothId: string;
  boothTitle?: string;
  courseCode?: string;
  variantLabel: string;
  promptTitle: string;
  narrativeText: string;
  imageUrl: string | null;
  questionType: string;
  maxPoints: number;
  publicConfig: Record<string, unknown>;
  secretConfig: Record<string, unknown>;
  aiHintContext: string;
  isActive: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AdminGradingQueueItemDTO {
  submissionId: string;
  sessionId: string;
  sessionName: string;
  playerId: string;
  playerCode: string;
  playerNickname: string;
  assignmentId: string;
  boothId: string;
  courseCode: string;
  boothTitle: string;
  questionId: string;
  promptTitle: string;
  questionText: string;
  answerText: string;
  questionType: string;
  maxPoints: number;
  attemptNumber: number;
  submittedPayload: Record<string, unknown>;
  gradingStatus: GradingStatus;
  flagStatus: FlagStatus;
  playerFlagReason: string | null;
  qualityScore: number;
  pointsAwarded: number;
  hintMultiplierApplied: number;
  explainableFeedback: ExplainableFeedbackDTO;
  gradingAudit: GradingAuditDTO | Record<string, unknown>;
  adminOverridePoints: number | null;
  adminOverrideNote: string | null;
  createdAt: number;
}

export interface VerifyPlayerAssignmentStatusDTO {
  assignmentId: string;
  boothId: string;
  courseCode: string;
  boothTitle: string;
  questionId: string;
  promptTitle: string;
  isExcludedByRescue: boolean;
  isSolved: boolean;
  solvedBeforeCutoff: boolean;
  usedAiHint: boolean;
  pointsAwarded: number;
  gradingStatus: GradingStatus | null;
  solvedAt: number | null;
}

export interface VerifyLookupDTO {
  serverNow: number;
  session: PublicSessionDTO;
  player: PublicPlayerDTO;
  scoreBreakdown: ScoreBreakdownDTO;
  tierEvaluation: TierEvaluationResult;
  eligibilityStatus: "ELIGIBLE" | "ALREADY_CLAIMED" | "NOT_ELIGIBLE" | "SUPERSEDED";
  assignments: VerifyPlayerAssignmentStatusDTO[];
}

export interface AdminParticipantLogDTO {
  playerId: string;
  sessionId: string;
  sessionName: string;
  playerCode: string;
  nickname: string;
  runStatus: PlayerRunStatus;
  solvedBeforeCutoffCount: number;
  totalPoints: number;
  aiAssistedCluesCount: number;
  currentTierName: string | null;
  seededPoints: number;
  seededSolvedCount: number;
  inWaitingRoom: boolean;
  joinedAt: number;
  lastSeenAt: number;
  finishedAt: number | null;
  redeemedAt: number | null;
  redeemedTierName: string | null;
}

export interface AdminSubmissionLogDTO {
  id: string;
  sessionId: string;
  playerCode: string;
  playerNickname: string;
  boothId: string;
  courseCode: string;
  questionId: string;
  promptTitle: string;
  questionType: string;
  attemptNumber: number;
  submittedPayloadJson: string;
  gradingStatus: GradingStatus;
  flagStatus: FlagStatus;
  isCorrect: boolean;
  qualityScore: number;
  pointsAwarded: number;
  hintMultiplierApplied: number;
  explainableFeedbackJson: string;
  gradingAuditJson: string;
  adminOverridePoints: number | null;
  adminOverrideNote: string | null;
  beforeCutoff: boolean;
  createdAt: number;
}

export interface AdminAiMessageLogDTO {
  id: string;
  sessionId: string;
  playerCode: string | null;
  playerNickname: string | null;
  questionId: string | null;
  courseCode: string | null;
  channel: "hint" | "grade" | "party_game";
  role: "user" | "assistant";
  content: string;
  latencyMs: number | null;
  createdAt: number;
}

export interface AdminAuditLogDTO {
  id: string;
  sessionId: string | null;
  actorRole: StaffRole;
  action: string;
  targetId: string | null;
  detailsJson: string;
  createdAt: number;
}
