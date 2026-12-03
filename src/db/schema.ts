import {
  sqliteTable,
  text,
  integer,
  uniqueIndex,
  index,
} from "drizzle-orm/sqlite-core";

// 1. SESSIONS — Represents Session 1 (12:30pm), Session 2 (3:45pm), or Dry Runs
export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(), // nanoid(12)
    name: text("name").notNull(), // e.g., "Open House 2027 - Session 1"
    joinCode: text("join_code").notNull(), // 6-char uppercase e.g. "SIT27A" (avoid 0/O, 1/I)
    status: text("status", { enum: ["draft", "lobby", "active", "ended"] })
      .notNull()
      .default("draft"),
    durationMinutes: integer("duration_minutes").notNull().default(45),
    startedAt: integer("started_at"), // Epoch ms when IC clicked Start
    endsAt: integer("ends_at"), // Epoch ms hard cutoff (updated on +5m extend)
    endedAt: integer("ended_at"), // Epoch ms if manually ended or finalized
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [uniqueIndex("idx_sessions_join_code").on(t.joinCode)]
);

// 2. CLUES — Course stations & Opportunity booths
export const clues = sqliteTable(
  "clues",
  {
    id: text("id").primaryKey(), // e.g. "clue_c43", "clue_c54" or nanoid(10)
    courseCode: text("course_code").notNull(), // "C43" | "C54" | "C35" | "C85" | "C36" | "C24" | "BONUS"
    courseName: text("course_name").notNull(), // Full diploma title for Summary takeaway
    jaeRange: text("jae_range"), // e.g. "7 - 10 points"
    courseUrl: text("course_url"), // Official NYP diploma page URL
    title: text("title").notNull(), // Station mystery title
    locationHint: text("location_hint").notNull(), // e.g. "Block L, Level 3 — Cyber Experience Chamber"
    narrativeText: text("narrative_text").notNull(), // Cluedo/Discovery story prompt
    imageUrl: text("image_url"), // Optional booth/clue image path
    clueType: text("clue_type").notNull().default("text"), // "text" | "mcq" | "ai_scenario" | custom
    publicConfigJson: text("public_config_json").notNull().default("{}"), // SAFE to send to browser
    secretConfigJson: text("secret_config_json").notNull().default("{}"), // NEVER send to browser!
    aiHintContext: text("ai_hint_context").notNull().default(""), // Private notes for Gemini Hint AI
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [index("idx_clues_active_order").on(t.isActive, t.sortOrder)]
);

// 3. REWARD TIERS — Configurable milestone + AI-cap rules
export const rewardTiers = sqliteTable("reward_tiers", {
  id: text("id").primaryKey(),
  tierName: text("tier_name").notNull(), // e.g. "Tier 1 (Gold)"
  description: text("description").notNull(),
  badgeColor: text("badge_color", {
    enum: ["gold", "silver", "bronze", "emerald", "slate"],
  })
    .notNull()
    .default("gold"),
  priority: integer("priority").notNull(), // Higher = better prize, checked in DESC order
  minCluesSolved: integer("min_clues_solved").notNull(),
  maxAiAssistedClues: integer("max_ai_assisted_clues").notNull(),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
});

// 4. PLAYERS — Individual mobile participants per session
export const players = sqliteTable(
  "players",
  {
    id: text("id").primaryKey(), // nanoid(12)
    sessionId: text("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    playerCode: text("player_code").notNull(), // Unique 4-digit string "1000".."9999" per session
    nickname: text("nickname").notNull(),
    authToken: text("auth_token").notNull(), // Secret nanoid(32) stored in cookie + localStorage
    clueOrderJson: text("clue_order_json").notNull().default("[]"), // Seeded shuffled clue IDs
    redeemedAt: integer("redeemed_at"), // Non-null once claimed at Lucky Draw booth
    redeemedTierName: text("redeemed_tier_name"), // Snapshot of tier awarded at claim time
    redeemedByNote: text("redeemed_by_note"), // Optional booth station/staff label
    joinedAt: integer("joined_at").notNull(),
    lastSeenAt: integer("last_seen_at").notNull(),
  },
  (t) => [
    uniqueIndex("idx_players_session_code").on(t.sessionId, t.playerCode),
    uniqueIndex("idx_players_auth_token").on(t.authToken),
    index("idx_players_session").on(t.sessionId),
  ]
);

// 5. SUBMISSIONS — Every answer attempt & final clue solve record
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
    clueId: text("clue_id")
      .notNull()
      .references(() => clues.id, { onDelete: "cascade" }),
    attemptNumber: integer("attempt_number").notNull(),
    submittedPayloadJson: text("submitted_payload_json").notNull(), // What the player entered
    publicResultJson: text("public_result_json").notNull().default("{}"), // e.g. C43 AI story card!
    isCorrect: integer("is_correct", { mode: "boolean" }).notNull(),
    beforeCutoff: integer("before_cutoff", { mode: "boolean" }).notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [
    index("idx_submissions_player_clue").on(t.playerId, t.clueId),
    index("idx_submissions_session_correct").on(t.sessionId, t.isCorrect),
  ]
);

// 6. AI HINT USAGES — Per-Clue AI Hint Ledger (1 row = 1 AI-assisted clue used)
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
    clueId: text("clue_id")
      .notNull()
      .references(() => clues.id, { onDelete: "cascade" }),
    lastInteractionId: text("last_interaction_id"), // Gemini previous_interaction_id for multi-turn
    messageCount: integer("message_count").notNull().default(0),
    unlockedAt: integer("unlocked_at").notNull(),
  },
  (t) => [uniqueIndex("idx_ai_usage_player_clue").on(t.playerId, t.clueId)]
);

