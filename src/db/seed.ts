import fs from "node:fs";
import path from "node:path";
import {
  aiHintUsages,
  aiMessages,
  auditLogs,
  clues,
  players,
  rewardTiers,
  sessions,
  submissions,
} from "./schema";
import { validateClueConfigsByType } from "@/types/clue";

function loadLocalEnvFile() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

interface SeedClueInput {
  id: string;
  courseCode: string;
  courseName: string;
  jaeRange: string;
  courseUrl: string;
  title: string;
  locationHint: string;
  narrativeText: string;
  clueType: "text" | "mcq" | "ai_scenario";
  publicConfig: Record<string, unknown>;
  secretConfig: Record<string, unknown>;
  aiHintContext: string;
  sortOrder: number;
}

const SEED_CLUES: SeedClueInput[] = [
  {
    id: "clue_c43",
    courseCode: "C43",
    courseName: "Diploma in Applied AI & Analytics",
    jaeRange: "7 - 10 points",
    courseUrl:
      "https://www.nyp.edu.sg/student/study/schools/information-technology/diploma-applied-AI-analytics",
    title: "Rogue Model Lockdown (Death by AI)",
    locationHint: "SIT Atrium — Applied AI & Analytics (C43) Showcase Booth",
    narrativeText:
      "NYP-OS has locked down the SIT showcase servers! Visit the Applied AI & Analytics (C43) booth to learn how students train and deploy smart AI models, collect today's booth passcode, and describe how you'll outsmart the rogue AI.",
    clueType: "ai_scenario",
    publicConfig: {
      requiresBoothCode: true,
      boothCodePrompt: "Ask the C43 booth ambassador for the Override Passcode (Demo: AI2027)",
      scenarioTitle: "Crisis #43: NYP-OS Gone Rogue",
      scenarioSetup:
        "The Open House projector AI refuses to unlock the Showcase Vault unless you pitch a clever response inspired by real C43 Applied AI projects!",
      actionPromptLabel: "What do you do to outsmart NYP-OS? (Max 180 chars)",
      maxActionLength: 180,
    },
    secretConfig: {
      acceptedBoothCodes: ["AI2027", "APPLIEDAI", "NEURAL"],
      scenarioContextForAi:
        "Setting: NYP SIT Open House C43 Applied AI & Analytics showcase where students build computer vision, analytics dashboards, and responsible LLM systems.",
      survivalCriteriaRubric:
        "Pass if the player provides a coherent, creative, PG-13 action referencing data, AI sensors, model guardrails, or booth concepts.",
      autoPassAfterAttempts: 2,
    },
    aiHintContext:
      "Encourage the visitor to walk to the Applied AI & Analytics (C43) booth in the SIT Atrium and chat with the student ambassadors about their AI showcase to get the override passcode.",
    sortOrder: 1,
  },
  {
    id: "clue_c54",
    courseCode: "C54",
    courseName: "Diploma in Cybersecurity & Digital Forensics",
    jaeRange: "3 - 11 points",
    courseUrl:
      "https://www.nyp.edu.sg/student/study/schools/information-technology/diploma-cybersecurity-digital-forensics",
    title: "Breach at the Cyber Experience Chamber",
    locationHint: "Cyber Experience Chamber — C54 Cybersecurity Zone",
    narrativeText:
      "Someone spoofed an Open House login token inside the Cyber Experience Chamber! Find the Officer-in-Charge (OIC) or C54 student presenter at the chamber to discover the defensive security keyword.",
    clueType: "text",
    publicConfig: {
      inputPlaceholder: "Enter the Cyber Chamber keyword (Demo: FIREWALL)",
      helperText: "Case-insensitive — ask the C54 Cyber Experience Chamber team!",
    },
    secretConfig: {
      acceptedAnswers: ["FIREWALL", "ZERO TRUST", "CYBER", "C54"],
      matchMode: "exact_normalized",
    },
    aiHintContext:
      "Guide the visitor to locate the Cyber Experience Chamber (C54 Cybersecurity & Digital Forensics) and speak with the OIC or student ambassador running the live defense demo.",
    sortOrder: 2,
  },
  {
    id: "clue_c35",
    courseCode: "C35",
    courseName: "Diploma in Business & Financial Technology",
    jaeRange: "6 - 14 points",
    courseUrl:
      "https://www.nyp.edu.sg/student/study/schools/information-technology/diploma-business-financial-technology",
    title: "The Suspicious FinTech Ledger",
    locationHint: "FinTech Innovation Pod — C35 Booth",
    narrativeText:
      "An unauthorized micro-transaction slipped through the SIT Open House payment sandbox. Check with the C35 FinTech booth to identify which core skill bridges finance and software engineering.",
    clueType: "mcq",
    publicConfig: {
      question:
        "At the C35 Business & Financial Technology showcase, what combination powers modern FinTech solutions?",
      options: [
        { id: "a", text: "Digital payments, analytics & secure financial systems" },
        { id: "b", text: "Manual paper accounting books without software" },
        { id: "c", text: "Aircraft turbine hardware assembly" },
        { id: "d", text: "Marine biology reef surveying" },
      ],
    },
    secretConfig: {
      correctOptionId: "a",
      explanationOnSolve:
        "C35 blends business acumen, financial analytics, and modern software/blockchain engineering.",
    },
    aiHintContext:
      "Direct the player to the C35 Business & Financial Technology booth and nudge them to think about how digital finance and analytics work together.",
    sortOrder: 3,
  },
  {
    id: "clue_c85",
    courseCode: "C85",
    courseName: "Diploma in Computing",
    jaeRange: "6 - 26 points",
    courseUrl:
      "https://www.nyp.edu.sg/student/study/schools/information-technology/diploma-computing",
    title: "Full-Stack Suspect Alibi",
    locationHint: "Software & Cloud Lab Showcase — C85 Computing Booth",
    narrativeText:
      "The culprit left behind a broken deployment pipeline right before the fireside chat! Head to the Diploma in Computing (C85) booth and ask a student presenter for today's release tag.",
    clueType: "text",
    publicConfig: {
      inputPlaceholder: "Enter the C85 release tag (Demo: CLOUD27)",
      helperText: "Ask the C85 Computing booth ambassadors what they built!",
    },
    secretConfig: {
      acceptedAnswers: ["CLOUD27", "FULLSTACK", "DEVOPS", "C85"],
      matchMode: "exact_normalized",
    },
    aiHintContext:
      "Tell the player to visit the Diploma in Computing (C85) booth where students showcase full-stack web apps, mobile apps, and cloud engineering.",
    sortOrder: 4,
  },
  {
    id: "clue_c36",
    courseCode: "C36",
    courseName: "Common ICT Programme",
    jaeRange: "5 - 18 points",
    courseUrl:
      "https://www.nyp.edu.sg/student/study/schools/information-technology/common-ICT-programme",
    title: "The Undecided Investigator's Compass",
    locationHint: "SIT Pathway Advisory Counter — C36 Common ICT Booth",
    narrativeText:
      "Not sure which IT specialization fits your style yet? Talk to the advisors at the Common ICT Programme (C36) booth to see how Year 1 helps you explore before choosing.",
    clueType: "mcq",
    publicConfig: {
      question:
        "How does NYP's Common ICT Programme (C36) help incoming students before they pick a diploma?",
      options: [
        {
          id: "a",
          text: "It lets students explore foundational IT modules first before streaming into a specialized SIT diploma",
        },
        { id: "b", text: "It assigns students randomly on Day 1 with no exploration" },
        { id: "c", text: "It only covers non-technical culinary modules" },
        { id: "d", text: "It skips Year 1 foundations completely" },
      ],
    },
    secretConfig: {
      correctOptionId: "a",
      explanationOnSolve:
        "Common ICT gives you broad exposure in Year 1 so you can discover your strengths before specializing!",
    },
    aiHintContext:
      "Point the visitor to the Common ICT Programme (C36) advisory booth and encourage them to ask how Year 1 broad foundation modules lead into specialized SIT diplomas.",
    sortOrder: 5,
  },
  {
    id: "clue_c24",
    courseCode: "C24",
    courseName: "Common Business & Technology Programme",
    jaeRange: "5 - 16 points",
    courseUrl:
      "https://www.nyp.edu.sg/student/study/common-programmes/business-technology",
    title: "The 3-School Alliance Clue",
    locationHint: "Cross-Disciplinary Showcase — C24 Common Biz & Tech Booth",
    narrativeText:
      "A mysterious multi-disciplinary blueprint was spotted near the C24 booth! Speak to the C24 team to verify which NYP schools collaborate to offer the Common Business & Technology Programme.",
    clueType: "mcq",
    publicConfig: {
      question:
        "Which combination of NYP schools backs the Common Business & Technology Programme (C24)?",
      options: [
        {
          id: "a",
          text: "School of Business Management, School of Engineering & School of Information Technology",
        },
        { id: "b", text: "Only School of Design & Media" },
        { id: "c", text: "Only School of Health & Social Sciences" },
        { id: "d", text: "It is an external overseas online certificate" },
      ],
    },
    secretConfig: {
      correctOptionId: "a",
      explanationOnSolve:
        "C24 uniquely bridges Business Management (SBM), Engineering (SEG), and Information Technology (SIT).",
    },
    aiHintContext:
      "Encourage the visitor to check out the Common Business & Technology Programme (C24) booth and look at how it connects Business, Engineering, and IT.",
    sortOrder: 6,
  },
];

