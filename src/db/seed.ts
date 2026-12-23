import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  aiHintUsages,
  aiMessages,
  auditLogs,
  booths,
  playerAssignments,
  players,
  questions,
  rewardTiers,
  sessions,
  submissions,
} from "./schema";
import { dealBoothAssignments } from "@/lib/game/assignment-dealer";
import type { RewardTierDTO } from "@/types/api";
import {
  DEFAULT_SCORING_CONFIG,
  validateQuestionConfigsByType,
  type ExplainableFeedbackDTO,
  type GradingAuditDTO,
} from "@/types/question";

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

interface SeedBoothInput {
  id: string;
  courseCode: string;
  courseName: string;
  jaeRange: string;
  courseUrl: string;
  title: string;
  locationHint: string;
  sortOrder: number;
}

const SEED_BOOTHS: SeedBoothInput[] = [
  {
    id: "booth_c43",
    courseCode: "C43",
    courseName: "Diploma in Applied AI & Analytics",
    jaeRange: "7 - 10 points",
    courseUrl:
      "https://www.nyp.edu.sg/student/study/schools/information-technology/diploma-applied-AI-analytics",
    title: "Applied AI & Analytics Showcase",
    locationHint: "SIT Atrium — Applied AI & Analytics (C43) Booth",
    sortOrder: 1,
  },
  {
    id: "booth_c54",
    courseCode: "C54",
    courseName: "Diploma in Cybersecurity & Digital Forensics",
    jaeRange: "3 - 11 points",
    courseUrl:
      "https://www.nyp.edu.sg/student/study/schools/information-technology/diploma-cybersecurity-digital-forensics",
    title: "Cyber Experience Chamber",
    locationHint: "Cyber Experience Chamber — C54 Cybersecurity Zone",
    sortOrder: 2,
  },
  {
    id: "booth_c35",
    courseCode: "C35",
    courseName: "Diploma in Business & Financial Technology",
    jaeRange: "6 - 14 points",
    courseUrl:
      "https://www.nyp.edu.sg/student/study/schools/information-technology/diploma-business-financial-technology",
    title: "FinTech Innovation Pod",
    locationHint: "FinTech Innovation Pod — C35 Booth",
    sortOrder: 3,
  },
  {
    id: "booth_c85",
    courseCode: "C85",
    courseName: "Diploma in Computing",
    jaeRange: "6 - 26 points",
    courseUrl:
      "https://www.nyp.edu.sg/student/study/schools/information-technology/diploma-computing",
    title: "Software & Cloud Lab Showcase",
    locationHint: "Software & Cloud Lab Showcase — C85 Computing Booth",
    sortOrder: 4,
  },
  {
    id: "booth_c36",
    courseCode: "C36",
    courseName: "Common ICT Programme",
    jaeRange: "5 - 18 points",
    courseUrl:
      "https://www.nyp.edu.sg/student/study/schools/information-technology/common-ICT-programme",
    title: "SIT Pathway Advisory Counter",
    locationHint: "SIT Pathway Advisory Counter — C36 Common ICT Booth",
    sortOrder: 5,
  },
  {
    id: "booth_c24",
    courseCode: "C24",
    courseName: "Common Business & Technology Programme",
    jaeRange: "5 - 16 points",
    courseUrl:
      "https://www.nyp.edu.sg/student/study/common-programmes/business-technology",
    title: "Cross-Disciplinary Biz-Tech Alliance",
    locationHint: "Cross-Disciplinary Showcase — C24 Common Biz & Tech Booth",
    sortOrder: 6,
  },
];

interface SeedQuestionInput {
  id: string;
  boothId: string;
  variantLabel: string;
  promptTitle: string;
  narrativeText: string;
  questionType: "open_text" | "short_text" | "mcq" | "drag_match" | "drag_order";
  maxPoints: number;
  publicConfig: Record<string, unknown>;
  secretConfig: Record<string, unknown>;
  aiHintContext: string;
}

