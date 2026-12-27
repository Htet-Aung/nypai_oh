import assert from "node:assert/strict";
import { checkPartyTextSafety, sanitizeDisplayText } from "@/lib/party/content-safety";

const BLOCKED_SAMPLES: Array<[string, string]> = [
  ["en_fuck", "What the fuck is this robot"],
  ["en_fucking", "That was fucking insane"],
  ["en_fuk", "fuk this lift"],
  ["en_fck", "fck off bro"],
  ["en_spaced_fuck", "f u c k you"],
  ["en_dotted_cb", "c.b lah"],
  ["en_masked_fuck", "f*ck the bot"],
  ["en_masked_shit", "s**t happens"],
  ["en_masked_bitch", "b!tch please"],
  ["en_leet_shit", "eat sh1t"],
  ["en_leet_asshole", "total a$$hole"],
  ["en_bullshit", "this is pure bullshit"],
  ["en_bitch", "stop being a bitch"],
  ["en_cunt", "what a cunt"],
  ["en_whore", "you whore"],
  ["en_slut", "such a slut"],
  ["en_stfu", "stfu and sit down"],
  ["en_wtf", "wtf bro"],
  ["en_repeated", "fuuuuuck"],
  ["sg_cb", "you cb"],
  ["sg_ccb", "ccb dog"],
  ["sg_cheebye", "cheebye bot"],
  ["sg_chibai", "chibai lift"],
  ["sg_knn", "knn this wifi"],
  ["sg_knnbccb", "knnbccb robot"],
  ["sg_kanina", "kanina lah"],
  ["sg_lj", "simi lj"],
  ["sg_lanjiao", "don't talk lanjiao"],
  ["sg_lan_jiao_spaced", "lan jiao robot"],
  ["sg_lampa", "lampa lah"],
  ["sg_nbcb", "nbcb aircon"],
  ["sg_nabei", "nabei hot"],
  ["sg_kns", "kns broken"],
  ["sg_kanasai", "taste like kanasai"],
  ["sg_sohai", "what a sohai"],
  ["sg_diu", "diu this elevator"],
  ["sg_dllm", "dllm lag"],
  ["sg_pokgai", "pokgai laptop"],
  ["my_pukimak", "pukimak lah"],
  ["my_pkm", "pkm bot"],
  ["my_babi", "babi sia"],
  ["my_pantat", "pantat"],
  ["my_lancau", "lancau"],
  ["my_kimak", "kimak"],
  ["my_cibai", "cibai"],
  ["my_butoh", "butoh"],
  ["slur_n", "stupid nigger"],
  ["slur_r", "dont be a retard"],
  ["slur_f", "faggot"],
  ["sexual_porn", "watch porn in class"],
  ["sexual_nudes", "send nudes"],
  ["sexual_nsfw", "nsfw meme"],
  ["sexual_hentai", "hentai stickers"],
  ["sexual_onlyfans", "follow my onlyfans"],
  ["self_harm_kys", "kys bro"],
  ["self_harm_phrase", "go kill yourself"],
  ["self_harm_suicide", "suicide joke"],
  ["violence_bomb", "bomb the school"],
  ["url_https", "visit https://evil.example.com"],
  ["url_www", "go to www.scam.sg"],
  ["domain_bare", "check spam.com now"],
  ["handle_ig", "add me @random_handle"],
  ["zalgo", "h\u0300\u0301\u0302\u0303ello"],
];

const ALLOWED_SAMPLES: Array<[string, string]> = [
  ["class", "I enjoyed my class at NYP today!"],
  ["pass", "Need to pass this quiz to win the badge"],
  ["assessment", "We learned how assessment rubrics work"],
  ["cybersecurity", "Cybersecurity chamber was super cool"],
  ["analysis", "Data analysis helps predict trends"],
  ["kopi", "Offer the robot a cup of iced kopi"],
  ["block_l", "Sprint straight to Block L level 3!"],
  ["singlish_lah", "Confirm plus chop use USB-C cable lah"],
  ["kill_switch", "Hit the emergency kill the power switch right away"],
  ["compass", "Follow the compass back to the atrium"],
  ["assistant", "Ask the friendly student assistant for help"],
  ["password", "Change the password from 1234 to something strong"],
  ["classic", "Classic Ctrl+S saves the whole demo"],
  ["assignment", "Finish my assignment before 11:59 PM"],
  ["button", "Press the big green button and hope for the best"],
  ["grape", "Bribe the dinosaur with a grape gummy"],
  ["butter", "Slip past the bot like butter on toast"],
  ["campus", "Best campus food is the chicken rice at Koufu"],
  ["skills", "Showcase my coding skills and run away"],
  ["scunthorpe", "Say I'm visiting from Scunthorpe and confuse the GPS"],
  ["title", "Give the bot a dramatic title and bow"],
  ["massive", "Deploy a massive pile of tissue packets to chop seats"],
  ["chao_greeting", "Chao everyone, ready for Open House!"],
];

let failed = 0;

for (const [label, sample] of BLOCKED_SAMPLES) {
  const res = checkPartyTextSafety(sample);
  try {
    assert.equal(res.allowed, false, `Expected BLOCKED for ${label}: "${sample}"`);
    assert.ok(res.reason && res.reason.length > 0, `Expected friendly reason for ${label}`);
  } catch (err) {
    failed += 1;
    console.error("FAIL:", (err as Error).message);
  }
}

for (const [label, sample] of ALLOWED_SAMPLES) {
  const res = checkPartyTextSafety(sample);
  try {
    assert.equal(
      res.allowed,
      true,
      `Expected ALLOWED for ${label}: "${sample}" (got rule=${res.matchedRule})`
    );
  } catch (err) {
    failed += 1;
    console.error("FAIL:", (err as Error).message);
  }
}

assert.equal(sanitizeDisplayText("he\u200Bllo world"), "hello world");

if (failed > 0) {
  console.error(`\nFAILED ${failed} safety checks`);
  process.exit(1);
}

console.log(
  `PASS: ${BLOCKED_SAMPLES.length} blocked samples rejected, ${ALLOWED_SAMPLES.length} harmless samples allowed, sanitizeDisplayText ok.`
);
