import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { eq, inArray } from "drizzle-orm";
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
  jaeRange: string | null;
  courseUrl: string | null;
  title: string;
  locationHint: string;
  sortOrder: number;
}

export const SEED_BOOTHS: SeedBoothInput[] = [
  {
    id: "booth_stories_journeys",
    courseCode: "WALL",
    courseName: "Stories & Journeys Exhibit",
    jaeRange: null,
    courseUrl: null,
    title: "Stories & Journeys",
    locationHint: "Level 2 Envision Space — Stories & Journeys Corridor",
    sortOrder: 1,
  },
  {
    id: "booth_c85",
    courseCode: "C85",
    courseName: "Diploma in Computing",
    jaeRange: "6 - 26 points",
    courseUrl:
      "https://www.nyp.edu.sg/student/study/schools/information-technology/diploma-computing",
    title: "AI Companion",
    locationHint: "Level 2 Envision Space — AI Companion (Computing Booth)",
    sortOrder: 2,
  },
  {
    id: "booth_c43",
    courseCode: "C43",
    courseName: "Diploma in Applied AI & Analytics",
    jaeRange: "7 - 10 points",
    courseUrl:
      "https://www.nyp.edu.sg/student/study/schools/information-technology/diploma-applied-AI-analytics",
    title: "Builder's Journey",
    locationHint: "Level 2 Envision Space — Builder's Journey (Applied AI Booth)",
    sortOrder: 3,
  },
  {
    id: "booth_technopreneurship",
    courseCode: "STARTUP",
    courseName: "SIT Technopreneurship Showcase",
    jaeRange: null,
    courseUrl: null,
    title: "Technopreneurship Showcase",
    locationHint: "Level 2 Envision Space — Technopreneurship Booth",
    sortOrder: 4,
  },
  {
    id: "booth_future_gallery",
    courseCode: "GALLERY",
    courseName: "LT-L3 Future Gallery",
    jaeRange: null,
    courseUrl: null,
    title: "Future Gallery",
    locationHint: "Level 2 (Lecture Theatre L3) — Future Gallery",
    sortOrder: 5,
  },
  {
    id: "booth_c35",
    courseCode: "C35",
    courseName: "Diploma in Business & Financial Technology",
    jaeRange: "6 - 14 points",
    courseUrl:
      "https://www.nyp.edu.sg/student/study/schools/information-technology/diploma-business-financial-technology",
    title: "Block Quest",
    locationHint: "Level 3 Envision Space — Block Quest (Business & FinTech Booth)",
    sortOrder: 6,
  },
  {
    id: "booth_c54",
    courseCode: "C54",
    courseName: "Diploma in Cybersecurity & Digital Forensics",
    jaeRange: "3 - 11 points",
    courseUrl:
      "https://www.nyp.edu.sg/student/study/schools/information-technology/diploma-cybersecurity-digital-forensics",
    title: "Defender's Mission",
    locationHint: "Level 3 Envision Space — Defender's Mission (Cybersecurity Booth)",
    sortOrder: 7,
  },
  {
    id: "booth_citi_softdev",
    courseCode: "CITI-SW",
    courseName: "CITI Software Dev & Technopreneurship Sector",
    jaeRange: null,
    courseUrl: null,
    title: "Software & Startups (CITI)",
    locationHint: "Level 3 CITI Hub — Software Dev & Technopreneurship Zone",
    sortOrder: 8,
  },
  {
    id: "booth_citi_cyber",
    courseCode: "CITI-SEC",
    courseName: "CITI Cybersecurity Sector",
    jaeRange: null,
    courseUrl: null,
    title: "Cybersecurity Zone (CITI)",
    locationHint: "Level 3 CITI Hub — Cybersecurity Zone",
    sortOrder: 9,
  },
  {
    id: "booth_citi_fintech",
    courseCode: "CITI-FIN",
    courseName: "CITI Fintech Sector",
    jaeRange: null,
    courseUrl: null,
    title: "FinTech Zone (CITI)",
    locationHint: "Level 3 CITI Hub — FinTech Zone",
    sortOrder: 10,
  },
  {
    id: "booth_citi_ai",
    courseCode: "CITI-AI",
    courseName: "CITI Artificial Intelligence Sector",
    jaeRange: null,
    courseUrl: null,
    title: "AI Zone (CITI)",
    locationHint: "Level 3 CITI Hub — Artificial Intelligence Zone",
    sortOrder: 11,
  },
  {
    id: "booth_citi_advisor",
    courseCode: "ADVISOR",
    courseName: "SIT Course Advising & Sharing Sector",
    jaeRange: null,
    courseUrl: null,
    title: "Course Advisor & Sharing",
    locationHint: "Level 3 CITI Hub — Course Advisor & Sharing Corner",
    sortOrder: 12,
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

export const SEED_QUESTIONS: SeedQuestionInput[] = [
  // 1. Stories & Journeys (WALL) — Slides 6–19 (open_text + drag_match + drag_order + mcq)
  {
    id: "q_wall_a",
    boothId: "booth_stories_journeys",
    variantLabel: "Variant A",
    promptTitle: "A Story That Caught Your Eye",
    narrativeText:
      "Students here don't wait for graduation to launch startups, travel overseas, or win national awards! Walk along the Stories & Journeys wall, pick one real student story, startup, or tech job that caught your eye, and tell me why you liked it.",
    questionType: "open_text",
    maxPoints: 100,
    publicConfig: {
      promptPlaceholder:
        "Example: On the wall I saw a student-built heritage platform that won a national award, which stood out because...",
      minChars: 15,
      maxChars: 500,
      guidanceTip:
        "Name a real tech career, learning highlight, student startup, or graduate story from the corridor wall and share why it interested you.",
      checklist: [
        "One specific job role, startup, or student story you spotted on the wall",
        "Why it stood out or connects to what you enjoy",
      ],
    },
    secretConfig: {
      boothReferenceFacts: [
        "Stories & Journeys covers 4 parts: Navigating Uncertainties (4 industry news articles), The Future of Jobs (Embodied AI Engineer, Forward Deployed Engineer, AI Data Engineer, plus Cloud/ML/FinTech/Cyber roles), Preparing for Tomorrow (Hands-on Applied Learning from Year 1, guaranteed Industry Certifications, 6m/1y local or overseas Internships, AI-Ready Learning), and Creating Your Own Future (alumni/student success story banners).",
        "Go Beyond Limits & Go Beyond Ideas highlight University Pathway Programmes (SMU, SIT, NTU), student startups (ArchAIve heritage records platform, AMDigiparts, Virage AI anti-scam platform acquired by Cyber Leader Nexus, Tyllage), and Go Beyond Borders (credit-bearing semester overseas exchange, 3-6m overseas internships, university immersions).",
        "Key Stats Board highlights 140+ industry projects, 40+ industry partners (Google, AWS, SingHealth), 30+ global partners, 4 in 5 graduates landing a job within 6 months, 14+ student startups nurtured since 2024, and WorldSkills medals.",
      ],
      rubricCriteria: [
        {
          id: "wall_specific_detail",
          label:
            "Names a specific tech career, learning highlight, student startup, or story from the wall",
          weight: 0.5,
          depthGuide:
            "Vague: 'IT has many cool jobs' or names a term without saying what it is. Clear: names a concrete wall detail (e.g., Embodied AI Engineer, Forward Deployed Engineer, AI Data Engineer, ArchAIve heritage platform, Virage anti-scam startup, credit-bearing overseas exchange, 6m/1y internships, guaranteed industry certs, or a named student/alumni banner) and states what it is/does. Detailed: Clear plus a concrete extra detail from the wall (e.g., partner, achievement, or specific skill/path).",
        },
        {
          id: "wall_personal_link",
          label: "Explains why the detail stood out or fits their own interests",
          weight: 0.5,
          depthGuide:
            "Vague: 'it looks cool' or 'seems useful'. Clear: explains what excites them, what skill they'd like to build, or why it matters today. Detailed: Clear plus a concrete personal goal, real-world impact, or next step.",
        },
      ],
      genericExampleWarning:
        "Writing only 'Technology is important and the school has great opportunities' without citing a concrete wall detail is only Vague.",
    },
    aiHintContext:
      "Invite the visitor to check the Future of Jobs section, the student startup panels, or the student success banners near the end of the Level 2 corridor.",
  },
  {
    id: "q_wall_b",
    boothId: "booth_stories_journeys",
    variantLabel: "Variant B",
    promptTitle: "Match the Numbers on the Wall",
    narrativeText:
      "Near the end of the corridor stands a big board of real numbers from NYP's School of IT! Spot the stats board and match each number to what it stands for.",
    questionType: "drag_match",
    maxPoints: 100,
    publicConfig: {
      prompt: "Match each number on the Stories & Journeys stats board to what it represents:",
      leftItems: [
        { id: "s_40", text: "40+" },
        { id: "s_30", text: "30+" },
        { id: "s_14", text: "14+" },
      ],
      rightItems: [
        { id: "r_global", text: "Overseas partners for student exchanges and trips" },
        { id: "r_startups", text: "Student startups supported since 2024" },
        { id: "r_industry", text: "Company partners like Google, AWS and SingHealth" },
      ],
    },
    secretConfig: {
      correctPairs: {
        s_40: "r_industry",
        s_30: "r_global",
        s_14: "r_startups",
      },
      allowPartialCredit: false,
    },
    aiHintContext:
      "Walk toward the end of the Stories & Journeys corridor and scan the big stats summary board — compare the company partner count, overseas partner count, and startup count!",
  },
  {
    id: "q_wall_c",
    boothId: "booth_stories_journeys",
    variantLabel: "Variant C",
    promptTitle: "Follow the Four Wall Chapters",
    narrativeText:
      "This corridor tells a four-part story — starting with how fast tech is changing and ending with real students building their own future. Follow the big section titles from start to finish and put them in order!",
    questionType: "drag_order",
    maxPoints: 100,
    publicConfig: {
      prompt: "Put the 4 chapters of Stories & Journeys in order from first to last:",
      items: [
        { id: "p4", text: "Creating Your Own Future" },
        { id: "p3", text: "Preparing for Tomorrow" },
        { id: "p1", text: "Navigating Uncertainties" },
        { id: "p2", text: "The Future of Jobs" },
      ],
    },
    secretConfig: {
      correctOrder: ["p1", "p2", "p3", "p4"],
      allowPartialCredit: false,
    },
    aiHintContext:
      "Check the big headers along the corridor wall from entrance to exit: first it covers industry shifts, then changing jobs, then how students prepare, and finally real student achievements.",
  },
  {
    id: "q_wall_d",
    boothId: "booth_stories_journeys",
    variantLabel: "Variant D",
    promptTitle: "Real Company Projects",
    narrativeText:
      "Students here work on real challenges for real companies while still studying! Check the big stats board near the end of the Stories & Journeys wall (or ask a student guide) — how many company projects were completed in 4 years?",
    questionType: "mcq",
    maxPoints: 100,
    publicConfig: {
      question:
        "According to the stats board on the Stories & Journeys wall, how many company projects have students completed with real companies in 4 years?",
      options: [
        { id: "a", text: "140+ company projects" },
        { id: "b", text: "25+ company projects" },
        { id: "c", text: "500+ company projects" },
        { id: "d", text: "10 company projects" },
      ],
    },
    secretConfig: {
      correctOptionId: "a",
      explanationOnSolve:
        "Students in NYP's School of IT have completed over 140 real company projects in 4 years alongside more than 40 industry partners.",
    },
    aiHintContext:
      "Look at the top stat on the big numbers board at the end of the Stories & Journeys corridor wall (or ask a corridor guide!).",
  },

  // 2. AI Companion — Computing Booth — Slide 20 (open_text + drag_match + mcq + short_text)
  {
    id: "q_c85_a",
    boothId: "booth_c85",
    variantLabel: "Variant A",
    promptTitle: "Meet the Robot Dog & AI Teammates",
    narrativeText:
      "A four-legged robot dog is trotting around Level 2 — and students at this Computing booth learn to build software with AI as an everyday teammate! Watch the robot dog (or ask a helper what students build here) and share one cool thing you saw, plus why human judgement still matters alongside AI.",
    questionType: "open_text",
    maxPoints: 100,
    publicConfig: {
      promptPlaceholder:
        "Example: I watched the robot dog react to voice commands in real time, and human judgement still matters because...",
      minChars: 15,
      maxChars: 500,
      guidanceTip:
        "Mention something concrete you saw or heard at AI Companion (the robot dog, coding with AI teammates, or tracks like cloud, cyber, and smart robots) and explain what human judgement or ethics adds.",
      checklist: [
        "One specific demo, tool, or topic you saw at the Computing booth",
        "Why human judgement, ethics, or problem-solving still matters with AI",
      ],
    },
    secretConfig: {
      boothReferenceFacts: [
        "AI Companion (C85 Diploma in Computing) showcases a Unitree Embodied AI Robot Dog responding to natural language commands in real time.",
        "Three official Computing pillars: 01 AI-Native (design, code and deploy with AI as your co-worker from day one), 02 Future Tech (specialise in AI, cybersecurity, cloud computing, or embodied AI), and 03 Human Edge (judgement, ethics, and problem-solving AI cannot replace).",
        "Highlights include Oracle Academy & Google Cloud certifications, AI-assisted coding tools (Anthropic Claude, Google Gemini, AWS Kiro), collaboration with the AWS AI-Nexus lab, and Year 2 tracks across AI-Native App Dev, Cloud, Cyber/Forensics, and Embodied Systems / World Models.",
      ],
      rubricCriteria: [
        {
          id: "c85_concrete_detail",
          label: "Names a concrete demo, AI tool, or topic at the Computing booth and what it does",
          weight: 0.5,
          depthGuide:
            "Vague: 'they do computing and AI'. Clear: cites the Embodied AI Robot Dog (Unitree) responding to natural language, AI-assisted coding (Claude/Gemini/AWS Kiro / AI-Native development), or a specific Computing track (AI, cybersecurity, cloud computing, embodied AI / world models, AWS AI-Nexus lab). Detailed: Clear plus a concrete detail about how it reacts, works, or is trained.",
        },
        {
          id: "c85_human_ai_link",
          label: "Explains why human judgement, ethics, or problem-solving still matters alongside AI",
          weight: 0.5,
          depthGuide:
            "Vague: 'humans are still needed'. Clear: gives a concrete reason (e.g., catching AI mistakes, making ethical/safety calls, designing solutions for real users). Detailed: Clear plus a concrete example or consequence of skipping human oversight.",
        },
      ],
      genericExampleWarning:
        "Writing only 'AI is powerful and robots are cool' without citing a concrete booth detail and the human role is only Vague.",
    },
    aiHintContext:
      "Watch the robot dog demo or read points 01 to 03 on the 'Why Choose Us?' poster at AI Companion — or ask a booth helper how they code with AI while keeping the Human Edge.",
  },
  {
    id: "q_c85_b",
    boothId: "booth_c85",
    variantLabel: "Variant B",
    promptTitle: "Match the Three Computing Promises",
    narrativeText:
      "Look at the 'Why Choose Us?' board beside the AI Companion booth — it sums up the Computing course in three numbered points (01 to 03). Match each title to what it trains you to do!",
    questionType: "drag_match",
    maxPoints: 100,
    publicConfig: {
      prompt: "Match each numbered highlight on the Computing poster to its meaning:",
      leftItems: [
        { id: "ai_native", text: "01 AI-Native" },
        { id: "future_tech", text: "02 Future Tech" },
        { id: "human_edge", text: "03 Human Edge" },
      ],
      rightItems: [
        { id: "r_human", text: "Grow judgement, ethics and problem-solving skills AI cannot replace" },
        { id: "r_future", text: "Focus on AI, cybersecurity, cloud computing or smart robots" },
        { id: "r_native", text: "Design, code and launch software with AI as your teammate from day one" },
      ],
    },
    secretConfig: {
      correctPairs: {
        ai_native: "r_native",
        future_tech: "r_future",
        human_edge: "r_human",
      },
      allowPartialCredit: false,
    },
    aiHintContext:
      "Look for the numbered 01, 02, and 03 blocks on the 'Why Choose Us?' poster right next to the robot dog area at AI Companion.",
  },
  {
    id: "q_c85_c",
    boothId: "booth_c85",
    variantLabel: "Variant C",
    promptTitle: "Who Certifies Computing Students?",
    narrativeText:
      "Students here earn extra industry certificates on top of their diploma! Check the opening lines on the 'Why Choose Us?' poster at AI Companion (or ask a booth helper) — which two tech names certify Computing students?",
    questionType: "mcq",
    maxPoints: 100,
    publicConfig: {
      question:
        "Which two industry certificate partners are named at the top of the AI Companion (Computing) poster?",
      options: [
        { id: "a", text: "Microsoft & AWS" },
        { id: "b", text: "EC-Council & Fortinet" },
        { id: "c", text: "Oracle Academy & Google Cloud" },
        { id: "d", text: "Alibaba Cloud & Snowflake" },
      ],
    },
    secretConfig: {
      correctOptionId: "c",
      explanationOnSolve:
        "Computing students build strong software and AI foundations while earning industry certificates from Oracle Academy and Google Cloud.",
    },
    aiHintContext:
      "Read the short paragraph right at the top of the 'Why Choose Us?' poster at AI Companion, or ask a student helper which two tech academies certify Computing students.",
  },
  {
    id: "q_c85_d",
    boothId: "booth_c85",
    variantLabel: "Variant D",
    promptTitle: "Spot the Robot Dog's Brand",
    narrativeText:
      "Take a closer look at the four-legged AI robot dog at the AI Companion booth (or ask its student handler!). What is the brand name printed on this robot dog?",
    questionType: "short_text",
    maxPoints: 100,
    publicConfig: {
      inputPlaceholder: "Enter the robot dog's brand name",
      helperText: "One word printed on the robot dog (or ask the student handler!).",
    },
    secretConfig: {
      acceptedAnswers: [
        "UNITREE",
        "UNITREE 02",
        "UNITREE GO2",
        "UNITREE ROBOT",
        "UNITREE ROBOT DOG",
      ],
      matchMode: "exact_normalized",
    },
    aiHintContext:
      "Check the label printed on the side of the four-legged robot dog at AI Companion, or ask the student controlling it what brand of robot dog it is!",
  },

  // 3. Builder's Journey — Applied AI Booth — Slide 21 (open_text + mcq + drag_order + short_text)
  {
    id: "q_c43_a",
    boothId: "booth_c43",
    variantLabel: "Variant A",
    promptTitle: "Old Computer vs. Building with AI",
    narrativeText:
      "Spot the chunky old-school computer sitting next to the modern AI station at Builder's Journey! Try the station or ask a helper how AI changes coding today — then tell me one difference you noticed and one everyday problem you'd love to solve with AI.",
    questionType: "open_text",
    maxPoints: 100,
    publicConfig: {
      promptPlaceholder:
        "Example: Comparing the retro computer to the AI station, I saw how AI speeds up building apps, and I'd use image recognition to...",
      minChars: 15,
      maxChars: 500,
      guidanceTip:
        "Mention what stood out between the old-school computer setup and modern AI-assisted building (or an Applied AI skill like Computer Vision or predicting trends) and connect it to a real problem.",
      checklist: [
        "One difference or AI skill you noticed at Builder's Journey",
        "One real-world problem you would use AI to help solve",
      ],
    },
    secretConfig: {
      boothReferenceFacts: [
        "Builder's Journey (C43 Diploma in Applied AI & Analytics) contrasts traditional software development (Coding for Dummies book + vintage CRT PC) with modern AI Infusion (AI-powered coding tools).",
        "Co-developed with Microsoft and Google Cloud; students learn AI modelling, Computer Vision, and Natural Language Processing (NLP), earn AWS, Google Cloud, and Microsoft certifications, and learn tools from tech leaders like Alibaba and Snowflake.",
        "First diploma to implement the Professional Competency Model (PCM); Year 2 modules cover Data Wrangling, Predictive Analytics & Forecasting, Responsible AI for Sustainability, Applied ML/DL, Big Data Processing, and Machine Learning Operations (MLOps).",
      ],
      rubricCriteria: [
        {
          id: "c43_exhibit_contrast",
          label:
            "Describes the traditional vs. AI-assisted building contrast or a concrete Applied AI skill",
          weight: 0.5,
          depthGuide:
            "Vague: 'AI is faster than old computers'. Clear: explains how AI Infusion assists coding/prototyping vs. manual book-based traditional coding, OR cites a verified Applied AI topic (AI modelling, Computer Vision, language AI/NLP, predictive analytics, data wrangling, MLOps, chatbots with Alibaba/Snowflake). Detailed: Clear plus a specific detail on how data/models turn into working AI systems.",
        },
        {
          id: "c43_real_application",
          label: "Connects the AI skill to a concrete real-world problem or user need",
          weight: 0.5,
          depthGuide:
            "Vague: 'it helps society'. Clear: names a concrete domain/problem (e.g., healthcare triage, recycling/sustainability, smart campus tool, fraud detection, study helper) and what the AI would help do. Detailed: Clear plus a specific benefit, data input, or outcome.",
        },
      ],
      genericExampleWarning:
        "Writing only 'AI helps people build things faster' without referencing the booth exhibit or a real problem is only Vague.",
    },
    aiHintContext:
      "Compare the retro computer + thick manual book with the modern AI station right beside it at Builder's Journey, or ask a student helper what kind of AI projects (like image recognition or smart chatbots) they build.",
  },
  {
    id: "q_c43_b",
    boothId: "booth_c43",
    variantLabel: "Variant B",
    promptTitle: "Designed With Tech Giants",
    narrativeText:
      "Two famous global tech companies actually helped design this Applied AI & Analytics course! Check the top of the 'Why Choose Us?' board at Builder's Journey (or ask a student helper) to find the pair.",
    questionType: "mcq",
    maxPoints: 100,
    publicConfig: {
      question:
        "Which two global tech companies helped design the Applied AI & Analytics course featured at Builder's Journey?",
      options: [
        { id: "a", text: "Oracle Academy and Cisco" },
        { id: "b", text: "Microsoft and Google Cloud" },
        { id: "c", text: "EC-Council and Fortinet" },
        { id: "d", text: "ServiceNow and SAS" },
      ],
    },
    secretConfig: {
      correctOptionId: "b",
      explanationOnSolve:
        "The Applied AI & Analytics course is co-developed with Microsoft and Google Cloud, and students can earn AWS, Google Cloud, and Microsoft certificates.",
    },
    aiHintContext:
      "Look right below the main title on the 'Why Choose Us?' poster at Builder's Journey — or ask a helper which two cloud/AI giants co-developed the course.",
  },
  {
    id: "q_c43_c",
    boothId: "booth_c43",
    variantLabel: "Variant C",
    promptTitle: "Order the Three Builder Promises",
    narrativeText:
      "The 'Why Choose Us?' poster at Builder's Journey lists three numbered promises from 01 to 03. Glance at the board beside the booth and put the three headlines in their exact top-to-bottom order!",
    questionType: "drag_order",
    maxPoints: 100,
    publicConfig: {
      prompt: "Arrange the 3 numbered highlights on the Builder's Journey poster from 01 to 03:",
      items: [
        { id: "p3", text: "Fast-Track Your Future" },
        { id: "p1", text: "Build AI Solutions with Global Tech Giants" },
        { id: "p2", text: "Go Global, Expand Your Horizons" },
      ],
    },
    secretConfig: {
      correctOrder: ["p1", "p2", "p3"],
      allowPartialCredit: false,
    },
    aiHintContext:
      "Check the big 01, 02, and 03 numbers down the left side of the 'Why Choose Us?' poster at Builder's Journey.",
  },
  {
    id: "q_c43_d",
    boothId: "booth_c43",
    variantLabel: "Variant D",
    promptTitle: "Finish the Applied AI Motto",
    narrativeText:
      "Look at the bold motto printed at the very bottom of the 'Why Choose Us?' poster at Builder's Journey: 'Build AI. Turn data into ________.' Fill in that missing last word!",
    questionType: "short_text",
    maxPoints: 100,
    publicConfig: {
      inputPlaceholder: "Enter the missing word from the motto",
      helperText: "Check the bottom line of the Builder's Journey 'Why Choose Us?' poster!",
    },
    secretConfig: {
      acceptedAnswers: ["DECISIONS", "DECISION"],
      matchMode: "exact_normalized",
    },
    aiHintContext:
      "Scan down to the bold white tagline at the bottom of the 'Why Choose Us?' board at Builder's Journey — 'Build AI. Turn data into ___.'",
  },

  // 4. Technopreneurship Showcase (STARTUP) — Slide 22 (open_text + short_text + drag_order + mcq)
  {
    id: "q_startup_a",
    boothId: "booth_technopreneurship",
    variantLabel: "Variant A",
    promptTitle: "Outsmart the Fake Caller",
    narrativeText:
      "Imagine getting a phone call from a stranger claiming to be a government official who already knows your full name! Listen in on the live voice-scam demo here (or read the anti-scam poster) and explain how this student startup trains people to spot scam calls, plus one smart move you'd make.",
    questionType: "open_text",
    maxPoints: 100,
    publicConfig: {
      promptPlaceholder:
        "Example: The startup uses realistic fake scam calls so people can practise staying calm, and if an unknown caller claimed to be an official I would...",
      minChars: 15,
      maxChars: 500,
      guidanceTip:
        "Explain how the voice-scam demo trains people against scams and share one smart action you would take (like hanging up to call the official hotline).",
      checklist: [
        "How the student startup trains companies or the public against scams",
        "One concrete action you would take if a suspicious caller contacted you",
      ],
    },
    secretConfig: {
      boothReferenceFacts: [
        "Virage is an NYP School of IT student-founded startup (acquired by Cyber Leader Nexus while founders were still in Year 3) using lifelike voice scam simulations to train companies and the public to stay alert and scam-smart.",
        "Capabilities on the poster include Email Phishing, Voice Phishing, Data Analytics, and Awareness training (Awareness LMS).",
        "Stay SAFE From Scams poster steps: Seek clarification when contacted by unknown callers; stay Alert even if caller knows personal info like name or date of birth; Find out the truth by calling the organisation's official hotline; Escalate to the authorities / ScamShield 1799.",
      ],
      rubricCriteria: [
        {
          id: "startup_virage_how",
          label: "Explains how the student startup trains people against scams",
          weight: 0.5,
          depthGuide:
            "Vague: 'they stop scams'. Clear: explains that the startup (Virage) uses lifelike voice scam simulations (or phishing training) so companies and the public can practise spotting red flags. Detailed: Clear plus a specific detail (e.g., built by NYP IT students, acquired by Cyber Leader Nexus, or why practising realistic calls prevents panic).",
        },
        {
          id: "startup_action_step",
          label: "Gives a concrete scam-defense move aligned with the Stay SAFE poster",
          weight: 0.5,
          depthGuide:
            "Vague: 'be careful'. Clear: names a concrete step (ask for clarification, stay alert even if the caller knows your name/birthday, hang up and check via the organisation's official hotline, or report to authorities / ScamShield 1799). Detailed: Clear plus explains why that move defeats the scammer's trick.",
        },
      ],
      genericExampleWarning:
        "Writing only 'Scams are bad so we should be careful online' without referencing the demo or a concrete defense step is only Vague.",
    },
    aiHintContext:
      "Watch a quick demo or read the big anti-scam poster at the Technopreneurship booth — look at how the startup simulates scam calls and the four Stay SAFE tips below it.",
  },
  {
    id: "q_startup_b",
    boothId: "booth_technopreneurship",
    variantLabel: "Variant B",
    promptTitle: "Name the Student Anti-Scam Startup",
    narrativeText:
      "Students from NYP's School of IT built an AI voice-scam training startup so impressive that a cybersecurity company bought it while they were still in Year 3! Spot its 6-letter name on the big poster here (or ask a helper).",
    questionType: "short_text",
    maxPoints: 100,
    publicConfig: {
      inputPlaceholder: "Enter the 6-letter startup name",
      helperText:
        "Look for 'Start with Curiosity, Take Flight with Creation. JUST LIKE ______!'",
    },
    secretConfig: {
      acceptedAnswers: ["VIRAGE"],
      matchMode: "exact_normalized",
    },
    aiHintContext:
      "Read the bold headline on the voice-scam simulation poster at the Technopreneurship booth — or ask the student helper what their anti-scam startup is called.",
  },
  {
    id: "q_startup_c",
    boothId: "booth_technopreneurship",
    variantLabel: "Variant C",
    promptTitle: "Crack the Stay SAFE Steps",
    narrativeText:
      "The anti-scam poster here teaches four steps that spell S-A-F-E so you never freeze up on a suspicious call. Check the poster and put the four scam-defense moves in their exact S → A → F → E order!",
    questionType: "drag_order",
    maxPoints: 100,
    publicConfig: {
      prompt: "Put the 4 Stay SAFE scam-defense steps in order from 1st to 4th:",
      items: [
        { id: "f", text: "Check the truth by calling the organisation's official hotline" },
        { id: "s", text: "Verify and ask for clarification when an unknown caller contacts you" },
        {
          id: "e",
          text: "Report suspicious calls to the authorities or the official anti-scam hotline",
        },
        { id: "a", text: "Keep your guard up even if the caller knows your name or birthday" },
      ],
    },
    secretConfig: {
      correctOrder: ["s", "a", "f", "e"],
      allowPartialCredit: false,
    },
    aiHintContext:
      "Look at the 'Stay SAFE From Scams' section on the Technopreneurship poster and check what S, A, F, and E stand for from top to bottom.",
  },
  {
    id: "q_startup_d",
    boothId: "booth_technopreneurship",
    variantLabel: "Variant D",
    promptTitle: "The Official Anti-Scam Hotline",
    narrativeText:
      "Look at the final step ('Escalate') at the bottom of the Stay SAFE anti-scam poster at the Technopreneurship booth! Which 4-digit ScamShield hotline number is printed on the badge?",
    questionType: "mcq",
    maxPoints: 100,
    publicConfig: {
      question:
        "Which 4-digit ScamShield hotline number is shown on the Stay SAFE poster at the Technopreneurship booth?",
      options: [
        { id: "a", text: "1800" },
        { id: "b", text: "9999" },
        { id: "c", text: "1655" },
        { id: "d", text: "1799" },
      ],
    },
    secretConfig: {
      correctOptionId: "d",
      explanationOnSolve:
        "The Stay SAFE poster reminds everyone to escalate suspicious scam calls to the authorities or call the ScamShield 1799 hotline.",
    },
    aiHintContext:
      "Check the ScamShield phone icon right next to the fourth step ('Escalate') on the Stay SAFE poster at the Technopreneurship booth!",
  },

  // 5. Future Gallery — Lecture Theatre L3, Level 2 — Slides 4, 25–26 (open_text + mcq + drag_order + short_text)
  {
    id: "q_gallery_a",
    boothId: "booth_future_gallery",
    variantLabel: "Variant A",
    promptTitle: "Picture Your Future Story",
    narrativeText:
      "Step inside the Future Gallery (in Lecture Theatre L3)! Check out the 'Go Beyond' student wall or try the Digital Avatar station, then tell me one activity or overseas trip here that caught your eye and why you'd want to try it.",
    questionType: "open_text",
    maxPoints: 100,
    publicConfig: {
      promptPlaceholder:
        "Example: At the Global Opportunities stop I saw the semester-long overseas exchange in South Korea, and I'd love to try it because...",
      minChars: 15,
      maxChars: 500,
      guidanceTip:
        "Name a specific station inside the Future Gallery (Students' Experiences, Global Opportunities, Digital Avatar, Personalized Stories, or the VR School Tour) and say why it excites you.",
      checklist: [
        "One specific Future Gallery stop or overseas/student activity you spotted",
        "Why you would want to try it or how it fits your goals",
      ],
    },
    secretConfig: {
      boothReferenceFacts: [
        "Future Gallery (inside LT-L3 on Level 2) has 4 sequential stops: Students' Experiences (Go Beyond poster: local/overseas internships, exchange & university immersion, entrepreneurship, university fast-track pathways; competition wins like National AI Student Challenge 2026), Global Opportunities (exchange video, e.g., South Korea / Gachon University), Digital Avatar (virtual adviser generating a personalized Future IT Professional story card), and Personalized Stories wall.",
        "NYP's School of IT is the only IT school among all polytechnics providing a credit-bearing semester-long overseas student exchange programme.",
        "Visitors can also explore the VR School Tour featuring 3 hidden Easter eggs.",
      ],
      rubricCriteria: [
        {
          id: "gallery_stop_cited",
          label: "Names a specific Future Gallery station or Go Beyond opportunity and what it offers",
          weight: 0.5,
          depthGuide:
            "Vague: 'nice student life'. Clear: cites Digital Avatar (virtual adviser creating a Future IT Professional story card), Personalized Stories wall, Global Opportunities (exchange video / semester-long overseas exchange), Go Beyond (internships, university fast-track, startups, National AI Student Challenge wins), or VR School Tour. Detailed: Clear plus a specific detail from the wall/screen/demo.",
        },
        {
          id: "gallery_personal_vision",
          label: "Explains why the opportunity excites them or supports their future plans",
          weight: 0.5,
          depthGuide:
            "Vague: 'it looks fun'. Clear: connects the stop to exploring a course, gaining overseas/industry exposure, or growing confidence. Detailed: Clear plus a concrete study/career goal or skill they want to build.",
        },
      ],
      genericExampleWarning:
        "Writing only 'I want a good future in tech' without naming a Future Gallery station or Go Beyond experience is only Vague.",
    },
    aiHintContext:
      "Walk into the Future Gallery (inside Lecture Theatre L3) and check the Go Beyond poster, the overseas exchange video, or the Digital Avatar booth that generates your Future IT Professional card.",
  },
  {
    id: "q_gallery_b",
    boothId: "booth_future_gallery",
    variantLabel: "Variant B",
    promptTitle: "A Polytechnic-Only Overseas First",
    narrativeText:
      "Plenty of schools offer short overseas trips — but the 'Go Beyond' wall inside the Future Gallery highlights one overseas programme that ONLY NYP's School of IT offers among all polytechnic IT schools! Spot it (or ask a gallery guide).",
    questionType: "mcq",
    maxPoints: 100,
    publicConfig: {
      question:
        "Which overseas opportunity makes NYP's School of IT unique among all polytechnic IT schools?",
      options: [
        { id: "a", text: "A 2-week overseas holiday camp in Year 1" },
        { id: "b", text: "A 3-to-6-month overseas internship in Asia" },
        {
          id: "c",
          text: "A full semester overseas exchange that counts toward your diploma credits",
        },
        { id: "d", text: "A short overseas university immersion workshop" },
      ],
    },
    secretConfig: {
      correctOptionId: "c",
      explanationOnSolve:
        "NYP's School of IT is the only IT school among all polytechnics offering a credit-bearing semester-long overseas student exchange programme.",
    },
    aiHintContext:
      "Check the 'Go Beyond' / Global Opportunities display inside the Future Gallery (or ask a gallery helper): what makes their semester overseas exchange special compared to short trips?",
  },
  {
    id: "q_gallery_c",
    boothId: "booth_future_gallery",
    variantLabel: "Variant C",
    promptTitle: "Walk the Four Gallery Stops",
    narrativeText:
      "The Future Gallery is laid out as a four-stop journey — from real student stories all the way to your own personalised card glowing on the wall. Put the four stops in the exact order you walk through them!",
    questionType: "drag_order",
    maxPoints: 100,
    publicConfig: {
      prompt: "Order the 4 Future Gallery stations from Stop 1 to Stop 4:",
      items: [
        { id: "avatar", text: "Digital Avatar" },
        { id: "global", text: "Global Opportunities" },
        { id: "stories", text: "Personalized Stories" },
        { id: "experiences", text: "Students' Experiences" },
      ],
    },
    secretConfig: {
      correctOrder: ["experiences", "global", "avatar", "stories"],
      allowPartialCredit: false,
    },
    aiHintContext:
      "Follow the path inside the Future Gallery: first explore current students' experiences and global opportunities, then chat with the virtual adviser to generate your card for the final story wall.",
  },
  {
    id: "q_gallery_d",
    boothId: "booth_future_gallery",
    variantLabel: "Variant D",
    promptTitle: "Hidden Surprises in the VR Tour",
    narrativeText:
      "Ask a Future Gallery helper about the Virtual Reality (VR) School Tour station inside Lecture Theatre L3 — how many hidden Easter eggs are tucked inside the VR tour for eagle-eyed visitors to spot?",
    questionType: "short_text",
    maxPoints: 100,
    publicConfig: {
      inputPlaceholder: "Enter the number of hidden Easter eggs",
      helperText:
        "Enter a single number (ask a Future Gallery helper if you haven't tried the VR headset!).",
    },
    secretConfig: {
      acceptedAnswers: ["3", "THREE", "3 EASTER EGGS", "THREE EASTER EGGS"],
      matchMode: "exact_normalized",
    },
    aiHintContext:
      "Ask one of the student helpers inside the Future Gallery how many secret Easter eggs are hidden inside their Virtual Reality campus tour!",
  },

  // 6. Block Quest — Business & FinTech Booth — Slide 23 (mcq + short_text + open_text + drag_order)
  {
    id: "q_c35_a",
    boothId: "booth_c35",
    variantLabel: "Variant A",
    promptTitle: "Business Meets App Building",
    narrativeText:
      "Block Quest isn't just about finance — students here learn business from NYP's Business school lecturers while building real apps! Glance at the Year 2 subject board at Block Quest (or ask a helper): besides finance and blockchain, which pair of hands-on subjects do students take?",
    questionType: "mcq",
    maxPoints: 100,
    publicConfig: {
      question:
        "Besides finance and blockchain, which pair of Year 2 subjects is taught in the Business & Financial Technology course?",
      options: [
        { id: "a", text: "Offensive Security & Digital Forensics" },
        { id: "b", text: "Low-Code App Development & Technopreneurship" },
        { id: "c", text: "Smart Robot Simulation & World Models" },
        { id: "d", text: "Computer Vision & Big Data Processing" },
      ],
    },
    secretConfig: {
      correctOptionId: "b",
      explanationOnSolve:
        "Business & Financial Technology blends Business school modules with Blockchain, Low-Code App Development, and Technopreneurship.",
    },
    aiHintContext:
      "Check the Year 2 Semester 2 list on the 'What's in for me?' board at Block Quest — or ask a booth helper what app-building and startup subjects students take.",
  },
  {
    id: "q_c35_b",
    boothId: "booth_c35",
    variantLabel: "Variant B",
    promptTitle: "Crack the Mining Equation",
    narrativeText:
      "Look up at the live Block Quest game screen on Level 3! Players race to unlock the next block using the formula Hash = ____ * a + b - c. Catch the 5-letter mystery word right in front of '* a'!",
    questionType: "short_text",
    maxPoints: 100,
    publicConfig: {
      inputPlaceholder: "Enter the 5-letter word from the formula",
      helperText:
        "Check the live Block Quest display screen (or ask a booth helper!) — case-insensitive.",
    },
    secretConfig: {
      acceptedAnswers: ["NONCE", "A NONCE", "THE NONCE"],
      matchMode: "exact_normalized",
    },
    aiHintContext:
      "Look straight at the math formula on the Block Quest host screen (Hash = ___ * a + b - c) — what 5-letter word sits right before '* a'?",
  },
  {
    id: "q_c35_c",
    boothId: "booth_c35",
    variantLabel: "Variant C",
    promptTitle: "Unlock a Block, Build a Business",
    narrativeText:
      "Watch a round of the Block Quest puzzle game (or try solving a block yourself!) on Level 3. Tell me either how the puzzle checks a block before adding it — or one way this course mixes business with tech — and why that's useful in real life.",
    questionType: "open_text",
    maxPoints: 100,
    publicConfig: {
      promptPlaceholder:
        "Example: In Block Quest, players test different numbers in the puzzle until the block is verified, showing how digital finance records stay trustworthy...",
      minChars: 15,
      maxChars: 500,
      guidanceTip:
        "Describe either what you saw in the Block Quest puzzle game OR how this course combines business and finance with app-building, and why that matters.",
      checklist: [
        "One concrete detail from the Block Quest game or the Business & FinTech boards",
        "Why combining business/finance with technology is useful in real life",
      ],
    },
    secretConfig: {
      boothReferenceFacts: [
        "Block Quest (C35 Diploma in Business & Financial Technology) features a live Blockchain Mining Puzzle (Hash = Nonce * a + b - c) with a Host Display ledger and leaderboard showing how blocks are validated and appended.",
        "Delivers the 'Best of Both Worlds': business modules taught by School of Business Management (SBM) lecturers combined with IT, FinTech, Blockchain App Development, Low-Code App Development for Business, Data Analytics, Sustainable Finance, Digital Marketing, and Technopreneurship.",
        "Students earn Oracle Academy and Google Cloud certifications, join FinTech Hackathons, earn SMU module exemptions, and can take a semester-long overseas exchange.",
      ],
      rubricCriteria: [
        {
          id: "c35_concrete_detail",
          label:
            "Explains a concrete Block Quest puzzle mechanic or Business & FinTech course feature",
          weight: 0.5,
          depthGuide:
            "Vague: 'it's about money and IT'. Clear: explains how miners test numbers/nonce to hit a valid hash before adding a block, OR cites a verified feature (Business school/SBM lecturers + IT, blockchain apps, low-code dev, FinTech hackathons, Sustainable Finance, Digital Marketing, Technopreneurship, Oracle/Google Cloud certs). Detailed: Clear plus a concrete detail on how the mechanic or business-tech blend works.",
        },
        {
          id: "c35_real_world_value",
          label: "Explains why the skill or blockchain concept matters in business or finance",
          weight: 0.5,
          depthGuide:
            "Vague: 'it's good for business'. Clear: explains a real benefit (e.g., keeping payment records trustworthy so nobody can secretly edit them, building finance apps faster, turning ideas into startups, understanding both business and code). Detailed: Clear plus a concrete real-world example or use case.",
        },
      ],
      genericExampleWarning:
        "Writing only 'FinTech is important because banks use computers' without mentioning Block Quest or a booth detail is only Vague.",
    },
    aiHintContext:
      "Watch the live Block Quest leaderboard screen for 30 seconds or scan the 'Why Choose Us?' board to see how Business school classes team up with blockchain, low-code apps, and startup building.",
  },
  {
    id: "q_c35_d",
    boothId: "booth_c35",
    variantLabel: "Variant D",
    promptTitle: "Order the Three FinTech Promises",
    narrativeText:
      "Check the 'Why Choose Us?' board beside Block Quest — it lists three numbered highlights from 01 to 03. Put the three headlines in their exact top-to-bottom order on the poster!",
    questionType: "drag_order",
    maxPoints: 100,
    publicConfig: {
      prompt: "Arrange the 3 numbered highlights on the Block Quest poster from 01 to 03:",
      items: [
        { id: "p3", text: "One Diploma, Multiple Pathways" },
        { id: "p1", text: "Lead the Future of Business and Tech" },
        { id: "p2", text: "Go On Overseas Adventures" },
      ],
    },
    secretConfig: {
      correctOrder: ["p1", "p2", "p3"],
      allowPartialCredit: false,
    },
    aiHintContext:
      "Look at the big 01, 02, and 03 numbers down the left side of the 'Why Choose Us?' poster at Block Quest on Level 3.",
  },

  // 7. Defender's Mission — Cybersecurity Booth — Slides 5, 24 (open_text + drag_match + mcq + drag_order)
  {
    id: "q_c54_a",
    boothId: "booth_c54",
    variantLabel: "Variant A",
    promptTitle: "How Defenders Stop Cyber Attacks",
    narrativeText:
      "There's a 15-minute cyber escape room behind this booth — don't worry, you don't need to wait in line to solve my clue! Check the boards outside Defender's Mission (or ask a student helper how AI helps cyber defenders) and share one defense skill you spotted plus the real-life threat it stops.",
    questionType: "open_text",
    maxPoints: 100,
    publicConfig: {
      promptPlaceholder:
        "Example: On the Cybersecurity board I saw Cyber Threat Hunting with AI and Malware Analysis, which help defenders catch attacks before...",
      minChars: 15,
      maxChars: 500,
      guidanceTip:
        "Name a real cybersecurity skill, escape-room challenge (like spotting phishing or weak passwords), or AI cyber subject from the boards/helpers outside, and explain what danger it stops.",
      checklist: [
        "One specific cyber defense skill or subject you spotted at Defender's Mission",
        "What real-world cyber attack or scam it helps stop",
      ],
    },
    secretConfig: {
      boothReferenceFacts: [
        "Defender's Mission (C54 Diploma in Cybersecurity & Digital Forensics, Level 3 Envision Space) features a 15-minute Cybersecurity Escape Room covering exposed passwords, encrypted messages, phishing attempts, and creating strong passwords; finishers earn an exclusive Digital Defender reward.",
        "Highlights include industry certifications from partners like EC-Council, the CSIT-Nanyang Scholarship pathway (with graduates progressing to universities like MIT, Imperial College, Cambridge), and the Virage anti-scam spinoff.",
        "Year 2 modules include CyberOps & Intelligence with AI, Cyber Threat Hunting with AI, Malware Analysis, Cyber Forensics Technologies & Process, Cybersecurity Attack & Defence, Enterprise Networks Security, and Application Security.",
      ],
      rubricCriteria: [
        {
          id: "c54_defense_skill",
          label:
            "Names a concrete cyber defense skill, subject, or escape-room task from Defender's Mission",
          weight: 0.5,
          depthGuide:
            "Vague: 'they stop hackers'. Clear: names a verified cybersecurity topic (AI-powered cyber defense / Cyber Threat Hunting with AI / CyberOps & Intelligence with AI, Malware Analysis, Digital/Cyber Forensics, Network/App/Data Security, spotting phishing, strong passwords, decrypting/protecting messages, Virage anti-scam spinoff). Detailed: Clear plus a concrete detail about how defenders spot, investigate, or block threats.",
        },
        {
          id: "c54_threat_prevented",
          label: "Explains the real-world threat, scam, or damage prevented",
          weight: 0.5,
          depthGuide:
            "Vague: 'keeps data safe'. Clear: names a concrete threat/impact (e.g., stopping account hijacking from leaked passwords, catching phishing scams, containing malware/ransomware, tracing digital clues after a break-in). Detailed: Clear plus why fast detection or prevention protects people and companies.",
        },
      ],
      genericExampleWarning:
        "Writing only 'Cybersecurity is important to stop bad hackers' without citing a concrete booth skill or threat is only Vague.",
    },
    aiHintContext:
      "No need to queue for the escape room! Read the 'Why Choose Us?' and Year 2 subject boards right outside Defender's Mission, or ask a student helper how they use AI to hunt cyber threats.",
  },
  {
    id: "q_c54_b",
    boothId: "booth_c54",
    variantLabel: "Variant B",
    promptTitle: "Match the Cyber Booth Highlights",
    narrativeText:
      "Three special names pop up on the posters and in helper chats around Defender's Mission. Check the boards outside (or ask a cybersecurity helper) and match each name to what it actually is!",
    questionType: "drag_match",
    maxPoints: 100,
    publicConfig: {
      prompt: "Match each Defender's Mission highlight to its role:",
      leftItems: [
        { id: "ec_council", text: "EC-Council" },
        { id: "csit", text: "CSIT-Nanyang" },
        { id: "reward", text: "Digital Defender" },
      ],
      rightItems: [
        {
          id: "r_csit",
          text: "Scholarship pathway supporting top cyber students to leading universities",
        },
        {
          id: "r_reward",
          text: "Special reward won by teams who finish the 15-minute escape room",
        },
        {
          id: "r_ec_council",
          text: "Global industry partner offering cybersecurity certificates here",
        },
      ],
    },
    secretConfig: {
      correctPairs: {
        ec_council: "r_ec_council",
        csit: "r_csit",
        reward: "r_reward",
      },
      allowPartialCredit: false,
    },
    aiHintContext:
      "Scan the 'Why Choose Us?' poster outside Defender's Mission for the certificate partner and scholarship name, and ask a booth helper what reward escape-room finishers win!",
  },
  {
    id: "q_c54_c",
    boothId: "booth_c54",
    variantLabel: "Variant C",
    promptTitle: "Certificates & Scholarships",
    narrativeText:
      "Scan the 'Why Choose Us?' poster outside Defender's Mission (or ask a cybersecurity student helper) — which industry certificate partner and flagship scholarship headline this course?",
    questionType: "mcq",
    maxPoints: 100,
    publicConfig: {
      question:
        "Which industry certificate partner and scholarship are featured on the Defender's Mission (Cybersecurity) board?",
      options: [
        { id: "a", text: "EC-Council certificates & the CSIT-Nanyang Scholarship" },
        { id: "b", text: "Oracle Academy certificates & the NYP-SAS Scholarship" },
        { id: "c", text: "Snowflake certificates & the Daisy Phay Scholarship" },
        { id: "d", text: "Alibaba Cloud certificates & the SMU Merit Scholarship" },
      ],
    },
    secretConfig: {
      correctOptionId: "a",
      explanationOnSolve:
        "Cybersecurity & Digital Forensics students earn certificates with partners like EC-Council and can apply for the CSIT-Nanyang Scholarship.",
    },
    aiHintContext:
      "Check the opening lines and point 02 on the 'Why Choose Us?' poster outside Defender's Mission — or ask a student helper!",
  },
  {
    id: "q_c54_d",
    boothId: "booth_c54",
    variantLabel: "Variant D",
    promptTitle: "Order the Three Cyber Promises",
    narrativeText:
      "Look at the three numbered blocks (01, 02, and 03) on the 'Why Choose Us?' poster outside Defender's Mission. Put those three headlines in their exact top-to-bottom order!",
    questionType: "drag_order",
    maxPoints: 100,
    publicConfig: {
      prompt: "Arrange the 3 numbered highlights on the Defender's Mission poster from 01 to 03:",
      items: [
        { id: "p3", text: "Level Up with Real-World Cybersecurity Skills and Industry Certs" },
        { id: "p1", text: "Defend the Future with AI-Powered Cybersecurity" },
        { id: "p2", text: "Excel as a CSIT-Nanyang Scholar" },
      ],
    },
    secretConfig: {
      correctOrder: ["p1", "p2", "p3"],
      allowPartialCredit: false,
    },
    aiHintContext:
      "Check the big 01, 02, and 03 numbers down the left side of the 'Why Choose Us?' poster right outside the Defender's Mission escape room.",
  },

  // 8. Software & Startups (CITI-SW) — Level 3 CITI Hub — Slides 13, 17, 27 (open_text + mcq + drag_match + short_text)
  {
    id: "q_citi_sw_a",
    boothId: "booth_citi_softdev",
    variantLabel: "Variant A",
    promptTitle: "Peek at a Student App or Cloud Room",
    narrativeText:
      "Welcome to the Software & Startups zone inside the Level 3 CITI Hub! Stop by one of the live student project tables (AMDigiparts, ArchAIve, or PlusOne) — or ask a helper about the Cloud Computing room — and tell me what it does and who it helps.",
    questionType: "open_text",
    maxPoints: 100,
    publicConfig: {
      promptPlaceholder:
        "Example: I chatted with one of the student project teams and saw how their web app helps people organise records faster so...",
      minChars: 15,
      maxChars: 500,
      guidanceTip:
        "Pick one student project table in this zone (AMDigiparts, ArchAIve, or PlusOne) or the Cloud Computing room, describe what it does, and say who benefits from it.",
      checklist: [
        "Which project table or hands-on room you visited & what it does",
        "Who it helps or what everyday problem it solves",
      ],
    },
    secretConfig: {
      boothReferenceFacts: [
        "CITI Software Development & Technopreneurship Zone hosts student projects AMDigiparts, ArchAIve (award-winning student heritage records platform), and PlusOne, plus the Technopreneurship Showcase.",
        "The zone also hosts the Cloud Computing Experience Chamber, where completing the chamber awards a Certificate of Attendance useful for Early Admissions (EAE) portfolios.",
        "Because the briefing deck does not include detailed descriptions for AMDigiparts, PlusOne, or the Technopreneurship Showcase, visitors may describe live demo features they personally observed at those tables — evaluate on specificity, coherence, and booth relevance without requiring preset descriptions.",
      ],
      rubricCriteria: [
        {
          id: "citi_sw_exhibit",
          label:
            "Names a project or room in the Software & Startups zone and describes what it does",
          weight: 0.5,
          depthGuide:
            "Vague: 'they made a software app'. Clear: names AMDigiparts, ArchAIve (heritage records platform), PlusOne, the Technopreneurship Showcase, or the Cloud Computing Experience Chamber and explains concretely what it does/shows. Accept accurate live booth observations for AMDigiparts/PlusOne/Showcase without requiring preset descriptions. Detailed: Clear plus a concrete feature, workflow, or tech detail observed at the table.",
        },
        {
          id: "citi_sw_user_value",
          label: "Explains who benefits or why the solution/cloud skill is useful",
          weight: 0.5,
          depthGuide:
            "Vague: 'it helps users'. Clear: identifies a real user group or practical benefit (saving time, preserving heritage, running apps reliably on the cloud, solving a workplace pain point). Detailed: Clear plus a concrete real-world impact or why building it as a student matters.",
        },
      ],
      genericExampleWarning:
        "Writing only 'Software engineering is cool and useful' without citing a concrete exhibit and who it helps is only Vague.",
    },
    aiHintContext:
      "Ask a student presenter at AMDigiparts, ArchAIve, or PlusOne for a quick 20-second demo of what their app solves — or peek inside the Cloud Computing room!",
  },
  {
    id: "q_citi_sw_b",
    boothId: "booth_citi_softdev",
    variantLabel: "Variant B",
    promptTitle: "Spot This Zone's Hands-On Room",
    narrativeText:
      "The Level 3 CITI Hub has four hands-on Experience Chambers — and finishing one gives you a Certificate of Attendance for your poly application portfolio! Walk into the Software Dev & Technopreneurship zone (or ask a helper): which hands-on room is right here?",
    questionType: "mcq",
    maxPoints: 100,
    publicConfig: {
      question:
        "Which hands-on Experience Chamber is hosted inside the Software Development & Technopreneurship zone?",
      options: [
        { id: "a", text: "Teachable Machine" },
        { id: "b", text: "Security Operation Centre" },
        { id: "c", text: "Blockchain Mining" },
        { id: "d", text: "Cloud Computing" },
      ],
    },
    secretConfig: {
      correctOptionId: "d",
      explanationOnSolve:
        "The Cloud Computing Experience Chamber is located inside the Software Development & Technopreneurship zone of the Level 3 CITI Hub.",
    },
    aiHintContext:
      "Look at the Experience Chamber sign inside the Software Dev & Technopreneurship zone (not the AI, Cyber, or FinTech zones!), or ask a student helper standing nearby.",
  },
  {
    id: "q_citi_sw_c",
    boothId: "booth_citi_softdev",
    variantLabel: "Variant C",
    promptTitle: "Match the Student Projects to Their Zone",
    narrativeText:
      "Student projects with creative names are spread across the open CITI Innovation Hub floor — and their names don't give away which zone they belong to! Glance around the hall (or ask a helper) and match each project showcase to its zone.",
    questionType: "drag_match",
    maxPoints: 100,
    publicConfig: {
      prompt: "Match these student projects to the CITI zone where they are showcased:",
      leftItems: [
        { id: "sw_proj", text: "ArchAIve & PlusOne" },
        { id: "ai_proj", text: "Camoji & SoLeaf" },
        { id: "fin_proj", text: "Quaint Analysis" },
      ],
      rightItems: [
        { id: "r_fin", text: "FinTech Zone" },
        { id: "r_sw", text: "Software Dev & Technopreneurship Zone" },
        { id: "r_ai", text: "Artificial Intelligence Zone" },
      ],
    },
    secretConfig: {
      correctPairs: {
        sw_proj: "r_sw",
        ai_proj: "r_ai",
        fin_proj: "r_fin",
      },
      allowPartialCredit: false,
    },
    aiHintContext:
      "Take a quick look around the open Level 3 CITI Hub floor (or ask a helper near the centre giveaway counter) to see which zone each project table sits in.",
  },
  {
    id: "q_citi_sw_d",
    boothId: "booth_citi_softdev",
    variantLabel: "Variant D",
    promptTitle: "The Heritage Records Project",
    narrativeText:
      "One award-winning student project in this Software & Startups zone helps organise and preserve historical heritage records — and its clever one-word name blends 'Archive' with 'AI'! Spot the exact spelling on its project table.",
    questionType: "short_text",
    maxPoints: 100,
    publicConfig: {
      inputPlaceholder: "Enter the 1-word project name",
      helperText:
        "Check the three student project tables inside the Software Dev & Technopreneurship zone!",
    },
    secretConfig: {
      acceptedAnswers: ["ARCHAIVE"],
      matchMode: "exact_normalized",
    },
    aiHintContext:
      "Look at the three project table signs inside the Software Dev & Technopreneurship zone (next to AMDigiparts and PlusOne) for the one combining 'Archive' and 'AI'!",
  },

  // 9. Cybersecurity Zone (CITI-SEC) — Level 3 CITI Hub — Slide 27 (mcq + short_text + open_text + drag_match)
  {
    id: "q_citi_sec_a",
    boothId: "booth_citi_cyber",
    variantLabel: "Variant A",
    promptTitle: "Spot the Featured Cyber Scholarship",
    narrativeText:
      "One major national scholarship has its own dedicated showcase counter right inside the Level 3 CITI Cybersecurity Zone! Check the signs here (or ask a student helper) — which scholarship is featured?",
    questionType: "mcq",
    maxPoints: 100,
    publicConfig: {
      question:
        "Which scholarship has a dedicated showcase inside the Level 3 CITI Cybersecurity Zone?",
      options: [
        { id: "a", text: "A*STAR Science Award & Scholarship" },
        { id: "b", text: "CSIT-Nanyang Scholarship" },
        { id: "c", text: "NYP-SAS Scholarship" },
        { id: "d", text: "NUS Global Merit Scholarship" },
      ],
    },
    secretConfig: {
      correctOptionId: "b",
      explanationOnSolve:
        "The CSIT-Nanyang Scholarship has its own showcase directly inside the CITI Cybersecurity Zone alongside student cyber projects and the command chamber.",
    },
    aiHintContext:
      "Check the scholarship banners inside the CITI Cybersecurity Zone next to the student project tables, or ask a cyber helper which national scholarship is showcased there.",
  },
  {
    id: "q_citi_sec_b",
    boothId: "booth_citi_cyber",
    variantLabel: "Variant B",
    promptTitle: "Name the Cyber Command Room",
    narrativeText:
      "Step up to the hands-on Experience Chamber inside the CITI Cybersecurity Zone — it's modelled after a real-world cyber monitoring centre! Enter its full 3-word name (or 3-letter short form) from the chamber sign.",
    questionType: "short_text",
    maxPoints: 100,
    publicConfig: {
      inputPlaceholder: "Enter the 3-word room name (or 3-letter short form)",
      helperText:
        "Read the Experience Chamber sign inside the CITI Cybersecurity Zone!",
    },
    secretConfig: {
      acceptedAnswers: [
        "SOC",
        "SECURITY OPERATION CENTRE",
        "SECURITY OPERATION CENTER",
        "SECURITY OPERATIONS CENTRE",
        "SECURITY OPERATIONS CENTER",
      ],
      matchMode: "exact_normalized",
    },
    aiHintContext:
      "Look at the Experience Chamber sign inside the CITI Cybersecurity Zone — defenders watch and respond to live attacks in this 3-word centre!",
  },
  {
    id: "q_citi_sec_c",
    boothId: "booth_citi_cyber",
    variantLabel: "Variant C",
    promptTitle: "Ask a Student Cyber Presenter",
    narrativeText:
      "Say hi to a student presenter at the OT Security table, the Malware Analyser table, or the cyber command room here in CITI! Tell me what one demo shows on screen and what real-world cyber danger it helps prevent.",
    questionType: "open_text",
    maxPoints: 100,
    publicConfig: {
      promptPlaceholder:
        "Example: At Malware Analyser, the student showed how suspicious files are tested safely so companies can catch harmful software before...",
      minChars: 15,
      maxChars: 500,
      guidanceTip:
        "Pick one demo in the CITI Cybersecurity Zone (OT Security, Malware Analyser, the Security Operation Centre room, or the CSIT-Nanyang desk), describe what it shows, and say what danger it prevents.",
      checklist: [
        "Which CITI Cybersecurity demo or room you checked out & what it shows",
        "What real-world cyber attack or system danger it helps stop",
      ],
    },
    secretConfig: {
      boothReferenceFacts: [
        "CITI Cybersecurity Zone hosts the CSIT-Nanyang Scholarship showcase, student projects OT Security and Malware Analyser, and the Security Operation Centre (SOC) Experience Chamber granting a Certificate of Attendance for Early Admissions (EAE) portfolios.",
        "Because the briefing deck does not include detailed descriptions for OT Security or Malware Analyser, visitors may describe live demo features they personally observed at those tables — evaluate on specificity, coherence, and cybersecurity relevance without requiring preset descriptions.",
      ],
      rubricCriteria: [
        {
          id: "citi_sec_exhibit",
          label:
            "Names a CITI Cybersecurity demo or chamber and describes what it shows",
          weight: 0.5,
          depthGuide:
            "Vague: 'they do cybersecurity demos'. Clear: names OT Security, Malware Analyser, the Security Operation Centre (SOC) Chamber, or CSIT-Nanyang Scholarship showcase and describes concretely what it demonstrates or offers. Accept accurate live demo observations for OT Security and Malware Analyser. Detailed: Clear plus a specific technical or workflow detail observed at the table.",
        },
        {
          id: "citi_sec_impact",
          label:
            "Explains the real-world attack, machine disruption, or cyber risk it helps prevent",
          weight: 0.5,
          depthGuide:
            "Vague: 'keeps people safe'. Clear: connects it to protecting industrial/factory systems (OT), catching malicious files/ransomware, responding fast to live break-ins, or training cyber defenders. Detailed: Clear plus a concrete consequence avoided or how rapid detection helps.",
        },
      ],
      genericExampleWarning:
        "Writing only 'Cybersecurity protects computers from viruses' without naming a CITI Cyber demo is only Vague.",
    },
    aiHintContext:
      "Ask a student helper at OT Security, Malware Analyser, or the cyber command room for a quick 20-second demo — listen for what threat it catches and why that matters!",
  },
  {
    id: "q_citi_sec_d",
    boothId: "booth_citi_cyber",
    variantLabel: "Variant D",
    promptTitle: "What Lives in the Cyber Zone?",
    narrativeText:
      "Look around the CITI Cybersecurity Zone and the neighbouring centre hall! Match each attraction you can spot on this floor to what it actually is.",
    questionType: "drag_match",
    maxPoints: 100,
    publicConfig: {
      prompt: "Match each Level 3 CITI sight to its description:",
      leftItems: [
        { id: "projects", text: "OT Security & Malware Analyser" },
        { id: "chamber", text: "Security Operation Centre" },
        { id: "robot", text: "Humanoid Robot" },
      ],
      rightItems: [
        {
          id: "r_chamber",
          text: "Hands-on cyber Experience Chamber that awards a Certificate of Attendance",
        },
        {
          id: "r_robot",
          text: "Two-legged robot greeting visitors in the CITI centre giveaway area",
        },
        {
          id: "r_projects",
          text: "Live student cybersecurity project tables showcased in this zone",
        },
      ],
    },
    secretConfig: {
      correctPairs: {
        projects: "r_projects",
        chamber: "r_chamber",
        robot: "r_robot",
      },
      allowPartialCredit: false,
    },
    aiHintContext:
      "Check the project tables and Experience Chamber sign inside the CITI Cybersecurity Zone, then glance toward the centre giveaway counter!",
  },

  // 10. FinTech Zone (CITI-FIN) — Level 3 CITI Hub — Slide 27 (short_text + mcq + open_text + drag_match)
  {
    id: "q_citi_fin_a",
    boothId: "booth_citi_fintech",
    variantLabel: "Variant A",
    promptTitle: "Spot the Two-Word FinTech Project",
    narrativeText:
      "Right beside the Blockchain Mining room in CITI's FinTech Zone sits a live student project table with an intriguing two-word name! Walk over to the table (or ask a helper) and enter the project's name.",
    questionType: "short_text",
    maxPoints: 100,
    publicConfig: {
      inputPlaceholder: "Enter the 2-word FinTech project name",
      helperText: "Check the student project table sign inside CITI's FinTech Zone!",
    },
    secretConfig: {
      acceptedAnswers: ["QUAINT ANALYSIS", "QUAINT"],
      matchMode: "exact_normalized",
    },
    aiHintContext:
      "Head to the FinTech Zone inside Level 3 CITI (right beside the Blockchain Mining room) and read the two-word title on the student project table!",
  },
  {
    id: "q_citi_fin_b",
    boothId: "booth_citi_fintech",
    variantLabel: "Variant B",
    promptTitle: "What You Earn for Your Portfolio",
    narrativeText:
      "Hands-on Experience Chambers in CITI — like Blockchain Mining right here — aren't just cool demos. They give secondary school visitors something official for their polytechnic application portfolio! Ask a FinTech helper what you earn when you finish a chamber.",
    questionType: "mcq",
    maxPoints: 100,
    publicConfig: {
      question:
        "What official takeaway do visitors earn for their poly application portfolio when they complete a CITI Experience Chamber?",
      options: [
        { id: "a", text: "A Certificate of Attendance" },
        { id: "b", text: "Automatic exemption from Year 1 coding classes" },
        { id: "c", text: "A guaranteed admissions interview waiver" },
        { id: "d", text: "A digital cryptocurrency voucher" },
      ],
    },
    secretConfig: {
      correctOptionId: "a",
      explanationOnSolve:
        "Completing any CITI Experience Chamber earns a Certificate of Attendance that visitors can include in their polytechnic application portfolio.",
    },
    aiHintContext:
      "Ask a student helper at the Blockchain Mining room what certificate or document you receive for your portfolio after completing the activity.",
  },
  {
    id: "q_citi_fin_c",
    boothId: "booth_citi_fintech",
    variantLabel: "Variant C",
    promptTitle: "Money Meets Technology",
    narrativeText:
      "Chat with the Quaint Analysis presenters or peek inside the Blockchain Mining room here in CITI's FinTech Zone! Share one specific thing you saw or tried, and how it connects technology to money, data, or trust.",
    questionType: "open_text",
    maxPoints: 100,
    publicConfig: {
      promptPlaceholder:
        "Example: At Quaint Analysis, the team showed how their tool turns financial data into clear charts so people can...",
      minChars: 15,
      maxChars: 500,
      guidanceTip:
        "Mention either Quaint Analysis or the Blockchain Mining room, describe what you saw it do, and explain why it helps with money decisions, data, or trust.",
      checklist: [
        "One concrete thing you saw at Quaint Analysis or Blockchain Mining",
        "How it helps people make clearer or safer financial decisions",
      ],
    },
    secretConfig: {
      boothReferenceFacts: [
        "CITI FinTech Zone hosts student project Quaint Analysis and the Blockchain Mining Experience Chamber awarding a Certificate of Attendance for Early Admissions (EAE) portfolios.",
        "Because the briefing deck does not include detailed descriptions for Quaint Analysis, visitors may describe live demo features they personally observed at that table — evaluate on specificity, coherence, and fintech relevance without requiring preset descriptions.",
      ],
      rubricCriteria: [
        {
          id: "citi_fin_exhibit",
          label:
            "Names Quaint Analysis or Blockchain Mining and describes what it shows",
          weight: 0.5,
          depthGuide:
            "Vague: 'they do finance tech'. Clear: cites Quaint Analysis or the Blockchain Mining Experience Chamber and describes concretely what it shows or lets visitors try. Accept accurate live demo observations for Quaint Analysis. Detailed: Clear plus a specific mechanic, chart/data signal, or verification step observed.",
        },
        {
          id: "citi_fin_value",
          label:
            "Explains how the demo connects technology to finance, data insights, or trust",
          weight: 0.5,
          depthGuide:
            "Vague: 'helps with money'. Clear: gives a concrete benefit (clearer financial analysis, keeping shared transaction records tamper-free, making money trends easier to understand). Detailed: Clear plus a concrete real-world scenario or user benefit.",
        },
      ],
      genericExampleWarning:
        "Writing only 'FinTech is the future of banking' without naming Quaint Analysis or Blockchain Mining is only Vague.",
    },
    aiHintContext:
      "Ask the Quaint Analysis presenters for a quick 20-second demo or step into the Blockchain Mining room — notice what appears on screen and how it helps people with money or data.",
  },
  {
    id: "q_citi_fin_d",
    boothId: "booth_citi_fintech",
    variantLabel: "Variant D",
    promptTitle: "Match the Hands-On Rooms",
    narrativeText:
      "Standing in the CITI Innovation Hub, you're surrounded by hands-on Experience Chambers across different tech zones! Glance across the open hall (or ask a helper) and match each hands-on chamber to its home zone.",
    questionType: "drag_match",
    maxPoints: 100,
    publicConfig: {
      prompt: "Match each CITI Experience Chamber to the zone that hosts it:",
      leftItems: [
        { id: "fin_ch", text: "Blockchain Mining" },
        { id: "ai_ch", text: "Teachable Machine" },
        { id: "sw_ch", text: "Cloud Computing" },
      ],
      rightItems: [
        { id: "r_ai", text: "Artificial Intelligence Zone" },
        { id: "r_fin", text: "FinTech Zone" },
        { id: "r_sw", text: "Software Dev & Technopreneurship Zone" },
      ],
    },
    secretConfig: {
      correctPairs: {
        fin_ch: "r_fin",
        ai_ch: "r_ai",
        sw_ch: "r_sw",
      },
      allowPartialCredit: false,
    },
    aiHintContext:
      "Look at the Experience Chamber sign right here in the FinTech Zone, then glance across the CITI hall toward the AI and Software zones!",
  },

  // 11. AI Zone (CITI-AI) — Level 3 CITI Hub — Slide 27 (open_text + short_text + mcq + drag_match)
  {
    id: "q_citi_ai_a",
    boothId: "booth_citi_ai",
    variantLabel: "Variant A",
    promptTitle: "What Goes In, What Comes Out?",
    narrativeText:
      "Curious what AI looks like beyond text chatbots? Visit Camoji, SoLeaf, or the Teachable Machine room here in CITI's AI Zone — ask a student presenter what input their demo takes in (like a camera view or photo) and what smart result it gives back!",
    questionType: "open_text",
    maxPoints: 100,
    publicConfig: {
      promptPlaceholder:
        "Example: At the Teachable Machine room, we showed different hand poses to the webcam and the model learned to recognise them live...",
      minChars: 15,
      maxChars: 500,
      guidanceTip:
        "Pick Camoji, SoLeaf, or Teachable Machine, explain what goes in (webcam pose, face, leaf photo, sound, etc.), and say what smart result or benefit comes out.",
      checklist: [
        "Which AI Zone demo you visited & what input it takes in",
        "What smart prediction, reaction, or helpful result it produces",
      ],
    },
    secretConfig: {
      boothReferenceFacts: [
        "CITI Artificial Intelligence Zone hosts student projects Camoji and SoLeaf plus the Teachable Machine Experience Chamber granting a Certificate of Attendance for Early Admissions (EAE) portfolios.",
        "The CITI centre area also displays a Humanoid Robot alongside the giveaway counter.",
        "Because the briefing deck does not include detailed descriptions for Camoji or SoLeaf, visitors may describe live demo features they personally observed at those tables — evaluate on specificity, coherence, and AI relevance without requiring preset descriptions.",
      ],
      rubricCriteria: [
        {
          id: "citi_ai_demo",
          label:
            "Names Camoji, SoLeaf, or Teachable Machine and describes what input it uses",
          weight: 0.5,
          depthGuide:
            "Vague: 'they showed an AI model'. Clear: names Camoji, SoLeaf, or Teachable Machine and explains concretely what input it takes in or how visitors interact with it. Accept accurate live demo observations for Camoji and SoLeaf. Detailed: Clear plus a concrete detail on how the AI trains on, detects, or classifies that input.",
        },
        {
          id: "citi_ai_outcome",
          label: "Explains the smart output, reaction, or real-world usefulness produced",
          weight: 0.5,
          depthGuide:
            "Vague: 'it gives an answer'. Clear: explains what result, prediction, or reaction the demo produces and why it's useful or fun. Detailed: Clear plus a concrete real-world use case or observation about accuracy.",
        },
      ],
      genericExampleWarning:
        "Writing only 'AI is very smart and learns from data' without referencing Camoji, SoLeaf, or Teachable Machine is only Vague.",
    },
    aiHintContext:
      "Spend 30 seconds at Camoji, SoLeaf, or the hands-on AI room — ask the student presenter: 'What input goes into your AI, and what comes out?'",
  },
  {
    id: "q_citi_ai_b",
    boothId: "booth_citi_ai",
    variantLabel: "Variant B",
    promptTitle: "Name the Hands-On AI Room",
    narrativeText:
      "Inside CITI's Artificial Intelligence Zone, you can train a live AI model yourself inside a hands-on Experience Chamber — and earn a Certificate of Attendance too! Read the sign and enter the chamber's two-word name.",
    questionType: "short_text",
    maxPoints: 100,
    publicConfig: {
      inputPlaceholder: "Enter the 2-word Experience Chamber name",
      helperText: "Two words printed on the Experience Chamber sign in the CITI AI Zone!",
    },
    secretConfig: {
      acceptedAnswers: ["TEACHABLE MACHINE", "TEACHABLE MACHINES"],
      matchMode: "exact_normalized",
    },
    aiHintContext:
      "Walk into the Artificial Intelligence Zone in Level 3 CITI and read the big two-word name on the hands-on Experience Chamber where visitors train a model with a camera or mic!",
  },
  {
    id: "q_citi_ai_c",
    boothId: "booth_citi_ai",
    variantLabel: "Variant C",
    promptTitle: "Spot the Two AI Student Projects",
    narrativeText:
      "Two student AI projects with snappy one-word names are demoing right inside CITI's Artificial Intelligence Zone! Walk past their tables (or ask an AI helper) — which pair belongs to this zone?",
    questionType: "mcq",
    maxPoints: 100,
    publicConfig: {
      question:
        "Which pair of student projects is showcased inside the Level 3 CITI Artificial Intelligence Zone?",
      options: [
        { id: "a", text: "AMDigiparts & PlusOne" },
        { id: "b", text: "ArchAIve & Quaint Analysis" },
        { id: "c", text: "OT Security & Malware Analyser" },
        { id: "d", text: "Camoji & SoLeaf" },
      ],
    },
    secretConfig: {
      correctOptionId: "d",
      explanationOnSolve:
        "Camoji and SoLeaf are the two student projects showcased in CITI's Artificial Intelligence Zone alongside the Teachable Machine room.",
    },
    aiHintContext:
      "Check the two student project tables right beside the Experience Chamber in CITI's AI Zone — neither project title actually has the letters 'AI' in it!",
  },
  {
    id: "q_citi_ai_d",
    boothId: "booth_citi_ai",
    variantLabel: "Variant D",
    promptTitle: "Explore the AI Zone & Centre Hall",
    narrativeText:
      "There's plenty happening in and right outside CITI's AI Zone — from student tables to a robot greeter in the centre hall! Match each attraction to where you find it.",
    questionType: "drag_match",
    maxPoints: 100,
    publicConfig: {
      prompt: "Match each Level 3 CITI AI & Centre Hall sight to its description:",
      leftItems: [
        { id: "ai_tables", text: "Camoji & SoLeaf" },
        { id: "ai_room", text: "Teachable Machine" },
        { id: "hall_bot", text: "Humanoid Robot" },
      ],
      rightItems: [
        {
          id: "r_hall",
          text: "Robot attraction greeting visitors in the CITI centre giveaway area",
        },
        {
          id: "r_room",
          text: "Hands-on AI Experience Chamber where you train a live model",
        },
        {
          id: "r_tables",
          text: "Student project tables inside the CITI Artificial Intelligence Zone",
        },
      ],
    },
    secretConfig: {
      correctPairs: {
        ai_tables: "r_tables",
        ai_room: "r_room",
        hall_bot: "r_hall",
      },
      allowPartialCredit: false,
    },
    aiHintContext:
      "Check the project tables and Experience Chamber inside the CITI AI Zone, then look out toward the centre giveaway counter!",
  },

  // 12. Course Advisor & Sharing (ADVISOR) — Level 3 CITI Hub — Slide 28 (mcq + short_text + open_text + drag_match)
  {
    id: "q_citi_adv_a",
    boothId: "booth_citi_advisor",
    variantLabel: "Variant A",
    promptTitle: "Count the Course Roadmap Screens",
    narrativeText:
      "Not sure which IT diploma suits you yet? Swing by the Course Advisor & Sharing corner in CITI and count the row of Course Roadmap TV screens showing what students learn across the years!",
    questionType: "mcq",
    maxPoints: 100,
    publicConfig: {
      question:
        "How many TV screens make up the Course Roadmap display at the CITI Course Advisor & Sharing corner?",
      options: [
        { id: "a", text: "2 TVs" },
        { id: "b", text: "3 TVs" },
        { id: "c", text: "5 TVs" },
        { id: "d", text: "8 TVs" },
      ],
    },
    secretConfig: {
      correctOptionId: "c",
      explanationOnSolve:
        "The Course Advisor & Sharing corner features 5 Course Roadmap TV screens alongside Friendly Staff and NYP Insiders.",
    },
    aiHintContext:
      "Walk over to the Course Advising & Sharing corner inside Level 3 CITI and count the TV screens displaying the course roadmaps!",
  },
  {
    id: "q_citi_adv_b",
    boothId: "booth_citi_advisor",
    variantLabel: "Variant B",
    promptTitle: "Name the Student Guides",
    narrativeText:
      "Want the honest scoop on poly projects, club life, and surviving Year 1? Look for the current NYP student guides chatting with visitors alongside Friendly Staff here — what special two-word title do these student guides go by?",
    questionType: "short_text",
    maxPoints: 100,
    publicConfig: {
      inputPlaceholder: "Enter the 2-word student guide title",
      helperText:
        "Two words: NYP ________ (check the Course Sharing signs or ask one of the student guides!).",
    },
    secretConfig: {
      acceptedAnswers: ["NYP INSIDERS", "NYP INSIDER", "INSIDERS", "INSIDER"],
      matchMode: "exact_normalized",
    },
    aiHintContext:
      "Check the Course Sharing signs in CITI (or ask one of the friendly current students stationed beside the advisers what their guide group is called!).",
  },
  {
    id: "q_citi_adv_c",
    boothId: "booth_citi_advisor",
    variantLabel: "Variant C",
    promptTitle: "One Question for an Adviser or Student Guide",
    narrativeText:
      "Grab a quick 1-minute chat with a Friendly Staff adviser or an NYP Insider student guide (or read a Course Roadmap TV) here in CITI! Tell me one real question you asked — or one course tip you picked up — and how it helps you choose your next step.",
    questionType: "open_text",
    maxPoints: 100,
    publicConfig: {
      promptPlaceholder:
        "Example: I asked a student guide how the Common ICT Year 1 pathway lets you try computing before picking a course, which helped me realise...",
      minChars: 15,
      maxChars: 500,
      guidanceTip:
        "Share one concrete tip from Friendly Staff, NYP Insiders, or the Course Roadmap TVs (course differences, admissions portfolio tips, internships, or campus life) and how it helps your choice.",
      checklist: [
        "One real tip you learned from Staff, an NYP Insider, or a Course Roadmap TV",
        "How it helps you choose a course or prepare your application",
      ],
    },
    secretConfig: {
      boothReferenceFacts: [
        "CITI Course Advising & Course Sharing Sector features Friendly Staff, NYP Insiders student guides, and 5 Course Roadmap TVs.",
        "Topics covered include NYP School of IT diplomas (Applied AI & Analytics / C43, Business & Financial Technology / C35, Cybersecurity & Digital Forensics / C54, Computing / C85), Common ICT (C36) and Common Business & Tech (C24) Year 1 pathways, Early Admissions (EAE) and O-Level (JAE) entry, internships, overseas exchanges, and student life.",
      ],
      rubricCriteria: [
        {
          id: "citi_adv_insight",
          label:
            "Shares a concrete course, pathway, or student-life tip from the Course Advisor & Sharing corner",
          weight: 0.5,
          depthGuide:
            "Vague: 'the staff were friendly'. Clear: mentions a specific course (Applied AI/C43, Business & FinTech/C35, Cybersecurity/C54, Computing/C85, Common ICT/C36, Common Business & Tech/C24), admissions route (Early Admissions/EAE portfolio, JAE, Common entry), subject, internship/exchange detail, or real campus advice from NYP Insiders / Friendly Staff / Roadmap TVs. Detailed: Clear plus a specific comparison, tip, or detail they hadn't known before.",
        },
        {
          id: "citi_adv_next_step",
          label: "Explains how the tip helps their own course choice or next step",
          weight: 0.5,
          depthGuide:
            "Vague: 'it helped me a lot'. Clear: explains which course they are leaning toward, what to put in their application portfolio, or what they want to explore next. Detailed: Clear plus a personal reason linking their interests/strengths to that choice.",
        },
      ],
      genericExampleWarning:
        "Writing only 'The adviser was nice and helped me understand courses' without sharing a concrete tip or next step is only Vague.",
    },
    aiHintContext:
      "Ask an NYP Insider what surprised them most about Year 1 in the School of IT, or ask Friendly Staff which course fits your favourite school subjects best!",
  },
  {
    id: "q_citi_adv_d",
    boothId: "booth_citi_advisor",
    variantLabel: "Variant D",
    promptTitle: "Meet the Course Sharing Team",
    narrativeText:
      "Three helpful stops work side by side inside the Course Advisor & Sharing corner in CITI! Look around the corner and match each stop to how it helps visitors.",
    questionType: "drag_match",
    maxPoints: 100,
    publicConfig: {
      prompt: "Match each part of the Course Advisor & Sharing corner to what it offers:",
      leftItems: [
        { id: "staff", text: "Friendly Staff" },
        { id: "insiders", text: "NYP Insiders" },
        { id: "tvs", text: "Course Roadmap Screens" },
      ],
      rightItems: [
        {
          id: "r_insiders",
          text: "Current students sharing honest stories about campus and project life",
        },
        {
          id: "r_tvs",
          text: "Row of TV displays breaking down subjects and pathways across the years",
        },
        {
          id: "r_staff",
          text: "Lecturers and advisers helping you compare courses and admissions",
        },
      ],
    },
    secretConfig: {
      correctPairs: {
        staff: "r_staff",
        insiders: "r_insiders",
        tvs: "r_tvs",
      },
      allowPartialCredit: false,
    },
    aiHintContext:
      "Look around the Course Advisor & Sharing seating area in Level 3 CITI — spot the lecturers, the current student guides, and the row of roadmap TVs!",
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

const OBSOLETE_BOOTH_IDS = ["booth_c36", "booth_c24"];

async function runSeed() {
  loadLocalEnvFile();
  const { db, tursoClient } = await import("./index");
  await tursoClient.execute("PRAGMA foreign_keys = ON");

  const now = Date.now();
  const twentyMinsMs = 20 * 60 * 1000;

  await db.transaction(async (tx) => {
    // 0. Remove obsolete legacy booths from older local databases
    await tx.delete(booths).where(inArray(booths.id, OBSOLETE_BOOTH_IDS));

    // 1. Upsert all 12 real Open House 2027 SIT booths (all active; dealer picks 6/player)
    for (const booth of SEED_BOOTHS) {
      await tx
        .insert(booths)
        .values({
          ...booth,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: booths.id,
          set: {
            courseCode: booth.courseCode,
            courseName: booth.courseName,
            jaeRange: booth.jaeRange,
            courseUrl: booth.courseUrl,
            title: booth.title,
            locationHint: booth.locationHint,
            sortOrder: booth.sortOrder,
            isActive: true,
            updatedAt: now,
          },
        });
    }

    // 2. Upsert all 36 slide-cited question variants (3 per booth, validated by Zod)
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
        .onConflictDoUpdate({
          target: questions.id,
          set: {
            boothId: q.boothId,
            variantLabel: q.variantLabel,
            promptTitle: q.promptTitle,
            narrativeText: q.narrativeText,
            questionType: q.questionType,
            maxPoints: q.maxPoints,
            publicConfigJson: JSON.stringify(validation.publicConfig),
            secretConfigJson: JSON.stringify(validation.secretConfig),
            aiHintContext: q.aiHintContext,
            isActive: true,
            updatedAt: now,
          },
        });
    }

    // 3. Seed 4 v2 Reward Tiers
    for (const tier of SEED_TIERS) {
      await tx
        .insert(rewardTiers)
        .values(tier)
        .onConflictDoNothing({ target: rewardTiers.id });
    }

    // 4. Seed 2 Sessions ("SIT27A" active + "SIT27B" draft) with 20-minute timer default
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
        playerDurationMinutes: 20,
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
          playerDurationMinutes: 20,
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
        playerDurationMinutes: 20,
        walkBackBufferMinutes: 15,
        returnByAt: null,
        hardPlayCutoffAt: null,
        scoringConfigJson: JSON.stringify(DEFAULT_SCORING_CONFIG),
        endedAt: null,
        createdAt: now - 10 * 60 * 1000,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: sessions.id,
        set: {
          playerDurationMinutes: 20,
          updatedAt: now,
        },
      });

    // 5. Seed 4 Demo Players inside SIT27A (20-minute personal timer)
    const mockPlayers = [
      {
        id: "ply_demo_1042",
        sessionId: activeSessionId,
        playerCode: "1042",
        nickname: "Alex Tan",
        authToken: "demo-token-player-1042-gold",
        reconnectToken: null,
        runStatus: "ended" as const,
        allocatedDurationMs: twentyMinsMs,
        runStartedAt: now - 16 * 60 * 1000,
        runEndsAt: now + 4 * 60 * 1000,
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
        joinedAt: now - 20 * 60 * 1000,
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
        allocatedDurationMs: twentyMinsMs,
        runStartedAt: now - 18 * 60 * 1000,
        runEndsAt: now + 2 * 60 * 1000,
        pausedAt: null,
        pausedRemainingMs: null,
        totalPausedMs: 0,
        finishedAt: now - 3 * 60 * 1000,
        inWaitingRoom: true,
        seededPoints: 0,
        seededSolvedCount: 0,
        waitingRoomBonusPoints: 0,
        supersededFromPlayerId: null,
        rescueReason: null,
        redeemedAt: now - 2 * 60 * 1000,
        redeemedTierName: "Tier 2 (Silver)",
        redeemedByNote: "Booth Table A",
        joinedAt: now - 22 * 60 * 1000,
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
        allocatedDurationMs: twentyMinsMs,
        runStartedAt: now - 12 * 60 * 1000,
        runEndsAt: now + 8 * 60 * 1000,
        pausedAt: now - 60 * 1000,
        pausedRemainingMs: 9 * 60 * 1000,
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
        joinedAt: now - 15 * 60 * 1000,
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
        allocatedDurationMs: twentyMinsMs,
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
        .onConflictDoUpdate({
          target: players.id,
          set: {
            allocatedDurationMs: p.allocatedDurationMs,
            runStartedAt: p.runStartedAt,
            runEndsAt: p.runEndsAt,
            pausedAt: p.pausedAt,
            pausedRemainingMs: p.pausedRemainingMs,
            finishedAt: p.finishedAt,
            lastSeenAt: p.lastSeenAt,
          },
        });
    }

    // 6. Deal Player Assignments across 6 unique domain/animal slots
    const boothInputs = SEED_BOOTHS.map((b) => ({
      id: b.id,
      courseCode: b.courseCode,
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

    const coreSixOrder = [
      "booth_c43",
      "booth_c54",
      "booth_c35",
      "booth_c85",
      "booth_stories_journeys",
      "booth_future_gallery",
    ] as const;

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
          booth_stories_journeys: "q_wall_a",
          booth_future_gallery: "q_gallery_a",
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
          booth_stories_journeys: "q_wall_b",
          booth_future_gallery: "q_gallery_b",
        },
      },
      {
        playerId: "ply_demo_3019",
        playerCode: "3019",
        forcedQuestions: {
          booth_c43: "q_c43_a",
          booth_c54: "q_c54_a",
          booth_c35: "q_c35_c",
          booth_c85: "q_c85_c",
          booth_stories_journeys: "q_wall_c",
          booth_future_gallery: "q_gallery_c",
        },
      },
      {
        playerId: "ply_demo_4055",
        playerCode: "4055",
      },
    ];

    for (const plan of dealtPlans) {
      const playerMap = new Map<
        string,
        { assignmentId: string; questionId: string; boothId: string }
      >();

      if (plan.forcedQuestions) {
        for (let idx = 0; idx < coreSixOrder.length; idx += 1) {
          const boothId = coreSixOrder[idx];
          const questionId = plan.forcedQuestions[boothId];
          variantCounts.set(questionId, (variantCounts.get(questionId) ?? 0) + 1);
          const assignmentId = `asg_${plan.playerCode}_${boothId}`;

          await tx
            .insert(playerAssignments)
            .values({
              id: assignmentId,
              sessionId: activeSessionId,
              playerId: plan.playerId,
              boothId,
              questionId,
              displayOrder: idx + 1,
              isExcludedByRescue: false,
              createdAt: now - 16 * 60 * 1000,
            })
            .onConflictDoUpdate({
              target: playerAssignments.id,
              set: {
                questionId,
                displayOrder: idx + 1,
                isExcludedByRescue: false,
              },
            });

          playerMap.set(boothId, {
            assignmentId,
            questionId,
            boothId,
          });
        }
      } else {
        const existingForPlayer = await tx
          .select({
            id: playerAssignments.id,
            boothId: playerAssignments.boothId,
            questionId: playerAssignments.questionId,
          })
          .from(playerAssignments)
          .where(eq(playerAssignments.playerId, plan.playerId));

        if (existingForPlayer.length === 6) {
          for (const row of existingForPlayer) {
            variantCounts.set(row.questionId, (variantCounts.get(row.questionId) ?? 0) + 1);
            playerMap.set(row.boothId, {
              assignmentId: row.id,
              questionId: row.questionId,
              boothId: row.boothId,
            });
          }
        } else {
          await tx
            .delete(playerAssignments)
            .where(eq(playerAssignments.playerId, plan.playerId));

          const dealt = dealBoothAssignments({
            booths: boothInputs,
            questions: questionInputs,
            existingAssignmentCountsByQuestionId: variantCounts,
            seedKey: `${activeSessionId}:${plan.playerId}`,
          });

          for (const item of dealt) {
            variantCounts.set(item.questionId, (variantCounts.get(item.questionId) ?? 0) + 1);
            const assignmentId = `asg_${plan.playerCode}_${item.boothId}`;

            await tx
              .insert(playerAssignments)
              .values({
                id: assignmentId,
                sessionId: activeSessionId,
                playerId: plan.playerId,
                boothId: item.boothId,
                questionId: item.questionId,
                displayOrder: item.displayOrder,
                isExcludedByRescue: item.isExcludedByRescue,
                createdAt: now - 3 * 60 * 1000,
              })
              .onConflictDoNothing({ target: playerAssignments.id });

            playerMap.set(item.boothId, {
              assignmentId,
              questionId: item.questionId,
              boothId: item.boothId,
            });
          }
        }
      }

      assignmentByPlayerAndBooth.set(plan.playerId, playerMap);
    }

    // 7. Seed Realistic Submissions (Explainable Feedback, Flagged & Pending Review)
    const questionById = new Map(SEED_QUESTIONS.map((q) => [q.id, q]));

    const buildAuditJson = (
      model: string,
      confidence: "high" | "medium" | "low",
      latencyMs: number
    ) =>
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
      playerFlagReason?: string;
      offsetMins: number;
    }) => {
      const asg = assignmentByPlayerAndBooth.get(args.playerId)?.get(args.boothId);
      if (!asg) return;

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
        .onConflictDoUpdate({
          target: submissions.id,
          set: {
            assignmentId: asg.assignmentId,
            boothId: args.boothId,
            questionId: asg.questionId,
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
            createdAt: now - args.offsetMins * 60 * 1000,
          },
        });
    };

    // Alex Tan (#1042): 6/6 solved in 12m/20m, 2 AI hints (C54 & C85) -> 556 + 100 + 40 = 696 pts (Gold Explorer)
    await insertSeedSubmission({
      id: "sub_1042_c43",
      playerId: "ply_demo_1042",
      boothId: "booth_c43",
      attemptNumber: 1,
      payload: {
        answer:
          "At Builder's Journey I saw how AI Infusion tools speed up coding compared to traditional manual coding, helping C43 students turn data into decisions.",
      },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 0.94,
      pointsAwarded: 94,
      hintMultiplierApplied: 1.0,
      feedback: {
        summary: "In-depth response contrasting traditional coding with AI Infusion at Builder's Journey.",
        depthBand: "in_depth",
        qualityScore: 0.94,
        maxPoints: 100,
        hintMultiplier: 1.0,
        pointsAwarded: 94,
        criteriaScores: [
          {
            criterionId: "c43_exhibit_contrast",
            label:
              "Describes the traditional vs. AI-infused building contrast or a concrete C43 AI/data capability",
            weight: 0.5,
            scoreRatio: 0.95,
            evidenceQuote: "AI Infusion tools speed up coding compared to traditional manual coding",
            reason: "Directly referenced the core Builder's Journey contrast.",
          },
          {
            criterionId: "c43_real_application",
            label: "Connects the C43 skill to a concrete real-world problem, user, or decision",
            weight: 0.5,
            scoreRatio: 0.92,
            evidenceQuote: "turn data into decisions",
            reason: "Connected C43 AI skills to real decision-making.",
          },
        ],
        improvementTip: "Great clarity — you could also mention Computer Vision, NLP, or MLOps.",
      },
      auditJson: buildAuditJson("gemini-4-hydrogen", "high", 840),
      flagStatus: "none",
      offsetMins: 14,
    });

    await insertSeedSubmission({
      id: "sub_1042_c54",
      playerId: "ply_demo_1042",
      boothId: "booth_c54",
      attemptNumber: 1,
      payload: {
        answer:
          "Defender's Mission highlighted spotting phishing attempts and creating strong passwords so attackers cannot break into user accounts.",
      },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 0.9,
      pointsAwarded: 77, // round(100 * 0.9 * 0.85)
      hintMultiplierApplied: 0.85,
      feedback: {
        summary: "Strong C54 explanation with concrete Defender's Mission skills (AI hint applied: 0.85x).",
        depthBand: "in_depth",
        qualityScore: 0.9,
        maxPoints: 100,
        hintMultiplier: 0.85,
        pointsAwarded: 77,
      },
      auditJson: buildAuditJson("gemini-4-hydrogen", "high", 790),
      flagStatus: "none",
      offsetMins: 12,
    });

    await insertSeedSubmission({
      id: "sub_1042_c35",
      playerId: "ply_demo_1042",
      boothId: "booth_c35",
      attemptNumber: 1,
      payload: { optionId: "b" },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 1,
      pointsAwarded: 100,
      hintMultiplierApplied: 1.0,
      feedback: {
        summary:
          "Correct! Low-Code App Development & Technopreneurship are part of C35 Year 2.",
        qualityScore: 1,
        maxPoints: 100,
        hintMultiplier: 1.0,
        pointsAwarded: 100,
        explanationOnSolve:
          "C35 combines SBM-taught business and finance with Blockchain, Low-Code App Development for Business, and Technopreneurship.",
      },
      auditJson: JSON.stringify({ model: "deterministic", promptVersion: "v2" }),
      flagStatus: "none",
      offsetMins: 10,
    });

    await insertSeedSubmission({
      id: "sub_1042_c85",
      playerId: "ply_demo_1042",
      boothId: "booth_c85",
      attemptNumber: 1,
      payload: {
        answer:
          "At AI Companion the Unitree robot dog responded to natural language commands, showing how C85 combines AI-Native coding with human judgement.",
      },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 1,
      pointsAwarded: 85, // round(100 * 1.0 * 0.85)
      hintMultiplierApplied: 0.85,
      feedback: {
        summary: "In-depth AI Companion takeaway citing the robot dog and C85 pillars! (AI hint applied: 0.85x).",
        depthBand: "in_depth",
        qualityScore: 1,
        maxPoints: 100,
        hintMultiplier: 0.85,
        pointsAwarded: 85,
      },
      auditJson: buildAuditJson("gemini-4-hydrogen", "high", 760),
      flagStatus: "none",
      offsetMins: 8,
    });

    await insertSeedSubmission({
      id: "sub_1042_wall",
      playerId: "ply_demo_1042",
      boothId: "booth_stories_journeys",
      attemptNumber: 1,
      payload: {
        answer:
          "On the Future of Jobs wall I saw Embodied AI Engineer, which interested me because it combines robotics simulation with real-world AI deployment.",
      },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 1,
      pointsAwarded: 100,
      hintMultiplierApplied: 1.0,
      feedback: {
        summary: "Clear reflection citing Embodied AI Engineer from the Stories & Journeys corridor.",
        depthBand: "in_depth",
        qualityScore: 1,
        maxPoints: 100,
        hintMultiplier: 1.0,
        pointsAwarded: 100,
      },
      auditJson: buildAuditJson("gemini-4-hydrogen", "high", 740),
      flagStatus: "none",
      offsetMins: 6,
    });

    await insertSeedSubmission({
      id: "sub_1042_gallery",
      playerId: "ply_demo_1042",
      boothId: "booth_future_gallery",
      attemptNumber: 1,
      payload: {
        answer:
          "I liked the Digital Avatar and Global Opportunities stops because SIT offers a credit-bearing semester overseas exchange.",
      },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 1,
      pointsAwarded: 100,
      hintMultiplierApplied: 1.0,
      feedback: {
        summary: "Spot on! Great connection to the Future Gallery stops and overseas exchange.",
        depthBand: "in_depth",
        qualityScore: 1,
        maxPoints: 100,
        hintMultiplier: 1.0,
        pointsAwarded: 100,
      },
      auditJson: buildAuditJson("gemini-4-hydrogen", "high", 710),
      flagStatus: "none",
      offsetMins: 4,
    });

    // Priya Nair (#2088): 5/6 solved (Variant B set), 1 AI hint (booth_c35), already redeemed
    await insertSeedSubmission({
      id: "sub_2088_c43",
      playerId: "ply_demo_2088",
      boothId: "booth_c43",
      attemptNumber: 1,
      payload: { optionId: "b" },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 1,
      pointsAwarded: 100,
      hintMultiplierApplied: 1.0,
      feedback: {
        summary: "Correct! Microsoft and Google Cloud co-developed C43.",
        qualityScore: 1,
        maxPoints: 100,
        hintMultiplier: 1.0,
        pointsAwarded: 100,
      },
      auditJson: JSON.stringify({ model: "deterministic", promptVersion: "v2" }),
      flagStatus: "none",
      offsetMins: 15,
    });

    await insertSeedSubmission({
      id: "sub_2088_c54",
      playerId: "ply_demo_2088",
      boothId: "booth_c54",
      attemptNumber: 1,
      payload: {
        pairs: {
          ec_council: "r_ec_council",
          csit: "r_csit",
          reward: "r_reward",
        },
      },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 1,
      pointsAwarded: 100,
      hintMultiplierApplied: 1.0,
      feedback: {
        summary: "All 3 Defender's Mission highlights matched correctly!",
        qualityScore: 1,
        maxPoints: 100,
        hintMultiplier: 1.0,
        pointsAwarded: 100,
      },
      auditJson: JSON.stringify({ model: "deterministic", promptVersion: "v2" }),
      flagStatus: "none",
      offsetMins: 12,
    });

    await insertSeedSubmission({
      id: "sub_2088_c35",
      playerId: "ply_demo_2088",
      boothId: "booth_c35",
      attemptNumber: 1,
      payload: { answer: "NONCE" },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 1,
      pointsAwarded: 85,
      hintMultiplierApplied: 0.85,
      feedback: {
        summary: "Exact Block Quest puzzle term! (AI hint applied: 0.85x).",
        qualityScore: 1,
        maxPoints: 100,
        hintMultiplier: 0.85,
        pointsAwarded: 85,
      },
      auditJson: JSON.stringify({ model: "deterministic", promptVersion: "v2" }),
      flagStatus: "none",
      offsetMins: 10,
    });

    await insertSeedSubmission({
      id: "sub_2088_c85",
      playerId: "ply_demo_2088",
      boothId: "booth_c85",
      attemptNumber: 1,
      payload: {
        pairs: {
          ai_native: "r_native",
          future_tech: "r_future",
          human_edge: "r_human",
        },
      },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 1,
      pointsAwarded: 100,
      hintMultiplierApplied: 1.0,
      feedback: {
        summary: "All 3 C85 Computing pillars matched correctly!",
        qualityScore: 1,
        maxPoints: 100,
        hintMultiplier: 1.0,
        pointsAwarded: 100,
      },
      auditJson: JSON.stringify({ model: "deterministic", promptVersion: "v2" }),
      flagStatus: "none",
      offsetMins: 7,
    });

    await insertSeedSubmission({
      id: "sub_2088_gallery",
      playerId: "ply_demo_2088",
      boothId: "booth_future_gallery",
      attemptNumber: 1,
      payload: { optionId: "c" },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 1,
      pointsAwarded: 100,
      hintMultiplierApplied: 1.0,
      feedback: {
        summary: "Correct! SIT offers a credit-bearing semester-long overseas student exchange.",
        qualityScore: 1,
        maxPoints: 100,
        hintMultiplier: 1.0,
        pointsAwarded: 100,
      },
      auditJson: JSON.stringify({ model: "deterministic", promptVersion: "v2" }),
      flagStatus: "none",
      offsetMins: 4,
    });

    // Ryan Lim (#3019): paused player with player_flagged + pending_review open_text submissions
    await insertSeedSubmission({
      id: "sub_3019_c43_flagged",
      playerId: "ply_demo_3019",
      boothId: "booth_c43",
      attemptNumber: 1,
      payload: {
        answer:
          "AI helps businesses and I saw the Builder's Journey project display on screen.",
      },
      gradingStatus: "graded",
      isCorrect: true,
      qualityScore: 0.45,
      pointsAwarded: 38, // round(100 * 0.45 * 0.85)
      hintMultiplierApplied: 0.85,
      feedback: {
        summary:
          "Generic response: you mentioned seeing a display, but didn't name what Builder's Journey showed about AI Infusion or C43.",
        depthBand: "generic",
        qualityScore: 0.45,
        maxPoints: 100,
        hintMultiplier: 0.85,
        pointsAwarded: 38,
        criteriaScores: [
          {
            criterionId: "c43_exhibit_contrast",
            label:
              "Describes the traditional vs. AI-infused building contrast or a concrete C43 AI/data capability",
            weight: 0.5,
            scoreRatio: 0.45,
            evidenceQuote: "saw the Builder's Journey project display on screen",
            reason: "Mentions visiting the booth, but does not name AI Infusion or a C43 topic.",
          },
          {
            criterionId: "c43_real_application",
            label: "Connects the C43 skill to a concrete real-world problem, user, or decision",
            weight: 0.5,
            scoreRatio: 0.45,
            evidenceQuote: "AI helps businesses",
            reason: "Very broad statement without describing a concrete use case.",
          },
        ],
        improvementTip: "Contrast traditional coding with AI-powered tools or mention a C43 topic.",
      },
      auditJson: buildAuditJson("gemini-4-hydrogen", "medium", 910),
      flagStatus: "player_flagged",
      playerFlagReason:
        "I talked to the C43 ambassador about their AI Infusion demo, please review!",
      offsetMins: 8,
    });

    await insertSeedSubmission({
      id: "sub_3019_c54_pending",
      playerId: "ply_demo_3019",
      boothId: "booth_c54",
      attemptNumber: 1,
      payload: {
        answer:
          "Got phishing clues outside Defender's Mission showing why strong passwords matter.",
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
      offsetMins: 4,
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
      const qId = resolveQuestionId(h.playerId, h.boothId);
      await tx
        .insert(aiHintUsages)
        .values({
          id: h.id,
          sessionId: activeSessionId,
          playerId: h.playerId,
          questionId: qId,
          lastInteractionId: null,
          messageCount: h.messageCount,
          unlockedAt: now - 11 * 60 * 1000,
        })
        .onConflictDoUpdate({
          target: aiHintUsages.id,
          set: { questionId: qId },
        });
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
        content: "Where is Defender's Mission?",
        interactionId: null,
        latencyMs: null,
        createdAt: now - 13 * 60 * 1000,
      },
      {
        id: "aim_demo_2",
        sessionId: activeSessionId,
        playerId: "ply_demo_1042",
        questionId: resolveQuestionId("ply_demo_1042", "booth_c54"),
        channel: "hint" as const,
        role: "assistant" as const,
        content:
          "Head to Level 3 Envision Space — look for the C54 Cybersecurity & Digital Forensics posters outside the escape room!",
        interactionId: null,
        latencyMs: 420,
        createdAt: now - 13 * 60 * 1000 + 420,
      },
      {
        id: "aim_demo_3",
        sessionId: activeSessionId,
        playerId: "ply_demo_1042",
        questionId: resolveQuestionId("ply_demo_1042", "booth_c43"),
        channel: "grade" as const,
        role: "user" as const,
        content:
          "At Builder's Journey I saw how AI Infusion tools speed up coding compared to traditional manual coding, helping C43 students turn data into decisions.",
        interactionId: null,
        latencyMs: null,
        createdAt: now - 14 * 60 * 1000,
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
        createdAt: now - 14 * 60 * 1000 + 840,
      },
    ];

    for (const msg of sampleAiMessages) {
      await tx
        .insert(aiMessages)
        .values(msg)
        .onConflictDoUpdate({
          target: aiMessages.id,
          set: {
            questionId: msg.questionId,
            content: msg.content,
          },
        });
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
          pausedRemainingMs: 9 * 60 * 1000,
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
    "v2 Seed completed successfully (12 real booths, 48 questions, 4 tiers, 2 sessions [20m], 4 demo players)."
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
