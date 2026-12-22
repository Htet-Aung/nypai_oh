import type { DeathByAiPrompt } from "@/types/party-game";

export const DEATH_BY_AI_PROMPTS: DeathByAiPrompt[] = [
  {
    id: "sit_canteen_robot",
    category: "Campus Robotics",
    title: "Rogue Koufu Delivery Bot",
    scenario:
      "A prototype NYP autonomous delivery bot mistakes your lanyard for an overdue tray and corners you near Block L with a high-pressure kopi dispenser.",
    maxChars: 160,
  },
  {
    id: "sit_wifi_singularity",
    category: "Network Meltdown",
    title: "Campus Wi-Fi Gains Sentience",
    scenario:
      "The SIT Wi-Fi router achieves consciousness and locks all lab doors until you convince it your Final Year Project is actually useful.",
    maxChars: 160,
  },
  {
    id: "sit_vr_glitch",
    category: "Immersive Tech",
    title: "Trapped in the VR Showcase",
    scenario:
      "During the Open House VR demo, the headset refuses to turn off and spawns a giant 3D rubber duck chasing you across a virtual Ang Mo Kio.",
    maxChars: 160,
  },
  {
    id: "sit_cyber_elevator",
    category: "Cybersecurity",
    title: "The Ransomware Lift",
    scenario:
      "Block L's elevator is hijacked by a dramatic prankster AI that only opens on Level 3 if you prove you are not a robot in 10 seconds.",
    maxChars: 160,
  },
  {
    id: "sit_gpu_blizzard",
    category: "AI Lab",
    title: "Overclocked Air-Con Rebellion",
    scenario:
      "The AI lab's cooling system tries to chill a 100-GPU cluster and turns the entire corridor into an indoor snowstorm. You only have a tote bag and a charger.",
    maxChars: 160,
  },
  {
    id: "sit_printer_uprising",
    category: "Lab Chaos",
    title: "3D Printer Spaghetti Monster",
    scenario:
      "Every 3D printer in the Innovation Hub starts printing hyper-caffeinated mini dinosaurs that are now blocking the stairwell to the prize booth.",
    maxChars: 160,
  },
  {
    id: "sit_exam_drone",
    category: "Campus Security",
    title: "Overzealous Attendance Drone",
    scenario:
      "An experimental attendance drone thinks you skipped a morning lecture and pursues you down the atrium projecting a giant spotlight on your shoes.",
    maxChars: 160,
  },
  {
    id: "sit_chatbot_mayor",
    category: "Generative AI",
    title: "Hallucinating Tour Guide",
    scenario:
      "The Open House AI guide insists the shortest route to the prize room is through the roof garden and seals the normal hallway with inflatable cones.",
    maxChars: 160,
  },
  {
    id: "sit_bubbletea_shortage",
    category: "Campus Crisis",
    title: "Zero-Sugar Emergency",
    scenario:
      "A smart vending machine declares all snacks 'suboptimal for productivity' and challenges you to a logic duel before releasing your iced Milo.",
    maxChars: 160,
  },
  {
    id: "sit_server_room_maze",
    category: "Cloud Infrastructure",
    title: "The Infinite Patch Cable",
    scenario:
      "You accidentally trip a demo switch and the entire exhibition floor reorganizes itself into a shifting maze of server racks and LED strips.",
    maxChars: 160,
  },
  {
    id: "sit_time_loop_booth",
    category: "Game Dev",
    title: "Stuck in a 60-Second Demo Loop",
    scenario:
      "A student game demo glitches into real life: every time someone says 'AI', the entire room resets 60 seconds backward.",
    maxChars: 160,
  },
  {
    id: "sit_projector_boss",
    category: "Stage Showdown",
    title: "The Final Boss Slide Deck",
    scenario:
      "The auditorium projector comes alive as a 4K pixel dragon demanding one brilliant survival move before it swallows the leaderboard.",
    maxChars: 160,
  },
];

export function pickNextDeathByAiPrompt(
  usedPromptIds: string[],
  customPromptText?: string | null,
  preferredPromptId?: string | null
): DeathByAiPrompt {
  const trimmedCustom = customPromptText?.trim();
  if (trimmedCustom && trimmedCustom.length >= 6) {
    return {
      id: `custom_${Date.now()}`,
      category: "Host Special",
      title: "Live Room Crisis",
      scenario: trimmedCustom.slice(0, 280),
      maxChars: 160,
    };
  }

  if (preferredPromptId) {
    const preferred = DEATH_BY_AI_PROMPTS.find((p) => p.id === preferredPromptId);
    if (preferred) {
      return preferred;
    }
  }

  const usedSet = new Set(usedPromptIds);
  const unused = DEATH_BY_AI_PROMPTS.filter((p) => !usedSet.has(p.id));
  const pool = unused.length > 0 ? unused : DEATH_BY_AI_PROMPTS;
  const index = Math.floor(Math.random() * pool.length);
  return pool[index] ?? DEATH_BY_AI_PROMPTS[0];
}
