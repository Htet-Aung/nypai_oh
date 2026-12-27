import type { HumanOrAiPrompt } from "@/types/party-game";

export const HUMAN_OR_AI_PROMPTS: HumanOrAiPrompt[] = [
  {
    id: "hai_first_day_poly",
    category: "Student Life",
    title: "Unwritten Rule of Poly Day 1",
    prompt: "What is the #1 unwritten rule every NYP freshie learns in Week 1?",
    maxChars: 140,
    fallbackAiAnswer: "Never sit in the front row at 8am unless you want to become the lecturer's co-host.",
    fallbackDecoyAnswer: "Always bring a jacket because the lecture hall air-con thinks it is Hokkaido.",
  },
  {
    id: "hai_koufu_queue",
    category: "Campus Food",
    title: "Secret to Surviving the Lunch Rush",
    prompt: "Give your best survival tip for the Koufu canteen queue at 12:15 PM.",
    maxChars: 140,
    fallbackAiAnswer: "Send one friend ahead to chop a table with a tissue packet while everyone else scouts the shortest queue.",
    fallbackDecoyAnswer: "Walk in with confidence at 11:45 AM and pretend lunch is a strategic group project.",
  },
  {
    id: "hai_group_project",
    category: "Poly Relatable",
    title: "Classic Group Project Lie",
    prompt: "What is the most suspicious message a groupmate can send at 11:58 PM?",
    maxChars: 140,
    fallbackAiAnswer: "Almost done bro, just formatting the slides and adding one tiny conclusion.",
    fallbackDecoyAnswer: "Hey guys, quick question — which part was I supposed to do again?",
  },
  {
    id: "hai_code_bug",
    category: "Tech Humor",
    title: "Debugging Miracle",
    prompt: "Your code suddenly works after you changed nothing. What actually happened?",
    maxChars: 140,
    fallbackAiAnswer: "You finally hit Ctrl+S on the right file after staring at the terminal for ten minutes.",
    fallbackDecoyAnswer: "The laptop sensed my quiet desperation and decided to show mercy before lunch.",
  },
  {
    id: "hai_it_support",
    category: "IT Life",
    title: "Family Tech Support Moment",
    prompt: "What is the real secret behind fixing your parents' Wi-Fi in 10 seconds?",
    maxChars: 140,
    fallbackAiAnswer: "Turn the router off, count to ten dramatically so it looks professional, then turn it back on.",
    fallbackDecoyAnswer: "Nod thoughtfully at the blinking green light and ask if anyone leaned on the plug.",
  },
  {
    id: "hai_open_house_excuse",
    category: "Open House",
    title: "Why Did You Pick NYP SIT?",
    prompt: "Give the funniest honest reason someone comes to an Open House.",
    maxChars: 140,
    fallbackAiAnswer: "Came for the free tote bag and snacks, accidentally stayed because the demos were actually cool.",
    fallbackDecoyAnswer: "My friend promised there was air-con and I accidentally learned about cybersecurity.",
  },
  {
    id: "hai_ai_excuse",
    category: "AI Era",
    title: "Bad AI Feature Pitch",
    prompt: "Pitch the most unnecessary smart gadget you could put AI inside.",
    maxChars: 140,
    fallbackAiAnswer: "A smart umbrella that uses machine learning to judge how badly you underestimated Singapore rain.",
    fallbackDecoyAnswer: "An AI kopi cup that predicts whether you actually slept last night.",
  },
  {
    id: "hai_laptop_stickers",
    category: "Campus Vibes",
    title: "What Laptop Stickers Really Say",
    prompt: "What can you instantly tell about someone from their laptop stickers?",
    maxChars: 140,
    fallbackAiAnswer: "Three hackathon stickers and one peeling duck means they definitely live on iced Milo.",
    fallbackDecoyAnswer: "If the lid is completely blank, they either just unboxed it or code in pure silence.",
  },
  {
    id: "hai_alarm_snooze",
    category: "Morning Struggle",
    title: "The 7:00 AM Illusion",
    prompt: "Describe your relationship with your morning alarm in one honest sentence.",
    maxChars: 140,
    fallbackAiAnswer: "I set six alarms five minutes apart just to feel like I'm negotiating with myself.",
    fallbackDecoyAnswer: "My 7:00 AM alarm is purely decorative; my 7:28 AM alarm is the real boss.",
  },
  {
    id: "hai_mrt_timing",
    category: "Singapore Life",
    title: "MRT Sprint Physics",
    prompt: "When do Singaporeans unlock Olympic sprinting speed?",
    maxChars: 140,
    fallbackAiAnswer: "The exact millisecond the train door chimes start blinking three escalators away.",
    fallbackDecoyAnswer: "Right after realizing the bus is arriving in 1 minute on the app.",
  },
  {
    id: "hai_teacher_line",
    category: "Classroom",
    title: "Most Iconic Lecturer Quote",
    prompt: "Finish this sentence: 'This chapter won't be tested, so...'",
    maxChars: 140,
    fallbackAiAnswer: "...obviously write down every single word because it's definitely showing up on Part B.",
    fallbackDecoyAnswer: "...everyone suddenly closes their laptops at the speed of light.",
  },
  {
    id: "hai_password_habit",
    category: "Cybersecurity",
    title: "Honest Password Confession",
    prompt: "What is the funniest mistake people make when inventing a 'strong' password?",
    maxChars: 140,
    fallbackAiAnswer: "Replacing the exclamation mark with a question mark once a year and calling it enterprise security.",
    fallbackDecoyAnswer: "Writing the exact password on a sticky note taped directly to the monitor.",
  },
  {
    id: "hai_wifi_down",
    category: "Campus Chaos",
    title: "5 Minutes Without Wi-Fi",
    prompt: "What happens in a computer lab if the Wi-Fi drops for five minutes?",
    maxChars: 140,
    fallbackAiAnswer: "Everyone quietly makes eye contact with their neighbor and wonders if they remember offline hobbies.",
    fallbackDecoyAnswer: "Someone immediately opens the Chrome dinosaur game and tries to break the high score.",
  },
  {
    id: "hai_weekend_plan",
    category: "Relatable",
    title: "Sunday Night Optimism",
    prompt: "What is the biggest lie students tell themselves every Sunday night?",
    maxChars: 140,
    fallbackAiAnswer: "This week I will finish all my tutorials by Wednesday and sleep before 11 PM.",
    fallbackDecoyAnswer: "I will definitely meal-prep and start my revision notes early tomorrow morning.",
  },
];