const SEED_QUESTIONS: SeedQuestionInput[] = [
  // C43 — 3 variants (open_text + drag_match + mcq)
  {
    id: "q_c43_a",
    boothId: "booth_c43",
    variantLabel: "Variant A",
    promptTitle: "AI Demo Field Report",
    narrativeText:
      "Visit the C43 Applied AI & Analytics showcase and talk to a student presenter or inspect a live project board. In your own words, describe one specific AI capability demonstrated at the booth and the real-world problem it solves.",
    questionType: "open_text",
    maxPoints: 100,
    publicConfig: {
      promptPlaceholder:
        "Example: The C43 booth showed a computer vision / analytics system that...",
      minChars: 15,
      maxChars: 500,
      guidanceTip:
        "Mention what the project actually detects, predicts, or automates at the C43 booth — generic definitions earn partial marks.",
      checklist: [
        "One AI demo or project you saw, and what it does",
        "The real problem it solves, or who it helps and how",
      ],
    },
    secretConfig: {
      boothReferenceFacts: [
        "C43 Applied AI & Analytics showcases student projects in computer vision, predictive analytics dashboards, and responsible LLM guardrails.",
        "Students learn machine learning pipelines, data visualization, and ethical AI deployment.",
      ],
      rubricCriteria: [
        {
          id: "c43_specific_demo",
          label: "References a concrete C43 AI capability or demo",
          weight: 0.5,
          depthGuide:
            "Vague: 'AI is smart'. Clear: names a vision, prediction, dashboard or LLM guardrail demo, or another AI demo they tried, and what it does.",
        },
        {
          id: "c43_real_world_impact",
          label: "Explains the real-world problem or user benefit",
          weight: 0.5,
          depthGuide:
            "Vague: 'it helps people'. Clear: says which problem it solves or who it helps, such as better decisions, safety or efficiency.",
        },
      ],
      genericExampleWarning:
        "Saying only 'AI helps computers learn and solve problems' without C43 booth details is only Vague.",
    },
    aiHintContext:
      "Guide the student to look at the live C43 Applied AI project screens or ask a presenter what their model takes as input and what decision it outputs.",
  },
  {
    id: "q_c43_b",
    boothId: "booth_c43",
    variantLabel: "Variant B",
    promptTitle: "Match the C43 AI Pillar",
    narrativeText:
      "Match each Applied AI capability showcased at the C43 booth on the left with its practical Open House application on the right.",
    questionType: "drag_match",
    maxPoints: 100,
    publicConfig: {
      prompt: "Pair each C43 AI technique with how it is applied:",
      leftItems: [
        { id: "cv", text: "Computer Vision" },
        { id: "analytics", text: "Predictive Analytics" },
        { id: "guardrails", text: "Responsible AI Guardrails" },
      ],
      rightItems: [
        { id: "r_analytics", text: "Forecasting trends from historical data" },
        { id: "r_guardrails", text: "Checking prompts for fairness and safety" },
        { id: "r_cv", text: "Recognizing objects or poses from camera feeds" },
      ],
    },
    secretConfig: {
      correctPairs: {
        cv: "r_cv",
        analytics: "r_analytics",
        guardrails: "r_guardrails",
      },
      allowPartialCredit: false,
    },
    aiHintContext:
      "Ask the visitor to match 'vision' with cameras, 'predictive' with historical trends, and 'guardrails' with safety checks.",
  },
  {
    id: "q_c43_c",
    boothId: "booth_c43",
    variantLabel: "Variant C",
    promptTitle: "Responsible AI Guardrail Check",
    narrativeText:
      "Before deploying a student AI model at Open House, the C43 Applied AI & Analytics team runs a Responsible AI review. Ask a C43 presenter what their core workflow focuses on.",
    questionType: "mcq",
    maxPoints: 100,
    publicConfig: {
      question:
        "Which practice is a core part of building trustworthy systems in C43 Applied AI & Analytics?",
      options: [
        {
          id: "a",
          text: "Training models on clean data, monitoring bias, and adding safety guardrails",
        },
        {
          id: "b",
          text: "Skipping all evaluation so predictions stay unverified",
        },
        {
          id: "c",
          text: "Replacing every software database with handwritten paper ledgers",
        },
        {
          id: "d",
          text: "Disabling user feedback after deployment",
        },
      ],
    },
    secretConfig: {
      correctOptionId: "a",
      explanationOnSolve:
        "C43 teaches end-to-end machine learning pipelines paired with ethical AI evaluation and safety guardrails.",
    },
    aiHintContext:
      "Direct the visitor to ask a C43 presenter how they keep machine learning models accurate, fair, and safe for real users.",
  },

  // C54 — 3 variants (open_text + short_text + drag_order)
  {
    id: "q_c54_a",
    boothId: "booth_c54",
    variantLabel: "Variant A",
    promptTitle: "Cyber Chamber Defense Debrief",
    narrativeText:
      "Step inside or speak with a student presenter at the C54 Cyber Experience Chamber. Explain one threat-detection or digital forensics practice you observed and why it matters.",
    questionType: "open_text",
    maxPoints: 100,
    publicConfig: {
      promptPlaceholder:
        "Describe what you saw at the Cyber Experience Chamber (e.g., phishing detection, packet forensics)...",
      minChars: 15,
      maxChars: 500,
      guidanceTip:
        "Include a specific defense or forensics tool/scenario from the C54 zone for an In-Depth score!",
      checklist: [
        "One security tool or practice you saw in the chamber",
        "Why it matters: how it stops an attack or helps investigate one",
      ],
    },
    secretConfig: {
      boothReferenceFacts: [
        "C54 Cybersecurity & Digital Forensics features the Cyber Experience Chamber with live network traffic monitoring, phishing analysis, SOC incident response, and digital forensics.",
        "Students train in both defensive monitoring (SOC) and ethical penetration testing.",
      ],
      rubricCriteria: [
        {
          id: "c54_booth_evidence",
          label: "Cites a C54 defense or forensics concept from the chamber",
          weight: 0.5,
          depthGuide:
            "Vague: 'stops hackers', or a security term on its own. Clear: names packet analysis, SOC monitoring, phishing detection, forensics or penetration testing as something they saw.",
        },
        {
          id: "c54_reasoning",
          label: "Explains why the practice protects systems or investigates incidents",
          weight: 0.5,
          depthGuide:
            "Vague: 'keeps you safe'. Clear: says how the practice stops an attack or helps investigate one.",
        },
      ],
      genericExampleWarning:
        "Writing 'Cybersecurity protects computers from hackers' without referencing C54 chamber concepts is only Vague.",
    },
    aiHintContext:
      "Encourage the student to ask the C54 Cyber Experience Chamber team how defenders spot suspicious network packets or investigate breaches.",
  },
  {
    id: "q_c54_b",
    boothId: "booth_c54",
    variantLabel: "Variant B",
    promptTitle: "Cyber Chamber Passcode",
    narrativeText:
      "Someone spoofed an Open House login token! Ask the C54 Cyber Experience Chamber ambassador for today's defensive security keyword.",
    questionType: "short_text",
    maxPoints: 100,
    publicConfig: {
      inputPlaceholder: "Enter the C54 keyword (Demo: FIREWALL)",
      helperText: "Case-insensitive — ask the C54 Cyber Experience Chamber team!",
    },
    secretConfig: {
      acceptedAnswers: ["FIREWALL", "ZERO TRUST", "SOC", "C54"],
      matchMode: "exact_normalized",
    },
    aiHintContext:
      "Point the visitor to the C54 Cyber Experience Chamber and suggest asking the booth ambassadors for the defensive network barrier keyword.",
  },
  {
    id: "q_c54_c",
    boothId: "booth_c54",
    variantLabel: "Variant C",
    promptTitle: "Order the SOC Incident Response",
    narrativeText:
      "An alert just fired inside the C54 Cyber Experience Chamber! Check with the C54 team and arrange the Security Operations Center (SOC) response stages from first to last.",
    questionType: "drag_order",
    maxPoints: 100,
    publicConfig: {
      prompt: "Arrange the C54 incident response workflow from first step to final step:",
      items: [
        { id: "contain", text: "Isolate the affected host to stop lateral spread" },
        { id: "detect", text: "Detect anomalous traffic in SOC monitoring logs" },
        { id: "recover", text: "Restore clean systems and document forensic findings" },
        { id: "triage", text: "Triage the alert and confirm whether it is a real threat" },
      ],
    },
    secretConfig: {
      correctOrder: ["detect", "triage", "contain", "recover"],
      allowPartialCredit: false,
    },
    aiHintContext:
      "Guide the visitor to think chronologically: defenders must spot and verify an alert before isolating affected systems and restoring normal operations.",
  },

  // C35 — 3 variants (mcq + drag_order + open_text)
  {
    id: "q_c35_a",
    boothId: "booth_c35",
    variantLabel: "Variant A",
    promptTitle: "The Suspicious FinTech Ledger",
    narrativeText:
      "An unauthorized micro-transaction slipped through the SIT Open House payment sandbox. Check with the C35 FinTech booth to identify what powers modern FinTech solutions.",
    questionType: "mcq",
    maxPoints: 100,
    publicConfig: {
      question:
        "At the C35 Business & Financial Technology showcase, what combination powers modern FinTech solutions?",
      options: [
        { id: "a", text: "Digital payments, data analytics & secure financial systems" },
        { id: "b", text: "Manual paper accounting books without any software" },
        { id: "c", text: "Aircraft turbine hardware assembly" },
        { id: "d", text: "Marine biology reef surveying" },
      ],
    },
    secretConfig: {
      correctOptionId: "a",
      explanationOnSolve:
        "C35 blends business acumen, financial analytics, and secure software engineering.",
    },
    aiHintContext:
      "Direct the player to the C35 FinTech Innovation Pod and nudge them to focus on digital payments and financial analytics.",
  },
  {
    id: "q_c35_b",
    boothId: "booth_c35",
    variantLabel: "Variant B",
    promptTitle: "Order the FinTech Payment Flow",
    narrativeText:
      "Check the C35 payment flow diagram and arrange these digital payment steps in order from first to last.",
    questionType: "drag_order",
    maxPoints: 100,
    publicConfig: {
      prompt: "Arrange the digital payment steps from Step 1 (first) to Step 4 (last):",
      items: [
        { id: "step_settle", text: "3. Settle transaction on ledger" },
        { id: "step_init", text: "1. Tap phone to initiate payment" },
        { id: "step_receipt", text: "4. Issue verified digital receipt" },
        { id: "step_fraud", text: "2. Run real-time fraud risk check" },
      ],
    },
    secretConfig: {
      correctOrder: ["step_init", "step_fraud", "step_settle", "step_receipt"],
      allowPartialCredit: false,
    },
    aiHintContext:
      "Think sequentially: a customer first initiates the tap, then fraud checks run before funds settle and a receipt is sent.",
  },
  {
    id: "q_c35_c",
    boothId: "booth_c35",
    variantLabel: "Variant C",
    promptTitle: "FinTech Innovation Brief",
    narrativeText:
      "Visit the C35 FinTech Innovation Pod and inspect a demo or speak with a student ambassador. In your own words, describe one financial technology use case shown at the booth and how it improves speed, trust, or decision-making.",
    questionType: "open_text",
    maxPoints: 100,
    publicConfig: {
      promptPlaceholder:
        "Example: At the C35 booth, I saw a digital payment / fraud analytics demo that...",
      minChars: 15,
      maxChars: 500,
      guidanceTip:
        "Name a concrete FinTech feature from C35 (such as fraud detection, digital payments, or financial analytics) and explain its user benefit.",
      checklist: [
        "One FinTech demo or feature you saw",
        "How it helps people: faster, safer or better money decisions",
      ],
    },
    secretConfig: {
      boothReferenceFacts: [
        "C35 Business & Financial Technology showcases digital payment flows, real-time fraud risk scoring, financial data analytics, and secure banking software.",
        "Students combine business domain knowledge with software engineering to build trustworthy financial products.",
      ],
      rubricCriteria: [
        {
          id: "c35_fintech_feature",
          label: "Names a specific C35 FinTech demo or capability",
          weight: 0.5,
          depthGuide:
            "Vague: 'apps handle money'. Clear: names a digital payment, fraud check, ledger or financial analytics demo and what it does.",
        },
        {
          id: "c35_user_value",
          label: "Explains how it improves trust, speed, or business decisions",
          weight: 0.5,
          depthGuide:
            "Vague: 'it is faster'. Clear: says how it prevents fraud, speeds up payments or helps someone decide.",
        },
      ],
      genericExampleWarning:
        "Writing only 'FinTech uses technology for banking' without citing a C35 booth concept is only Vague.",
    },
    aiHintContext:
      "Encourage the visitor to ask a C35 ambassador what financial problem their demo solves and how it keeps transactions fast and trustworthy.",
  },

  // C85 — 3 variants (drag_order + short_text + open_text)
  {
    id: "q_c85_a",
    boothId: "booth_c85",
    variantLabel: "Variant A",
    promptTitle: "Fix the Cloud Deployment Pipeline",
    narrativeText:
      "A broken deployment pipeline halted the C85 Computing demo! Inspect the C85 Software & Cloud poster and arrange the release steps in the right order.",
    questionType: "drag_order",
    maxPoints: 100,
    publicConfig: {
      prompt: "Order the C85 software release pipeline from start to finish:",
      items: [
        { id: "deploy", text: "Containerize & deploy to cloud" },
        { id: "code", text: "Write feature code & unit tests" },
        { id: "monitor", text: "Monitor live app health & logs" },
        { id: "ci", text: "Run automated CI build checks" },
      ],
    },
    secretConfig: {
      correctOrder: ["code", "ci", "deploy", "monitor"],
      allowPartialCredit: false,
    },
    aiHintContext:
      "Remind the player that developers write code before automated CI checks run, followed by cloud deployment and live monitoring.",
  },
  {
    id: "q_c85_b",
    boothId: "booth_c85",
    variantLabel: "Variant B",
    promptTitle: "Full-Stack Release Tag",
    narrativeText:
      "Head to the Diploma in Computing (C85) booth and ask a student presenter for today's cloud release tag.",
    questionType: "short_text",
    maxPoints: 100,
    publicConfig: {
      inputPlaceholder: "Enter the C85 release tag (Demo: CLOUD27)",
      helperText: "Ask the C85 Computing booth ambassadors what they built!",
    },
    secretConfig: {
      acceptedAnswers: ["CLOUD27", "FULLSTACK", "DEVOPS", "C85"],
      matchMode: "exact_normalized",
    },
    aiHintContext:
      "Encourage the visitor to chat with the C85 Software & Cloud Lab presenters for their cloud release tag.",
  },
  {
    id: "q_c85_c",
    boothId: "booth_c85",
    variantLabel: "Variant C",
    promptTitle: "Cloud & Software Architecture Note",
    narrativeText:
      "Stop by the C85 Software & Cloud Lab showcase and ask a student presenter about their project architecture. Describe one software or cloud engineering practice used in the demo and why it helps the app run reliably.",
    questionType: "open_text",
    maxPoints: 100,
    publicConfig: {
      promptPlaceholder:
        "Example: The C85 team used automated CI testing / cloud containers so that...",
      minChars: 15,
      maxChars: 500,
      guidanceTip:
        "Reference a specific engineering practice from C85 (such as full-stack APIs, CI/CD, containers, or live monitoring) and its reliability impact.",
      checklist: [
        "One software or cloud practice the team uses",
        "Why it helps: fewer bugs, smoother updates or less downtime",
      ],
    },
    secretConfig: {
      boothReferenceFacts: [
        "C85 Diploma in Computing showcases full-stack web and mobile applications, cloud container deployment, automated CI/CD pipelines, and live health monitoring.",
        "Students learn software architecture, scalable backend engineering, and DevOps practices.",
      ],
      rubricCriteria: [
        {
          id: "c85_engineering_practice",
          label: "Identifies a concrete C85 software or cloud engineering practice",
          weight: 0.5,
          depthGuide:
            "Vague: 'they write code', or a tool name on its own. Clear: names full-stack architecture, CI/CD, containers, cloud deployment, testing or monitoring as something the team does.",
        },
        {
          id: "c85_reliability_benefit",
          label: "Explains how the practice improves reliability, scaling, or release speed",
          weight: 0.5,
          depthGuide:
            "Vague: 'it works better'. Clear: links the practice to fewer bugs, smoother updates or less downtime.",
        },
      ],
      genericExampleWarning:
        "Writing 'Computing students build apps and websites' without naming a C85 cloud or DevOps practice is only Vague.",
    },
    aiHintContext:
      "Suggest asking a C85 presenter how their team tests, deploys, or monitors their application in the cloud.",
  },

  // C36 — 3 variants (mcq + open_text + drag_match)
  {
    id: "q_c36_a",
    boothId: "booth_c36",
    variantLabel: "Variant A",
    promptTitle: "The Undecided Investigator's Compass",
    narrativeText:
      "Not sure which IT specialization fits your style yet? Speak to the advisors at the Common ICT Programme (C36) booth to verify how Year 1 works.",
    questionType: "mcq",
    maxPoints: 100,
    publicConfig: {
      question:
        "How does NYP's Common ICT Programme (C36) help incoming students before they pick a diploma?",
      options: [
        {
          id: "a",
          text: "Students explore foundational IT modules first before streaming into a specialized SIT diploma",
        },
        { id: "b", text: "Students are assigned randomly on Day 1 with no exploration" },
        { id: "c", text: "It only covers non-technical culinary modules" },
        { id: "d", text: "It skips Year 1 foundations completely" },
      ],
    },
    secretConfig: {
      correctOptionId: "a",
      explanationOnSolve:
        "Common ICT gives broad Year 1 exposure so you can discover your strengths before specializing!",
    },
    aiHintContext:
      "Guide the student to the C36 Pathway Advisory Counter to ask how Year 1 broad foundation modules stream into specialized diplomas.",
  },
  {
    id: "q_c36_b",
    boothId: "booth_c36",
    variantLabel: "Variant B",
    promptTitle: "Map Your SIT Pathway",
    narrativeText:
      "Ask a C36 Common ICT advisor how streaming works after Year 1, then write down what you learned and which SIT diploma pathway interests you most.",
    questionType: "open_text",
    maxPoints: 100,
    publicConfig: {
      promptPlaceholder:
        "Example: In C36 you explore coding, data, and security in Year 1 before choosing...",
      minChars: 15,
      maxChars: 500,
      guidanceTip:
        "Mention both how C36 exploration works and at least one specialized SIT diploma (e.g., C43, C54, C35, C85).",
      checklist: [
        "How Year 1 works, and when you choose a diploma",
        "The SIT diploma or area that interests you most",
      ],
    },
    secretConfig: {
      boothReferenceFacts: [
        "C36 Common ICT Programme gives students broad Year 1 IT foundations (programming, networking, data, UX) before streaming into specialized SIT diplomas like C43, C54, C35, or C85.",
      ],
      rubricCriteria: [
        {
          id: "c36_exploration",
          label: "Explains the Year 1 exploration & streaming structure",
          weight: 0.5,
          depthGuide:
            "Vague: 'you learn IT'. Clear: says Year 1 covers broad IT foundations before choosing a diploma.",
        },
        {
          id: "c36_pathway_choice",
          label: "Connects to a specific SIT diploma or interest area",
          weight: 0.5,
          depthGuide:
            "Vague: 'I like IT'. Clear: names a diploma or area such as AI, Cybersecurity, FinTech or Computing.",
        },
      ],
      genericExampleWarning:
        "Writing 'It helps you learn IT' without mentioning Year 1 exploration/streaming or diploma pathways is only Vague.",
    },
    aiHintContext:
      "Suggest asking the C36 advisor how Year 1 lets undecided students sample different IT tracks before picking their diploma.",
  },
  {
    id: "q_c36_c",
    boothId: "booth_c36",
    variantLabel: "Variant C",
    promptTitle: "Match the SIT Streaming Pathways",
    narrativeText:
      "After Year 1 in the Common ICT Programme (C36), students stream into specialized SIT diplomas. Match each SIT diploma on the left with its primary focus area on the right.",
    questionType: "drag_match",
    maxPoints: 100,
    publicConfig: {
      prompt: "Match each specialized SIT diploma with its main focus:",
      leftItems: [
        { id: "c43", text: "Applied AI & Analytics (C43)" },
        { id: "c54", text: "Cybersecurity & Digital Forensics (C54)" },
        { id: "c85", text: "Diploma in Computing (C85)" },
      ],
      rightItems: [
        { id: "r_c85", text: "Full-stack software engineering & cloud systems" },
        { id: "r_c43", text: "Machine learning models & predictive data analytics" },
        { id: "r_c54", text: "Threat defense, SOC monitoring & digital forensics" },
      ],
    },
    secretConfig: {
      correctPairs: {
        c43: "r_c43",
        c54: "r_c54",
        c85: "r_c85",
      },
      allowPartialCredit: false,
    },
    aiHintContext:
      "Point the visitor to the C36 Pathway Advisory board to compare how AI, Cybersecurity, and Computing each specialize after Year 1.",
  },

  // C24 — 3 variants (mcq + drag_match + open_text)
  {
    id: "q_c24_a",
    boothId: "booth_c24",
    variantLabel: "Variant A",
    promptTitle: "The 3-School Alliance Clue",
    narrativeText:
      "A cross-disciplinary blueprint was spotted near the C24 booth! Verify which NYP schools collaborate to offer the Common Business & Technology Programme.",
    questionType: "mcq",
    maxPoints: 100,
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
      "Check the C24 Common Business & Technology banner to spot all three partnering NYP schools.",
  },
  {
    id: "q_c24_b",
    boothId: "booth_c24",
    variantLabel: "Variant B",
    promptTitle: "Match the C24 Partner Schools",
    narrativeText:
      "Match each NYP school in the C24 Common Business & Technology alliance with what it brings to the programme.",
    questionType: "drag_match",
    maxPoints: 100,
    publicConfig: {
      prompt: "Match each NYP school on the left to its focus area on the right:",
      leftItems: [
        { id: "sbm", text: "School of Business Management (SBM)" },
        { id: "seg", text: "School of Engineering (SEG)" },
        { id: "sit", text: "School of Information Technology (SIT)" },
      ],
      rightItems: [
        { id: "r_sit", text: "Software, Data & Digital Systems" },
        { id: "r_sbm", text: "Commerce, Marketing & Operations" },
        { id: "r_seg", text: "Applied Engineering & Smart Systems" },
      ],
    },
    secretConfig: {
      correctPairs: {
        sbm: "r_sbm",
        seg: "r_seg",
        sit: "r_sit",
      },
      allowPartialCredit: false,
    },
    aiHintContext:
      "Match each school's name directly to its core discipline: Business -> Commerce, Engineering -> Smart Systems, IT -> Software & Data.",
  },
  {
    id: "q_c24_c",
    boothId: "booth_c24",
    variantLabel: "Variant C",
    promptTitle: "Cross-Disciplinary Career Reflection",
    narrativeText:
      "Talk to an advisor at the C24 Common Business & Technology booth about how the programme bridges three NYP schools. In your own words, explain how combining business, engineering, and IT skills helps solve a real-world problem.",
    questionType: "open_text",
    maxPoints: 100,
    publicConfig: {
      promptPlaceholder:
        "Example: C24 combines SBM, SEG, and SIT so students can explore how business strategy connects with...",
      minChars: 15,
      maxChars: 500,
      guidanceTip:
        "Mention at least two of the partner schools (Business, Engineering, IT) and give a concrete example of how they work together.",
      checklist: [
        "At least two of the three schools, and what each one adds",
        "A real problem or job where those skills work together",
      ],
    },
    secretConfig: {
      boothReferenceFacts: [
        "C24 Common Business & Technology Programme is jointly offered by NYP's School of Business Management (SBM), School of Engineering (SEG), and School of Information Technology (SIT).",
        "Students explore cross-disciplinary foundations in Year 1 before streaming into a diploma across business, engineering, or tech.",
      ],
      rubricCriteria: [
        {
          id: "c24_school_bridge",
          label: "References the multi-school C24 bridge across Business, Engineering, and IT",
          weight: 0.5,
          depthGuide:
            "Vague: 'you learn many things'. Clear: names at least two of Business (SBM), Engineering (SEG) and IT (SIT) and what they bring.",
        },
        {
          id: "c24_applied_example",
          label: "Connects cross-disciplinary skills to a real-world problem or career path",
          weight: 0.5,
          depthGuide:
            "Vague: 'it helps you get a job'. Clear: gives a real example where the skills combine, such as smart retail or a product launch.",
        },
      ],
      genericExampleWarning:
        "Writing 'It teaches business and technology' without referencing the partner schools or a concrete cross-disciplinary example is only Vague.",
    },
    aiHintContext:
      "Ask the C24 advisor how Business Management, Engineering, and IT modules fit together in Year 1 and what kinds of roles use more than one discipline.",
  },
];

