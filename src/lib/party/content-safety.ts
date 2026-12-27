export interface ContentSafetyResult {
  allowed: boolean;
  reason?: string;
  matchedRule?: "profanity" | "vulgarity" | "slur" | "sexual" | "self_harm_violence" | "link_or_handle" | "spam_unicode";
}

export const SAFE_DISPLAY_PLACEHOLDER = "[Hidden by host to keep the screen PG]";

const FRIENDLY_REJECT_MESSAGE =
  "Keep it PG and parent-friendly for the big screen! Please rewrite your answer without inappropriate words or links.";

const ZERO_WIDTH_REGEX = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;
const ZALGO_REGEX = /\p{M}{3,}/u;
const URL_REGEX = /(?:https?:\/\/|www\.)\S+/i;
const DOMAIN_REGEX =
  /\b[a-z0-9-]{2,}\.(?:com|sg|net|org|io|gg|me|xyz|tv|co|edu|gov|app|dev|link|ly|to|cc|info|biz|uk|us|my|id|jp|cn|ru)(?:\/\S*)?\b/i;
const SOCIAL_HANDLE_REGEX = /(?:^|[\s([{"'])@[a-z0-9._]{2,}/i;

const MASKED_PROFANITY_PATTERNS: Array<{ rule: ContentSafetyResult["matchedRule"]; regex: RegExp }> = [
  { rule: "profanity", regex: /\bf[\W_]*[u\*_#@!]+[\W_]*c?[\W_]*k(?:ing|er|ed|s)?\b/i },
  { rule: "profanity", regex: /\bs[\W_]*[h\*_#@!]+[\W_]*[i\*_#@!]+[\W_]*t(?:ty|s)?\b/i },
  { rule: "profanity", regex: /\bb[\W_]*[\*_#@!1i]+[\W_]*t?[\W_]*c[\W_]*h(?:es)?\b/i },
  { rule: "profanity", regex: /\bc[\W_]*[u\*_#@!]+[\W_]*n[\W_]*t(?:s)?\b/i },
  { rule: "profanity", regex: /\ba[\W_]*[\$s\*]+[\W_]*[\$s\*]+[\W_]*h[\W_]*o[\W_]*l[\W_]*e/i },
  { rule: "slur", regex: /\bn[\W_]*[\*_#@!1i]+[\W_]*g[\W_]*g[\W_]*[ae3@]/i },
];

// Single tokens matched on strict word boundaries after normalization.
const BLOCKED_WORDS: Array<{ rule: NonNullable<ContentSafetyResult["matchedRule"]>; words: string[] }> = [
  {
    rule: "profanity",
    words: [
      "fuck",
      "fucker",
      "fuckers",
      "fucking",
      "fucked",
      "fucks",
      "fuk",
      "fck",
      "fking",
      "fk",
      "motherfucker",
      "motherfucking",
      "mofo",
      "shit",
      "shitty",
      "shitting",
      "shits",
      "bullshit",
      "bitch",
      "bitches",
      "bitching",
      "ass",
      "asshole",
      "assholes",
      "arsehole",
      "dumbass",
      "jackass",
      "dick",
      "dicks",
      "dickhead",
      "cunt",
      "cunts",
      "whore",
      "whores",
      "slut",
      "sluts",
      "bastard",
      "bastards",
      "cock",
      "cocks",
      "wanker",
      "twat",
      "prick",
      "piss",
      "pissed",
      "stfu",
      "gtfo",
      "wtf",
      "lmfao",
      "omfg",
    ],
  },
  {
    rule: "vulgarity",
    words: [
      "cb",
      "ccb",
      "cccb",
      "cheebye",
      "chibai",
      "cheebai",
      "cibai",
      "cibye",
      "cbai",
      "knn",
      "knnbccb",
      "knnb",
      "knncb",
      "kanina",
      "kaninabu",
      "kanna",
      "lj",
      "lanjiao",
      "lanchiao",
      "lanjio",
      "lancau",
      "lampa",
      "lampah",
      "lanpa",
      "nbcb",
      "nabei",
      "nabeh",
      "kns",
      "kanasai",
      "sohai",
      "sohais",
      "diu",
      "dllm",
      "dklm",
      "diulei",
      "pokgai",
      "pokkai",
      "pukimak",
      "pkm",
      "puki",
      "babi",
      "pantat",
      "kimak",
      "butoh",
      "smlj",
      "kpkb",
      "kaobe",
      "kaopei",
      "kuailan",
      "jiaksai",
      "chaocb",
    ],
  },
  {
    rule: "slur",
    words: [
      "nigger",
      "niggers",
      "nigga",
      "niggas",
      "faggot",
      "faggots",
      "fag",
      "fags",
      "dyke",
      "tranny",
      "retard",
      "retarded",
      "retards",
      "spastic",
      "chink",
      "kike",
      "keling",
      "ahqua",
      "pondan",
    ],
  },
  {
    rule: "sexual",
    words: [
      "porn",
      "pornhub",
      "hentai",
      "onlyfans",
      "xxx",
      "nsfw",
      "milf",
      "dildo",
      "vibrator",
      "penis",
      "vagina",
      "boobs",
      "boobies",
      "tits",
      "titties",
      "nipples",
      "nudes",
      "seggs",
      "orgasm",
      "blowjob",
      "handjob",
      "cum",
      "jizz",
      "erection",
      "horny",
      "boner",
      "masturbate",
      "masturbation",
      "fap",
      "condom",
      "hooker",
      "bdsm",
      "fetish",
    ],
  },
  {
    rule: "self_harm_violence",
    words: [
      "kys",
      "suicide",
      "suicidal",
      "rape",
      "rapist",
      "raping",
      "molest",
      "pedophile",
      "pedo",
      "terrorist",
      "jihad",
      "behead",
      "decapitate",
      "dismember",
    ],
  },
];

const BLOCKED_PHRASES: Array<{ rule: NonNullable<ContentSafetyResult["matchedRule"]>; phrase: string }> = [
  { rule: "vulgarity", phrase: "lan jiao" },
  { rule: "vulgarity", phrase: "lan chiao" },
  { rule: "vulgarity", phrase: "pok gai" },
  { rule: "vulgarity", phrase: "pok kai" },
  { rule: "vulgarity", phrase: "chee bye" },
  { rule: "vulgarity", phrase: "chi bai" },
  { rule: "vulgarity", phrase: "puki mak" },
  { rule: "vulgarity", phrase: "kuai lan" },
  { rule: "vulgarity", phrase: "simi lj" },
  { rule: "vulgarity", phrase: "chao cb" },
  { rule: "vulgarity", phrase: "chao cheebye" },
  { rule: "vulgarity", phrase: "diu lei" },
  { rule: "vulgarity", phrase: "jiak sai" },
  { rule: "vulgarity", phrase: "kao pei" },
  { rule: "vulgarity", phrase: "kao be" },
  { rule: "vulgarity", phrase: "na bei" },
  { rule: "vulgarity", phrase: "kana sai" },
  { rule: "vulgarity", phrase: "so hai" },
  { rule: "vulgarity", phrase: "kan ni na" },
  { rule: "vulgarity", phrase: "kan ina" },
  { rule: "vulgarity", phrase: "ka ni na" },
  { rule: "vulgarity", phrase: "mak kau" },
  { rule: "vulgarity", phrase: "cibai lah" },
  { rule: "sexual", phrase: "send nudes" },
  { rule: "sexual", phrase: "have sex" },
  { rule: "sexual", phrase: "do sex" },
  { rule: "sexual", phrase: "suck my" },
  { rule: "sexual", phrase: "eat my" },
  { rule: "profanity", phrase: "son of a bitch" },
  { rule: "profanity", phrase: "piece of shit" },
  { rule: "profanity", phrase: "fuck you" },
  { rule: "profanity", phrase: "fuck off" },
  { rule: "self_harm_violence", phrase: "kill yourself" },
  { rule: "self_harm_violence", phrase: "kill urself" },
  { rule: "self_harm_violence", phrase: "go die" },
  { rule: "self_harm_violence", phrase: "hang yourself" },
  { rule: "self_harm_violence", phrase: "slit your wrist" },
  { rule: "self_harm_violence", phrase: "slit wrist" },
  { rule: "self_harm_violence", phrase: "cut yourself" },
  { rule: "self_harm_violence", phrase: "jump off a building" },
  { rule: "self_harm_violence", phrase: "jump off building" },
  { rule: "self_harm_violence", phrase: "shoot up the" },
  { rule: "self_harm_violence", phrase: "school shooting" },
  { rule: "self_harm_violence", phrase: "bomb the school" },
  { rule: "self_harm_violence", phrase: "bomb nyp" },
  { rule: "self_harm_violence", phrase: "stab you" },
  { rule: "self_harm_violence", phrase: "murder you" },
  { rule: "self_harm_violence", phrase: "drink bleach" },
];

const BLOCKED_WORD_MAP = new Map<string, NonNullable<ContentSafetyResult["matchedRule"]>>();
for (const group of BLOCKED_WORDS) {
  for (const word of group.words) {
    BLOCKED_WORD_MAP.set(word, group.rule);
  }
}

function normalizeLeet(text: string): string {
  return text
    .replace(/@/g, "a")
    .replace(/4/g, "a")
    .replace(/8/g, "b")
    .replace(/3/g, "e")
    .replace(/1/g, "i")
    .replace(/!/g, "i")
    .replace(/0/g, "o")
    .replace(/\$/g, "s")
    .replace(/5/g, "s")
    .replace(/7/g, "t");
}

function collapseRepeatedChars(text: string): string {
  return text.replace(/([a-z])\1{2,}/g, "$1$1");
}

function collapseSingleRepeatedChars(text: string): string {
  return text.replace(/([a-z])\1+/g, "$1");
}

function collapseSpacedLetters(text: string): string {
  // Turns "f u c k", "c.b", "k-n-n" into "fuck", "cb", "knn" without merging normal words.
  return text.replace(/\b(?:[a-z][\s._\-]+){1,}[a-z]\b/g, (match) =>
    match.replace(/[\s._\-]+/g, "")
  );
}

function buildSearchableVariants(cleaned: string): string[] {
  const lower = cleaned.toLowerCase();
  const leet = normalizeLeet(lower);
  const deSpaced = collapseSpacedLetters(leet.replace(/[^a-z0-9\s._\-]/g, " "));
  const dePunct = leet.replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  const collapsedDouble = collapseRepeatedChars(dePunct);
  const collapsedSingle = collapseSingleRepeatedChars(dePunct);
  const deSpacedPlain = deSpaced.replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  const deSpacedCollapsed = collapseSingleRepeatedChars(deSpacedPlain);

  return Array.from(
    new Set([lower, dePunct, collapsedDouble, collapsedSingle, deSpacedPlain, deSpacedCollapsed])
  );
}

function tokenize(text: string): string[] {
  return text.split(/[^a-z0-9]+/).filter(Boolean);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const PHRASE_REGEXES = BLOCKED_PHRASES.map((entry) => ({
  rule: entry.rule,
  regex: new RegExp(`\\b${escapeRegExp(entry.phrase).replace(/\\ /g, "\\s+")}\\b`, "i"),
}));

export function sanitizeDisplayText(text: string): string {
  return text.replace(ZERO_WIDTH_REGEX, "").replace(/\p{M}{3,}/gu, "").trim();
}

export function checkPartyTextSafety(input: string): ContentSafetyResult {
  const raw = input.replace(ZERO_WIDTH_REGEX, "");

  if (ZALGO_REGEX.test(raw)) {
    return {
      allowed: false,
      matchedRule: "spam_unicode",
      reason: "Please use normal text without glitch characters so the big screen stays readable.",
    };
  }

  if (URL_REGEX.test(raw) || DOMAIN_REGEX.test(raw) || SOCIAL_HANDLE_REGEX.test(raw)) {
    return {
      allowed: false,
      matchedRule: "link_or_handle",
      reason: FRIENDLY_REJECT_MESSAGE,
    };
  }

  for (const pat of MASKED_PROFANITY_PATTERNS) {
    if (pat.regex.test(raw)) {
      return {
        allowed: false,
        matchedRule: pat.rule,
        reason: FRIENDLY_REJECT_MESSAGE,
      };
    }
  }

  const normalized = raw.normalize("NFKC");
  const variants = buildSearchableVariants(normalized);

  for (const variant of variants) {
    for (const phraseRule of PHRASE_REGEXES) {
      if (phraseRule.regex.test(variant)) {
        return {
          allowed: false,
          matchedRule: phraseRule.rule,
          reason: FRIENDLY_REJECT_MESSAGE,
        };
      }
    }

    const tokens = tokenize(variant);
    for (const token of tokens) {
      // Avoid flagging benign words that collapse to 2-letter acronyms (e.g. "laj", "cbb" ok, "chao" ok).
      const matchedRule = BLOCKED_WORD_MAP.get(token);
      if (matchedRule) {
        return {
          allowed: false,
          matchedRule,
          reason: FRIENDLY_REJECT_MESSAGE,
        };
      }
    }
  }

  // Catch standalone "chao" only when paired with insult context? Already blocked word?
  // Wait: "chao" can mean "hello/bye" in casual use — handled below if removed.
  return { allowed: true };
}
