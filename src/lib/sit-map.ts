import type { AdminBoothDTO } from "@/types/api";

export type SitAreaId =
  | "l2_envision"
  | "l2_future_gallery"
  | "l3_envision"
  | "l3_citi"
  | "other";

export type SitFloorId = "level2_envision" | "level3_envision" | "level3_citi";

export type HotspotColor = "amber" | "blue" | "rose" | "cyan" | "purple" | "emerald";

export interface SitAreaMeta {
  id: SitAreaId;
  label: string;
  shortLabel: string;
  floorBadge: string;
  subtitle: string;
  locationPrefix: string;
  badgeClass: string;
}

export interface SitFloorMeta {
  id: SitFloorId;
  label: string;
  shortLabel: string;
  imageSrc: string;
  imageAlt: string;
  width: number;
  height: number;
  subtitle: string;
  areaIds: SitAreaId[];
}

export interface HotspotRect {
  left: number;
  top: number;
  width: number;
  height: number;
  subLabel?: string;
}

export interface BoothProvisionDefaults {
  id: string;
  courseCode: string;
  courseName: string;
  jaeRange?: string;
  courseUrl?: string;
  title: string;
  locationHint: string;
}

export interface SitMapHotspot {
  id: string;
  floorId: SitFloorId;
  areaId: SitAreaId;
  badge: string;
  name: string;
  subtitle: string;
  color: HotspotColor;
  rects: HotspotRect[];
  matchBoothIds: string[];
  matchCourseCodes?: string[];
  provisionDefaults: BoothProvisionDefaults;
  slideRef: string;
  exhibitSummary: string[];
}

export interface SitMapLandmark {
  id: string;
  floorId: SitFloorId;
  label: string;
  subLabel?: string;
  left: number;
  top: number;
  width: number;
  height?: number;
  jumpToFloor?: SitFloorId;
}

