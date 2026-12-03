import { customAlphabet } from "nanoid";

// Excludes visually ambiguous characters (0, O, 1, I, L) for projector legibility
const JOIN_CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const randomJoinSegment = customAlphabet(JOIN_CODE_ALPHABET, 6);

export function generateJoinCode(
  existingCodes: Set<string> = new Set(),
  length = 6
): string {
  const generator =
    length === 6 ? randomJoinSegment : customAlphabet(JOIN_CODE_ALPHABET, length);

  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate = generator();
    if (!existingCodes.has(candidate)) {
      return candidate;
    }
  }
  throw new Error("Unable to generate unique session join code");
}

/**
 * Generates a unique 4-digit numeric Player ID ("1000".."9999") within a session.
 */
export function generatePlayerCode(existingCodesInSession: Set<string>): string {
  for (let attempt = 0; attempt < 200; attempt++) {
    const num = Math.floor(1000 + Math.random() * 9000);
    const code = String(num);
    if (!existingCodesInSession.has(code)) {
      return code;
    }
  }

  // Deterministic fallback scan across 9,000 possible 4-digit codes
  for (let num = 1000; num <= 9999; num++) {
    const code = String(num);
    if (!existingCodesInSession.has(code)) {
      return code;
    }
  }

  throw new Error("Session has reached maximum 4-digit player ID capacity");
}