export const SEED_TIERS: RewardTierDTO[] = [
  {
    id: "tier_1_gold",
    tierName: "Tier 1 (Gold Explorer)",
    description:
      "Earned 500+ points across at least 5 solved booths before cutoff with at most 3 AI-assisted questions.",
    badgeColor: "gold" as const,
    priority: 100,
    minPoints: 500,
    minCluesSolved: 5,
    maxAiAssistedClues: 3,
    isActive: true,
  },
  {
    id: "tier_2_silver_full",
    tierName: "Tier 2 (Silver — High Achiever)",
    description:
      "Earned 400+ points across at least 4 solved booths before cutoff (any AI hint count).",
    badgeColor: "silver" as const,
    priority: 90,
    minPoints: 400,
    minCluesSolved: 4,
    maxAiAssistedClues: 99,
    isActive: true,
  },
  {
    id: "tier_2_silver_standard",
    tierName: "Tier 2 (Silver)",
    description:
      "Earned 300+ points across at least 3 solved booths before cutoff with at most 3 AI-assisted questions.",
    badgeColor: "silver" as const,
    priority: 80,
    minPoints: 300,
    minCluesSolved: 3,
    maxAiAssistedClues: 3,
    isActive: true,
  },
  {
    id: "tier_3_bronze",
    tierName: "Tier 3 (Bronze Starter)",
    description:
      "Earned 150+ points across at least 2 solved booths before your personal timer ended.",
    badgeColor: "bronze" as const,
    priority: 70,
    minPoints: 150,
    minCluesSolved: 2,
    maxAiAssistedClues: 99,
    isActive: true,
  },
];

