export type SessionStatus = "draft" | "lobby" | "active" | "ended";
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
  durationMinutes: number;
  startedAt: number | null;
  endsAt: number | null;
  endedAt: number | null;
}

export interface PublicPlayerDTO {
  id: string;
  sessionId: string;
  playerCode: string; // 4-digit ID e.g. "1042"
  nickname: string;
  joinedAt: number;
  redeemedAt: number | null;
  redeemedTierName: string | null;
}

export interface RewardTierDTO {
  id: string;
  tierName: string;
  description: string;
  badgeColor: BadgeColor;
  priority: number;
  minCluesSolved: number;
  maxAiAssistedClues: number;
  isActive: boolean;
}

export interface TierEvaluationResult {
  currentTier: RewardTierDTO | null;
  nextTier: RewardTierDTO | null;
  cluesNeededForNextTier: number | null;
  topTierMaxAiClues: number | null;
  isEligibleForAnyTier: boolean;
}

export interface PublicClueSummaryDTO {
  id: string;
  courseCode: string;
  courseName: string;
  jaeRange: string | null;
  courseUrl: string | null;
  title: string;
  locationHint: string;
  clueType: string;
  isSolved: boolean;
  solvedBeforeCutoff: boolean;
  usedAiHint: boolean;
  solvedAt: number | null;
  publicResult: Record<string, unknown> | null;
}

export interface PublicClueDetailDTO extends PublicClueSummaryDTO {
  narrativeText: string;
  imageUrl: string | null;
  publicConfig: Record<string, unknown>;
  cooldownUntilMs: number | null;
  attemptCount: number;
}

export interface QuestProgressDTO {
  totalActiveClues: number;
  solvedBeforeCutoffCount: number;
  solvedTotalCount: number;
  aiAssistedCluesCount: number;
  tierEvaluation: TierEvaluationResult;
}

export interface QuestStateDTO {
  serverNow: number;
  session: PublicSessionDTO;
  player: PublicPlayerDTO;
  progress: QuestProgressDTO;
  clues: PublicClueSummaryDTO[];
  tiers: RewardTierDTO[];
}

export interface JoinSessionResponseDTO {
  authToken: string;
  player: PublicPlayerDTO;
  session: PublicSessionDTO;
}

export interface SubmitClueResponseDTO {
  isCorrect: boolean;
  feedback: string;
  publicResult: Record<string, unknown> | null;
  cooldownUntilMs: number | null;
  progress: QuestProgressDTO;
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
  remainingMessagesOnClue: number;
  aiAssistedCluesCount: number;
  topTierMaxAiClues: number | null;
}

export interface AskAiHintResponseDTO {
  reply: string;
  messageId: string;
  unlocked: boolean;
  aiAssistedCluesCount: number;
  remainingMessagesOnClue: number;
  messages: AiHintMessageDTO[];
}

// ---------------------------------------------------------------------------
// Staff, Projector & Admin DTOs
// ---------------------------------------------------------------------------

export interface AdminSessionSummaryDTO extends PublicSessionDTO {
  createdAt: number;
  playerCount: number;
  redeemedCount: number;
  solvedSubmissionCount: number;
}

export interface ProjectorStateDTO {
  serverNow: number;
  session: PublicSessionDTO | null;
  joinedCount: number;
  totalSolvedSubmissions: number;
}

export interface VerifyPlayerClueStatusDTO {
  clueId: string;
  courseCode: string;
  title: string;
  isSolved: boolean;
  solvedBeforeCutoff: boolean;
  usedAiHint: boolean;
  solvedAt: number | null;
}

export interface VerifyLookupDTO {
  serverNow: number;
  session: PublicSessionDTO;
  player: PublicPlayerDTO;
  solvedBeforeCutoffCount: number;
  totalActiveClues: number;
  aiAssistedCluesCount: number;
  tierEvaluation: TierEvaluationResult;
  eligibilityStatus: "ELIGIBLE" | "ALREADY_CLAIMED" | "NOT_ELIGIBLE";
  clues: VerifyPlayerClueStatusDTO[];
}

export interface AdminClueDTO {
  id: string;
  courseCode: string;
  courseName: string;
  jaeRange: string | null;
  courseUrl: string | null;
  title: string;
  locationHint: string;
  narrativeText: string;
  imageUrl: string | null;
  clueType: string;
  publicConfig: Record<string, unknown>;
  secretConfig: Record<string, unknown>;
  aiHintContext: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AdminParticipantLogDTO {
  playerId: string;
  sessionId: string;
  sessionName: string;
  playerCode: string;
  nickname: string;
  solvedBeforeCutoffCount: number;
  aiAssistedCluesCount: number;
  currentTierName: string | null;
  joinedAt: number;
  lastSeenAt: number;
  lastSolvedAt: number | null;
  redeemedAt: number | null;
  redeemedTierName: string | null;
}

export interface AdminSubmissionLogDTO {
  id: string;
  sessionId: string;
  playerCode: string;
  playerNickname: string;
  clueId: string;
  courseCode: string;
  clueTitle: string;
  attemptNumber: number;
  submittedPayloadJson: string;
  isCorrect: boolean;
  beforeCutoff: boolean;
  createdAt: number;
}

export interface AdminAiMessageLogDTO {
  id: string;
  sessionId: string;
  playerCode: string;
  playerNickname: string;
  clueId: string;
  courseCode: string;
  channel: "hint" | "scenario";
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