const SEED_TIERS = [
  {
    id: "tier_1_gold",
    tierName: "Tier 1 (Gold Explorer)",
    description: "Solved all 6 clues before cutoff using at most 3 AI-assisted clues.",
    badgeColor: "gold" as const,
    priority: 100,
    minCluesSolved: 6,
    maxAiAssistedClues: 3,
    isActive: true,
  },
  {
    id: "tier_2_silver_full",
    tierName: "Tier 2 (Silver — Full Clear)",
    description: "Solved all 6 clues before cutoff (with 4+ AI-assisted clues).",
    badgeColor: "silver" as const,
    priority: 90,
    minCluesSolved: 6,
    maxAiAssistedClues: 99,
    isActive: true,
  },
  {
    id: "tier_2_silver_5",
    tierName: "Tier 2 (Silver)",
    description: "Solved 5 clues before cutoff using at most 3 AI-assisted clues.",
    badgeColor: "silver" as const,
    priority: 80,
    minCluesSolved: 5,
    maxAiAssistedClues: 3,
    isActive: true,
  },
  {
    id: "tier_3_bronze",
    tierName: "Tier 3 (Bronze Starter)",
    description: "Solved at least 3 clues before the 45-minute timer expired.",
    badgeColor: "bronze" as const,
    priority: 70,
    minCluesSolved: 3,
    maxAiAssistedClues: 99,
    isActive: true,
  },
];