async function runSeed() {
  loadLocalEnvFile();
  const { db, tursoClient } = await import("./index");
  await tursoClient.execute("PRAGMA foreign_keys = ON");

  const now = Date.now();
  const fortyFiveMinsMs = 45 * 60 * 1000;

  await db.transaction(async (tx) => {
    // 1. Seed 6 SIT Booths
    for (const booth of SEED_BOOTHS) {
      await tx
        .insert(booths)
        .values({
          ...booth,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing({ target: booths.id });
    }

    // 2. Seed 18 Multi-Variant Questions (3 per booth, validated by Zod)
    for (const q of SEED_QUESTIONS) {
      const validation = validateQuestionConfigsByType(
        q.questionType,
        q.publicConfig,
        q.secretConfig
      );
      if (!validation.ok) {
        throw new Error(`Seed question ${q.id} failed validation: ${validation.message}`);
      }

      await tx
        .insert(questions)
        .values({
          id: q.id,
          boothId: q.boothId,
          variantLabel: q.variantLabel,
          promptTitle: q.promptTitle,
          narrativeText: q.narrativeText,
          imageUrl: null,
          questionType: q.questionType,
          maxPoints: q.maxPoints,
          publicConfigJson: JSON.stringify(validation.publicConfig),
          secretConfigJson: JSON.stringify(validation.secretConfig),
          aiHintContext: q.aiHintContext,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing({ target: questions.id });
    }

    // 3. Seed 4 v2 Reward Tiers
    for (const tier of SEED_TIERS) {
      await tx
        .insert(rewardTiers)
        .values(tier)
        .onConflictDoNothing({ target: rewardTiers.id });
    }

    // 4. Seed 2 Sessions ("SIT27A" active + "SIT27B" draft)
    const activeSessionId = "ses_demo_active";
    const draftSessionId = "ses_demo_draft";
    const returnByAt = now + 75 * 60 * 1000;
    const hardPlayCutoffAt = now + 60 * 60 * 1000;

    await tx
      .insert(sessions)
      .values({
        id: activeSessionId,
        name: "Open House 2027 — Demo Active Session",
        joinCode: "SIT27A",
        status: "active",
        returnRoomLocation: "SIT Block L, Level 3 — Auditorium L301",
        playerDurationMinutes: 45,
        walkBackBufferMinutes: 15,
        returnByAt,
        hardPlayCutoffAt,
        scoringConfigJson: JSON.stringify(DEFAULT_SCORING_CONFIG),
        endedAt: null,
        createdAt: now - 30 * 60 * 1000,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: sessions.id,
        set: {
          status: "active",
          returnByAt,
          hardPlayCutoffAt,
          scoringConfigJson: JSON.stringify(DEFAULT_SCORING_CONFIG),
          endedAt: null,
          updatedAt: now,
        },
      });

    await tx
      .insert(sessions)
      .values({
        id: draftSessionId,
        name: "Open House 2027 — Afternoon Standby",
        joinCode: "SIT27B",
        status: "draft",
        returnRoomLocation: "SIT Block L, Level 3 — Auditorium L301",
        playerDurationMinutes: 45,
        walkBackBufferMinutes: 15,
        returnByAt: null,
        hardPlayCutoffAt: null,
        scoringConfigJson: JSON.stringify(DEFAULT_SCORING_CONFIG),
        endedAt: null,
        createdAt: now - 10 * 60 * 1000,
        updatedAt: now,
      })
      .onConflictDoNothing({ target: sessions.id });

    // 5. Seed 4 Demo Players inside SIT27A
    const mockPlayers = [
      {
        id: "ply_demo_1042",
        sessionId: activeSessionId,
        playerCode: "1042",
        nickname: "Alex Tan",
        authToken: "demo-token-player-1042-gold",
        reconnectToken: null,
        runStatus: "ended" as const,
        allocatedDurationMs: fortyFiveMinsMs,
        runStartedAt: now - 32 * 60 * 1000,
        runEndsAt: now + 13 * 60 * 1000,
        pausedAt: null,
        pausedRemainingMs: null,
        totalPausedMs: 0,
        finishedAt: now - 4 * 60 * 1000,
        inWaitingRoom: true,
        seededPoints: 0,
        seededSolvedCount: 0,
        waitingRoomBonusPoints: 0,
        supersededFromPlayerId: null,
        rescueReason: null,
        redeemedAt: null,
        redeemedTierName: null,
        redeemedByNote: null,
        joinedAt: now - 38 * 60 * 1000,
        lastSeenAt: now - 60 * 1000,
      },
      {
        id: "ply_demo_2088",
        sessionId: activeSessionId,
        playerCode: "2088",
        nickname: "Priya Nair",
        authToken: "demo-token-player-2088-claimed",
        reconnectToken: null,
        runStatus: "ended" as const,
        allocatedDurationMs: fortyFiveMinsMs,
        runStartedAt: now - 35 * 60 * 1000,
        runEndsAt: now + 10 * 60 * 1000,
        pausedAt: null,
        pausedRemainingMs: null,
        totalPausedMs: 0,
        finishedAt: now - 5 * 60 * 1000,
        inWaitingRoom: true,
        seededPoints: 0,
        seededSolvedCount: 0,
        waitingRoomBonusPoints: 0,
        supersededFromPlayerId: null,
        rescueReason: null,
        redeemedAt: now - 2 * 60 * 1000,
        redeemedTierName: "Tier 2 (Silver)",
        redeemedByNote: "Booth Table A",
        joinedAt: now - 40 * 60 * 1000,
        lastSeenAt: now - 2 * 60 * 1000,
      },
      {
        id: "ply_demo_3019",
        sessionId: activeSessionId,
        playerCode: "3019",
        nickname: "Ryan Lim",
        authToken: "demo-token-player-3019-paused",
        reconnectToken: "demo-recover-ryan-3019",
        runStatus: "paused" as const,
        allocatedDurationMs: fortyFiveMinsMs,
        runStartedAt: now - 24 * 60 * 1000,
        runEndsAt: now + 21 * 60 * 1000,
        pausedAt: now - 60 * 1000,
        pausedRemainingMs: 22 * 60 * 1000,
        totalPausedMs: 0,
        finishedAt: null,
        inWaitingRoom: false,
        seededPoints: 0,
        seededSolvedCount: 0,
        waitingRoomBonusPoints: 0,
        supersededFromPlayerId: null,
        rescueReason: null,
        redeemedAt: null,
        redeemedTierName: null,
        redeemedByNote: null,
        joinedAt: now - 28 * 60 * 1000,
        lastSeenAt: now - 45 * 1000,
      },
      {
        id: "ply_demo_4055",
        sessionId: activeSessionId,
        playerCode: "4055",
        nickname: "Mei Ling",
        authToken: "demo-token-player-4055-notstarted",
        reconnectToken: null,
        runStatus: "not_started" as const,
        allocatedDurationMs: fortyFiveMinsMs,
        runStartedAt: null,
        runEndsAt: null,
        pausedAt: null,
        pausedRemainingMs: null,
        totalPausedMs: 0,
        finishedAt: null,
        inWaitingRoom: false,
        seededPoints: 0,
        seededSolvedCount: 0,
        waitingRoomBonusPoints: 0,
        supersededFromPlayerId: null,
        rescueReason: null,
        redeemedAt: null,
        redeemedTierName: null,
        redeemedByNote: null,
        joinedAt: now - 3 * 60 * 1000,
        lastSeenAt: now - 30 * 1000,
      },
    ];

    for (const p of mockPlayers) {
      await tx
        .insert(players)
        .values(p)
        .onConflictDoNothing({ target: players.id });
    }

    // 6. Deal Player Assignments using balanced round-robin + deterministic shuffle
    const boothInputs = SEED_BOOTHS.map((b) => ({
      id: b.id,
      sortOrder: b.sortOrder,
      isActive: true,
    }));
    const questionInputs = SEED_QUESTIONS.map((q) => ({
      id: q.id,
      boothId: q.boothId,
      isActive: true,
    }));

    const variantCounts = new Map<string, number>();
    const assignmentByPlayerAndBooth = new Map<
      string,
      Map<string, { assignmentId: string; questionId: string; boothId: string }>
    >();

    // Ensure Alex (#1042) gets Variant A on all booths, Priya (#2088) gets Variant B,
    // Ryan (#3019) gets open_text variants on C43 & C54 for flagged/pending demo,
    // and Mei Ling (#4055) gets balanced dealt variants.
    const dealtPlans: Array<{
      playerId: string;
      playerCode: string;
      forcedQuestions?: Record<string, string>;
    }> = [
      {
        playerId: "ply_demo_1042",
        playerCode: "1042",
        forcedQuestions: {
          booth_c43: "q_c43_a",
          booth_c54: "q_c54_a",
          booth_c35: "q_c35_a",
          booth_c85: "q_c85_a",
          booth_c36: "q_c36_a",
          booth_c24: "q_c24_a",
        },
      },
      {
        playerId: "ply_demo_2088",
        playerCode: "2088",
        forcedQuestions: {
          booth_c43: "q_c43_b",
          booth_c54: "q_c54_b",
          booth_c35: "q_c35_b",
          booth_c85: "q_c85_b",
          booth_c36: "q_c36_b",
          booth_c24: "q_c24_b",
        },
      },
      {
        playerId: "ply_demo_3019",
        playerCode: "3019",
        forcedQuestions: {
          booth_c43: "q_c43_a",
          booth_c54: "q_c54_a",
        },
      },
      {
        playerId: "ply_demo_4055",
        playerCode: "4055",
      },
    ];

    for (const plan of dealtPlans) {
      const dealt = dealBoothAssignments({
        booths: boothInputs,
        questions: questionInputs,
        existingAssignmentCountsByQuestionId: variantCounts,
        seedKey: `${activeSessionId}:${plan.playerId}`,
      });

      const playerMap = new Map<
        string,
        { assignmentId: string; questionId: string; boothId: string }
      >();

      for (const item of dealt) {
        const questionId = plan.forcedQuestions?.[item.boothId] ?? item.questionId;
        variantCounts.set(questionId, (variantCounts.get(questionId) ?? 0) + 1);
        const assignmentId = `asg_${plan.playerCode}_${item.boothId}`;

        await tx
          .insert(playerAssignments)
          .values({
            id: assignmentId,
            sessionId: activeSessionId,
            playerId: plan.playerId,
            boothId: item.boothId,
            questionId,
            displayOrder: item.displayOrder,
            isExcludedByRescue: item.isExcludedByRescue,
            createdAt: now - 25 * 60 * 1000,
          })
          .onConflictDoNothing({ target: playerAssignments.id });

        playerMap.set(item.boothId, {
          assignmentId,
          questionId,
          boothId: item.boothId,
        });
      }

      assignmentByPlayerAndBooth.set(plan.playerId, playerMap);
    }

    // 7. Seed Realistic Submissions (Explainable Feedback, Flagged & Pending Review)
    const questionById = new Map(SEED_QUESTIONS.map((q) => [q.id, q]));

    const buildAuditJson = (model: string, confidence: "high" | "medium" | "low", latencyMs: number) =>
      JSON.stringify({
        model,
        promptVersion: "v2-rubric-1",
        confidence,
        injectionSuspected: false,
        latencyMs,
      } satisfies GradingAuditDTO);

    const insertSeedSubmission = async (args: {
      id: string;
      playerId: string;
      boothId: string;
      attemptNumber: number;
      payload: Record<string, unknown>;
      gradingStatus: "graded" | "pending_review" | "overridden";
      isCorrect: boolean;
      qualityScore: number;
      pointsAwarded: number;
      hintMultiplierApplied: number;
      feedback: ExplainableFeedbackDTO;
      auditJson: string;
      flagStatus: "none" | "player_flagged" | "ai_low_confidence" | "resolved";
      playerFlagReason?: string | null;
      offsetMins: number;
    }) => {
      const asg = assignmentByPlayerAndBooth.get(args.playerId)?.get(args.boothId);
      if (!asg) {
        throw new Error(`Missing assignment for ${args.playerId} at ${args.boothId}`);
      }

      await tx
        .insert(submissions)
        .values({
          id: args.id,
          sessionId: activeSessionId,
          playerId: args.playerId,
          assignmentId: asg.assignmentId,
          boothId: args.boothId,
          questionId: asg.questionId,
          attemptNumber: args.attemptNumber,
          submittedPayloadJson: JSON.stringify(args.payload),
          gradingStatus: args.gradingStatus,
          isCorrect: args.isCorrect,
          qualityScore: args.qualityScore,
          pointsAwarded: args.pointsAwarded,
          hintMultiplierApplied: args.hintMultiplierApplied,
          explainableFeedbackJson: JSON.stringify(args.feedback),
          gradingAuditJson: args.auditJson,
          flagStatus: args.flagStatus,
          playerFlagReason: args.playerFlagReason ?? null,
          adminOverridePoints: null,
          adminOverrideNote: null,
          beforeCutoff: true,
          createdAt: now - args.offsetMins * 60 * 1000,
        })
        .onConflictDoNothing({ target: submissions.id });
    };

    // Alex Tan (#1042): 6/6 solved, 2 AI hints (booth_c54 & booth_c85) -> Gold Explorer
    await insertSeedSubmission({
      id: "sub_1042_c43",
      playerId: "ply_demo_1042",
      boothId: "booth_c43",
      attemptNumber: 1,
      payload: {
        answer:
          "At the C43 booth the students demonstrated a computer vision safety monitor that detects fallen objects in real time and alerts staff.",
      },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 0.94,
      pointsAwarded: 94,
      hintMultiplierApplied: 1.0,
      feedback: {
        summary: "In-depth response citing a concrete C43 computer vision demo and clear impact.",
        depthBand: "in_depth",
        qualityScore: 0.94,
        maxPoints: 100,
        hintMultiplier: 1.0,
        pointsAwarded: 94,
        criteriaScores: [
          {
            criterionId: "c43_specific_demo",
            label: "References a concrete C43 AI capability or demo",
            weight: 0.6,
            scoreRatio: 0.95,
            evidenceQuote: "demonstrated a computer vision safety monitor",
            reason: "Directly named the live computer vision system showcased at C43.",
          },
          {
            criterionId: "c43_real_world_impact",
            label: "Explains the real-world problem or user benefit",
            weight: 0.4,
            scoreRatio: 0.92,
            evidenceQuote: "detects fallen objects in real time and alerts staff",
            reason: "Clearly explained the real-time safety alert benefit.",
          },
        ],
        improvementTip: "Great specificity — you could also mention how training data improves accuracy.",
      },
      auditJson: buildAuditJson("gemini-4-hydrogen", "high", 840),
      flagStatus: "none",
      offsetMins: 26,
    });

    await insertSeedSubmission({
      id: "sub_1042_c54",
      playerId: "ply_demo_1042",
      boothId: "booth_c54",
      attemptNumber: 1,
      payload: {
        answer:
          "The C54 Cyber Chamber showed live packet forensics and how SOC analysts detect phishing links before users click them.",
      },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 0.9,
      pointsAwarded: 77, // round(100 * 0.9 * 0.85)
      hintMultiplierApplied: 0.85,
      feedback: {
        summary: "Strong C54 explanation with specific SOC and packet forensics details (AI hint applied: 0.85x).",
        depthBand: "in_depth",
        qualityScore: 0.9,
        maxPoints: 100,
        hintMultiplier: 0.85,
        pointsAwarded: 77,
      },
      auditJson: buildAuditJson("gemini-4-hydrogen", "high", 790),
      flagStatus: "none",
      offsetMins: 22,
    });

    await insertSeedSubmission({
      id: "sub_1042_c35",
      playerId: "ply_demo_1042",
      boothId: "booth_c35",
      attemptNumber: 1,
      payload: { optionId: "a" },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 1,
      pointsAwarded: 100,
      hintMultiplierApplied: 1.0,
      feedback: {
        summary: "Correct! C35 combines digital payments, analytics & secure financial systems.",
        qualityScore: 1,
        maxPoints: 100,
        hintMultiplier: 1.0,
        pointsAwarded: 100,
        explanationOnSolve:
          "C35 blends business acumen, financial analytics, and secure software engineering.",
      },
      auditJson: JSON.stringify({ model: "deterministic", promptVersion: "v2" }),
      flagStatus: "none",
      offsetMins: 18,
    });

    await insertSeedSubmission({
      id: "sub_1042_c85",
      playerId: "ply_demo_1042",
      boothId: "booth_c85",
      attemptNumber: 1,
      payload: { orderedIds: ["code", "ci", "deploy", "monitor"] },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 1,
      pointsAwarded: 85, // round(100 * 1.0 * 0.85)
      hintMultiplierApplied: 0.85,
      feedback: {
        summary: "Exact pipeline sequence! (AI hint applied: 0.85x).",
        qualityScore: 1,
        maxPoints: 100,
        hintMultiplier: 0.85,
        pointsAwarded: 85,
      },
      auditJson: JSON.stringify({ model: "deterministic", promptVersion: "v2" }),
      flagStatus: "none",
      offsetMins: 14,
    });

    await insertSeedSubmission({
      id: "sub_1042_c36",
      playerId: "ply_demo_1042",
      boothId: "booth_c36",
      attemptNumber: 1,
      payload: { optionId: "a" },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 1,
      pointsAwarded: 100,
      hintMultiplierApplied: 1.0,
      feedback: {
        summary: "Spot on! Common ICT lets you explore foundational IT before specializing.",
        qualityScore: 1,
        maxPoints: 100,
        hintMultiplier: 1.0,
        pointsAwarded: 100,
      },
      auditJson: JSON.stringify({ model: "deterministic", promptVersion: "v2" }),
      flagStatus: "none",
      offsetMins: 10,
    });

    await insertSeedSubmission({
      id: "sub_1042_c24",
      playerId: "ply_demo_1042",
      boothId: "booth_c24",
      attemptNumber: 1,
      payload: { optionId: "a" },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 1,
      pointsAwarded: 100,
      hintMultiplierApplied: 1.0,
      feedback: {
        summary: "Correct! SBM, SEG & SIT jointly power C24.",
        qualityScore: 1,
        maxPoints: 100,
        hintMultiplier: 1.0,
        pointsAwarded: 100,
      },
      auditJson: JSON.stringify({ model: "deterministic", promptVersion: "v2" }),
      flagStatus: "none",
      offsetMins: 6,
    });

    // Priya Nair (#2088): 5/6 solved (Variant B set), 1 AI hint (booth_c35), already redeemed
    await insertSeedSubmission({
      id: "sub_2088_c43",
      playerId: "ply_demo_2088",
      boothId: "booth_c43",
      attemptNumber: 1,
      payload: { pairs: { cv: "r_cv", analytics: "r_analytics", guardrails: "r_guardrails" } },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 1,
      pointsAwarded: 100,
      hintMultiplierApplied: 1.0,
      feedback: {
        summary: "All 3 AI pillars matched accurately!",
        qualityScore: 1,
        maxPoints: 100,
        hintMultiplier: 1.0,
        pointsAwarded: 100,
      },
      auditJson: JSON.stringify({ model: "deterministic", promptVersion: "v2" }),
      flagStatus: "none",
      offsetMins: 28,
    });

    await insertSeedSubmission({
      id: "sub_2088_c54",
      playerId: "ply_demo_2088",
      boothId: "booth_c54",
      attemptNumber: 1,
      payload: { answer: "FIREWALL" },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 1,
      pointsAwarded: 100,
      hintMultiplierApplied: 1.0,
      feedback: {
        summary: "Exact Cyber Chamber keyword match!",
        qualityScore: 1,
        maxPoints: 100,
        hintMultiplier: 1.0,
        pointsAwarded: 100,
      },
      auditJson: JSON.stringify({ model: "deterministic", promptVersion: "v2" }),
      flagStatus: "none",
      offsetMins: 24,
    });

    await insertSeedSubmission({
      id: "sub_2088_c35",
      playerId: "ply_demo_2088",
      boothId: "booth_c35",
      attemptNumber: 1,
      payload: { orderedIds: ["step_init", "step_fraud", "step_settle", "step_receipt"] },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 1,
      pointsAwarded: 85,
      hintMultiplierApplied: 0.85,
      feedback: {
        summary: "Correct payment flow sequence! (AI hint applied: 0.85x).",
        qualityScore: 1,
        maxPoints: 100,
        hintMultiplier: 0.85,
        pointsAwarded: 85,
      },
      auditJson: JSON.stringify({ model: "deterministic", promptVersion: "v2" }),
      flagStatus: "none",
      offsetMins: 19,
    });

    await insertSeedSubmission({
      id: "sub_2088_c85",
      playerId: "ply_demo_2088",
      boothId: "booth_c85",
      attemptNumber: 1,
      payload: { answer: "CLOUD27" },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 1,
      pointsAwarded: 100,
      hintMultiplierApplied: 1.0,
      feedback: {
        summary: "Correct C85 release tag!",
        qualityScore: 1,
        maxPoints: 100,
        hintMultiplier: 1.0,
        pointsAwarded: 100,
      },
      auditJson: JSON.stringify({ model: "deterministic", promptVersion: "v2" }),
      flagStatus: "none",
      offsetMins: 14,
    });

    await insertSeedSubmission({
      id: "sub_2088_c24",
      playerId: "ply_demo_2088",
      boothId: "booth_c24",
      attemptNumber: 1,
      payload: { pairs: { sbm: "r_sbm", seg: "r_seg", sit: "r_sit" } },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 1,
      pointsAwarded: 100,
      hintMultiplierApplied: 1.0,
      feedback: {
        summary: "All 3 NYP schools matched correctly!",
        qualityScore: 1,
        maxPoints: 100,
        hintMultiplier: 1.0,
        pointsAwarded: 100,
      },
      auditJson: JSON.stringify({ model: "deterministic", promptVersion: "v2" }),
      flagStatus: "none",
      offsetMins: 9,
    });

    // Ryan Lim (#3019): paused player with player_flagged + pending_review open_text submissions
    await insertSeedSubmission({
      id: "sub_3019_c43_flagged",
      playerId: "ply_demo_3019",
      boothId: "booth_c43",
      attemptNumber: 1,
      payload: {
        answer:
          "AI helps businesses and I saw the C43 booth project demo on screen.",
      },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 0.45,
      pointsAwarded: 38, // round(100 * 0.45 * 0.85)
      hintMultiplierApplied: 0.85,
      feedback: {
        summary:
          "Generic response: you mentioned seeing a screen, but didn't name what the C43 AI demo actually does.",
        depthBand: "generic",
        qualityScore: 0.45,
        maxPoints: 100,
        hintMultiplier: 0.85,
        pointsAwarded: 38,
        criteriaScores: [
          {
            criterionId: "c43_specific_demo",
            label: "References a concrete C43 AI capability or demo",
            weight: 0.6,
            scoreRatio: 0.45,
            evidenceQuote: "saw the C43 booth project demo on screen",
            reason: "Mentions visiting the booth, but does not name the AI task (e.g. vision or analytics).",
          },
          {
            criterionId: "c43_real_world_impact",
            label: "Explains the real-world problem or user benefit",
            weight: 0.4,
            scoreRatio: 0.45,
            evidenceQuote: "AI helps businesses",
            reason: "Very broad statement without describing a concrete use case.",
          },
        ],
        improvementTip: "Name what the project predicts or detects and who benefits from it.",
      },
      auditJson: buildAuditJson("gemini-4-hydrogen", "medium", 910),
      flagStatus: "player_flagged",
      playerFlagReason:
        "I talked to the C43 ambassador about their vision camera demo, please review!",
      offsetMins: 12,
    });

    await insertSeedSubmission({
      id: "sub_3019_c54_pending",
      playerId: "ply_demo_3019",
      boothId: "booth_c54",
      attemptNumber: 1,
      payload: {
        answer:
          "Got SOC demo showing how packets get checked when someone sends phishing email to school.",
      },
      gradingStatus: "pending_review",
      isCorrect: false,
      qualityScore: 0,
      pointsAwarded: 0,
      hintMultiplierApplied: 0.85,
      feedback: {
        summary:
          "Your answer is saved! AI grading timed out — staff will review it shortly.",
        qualityScore: 0,
        maxPoints: 100,
        hintMultiplier: 0.85,
        pointsAwarded: 0,
        isPendingReview: true,
      },
      auditJson: JSON.stringify({
        model: "gemini-4-hydrogen",
        promptVersion: "v2-rubric-1",
        confidence: "low",
        error: "TIMEOUT_10S",
        latencyMs: 10012,
      } satisfies GradingAuditDTO),
      flagStatus: "ai_low_confidence",
      offsetMins: 5,
    });

    // 8. Seed AI Hint Usages (referenced by real dealt question IDs)
    const resolveQuestionId = (playerId: string, boothId: string): string => {
      const asg = assignmentByPlayerAndBooth.get(playerId)?.get(boothId);
      if (!asg) throw new Error(`Missing assignment for hint seed ${playerId}/${boothId}`);
      return asg.questionId;
    };

    const hintSeeds = [
      { id: "aih_1042_c54", playerId: "ply_demo_1042", boothId: "booth_c54", messageCount: 2 },
      { id: "aih_1042_c85", playerId: "ply_demo_1042", boothId: "booth_c85", messageCount: 1 },
      { id: "aih_2088_c35", playerId: "ply_demo_2088", boothId: "booth_c35", messageCount: 1 },
      { id: "aih_3019_c43", playerId: "ply_demo_3019", boothId: "booth_c43", messageCount: 1 },
      { id: "aih_3019_c54", playerId: "ply_demo_3019", boothId: "booth_c54", messageCount: 1 },
      { id: "aih_3019_c35", playerId: "ply_demo_3019", boothId: "booth_c35", messageCount: 1 },
      { id: "aih_3019_c85", playerId: "ply_demo_3019", boothId: "booth_c85", messageCount: 1 },
    ];

    for (const h of hintSeeds) {
      await tx
        .insert(aiHintUsages)
        .values({
          id: h.id,
          sessionId: activeSessionId,
          playerId: h.playerId,
          questionId: resolveQuestionId(h.playerId, h.boothId),
          lastInteractionId: null,
          messageCount: h.messageCount,
          unlockedAt: now - 20 * 60 * 1000,
        })
        .onConflictDoNothing({ target: aiHintUsages.id });
    }

    // 9. Seed Sample AI Messages (hints + grading audit trail)
    const sampleAiMessages = [
      {
        id: "aim_demo_1",
        sessionId: activeSessionId,
        playerId: "ply_demo_1042",
        questionId: resolveQuestionId("ply_demo_1042", "booth_c54"),
        channel: "hint" as const,
        role: "user" as const,
        content: "Where is the Cyber Experience Chamber?",
        interactionId: null,
        latencyMs: null,
        createdAt: now - 23 * 60 * 1000,
      },
      {
        id: "aim_demo_2",
        sessionId: activeSessionId,
        playerId: "ply_demo_1042",
        questionId: resolveQuestionId("ply_demo_1042", "booth_c54"),
        channel: "hint" as const,
        role: "assistant" as const,
        content:
          "Look for the C54 Cybersecurity & Digital Forensics signage and ask the student presenters running the live defense demo!",
        interactionId: null,
        latencyMs: 420,
        createdAt: now - 23 * 60 * 1000 + 420,
      },
      {
        id: "aim_demo_3",
        sessionId: activeSessionId,
        playerId: "ply_demo_1042",
        questionId: resolveQuestionId("ply_demo_1042", "booth_c43"),
        channel: "grade" as const,
        role: "user" as const,
        content:
          "At the C43 booth the students demonstrated a computer vision safety monitor that detects fallen objects in real time and alerts staff.",
        interactionId: null,
        latencyMs: null,
        createdAt: now - 26 * 60 * 1000,
      },
      {
        id: "aim_demo_4",
        sessionId: activeSessionId,
        playerId: "ply_demo_1042",
        questionId: resolveQuestionId("ply_demo_1042", "booth_c43"),
        channel: "grade" as const,
        role: "assistant" as const,
        content: JSON.stringify({
          depthBand: "in_depth",
          questionTitle: questionById.get("q_c43_a")?.promptTitle,
          qualityScore: 0.94,
        }),
        interactionId: null,
        latencyMs: 840,
        createdAt: now - 26 * 60 * 1000 + 840,
      },
    ];

    for (const msg of sampleAiMessages) {
      await tx
        .insert(aiMessages)
        .values(msg)
        .onConflictDoNothing({ target: aiMessages.id });
    }

    // 10. Seed Audit Logs
    const sampleAudits = [
      {
        id: "aud_demo_redeem_2088",
        sessionId: activeSessionId,
        actorRole: "booth" as const,
        action: "PRIZE_REDEEM",
        targetId: "ply_demo_2088",
        detailsJson: JSON.stringify({
          playerCode: "2088",
          tierName: "Tier 2 (Silver)",
          note: "Booth Table A",
        }),
        createdAt: now - 2 * 60 * 1000,
      },
      {
        id: "aud_demo_pause_3019",
        sessionId: activeSessionId,
        actorRole: "admin" as const,
        action: "PLAYER_PAUSE",
        targetId: "ply_demo_3019",
        detailsJson: JSON.stringify({
          playerCode: "3019",
          pausedRemainingMs: 22 * 60 * 1000,
          reason: "Phone browser crashed at C54 booth; paused while troubleshooting",
        }),
        createdAt: now - 60 * 1000,
      },
    ];

    for (const aud of sampleAudits) {
      await tx
        .insert(auditLogs)
        .values(aud)
        .onConflictDoNothing({ target: auditLogs.id });
    }
  });

  console.log(
    "v2 Seed completed successfully (6 booths, 18 questions, 4 tiers, 2 sessions, 4 demo players)."
  );
}

const isDirectRun =
  typeof process.argv[1] === "string" &&
  path.resolve(process.argv[1]).toLowerCase() ===
    path.resolve(fileURLToPath(import.meta.url)).toLowerCase();

if (isDirectRun) {
  runSeed()
    .then(() => {
      process.exit(0);
    })
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    });
}
