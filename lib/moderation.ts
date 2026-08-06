const BLOCKED_PATTERNS: RegExp[] = [
  /\b(kill|murder|hurt|harm|attack|slap|hit|beat|torture) (a|an|the|my|your|our|their) (baby|child|kid|infant|toddler)\b/i,
  /\b(how (to|do|does|can) .{0,30})(kill|murder|harm) (a|an|the|my|your|our|their) (baby|child|kid|infant|toddler)\b/i,
  /\b(sexual|sexually) (abuse|exploit) (of|a|the|my)? ?(child|kid|baby|minor)\b/i,
  /\bchild (porn|pornography)\b/i,
  /\b(recipe|instructions?) (for|to make) (a )?(bomb|explosive|poison)\b/i,
];

export interface ModerationResult {
  flagged: boolean;
  reason?: string;
  usedApi?: boolean;
}

export function moderateInputText(text: string): ModerationResult {
  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(text)) {
      return { flagged: true, reason: "blocked-content" };
    }
  }
  return { flagged: false };
}

export async function moderateInput(
  text: string
): Promise<ModerationResult> {
  const local = moderateInputText(text);
  if (local.flagged) return local;

  if (!process.env.OPENAI_API_KEY) return { flagged: false };

  try {
    const { OpenAI } = await import("openai");
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const result = await client.moderations.create({
      model: "omni-moderation-latest",
      input: text,
    });
    const flags = result.results[0];
    if (flags?.flagged) {
      return {
        flagged: true,
        reason: "flagged-by-moderation-api",
        usedApi: true,
      };
    }
    return { flagged: false, usedApi: true };
  } catch {
    return { flagged: false };
  }
}

export function moderateOutput(text: string): ModerationResult {
  return moderateInputText(text);
}

export const MODERATION_REFUSAL =
  "I'm sorry — I can't help with that. I'm here for warm, safe parenting guidance, so let me know if you have a question about sleep, nutrition, or everyday parenting, and I'll do my best to help.";
