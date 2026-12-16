import {
  sqliteTable,
  text,
  integer,
  real,
  uniqueIndex,
  index,
} from "drizzle-orm/sqlite-core";

// 1. SESSIONS — Event rooms with hard return cutoff & configurable scoring math
export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(), // nanoid(12)
    name: text("name").notNull(), // e.g., "Open House 2027 - Afternoon Run"
    joinCode: text("join_code").notNull(), // 6-char uppercase e.g. "SIT27A"
    status: text("status", { enum: ["draft", "active", "ended"] })
      .notNull()
      .default("draft"),
    returnRoomLocation: text("return_room_location")
      .notNull()
      .default("SIT Block L, Level 3 — Starting Room"),
    playerDurationMinutes: integer("player_duration_minutes").notNull().default(45),
    walkBackBufferMinutes: integer("walk_back_buffer_minutes").notNull().default(15),
    returnByAt: integer("return_by_at"), // e.g. 5:30 PM epoch ms (nullable for open-ended dry runs)
    hardPlayCutoffAt: integer("hard_play_cutoff_at"), // e.g. 5:15 PM epoch ms (returnByAt - buffer)
    scoringConfigJson: text("scoring_config_json").notNull().default("{}"), // Configurable weights/math
    endedAt: integer("ended_at"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [uniqueIndex("idx_sessions_join_code").on(t.joinCode)]
);