export function pickNextHumanOrAiPrompt(
  usedPromptIds: string[],
  customPromptText?: string | null,
  preferredPromptId?: string | null
): HumanOrAiPrompt {
  const trimmedCustom = customPromptText?.trim();
  if (trimmedCustom && trimmedCustom.length >= 6) {
    return {
      id: `custom_hai_${Date.now()}`,
      category: "Host Special",
      title: "Live Room Prompt",
      prompt: trimmedCustom.slice(0, 220),
      maxChars: 140,
      fallbackAiAnswer: "Honestly, everyone tries to play it cool until the timer hits ten seconds left.",
      fallbackDecoyAnswer: "If you figure it out before recess, please share the secret with the rest of us.",
    };
  }

  if (preferredPromptId) {
    const preferred = HUMAN_OR_AI_PROMPTS.find((p) => p.id === preferredPromptId);
    if (preferred) {
      return preferred;
    }
  }

  const usedSet = new Set(usedPromptIds);
  const unused = HUMAN_OR_AI_PROMPTS.filter((p) => !usedSet.has(p.id));
  const pool = unused.length > 0 ? unused : HUMAN_OR_AI_PROMPTS;
  const index = Math.floor(Math.random() * pool.length);
  return pool[index] ?? HUMAN_OR_AI_PROMPTS[0]!;
}