async function runSeed() {
  loadLocalEnvFile();
  const { db, tursoClient } = await import("./index");
  await tursoClient.execute("PRAGMA foreign_keys = ON");

  const now = Date.now();

  await db.transaction(async (tx) => {
    // 1. Seed 6 SIT Course Clues
    for (const clue of SEED_CLUES) {
      const validation = validateClueConfigsByType(
        clue.clueType,
        clue.publicConfig,
        clue.secretConfig
      );
      if (!validation.ok) {
        throw new Error(`Seed clue ${clue.id} failed validation: ${validation.message}`);
      }

      await tx
        .insert(clues)
        .values({
          id: clue.id,
          courseCode: clue.courseCode,
          courseName: clue.courseName,
          jaeRange: clue.jaeRange,
          courseUrl: clue.courseUrl,
          title: clue.title,
          locationHint: clue.locationHint,
          narrativeText: clue.narrativeText,
          imageUrl: null,
          clueType: clue.clueType,
          publicConfigJson: JSON.stringify(validation.publicConfig),
          secretConfigJson: JSON.stringify(validation.secretConfig),
          aiHintContext: clue.aiHintContext,
          sortOrder: clue.sortOrder,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing({ target: clues.id });
    }

    // 2. Seed Default Reward Tiers
    for (const tier of SEED_TIERS) {
      await tx
        .insert(rewardTiers)
        .values(tier)
        .onConflictDoNothing({ target: rewardTiers.id });
    }

    // 3. Seed Demo Sessions ("SIT27A" active + "LOBBY1" lobby)
    const activeSessionId = "ses_demo_active";
    const lobbySessionId = "ses_demo_lobby";
    const fortyFiveMinutesMs = 45 * 60 * 1000;

    await tx
      .insert(sessions)
      .values({
        id: activeSessionId,
        name: "Open House 2027 — Demo Active Session",
        joinCode: "SIT27A",
        status: "active",
        durationMinutes: 45,
        startedAt: now - 10 * 60 * 1000,
        endsAt: now + fortyFiveMinutesMs,
        endedAt: null,
        createdAt: now - 15 * 60 * 1000,
        updatedAt: now,
      })
      .onConflictDoNothing({ target: sessions.id });

    await tx
      .insert(sessions)
      .values({
        id: lobbySessionId,
        name: "Open House 2027 — Waiting Lobby Demo",
        joinCode: "LOBBY1",
        status: "lobby",
        durationMinutes: 45,
        startedAt: null,
        endsAt: null,
        endedAt: null,
        createdAt: now - 5 * 60 * 1000,
        updatedAt: now,
      })
      .onConflictDoNothing({ target: sessions.id });

    // 4. Seed 3 Mock Players inside SIT27A for instant Admin/Booth & Player testing
    const defaultOrder = JSON.stringify(SEED_CLUES.map((c) => c.id));

    const mockPlayers = [
      {
        id: "ply_demo_1042",
        sessionId: activeSessionId,
        playerCode: "1042",
        nickname: "Alex Tan",
        authToken: "demo-token-player-1042-gold",
        clueOrderJson: defaultOrder,
        redeemedAt: null,
        redeemedTierName: null,
        redeemedByNote: null,
        joinedAt: now - 14 * 60 * 1000,
        lastSeenAt: now - 60 * 1000,
      },
      {
        id: "ply_demo_2088",
        sessionId: activeSessionId,
        playerCode: "2088",
        nickname: "Priya Nair",
        authToken: "demo-token-player-2088-claimed",
        clueOrderJson: defaultOrder,
        redeemedAt: now - 2 * 60 * 1000,
        redeemedTierName: "Tier 2 (Silver)",
        redeemedByNote: "Booth Table A",
        joinedAt: now - 14 * 60 * 1000,
        lastSeenAt: now - 2 * 60 * 1000,
      },
      {
        id: "ply_demo_3019",
        sessionId: activeSessionId,
        playerCode: "3019",
        nickname: "Ryan Lim",
        authToken: "demo-token-player-3019-ai-cap",
        clueOrderJson: defaultOrder,
        redeemedAt: null,
        redeemedTierName: null,
        redeemedByNote: null,
        joinedAt: now - 13 * 60 * 1000,
        lastSeenAt: now - 45 * 1000,
      },
    ];

    for (const p of mockPlayers) {
      await tx
        .insert(players)
        .values(p)
        .onConflictDoNothing({ target: players.id });
    }

    const c43SurvivalResult = JSON.stringify({
      survived: true,
      storyTitle: "Guardrail Hero at C43",
      narrative:
        "You spotted NYP-OS's data poisoning trap using the C43 booth's anomaly detector and safely rebooted the showcase vault!",
      playerAction: "Run an anomaly check on the incoming dataset and isolate the rogue prompt.",
    });

    // Helper for deterministic submission seeds
    const seedSubmission = async (
      id: string,
      playerId: string,
      clueId: string,
      payload: Record<string, unknown>,
      publicResult: Record<string, unknown>,
      offsetMins: number
    ) => {
      await tx
        .insert(submissions)
        .values({
          id,
          sessionId: activeSessionId,
          playerId,
          clueId,
          attemptNumber: 1,
          submittedPayloadJson: JSON.stringify(payload),
          publicResultJson: JSON.stringify(publicResult),
          isCorrect: true,
          beforeCutoff: true,
          createdAt: now - offsetMins * 60 * 1000,
        })
        .onConflictDoNothing({ target: submissions.id });
    };

    // Player #1042: 6/6 solved, 2 AI hints -> Tier 1 (Gold Explorer)
    await seedSubmission("sub_1042_c43", "ply_demo_1042", "clue_c43", { boothCode: "AI2027", playerAction: "Run an anomaly check on the incoming dataset." }, JSON.parse(c43SurvivalResult), 8);
    await seedSubmission("sub_1042_c54", "ply_demo_1042", "clue_c54", { answer: "FIREWALL" }, {}, 7);
    await seedSubmission("sub_1042_c35", "ply_demo_1042", "clue_c35", { optionId: "a" }, {}, 6);
    await seedSubmission("sub_1042_c85", "ply_demo_1042", "clue_c85", { answer: "CLOUD27" }, {}, 5);
    await seedSubmission("sub_1042_c36", "ply_demo_1042", "clue_c36", { optionId: "a" }, {}, 4);
    await seedSubmission("sub_1042_c24", "ply_demo_1042", "clue_c24", { optionId: "a" }, {}, 3);

    // Player #2088: 5/6 solved, 1 AI hint -> Tier 2 (Silver), already redeemed
    await seedSubmission("sub_2088_c43", "ply_demo_2088", "clue_c43", { boothCode: "AI2027", playerAction: "Unplug the projector and check model weights." }, JSON.parse(c43SurvivalResult), 9);
    await seedSubmission("sub_2088_c54", "ply_demo_2088", "clue_c54", { answer: "FIREWALL" }, {}, 8);
    await seedSubmission("sub_2088_c35", "ply_demo_2088", "clue_c35", { optionId: "a" }, {}, 6);
    await seedSubmission("sub_2088_c85", "ply_demo_2088", "clue_c85", { answer: "CLOUD27" }, {}, 5);
    await seedSubmission("sub_2088_c36", "ply_demo_2088", "clue_c36", { optionId: "a" }, {}, 4);

    // Player #3019: 6/6 solved, 4 AI hints -> Over Tier 1 cap -> Tier 2 (Silver - Full Clear)
    for (const [idx, clue] of SEED_CLUES.entries()) {
      await seedSubmission(
        `sub_3019_${clue.id}`,
        "ply_demo_3019",
        clue.id,
        clue.clueType === "mcq" ? { optionId: "a" } : { answer: "DEMO" },
        clue.id === "clue_c43" ? JSON.parse(c43SurvivalResult) : {},
        9 - idx
      );
    }

    // AI Hint usages
    const hintSeeds = [
      { id: "aih_1042_c54", playerId: "ply_demo_1042", clueId: "clue_c54", messageCount: 2 },
      { id: "aih_1042_c85", playerId: "ply_demo_1042", clueId: "clue_c85", messageCount: 1 },
      { id: "aih_2088_c35", playerId: "ply_demo_2088", clueId: "clue_c35", messageCount: 1 },
      { id: "aih_3019_c54", playerId: "ply_demo_3019", clueId: "clue_c54", messageCount: 1 },
      { id: "aih_3019_c35", playerId: "ply_demo_3019", clueId: "clue_c35", messageCount: 1 },
      { id: "aih_3019_c85", playerId: "ply_demo_3019", clueId: "clue_c85", messageCount: 1 },
      { id: "aih_3019_c36", playerId: "ply_demo_3019", clueId: "clue_c36", messageCount: 1 },
    ];

    for (const h of hintSeeds) {
      await tx
        .insert(aiHintUsages)
        .values({
          id: h.id,
          sessionId: activeSessionId,
          playerId: h.playerId,
          clueId: h.clueId,
          lastInteractionId: null,
          messageCount: h.messageCount,
          unlockedAt: now - 7 * 60 * 1000,
        })
        .onConflictDoNothing({ target: aiHintUsages.id });
    }

    // Sample AI Messages for Admin Logs preview
    const sampleAiMessages = [
      {
        id: "aim_demo_1",
        sessionId: activeSessionId,
        playerId: "ply_demo_1042",
        clueId: "clue_c54",
        channel: "hint" as const,
        role: "user" as const,
        content: "Where is the Cyber Experience Chamber?",
        interactionId: null,
        latencyMs: null,
        createdAt: now - 7 * 60 * 1000,
      },
      {
        id: "aim_demo_2",
        sessionId: activeSessionId,
        playerId: "ply_demo_1042",
        clueId: "clue_c54",
        channel: "hint" as const,
        role: "assistant" as const,
        content:
          "Look for the C54 Cybersecurity & Digital Forensics signage and ask the Officer-in-Charge running the live defense demo!",
        interactionId: null,
        latencyMs: 420,
        createdAt: now - 7 * 60 * 1000 + 420,
      },
      {
        id: "aim_demo_3",
        sessionId: activeSessionId,
        playerId: "ply_demo_1042",
        clueId: "clue_c43",
        channel: "scenario" as const,
        role: "user" as const,
        content: "Run an anomaly check on the incoming dataset and isolate the rogue prompt.",
        interactionId: null,
        latencyMs: null,
        createdAt: now - 8 * 60 * 1000,
      },
      {
        id: "aim_demo_4",
        sessionId: activeSessionId,
        playerId: "ply_demo_1042",
        clueId: "clue_c43",
        channel: "scenario" as const,
        role: "assistant" as const,
        content:
          "You spotted NYP-OS's data poisoning trap using the C43 booth's anomaly detector and safely rebooted the showcase vault!",
        interactionId: null,
        latencyMs: 680,
        createdAt: now - 8 * 60 * 1000 + 680,
      },
    ];

    for (const msg of sampleAiMessages) {
      await tx
        .insert(aiMessages)
        .values(msg)
        .onConflictDoNothing({ target: aiMessages.id });
    }

    // Sample Audit Log for Priya's already-redeemed demo record
    await tx
      .insert(auditLogs)
      .values({
        id: "aud_demo_redeem_2088",
        sessionId: activeSessionId,
        actorRole: "booth",
        action: "PRIZE_REDEEM",
        targetId: "ply_demo_2088",
        detailsJson: JSON.stringify({
          playerCode: "2088",
          tierName: "Tier 2 (Silver)",
          note: "Booth Table A",
        }),
        createdAt: now - 2 * 60 * 1000,
      })
      .onConflictDoNothing({ target: auditLogs.id });
  });

  console.log("Seed completed successfully (6 SIT courses, 4 reward tiers, 2 sessions, 3 demo players).");
}

runSeed()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