// 2. BOOTHS — Physical SIT booths / campus discovery zones
export const booths = sqliteTable(
  "booths",
  {
    id: text("id").primaryKey(), // e.g. "booth_c43", "booth_article_wall"
    courseCode: text("course_code").notNull(), // "C43" | "C54" | "C35" | "C85" | "C36" | "C24" | "CAMPUS"
    courseName: text("course_name").notNull(),
    jaeRange: text("jae_range"),
    courseUrl: text("course_url"),
    title: text("title").notNull(),
    locationHint: text("location_hint").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [index("idx_booths_active_order").on(t.isActive, t.sortOrder)]
);

// 3. QUESTIONS — Multi-variant question pool per booth (anti-copying)
export const questions = sqliteTable(
  "questions",
  {
    id: text("id").primaryKey(), // nanoid(10)
    boothId: text("booth_id")
      .notNull()
      .references(() => booths.id, { onDelete: "cascade" }),
    variantLabel: text("variant_label").notNull().default("Variant A"), // e.g. "Set A", "Set B"
    promptTitle: text("prompt_title").notNull(),
    narrativeText: text("narrative_text").notNull(),
    imageUrl: text("image_url"),
    questionType: text("question_type").notNull().default("open_text"), // open_text | short_text | mcq | drag_match | drag_order
    maxPoints: integer("max_points").notNull().default(100),
    publicConfigJson: text("public_config_json").notNull().default("{}"), // SAFE for browser
    secretConfigJson: text("secret_config_json").notNull().default("{}"), // SERVER ONLY (answers + rubric + boothReferenceFacts)
    aiHintContext: text("ai_hint_context").notNull().default(""), // SERVER ONLY
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [index("idx_questions_booth_active").on(t.boothId, t.isActive)]
);

// 4. REWARD TIERS — Configurable prize thresholds (points + optional solved/AI rules)
export const rewardTiers = sqliteTable("reward_tiers", {
  id: text("id").primaryKey(),
  tierName: text("tier_name").notNull(),
  description: text("description").notNull(),
  badgeColor: text("badge_color", {
    enum: ["gold", "silver", "bronze", "emerald", "slate"],
  })
    .notNull()
    .default("gold"),
  priority: integer("priority").notNull(),
  minPoints: integer("min_points").notNull().default(0),
  minCluesSolved: integer("min_clues_solved").notNull().default(0),
  maxAiAssistedClues: integer("max_ai_assisted_clues").notNull().default(99),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
});

// 5. PLAYERS — Staggered personal timers, rescue pre-seeds & waiting-room state
export const players = sqliteTable(
  "players",
  {
    id: text("id").primaryKey(), // nanoid(12)
    sessionId: text("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    playerCode: text("player_code").notNull(), // Unique 4-digit "1000".."9999" per session
    nickname: text("nickname").notNull(),
    authToken: text("auth_token").notNull(), // Secret nanoid(32)
    reconnectToken: text("reconnect_token"), // Single-use or time-limited Admin QR token

    // Personal Staggered Timer State
    runStatus: text("run_status", {
      enum: ["not_started", "running", "paused", "ended", "superseded"],
    })
      .notNull()
      .default("not_started"),
    allocatedDurationMs: integer("allocated_duration_ms").notNull(),
    runStartedAt: integer("run_started_at"), // Null until player taps Start (or Admin rescues)
    runEndsAt: integer("run_ends_at"), // min(runStartedAt + allocatedDurationMs, hardPlayCutoffAt)
    pausedAt: integer("paused_at"),
    pausedRemainingMs: integer("paused_remaining_ms"),
    totalPausedMs: integer("total_paused_ms").notNull().default(0),
    finishedAt: integer("finished_at"), // Set when all solved, timed out, or tapped Finish Early
    inWaitingRoom: integer("in_waiting_room", { mode: "boolean" }).notNull().default(false),

    // Admin Rescue & Scoring Fields
    seededPoints: integer("seeded_points").notNull().default(0),
    seededSolvedCount: integer("seeded_solved_count").notNull().default(0),
    waitingRoomBonusPoints: integer("waiting_room_bonus_points").notNull().default(0),
    supersededFromPlayerId: text("superseded_from_player_id"),
    rescueReason: text("rescue_reason"),

    // Redemption
    redeemedAt: integer("redeemed_at"),
    redeemedTierName: text("redeemed_tier_name"),
    redeemedByNote: text("redeemed_by_note"),

    joinedAt: integer("joined_at").notNull(),
    lastSeenAt: integer("last_seen_at").notNull(),
  },
  (t) => [
    uniqueIndex("idx_players_session_code").on(t.sessionId, t.playerCode),
    uniqueIndex("idx_players_auth_token").on(t.authToken),
    index("idx_players_session_status").on(t.sessionId, t.runStatus),
    index("idx_players_reconnect_token").on(t.reconnectToken),
  ]
);

// 6. PLAYER ASSIGNMENTS — Anti-copying dealt variant + shuffled booth order per player
export const playerAssignments = sqliteTable(
  "player_assignments",
  {
    id: text("id").primaryKey(), // nanoid(12)
    sessionId: text("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    playerId: text("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    boothId: text("booth_id")
      .notNull()
      .references(() => booths.id, { onDelete: "cascade" }),
    questionId: text("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    displayOrder: integer("display_order").notNull(),
    isExcludedByRescue: integer("is_excluded_by_rescue", { mode: "boolean" })
      .notNull()
      .default(false),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [
    uniqueIndex("idx_assignment_player_booth").on(t.playerId, t.boothId),
    index("idx_assignment_player_order").on(t.playerId, t.displayOrder),
  ]
);

// 7. SUBMISSIONS — Attempts, explainable LLM rubric scores, flags & admin overrides
export const submissions = sqliteTable(
  "submissions",
  {
    id: text("id").primaryKey(),
    sessionId: text("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    playerId: text("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    assignmentId: text("assignment_id")
      .notNull()
      .references(() => playerAssignments.id, { onDelete: "cascade" }),
    boothId: text("booth_id")
      .notNull()
      .references(() => booths.id, { onDelete: "cascade" }),
    questionId: text("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    attemptNumber: integer("attempt_number").notNull(),
    submittedPayloadJson: text("submitted_payload_json").notNull(),

    // Evaluation & Responsible AI Fields
    gradingStatus: text("grading_status", {
      enum: ["graded", "pending_review", "overridden"],
    })
      .notNull()
      .default("graded"),
    isCorrect: integer("is_correct", { mode: "boolean" }).notNull(),
    qualityScore: real("quality_score").notNull().default(0), // q_i in [0, 1]
    pointsAwarded: integer("points_awarded").notNull().default(0), // Deterministic Q_i
    hintMultiplierApplied: real("hint_multiplier_applied").notNull().default(1),
    explainableFeedbackJson: text("explainable_feedback_json").notNull().default("{}"), // Safe for player
    gradingAuditJson: text("grading_audit_json").notNull().default("{}"), // Model, promptVersion, flags, latency

    // Human-in-the-Loop Recourse
    flagStatus: text("flag_status", {
      enum: ["none", "player_flagged", "ai_low_confidence", "resolved"],
    })
      .notNull()
      .default("none"),
    playerFlagReason: text("player_flag_reason"),
    adminOverridePoints: integer("admin_override_points"),
    adminOverrideNote: text("admin_override_note"),

    beforeCutoff: integer("before_cutoff", { mode: "boolean" }).notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [
    index("idx_sub_player_assignment").on(t.playerId, t.assignmentId),
    index("idx_sub_session_flag").on(t.sessionId, t.flagStatus),
  ]
);

// 8. AI HINT USAGES — Per-Question AI Hint Ledger (1 row = 1 AI-assisted question)
export const aiHintUsages = sqliteTable(
  "ai_hint_usages",
  {
    id: text("id").primaryKey(),
    sessionId: text("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    playerId: text("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    questionId: text("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    lastInteractionId: text("last_interaction_id"),
    messageCount: integer("message_count").notNull().default(0),
    unlockedAt: integer("unlocked_at").notNull(),
  },
  (t) => [uniqueIndex("idx_ai_usage_player_question").on(t.playerId, t.questionId)]
);

// 9. AI MESSAGES — Audit trail for quest hints, rubric grading & party games
export const aiMessages = sqliteTable(
  "ai_messages",
  {
    id: text("id").primaryKey(),
    sessionId: text("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    playerId: text("player_id").references(() => players.id, { onDelete: "cascade" }),
    questionId: text("question_id").references(() => questions.id, { onDelete: "cascade" }),
    channel: text("channel", { enum: ["hint", "grade", "party_game"] }).notNull(),
    role: text("role", { enum: ["user", "assistant"] }).notNull(),
    content: text("content").notNull(),
    interactionId: text("interaction_id"),
    latencyMs: integer("latency_ms"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [index("idx_ai_messages_lookup").on(t.sessionId, t.channel, t.createdAt)]
);

// 10. PARTY GAMES — Active/past waiting-room TV + phone game instances
export const partyGames = sqliteTable(
  "party_games",
  {
    id: text("id").primaryKey(),
    sessionId: text("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    gameSlug: text("game_slug").notNull(), // e.g., "death_by_ai"
    status: text("status", { enum: ["active", "ended"] })
      .notNull()
      .default("active"),
    currentRoundNumber: integer("current_round_number").notNull().default(1),
    configJson: text("config_json").notNull().default("{}"), // e.g., bonusPointsEnabled: false
    createdAt: integer("created_at").notNull(),
    endedAt: integer("ended_at"),
  },
  (t) => [index("idx_party_games_session").on(t.sessionId, t.status)]
);

// 11. PARTY ROUNDS — Phase state machine per round
export const partyRounds = sqliteTable(
  "party_rounds",
  {
    id: text("id").primaryKey(),
    partyGameId: text("party_game_id")
      .notNull()
      .references(() => partyGames.id, { onDelete: "cascade" }),
    roundNumber: integer("round_number").notNull(),
    phase: text("phase", {
      enum: ["prompting", "submitting", "judging", "reveal", "voting", "results"],
    })
      .notNull()
      .default("prompting"),
    promptJson: text("prompt_json").notNull().default("{}"), // Crisis scenario / prompt shown on TV & phones
    resultsJson: text("results_json").notNull().default("{}"), // Batch Gemini verdicts & spotlight order
    phaseEndsAt: integer("phase_ends_at"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [index("idx_party_rounds_game").on(t.partyGameId, t.roundNumber)]
);

// 12. PARTY ENTRIES — Player submissions & crowd votes per round
export const partyEntries = sqliteTable(
  "party_entries",
  {
    id: text("id").primaryKey(),
    partyRoundId: text("party_round_id")
      .notNull()
      .references(() => partyRounds.id, { onDelete: "cascade" }),
    playerId: text("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    payloadJson: text("payload_json").notNull().default("{}"), // e.g., { survivalPlan }
    verdictJson: text("verdict_json").notNull().default("{}"), // { survived, story, tone }
    votedForEntryId: text("voted_for_entry_id"),
    voteCount: integer("vote_count").notNull().default(0),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [uniqueIndex("idx_party_entry_round_player").on(t.partyRoundId, t.playerId)]
);

// 13. AUDIT LOGS — Every staff operational, rescue, grade-override & claim event
export const auditLogs = sqliteTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    sessionId: text("session_id"),
    actorRole: text("actor_role", { enum: ["admin", "booth"] }).notNull(),
    action: text("action").notNull(), // e.g. "PLAYER_RESCUE_RUN", "PLAYER_PAUSE", "GRADE_OVERRIDE", "PRIZE_REDEEM"
    targetId: text("target_id"),
    detailsJson: text("details_json").notNull().default("{}"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [index("idx_audit_created").on(t.createdAt)]
);

export type SessionRow = typeof sessions.$inferSelect;
export type NewSessionRow = typeof sessions.$inferInsert;

export type BoothRow = typeof booths.$inferSelect;
export type NewBoothRow = typeof booths.$inferInsert;

export type QuestionRow = typeof questions.$inferSelect;
export type NewQuestionRow = typeof questions.$inferInsert;

export type RewardTierRow = typeof rewardTiers.$inferSelect;
export type NewRewardTierRow = typeof rewardTiers.$inferInsert;

export type PlayerRow = typeof players.$inferSelect;
export type NewPlayerRow = typeof players.$inferInsert;

export type PlayerAssignmentRow = typeof playerAssignments.$inferSelect;
export type NewPlayerAssignmentRow = typeof playerAssignments.$inferInsert;

export type SubmissionRow = typeof submissions.$inferSelect;
export type NewSubmissionRow = typeof submissions.$inferInsert;

export type AiHintUsageRow = typeof aiHintUsages.$inferSelect;
export type NewAiHintUsageRow = typeof aiHintUsages.$inferInsert;

export type AiMessageRow = typeof aiMessages.$inferSelect;
export type NewAiMessageRow = typeof aiMessages.$inferInsert;

export type PartyGameRow = typeof partyGames.$inferSelect;
export type NewPartyGameRow = typeof partyGames.$inferInsert;

export type PartyRoundRow = typeof partyRounds.$inferSelect;
export type NewPartyRoundRow = typeof partyRounds.$inferInsert;

export type PartyEntryRow = typeof partyEntries.$inferSelect;
export type NewPartyEntryRow = typeof partyEntries.$inferInsert;

export type AuditLogRow = typeof auditLogs.$inferSelect;
export type NewAuditLogRow = typeof auditLogs.$inferInsert;