// 7. AI MESSAGES — Full audit log & chat transcript for hints + AI scenarios
export const aiMessages = sqliteTable(
  "ai_messages",
  {
    id: text("id").primaryKey(),
    sessionId: text("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    playerId: text("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    clueId: text("clue_id")
      .notNull()
      .references(() => clues.id, { onDelete: "cascade" }),
    channel: text("channel", { enum: ["hint", "scenario"] }).notNull(),
    role: text("role", { enum: ["user", "assistant"] }).notNull(),
    content: text("content").notNull(),
    interactionId: text("interaction_id"),
    latencyMs: integer("latency_ms"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [
    index("idx_ai_messages_thread").on(t.playerId, t.clueId, t.channel, t.createdAt),
  ]
);

// 8. AUDIT LOGS — Staff/Admin operational actions (start timer, extend, claim prize, undo)
export const auditLogs = sqliteTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    sessionId: text("session_id"),
    actorRole: text("actor_role", { enum: ["admin", "booth"] }).notNull(),
    action: text("action").notNull(), // e.g. "SESSION_START", "SESSION_EXTEND", "PRIZE_REDEEM"
    targetId: text("target_id"),
    detailsJson: text("details_json").notNull().default("{}"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [index("idx_audit_created").on(t.createdAt)]
);

export type SessionRow = typeof sessions.$inferSelect;
export type NewSessionRow = typeof sessions.$inferInsert;

export type ClueRow = typeof clues.$inferSelect;
export type NewClueRow = typeof clues.$inferInsert;

export type RewardTierRow = typeof rewardTiers.$inferSelect;
export type NewRewardTierRow = typeof rewardTiers.$inferInsert;

export type PlayerRow = typeof players.$inferSelect;
export type NewPlayerRow = typeof players.$inferInsert;

export type SubmissionRow = typeof submissions.$inferSelect;
export type NewSubmissionRow = typeof submissions.$inferInsert;

export type AiHintUsageRow = typeof aiHintUsages.$inferSelect;
export type NewAiHintUsageRow = typeof aiHintUsages.$inferInsert;

export type AiMessageRow = typeof aiMessages.$inferSelect;
export type NewAiMessageRow = typeof aiMessages.$inferInsert;

export type AuditLogRow = typeof auditLogs.$inferSelect;
export type NewAuditLogRow = typeof auditLogs.$inferInsert;