export const SIT_AREAS: SitAreaMeta[] = [
  {
    id: "l2_envision",
    label: "Level 2 — Envision Space",
    shortLabel: "L2 Envision",
    floorBadge: "Block L · L2",
    subtitle: "Stories & Journeys corridor, AI Companion (C85), Builder's Journey (C43), Technopreneurship",
    locationPrefix: "Level 2 Envision Space — ",
    badgeClass: "bg-sky-100 text-sky-900 border-sky-200",
  },
  {
    id: "l2_future_gallery",
    label: "Level 2 — LT-L3 Future Gallery",
    shortLabel: "LT-L3 Gallery",
    floorBadge: "Block L · L2 (LT-L3)",
    subtitle: "Go Beyond, Global Opportunities, Digital Avatar, Personalized Stories & VR School Tour",
    locationPrefix: "LT-L3 Future Gallery (Level 2) — ",
    badgeClass: "bg-violet-100 text-violet-900 border-violet-200",
  },
  {
    id: "l3_envision",
    label: "Level 3 — Envision Space",
    shortLabel: "L3 Envision",
    floorBadge: "Block L · L3",
    subtitle: "Block Quest (C35) & Defender's Mission (C54)",
    locationPrefix: "Level 3 Envision Space — ",
    badgeClass: "bg-emerald-100 text-emerald-900 border-emerald-200",
  },
  {
    id: "l3_citi",
    label: "Level 3 — CITI (Innovation Hub & Course Advisor)",
    shortLabel: "Level 3 CITI",
    floorBadge: "Block L · L3 (L.328–L.306)",
    subtitle: "4 Experience Chamber sectors (AI, Fintech, Software Dev, Cybersecurity) + Course Advising",
    locationPrefix: "Level 3 CITI — ",
    badgeClass: "bg-amber-100 text-amber-900 border-amber-200",
  },
  {
    id: "other",
    label: "Other / Custom Locations",
    shortLabel: "Other",
    floorBadge: "Custom",
    subtitle: "Booths not assigned to a pre-mapped Block L floor zone",
    locationPrefix: "",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
];

export const SIT_AREA_MAP = new Map<SitAreaId, SitAreaMeta>(
  SIT_AREAS.map((area) => [area.id, area])
);

export const SIT_FLOORS: SitFloorMeta[] = [
  {
    id: "level2_envision",
    label: "Level 2 · Envision Space & Future Gallery",
    shortLabel: "Level 2",
    imageSrc: "/maps/sit-envision-floor.jpg",
    imageAlt: "NYP Block L Level 2 Envision Space and LT-L3 Future Gallery floor plan",
    width: 1204,
    height: 729,
    subtitle:
      "Gateway, Stories & Journeys wings, AI Companion (C85), Builder's Journey (C43), Technopreneurship, and LT-L3 Future Gallery.",
    areaIds: ["l2_envision", "l2_future_gallery"],
  },
  {
    id: "level3_envision",
    label: "Level 3 · Envision Space",
    shortLabel: "Level 3 Envision",
    imageSrc: "/maps/sit-envision-floor.jpg",
    imageAlt: "NYP Block L Level 3 Envision Space floor plan",
    width: 1204,
    height: 729,
    subtitle: "Level 3 corridor outside LT-L1, LT-L2, and LT-L3 — Block Quest (C35) and Defender's Mission (C54).",
    areaIds: ["l3_envision"],
  },
  {
    id: "level3_citi",
    label: "Level 3 · CITI (Innovation Hub & Course Advisor)",
    shortLabel: "Level 3 CITI",
    imageSrc: "/maps/sit-citi-level3.png",
    imageAlt: "NYP Block L Level 3 CITI Innovation Hub and Course Advisor architectural floor plan",
    width: 1454,
    height: 823,
    subtitle:
      "Block L Level 3 CITI (L.328 / L.329 / L.329A / L.306) — 4 Innovation Hub sectors with Experience Chambers, Giveaway, Humanoid Robot, and Course Advising.",
    areaIds: ["l3_citi"],
  },
];

export const SIT_MAP_HOTSPOTS: SitMapHotspot[] = [
  {
    id: "stories_journeys",
    floorId: "level2_envision",
    areaId: "l2_envision",
    badge: "WALL",
    name: "Stories & Journeys",
    subtitle: "Articles · Future of Jobs · Alumni Wall",
    color: "amber",
    rects: [
      { left: 15, top: 25.5, width: 29.5, height: 13.5, subLabel: "Left Wing" },
      { left: 55.5, top: 25.5, width: 29.5, height: 13.5, subLabel: "Right Wing" },
    ],
    matchBoothIds: ["booth_stories_journeys"],
    provisionDefaults: {
      id: "booth_stories_journeys",
      courseCode: "WALL",
      courseName: "Stories & Journeys Exhibit",
      title: "Stories & Journeys",
      locationHint: "Level 2 Envision Space — Stories & Journeys Corridor Wall",
    },
    slideRef: "Slides 6–19",
    exhibitSummary: [
      "Part 1: 4 industry news panels (Business Times, IEEE Spectrum, Forbes Tech Council, Straits Times).",
      "Part 2: Future of Jobs wall highlighting Embodied AI Engineer, Forward Deployed Engineer, and AI Data Engineer.",
      "Part 3: Applied Learning from Year 1, guaranteed Industry Certs, 6m/1y Internships, University Pathways & Overseas Exchange.",
      "Part 4: 6 Alumni/Student Success Story banners + SIT key stats board.",
    ],
  },
  {
    id: "ai_companion",
    floorId: "level2_envision",
    areaId: "l2_envision",
    badge: "C85",
    name: "AI Companion",
    subtitle: "Diploma in Computing · Robot Dog",
    color: "blue",
    rects: [{ left: 40.2, top: 40.5, width: 19.6, height: 14.5 }],
    matchBoothIds: ["booth_c85"],
    matchCourseCodes: ["C85"],
    provisionDefaults: {
      id: "booth_c85",
      courseCode: "C85",
      courseName: "Diploma in Computing",
      jaeRange: "6 - 26 points",
      courseUrl:
        "https://www.nyp.edu.sg/student/study/schools/information-technology/diploma-computing",
      title: "AI Companion",
      locationHint: "Level 2 Envision Space — AI Companion (Computing Booth)",
    },
    slideRef: "Slide 20",
    exhibitSummary: [
      "Hands-on: Unitree Embodied AI Robot Dog responding to natural language commands in real time.",
      "Why Choose Us pillars: 01 AI-Native, 02 Future Tech (AI, Cyber, Cloud, Embodied AI), 03 Human Edge.",
      "Certs & USPs: Oracle Academy & Google Cloud; AI-assisted coding (Claude, Gemini, AWS Kiro); AWS AI-Nexus lab.",
    ],
  },
  {
    id: "builders_journey",
    floorId: "level2_envision",
    areaId: "l2_envision",
    badge: "C43",
    name: "Builder's Journey",
    subtitle: "Applied AI & Analytics · AI Infusion",
    color: "rose",
    rects: [{ left: 40.2, top: 56.5, width: 19.6, height: 14.5 }],
    matchBoothIds: ["booth_c43"],
    matchCourseCodes: ["C43"],
    provisionDefaults: {
      id: "booth_c43",
      courseCode: "C43",
      courseName: "Diploma in Applied AI & Analytics",
      jaeRange: "7 - 10 points",
      courseUrl:
        "https://www.nyp.edu.sg/student/study/schools/information-technology/diploma-applied-AI-analytics",
      title: "Builder's Journey",
      locationHint: "Level 2 Envision Space — Builder's Journey (Applied AI Booth)",
    },
    slideRef: "Slide 21",
    exhibitSummary: [
      "Hands-on: Evolution from traditional coding (Coding for Dummies / vintage PC) to modern AI Infusion tools.",
      "Co-developed with Microsoft & Google Cloud; covers AI modelling, Computer Vision, and NLP.",
      "Certs: AWS, Google Cloud, and Microsoft; industry collaborations include Alibaba and Snowflake.",
    ],
  },
  {
    id: "technopreneurship",
    floorId: "level2_envision",
    areaId: "l2_envision",
    badge: "STARTUP",
    name: "Technopreneurship",
    subtitle: "Virage Voice Scam Demo & Startups",
    color: "cyan",
    rects: [{ left: 40.2, top: 72.5, width: 19.6, height: 14.5 }],
    matchBoothIds: ["booth_technopreneurship"],
    provisionDefaults: {
      id: "booth_technopreneurship",
      courseCode: "STARTUP",
      courseName: "SIT Technopreneurship Showcase",
      title: "Technopreneurship Showcase",
      locationHint: "Level 2 Envision Space — Technopreneurship Booth",
    },
    slideRef: "Slide 22",
    exhibitSummary: [
      "Hands-on: Student startup showcase featuring Virage's Voice Scam Simulation Demo.",
      "Stay SAFE From Scams: Seek clarification, Stay Alert, Find out the truth via official hotline, Escalate (ScamShield 1799).",
      "Virage capabilities: Email Phishing, Voice Phishing, Data Analytics, Awareness LMS.",
    ],
  },
  {
    id: "future_gallery",
    floorId: "level2_envision",
    areaId: "l2_future_gallery",
    badge: "LT-L3",
    name: "Future Gallery",
    subtitle: "Go Beyond · Global · Digital Avatar · VR Tour",
    color: "purple",
    rects: [{ left: 61, top: 40.5, width: 24, height: 42 }],
    matchBoothIds: ["booth_future_gallery"],
    provisionDefaults: {
      id: "booth_future_gallery",
      courseCode: "GALLERY",
      courseName: "LT-L3 Future Gallery",
      title: "Future Gallery",
      locationHint: "Level 2 (Lecture Theatre L3) — Future Gallery",
    },
    slideRef: "Slides 4, 25–26",
    exhibitSummary: [
      "1. Students' Experiences: Go Beyond (internships, exchange, entrepreneurship, uni pathways) & curated competition highlights.",
      "2. Global Opportunities: Overseas Student Exchange video (SIT is the only poly IT school with credit-bearing semester exchange).",
      "3. Digital Avatar: Guided reflection creating a personalized Future IT Professional story card.",
      "4. Personalized Stories wall + VR School Tour (3 hidden Easter eggs).",
    ],
  },
  {
    id: "block_quest",
    floorId: "level3_envision",
    areaId: "l3_envision",
    badge: "C35",
    name: "Block Quest",
    subtitle: "Business & FinTech · Blockchain Puzzle",
    color: "amber",
    rects: [{ left: 22.5, top: 24.5, width: 21.5, height: 15.5 }],
    matchBoothIds: ["booth_c35"],
    matchCourseCodes: ["C35"],
    provisionDefaults: {
      id: "booth_c35",
      courseCode: "C35",
      courseName: "Diploma in Business & Financial Technology",
      jaeRange: "6 - 14 points",
      courseUrl:
        "https://www.nyp.edu.sg/student/study/schools/information-technology/diploma-business-financial-technology",
      title: "Block Quest",
      locationHint: "Level 3 Envision Space — Block Quest (Business & FinTech Booth)",
    },
    slideRef: "Slide 23",
    exhibitSummary: [
      "Hands-on: Live Blockchain Mining Puzzle (Hash = Nonce * a + b - c) with ledger display & leaderboard.",
      "Best of both worlds: Business modules taught by SBM lecturers + IT/FinTech engineering & Technopreneurship.",
      "Certs: Oracle Academy and Google Cloud; covers blockchain, low-code dev, and FinTech Hackathons.",
    ],
  },
  {
    id: "defenders_mission",
    floorId: "level3_envision",
    areaId: "l3_envision",
    badge: "C54",
    name: "Defender's Mission",
    subtitle: "Cybersecurity · 15-min Escape Room",
    color: "emerald",
    rects: [{ left: 56, top: 24.5, width: 22.5, height: 15.5 }],
    matchBoothIds: ["booth_c54"],
    matchCourseCodes: ["C54"],
    provisionDefaults: {
      id: "booth_c54",
      courseCode: "C54",
      courseName: "Diploma in Cybersecurity & Digital Forensics",
      jaeRange: "3 - 11 points",
      courseUrl:
        "https://www.nyp.edu.sg/student/study/schools/information-technology/diploma-cybersecurity-digital-forensics",
      title: "Defender's Mission",
      locationHint: "Level 3 Envision Space — Defender's Mission (Cybersecurity Booth)",
    },
    slideRef: "Slides 5, 24",
    exhibitSummary: [
      "Hands-on: 15-minute Escape Room (exposed passwords, encrypted messages, phishing detection, strong passwords).",
      "Note: Deck Slide 24 header has a typo saying Level 2 — master map (Slide 5) confirms Level 3 Envision Space.",
      "AI-driven cyber defence, CSIT-Nanyang scholars, and industry certifications from partners like EC-Council.",
    ],
  },
  {
    id: "citi_softdev",
    floorId: "level3_citi",
    areaId: "l3_citi",
    badge: "CITI · SW",
    name: "Software Dev & Technopreneurship",
    subtitle: "AMDigiparts · ArchAIve · PlusOne · Cloud Chamber",
    color: "blue",
    rects: [{ left: 15, top: 13.5, width: 26, height: 41.5 }],
    matchBoothIds: ["booth_citi_softdev"],
    provisionDefaults: {
      id: "booth_citi_softdev",
      courseCode: "CITI-SW",
      courseName: "CITI Software Dev & Technopreneurship Sector",
      title: "Software & Startups (CITI)",
      locationHint: "Level 3 CITI Hub — Software Dev & Technopreneurship Zone",
    },
    slideRef: "Slide 27",
    exhibitSummary: [
      "Project Showcase: AMDigiparts, ArchAIve, and PlusOne.",
      "Includes Technopreneurship Showcase.",
      "Experience Chamber: Cloud Computing (Certificate of Attendance for EAE portfolio).",
    ],
  },
  {
    id: "citi_cyber",
    floorId: "level3_citi",
    areaId: "l3_citi",
    badge: "CITI · CYBER",
    name: "Cybersecurity Sector",
    subtitle: "CSIT Scholarship · OT Security · Malware · SOC",
    color: "emerald",
    rects: [{ left: 6, top: 60.5, width: 34.5, height: 32.5 }],
    matchBoothIds: ["booth_citi_cyber"],
    provisionDefaults: {
      id: "booth_citi_cyber",
      courseCode: "CITI-SEC",
      courseName: "CITI Cybersecurity Sector",
      title: "Cybersecurity Zone (CITI)",
      locationHint: "Level 3 CITI Hub — Cybersecurity Zone",
    },
    slideRef: "Slide 27",
    exhibitSummary: [
      "CSIT-Nanyang Scholarship information & showcase.",
      "Project Showcase: OT Security and Malware Analyser.",
      "Experience Chamber: Security Operation Centre (Certificate of Attendance for EAE portfolio).",
    ],
  },
  {
    id: "citi_fintech",
    floorId: "level3_citi",
    areaId: "l3_citi",
    badge: "CITI · FIN",
    name: "Fintech Sector",
    subtitle: "Quaint Analysis · Blockchain Mining Chamber",
    color: "amber",
    rects: [{ left: 60.5, top: 9.5, width: 23.5, height: 26.5 }],
    matchBoothIds: ["booth_citi_fintech"],
    provisionDefaults: {
      id: "booth_citi_fintech",
      courseCode: "CITI-FIN",
      courseName: "CITI Fintech Sector",
      title: "FinTech Zone (CITI)",
      locationHint: "Level 3 CITI Hub — FinTech Zone",
    },
    slideRef: "Slide 27",
    exhibitSummary: [
      "Project Showcase: Quaint Analysis.",
      "Experience Chamber: Blockchain Mining (Certificate of Attendance for EAE portfolio).",
    ],
  },
  {
    id: "citi_advisor",
    floorId: "level3_citi",
    areaId: "l3_citi",
    badge: "ADVISOR",
    name: "Course Advisor & Sharing",
    subtitle: "Friendly Staff · NYP Insiders · 5 Roadmap TVs",
    color: "purple",
    rects: [{ left: 60.5, top: 38.2, width: 23.5, height: 26 }],
    matchBoothIds: ["booth_citi_advisor"],
    provisionDefaults: {
      id: "booth_citi_advisor",
      courseCode: "ADVISOR",
      courseName: "SIT Course Advising & Sharing Sector",
      title: "Course Advisor & Sharing",
      locationHint: "Level 3 CITI Hub — Course Advisor & Sharing Corner",
    },
    slideRef: "Slide 28",
    exhibitSummary: [
      "Course Advising: Friendly Staff and NYP Insiders (L.328 & center seating bays).",
      "Course Sharing Sector: Course Roadmap across 5 TVs + NYP Insiders.",
    ],
  },
  {
    id: "citi_ai",
    floorId: "level3_citi",
    areaId: "l3_citi",
    badge: "CITI · AI",
    name: "Artificial Intelligence Sector",
    subtitle: "Camoji · SoLeaf · Teachable Machine Chamber",
    color: "rose",
    rects: [{ left: 60.5, top: 66.5, width: 24.5, height: 26.5 }],
    matchBoothIds: ["booth_citi_ai"],
    provisionDefaults: {
      id: "booth_citi_ai",
      courseCode: "CITI-AI",
      courseName: "CITI Artificial Intelligence Sector",
      title: "AI Zone (CITI)",
      locationHint: "Level 3 CITI Hub — Artificial Intelligence Zone",
    },
    slideRef: "Slide 27",
    exhibitSummary: [
      "Project Showcase: Camoji and SoLeaf.",
      "Experience Chamber: Teachable Machine (Certificate of Attendance for EAE portfolio).",
    ],
  },
];

export const SIT_MAP_LANDMARKS: SitMapLandmark[] = [
  {
    id: "l2_gateway_left",
    floorId: "level2_envision",
    label: "Gateway",
    subLabel: "Snap Your Moment",
    left: 2.5,
    top: 26.5,
    width: 11.5,
  },
  {
    id: "l2_gateway_right",
    floorId: "level2_envision",
    label: "Gateway",
    left: 86,
    top: 29,
    width: 11.5,
  },
  {
    id: "l2_jump_citi",
    floorId: "level2_envision",
    label: "Level 3: CITI ↑",
    subLabel: "Innovation Hub",
    left: 73,
    top: 3.5,
    width: 23,
    jumpToFloor: "level3_citi",
  },
  {
    id: "l3_jump_citi",
    floorId: "level3_envision",
    label: "Level 3: CITI →",
    subLabel: "Innovation Hub & Advisor",
    left: 72,
    top: 3.5,
    width: 24,
    jumpToFloor: "level3_citi",
  },
  {
    id: "citi_center_giveaway",
    floorId: "level3_citi",
    label: "Giveaway & Humanoid Robot",
    subLabel: "Central Hub",
    left: 42.5,
    top: 43,
    width: 16.5,
  },
];

export function matchBoothsToHotspot(
  hotspot: SitMapHotspot,
  booths: AdminBoothDTO[]
): AdminBoothDTO[] {
  const idSet = new Set(hotspot.matchBoothIds);
  const codeSet = new Set((hotspot.matchCourseCodes ?? []).map((c) => c.toUpperCase()));
  return booths.filter(
    (b) => idSet.has(b.id) || (codeSet.size > 0 && codeSet.has(b.courseCode.toUpperCase()))
  );
}

export function findHotspotForBooth(booth: AdminBoothDTO): SitMapHotspot | null {
  const byId = SIT_MAP_HOTSPOTS.find((h) => h.matchBoothIds.includes(booth.id));
  if (byId) return byId;
  const code = booth.courseCode.toUpperCase();
  return (
    SIT_MAP_HOTSPOTS.find((h) =>
      (h.matchCourseCodes ?? []).some((c) => c.toUpperCase() === code)
    ) ?? null
  );
}

export function resolveBoothAreaId(booth: AdminBoothDTO): SitAreaId {
  const hotspot = findHotspotForBooth(booth);
  if (hotspot) return hotspot.areaId;

  const text = `${booth.locationHint} ${booth.title} ${booth.courseName}`.toLowerCase();
  if (
    text.includes("citi") ||
    text.includes("innovation hub") ||
    text.includes("course advisor") ||
    text.includes("l.329") ||
    text.includes("l.328") ||
    text.includes("l.306")
  ) {
    return "l3_citi";
  }
  if (text.includes("future gallery") || text.includes("lt-l3") || text.includes("ltl3")) {
    return "l2_future_gallery";
  }
  if (text.includes("level 3") || /\bl3\b/.test(text)) {
    return "l3_envision";
  }
  if (
    text.includes("level 2") ||
    /\bl2\b/.test(text) ||
    text.includes("envision") ||
    text.includes("stories")
  ) {
    return "l2_envision";
  }
  return "other";
}

export function getUnmappedBooths(booths: AdminBoothDTO[]): AdminBoothDTO[] {
  const matchedIds = new Set<string>();
  for (const hotspot of SIT_MAP_HOTSPOTS) {
    for (const booth of matchBoothsToHotspot(hotspot, booths)) {
      matchedIds.add(booth.id);
    }
  }
  return booths.filter((b) => !matchedIds.has(b.id));
}
