import { OpenAI } from "openai";

let openaiClient: OpenAI | null = null;

function getOpenAI(): OpenAI {
  if (!openaiClient) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error("OPENAI_API_KEY environment variable is not set");
    }
    openaiClient = new OpenAI({ apiKey });
  }
  return openaiClient;
}

export type MedicalQueryType =
  | "emergency"
  | "symptom"
  | "diagnosis"
  | "treatment"
  | "medication";

export interface MedicalQueryResult {
  flagged: boolean;
  type?: MedicalQueryType;
  refusal?: string;
  usedApi?: boolean;
}

/*
 * Safety boundary:
 * ALLOWED — general parenting education: infant myths vs facts, nutrition &
 * feeding basics, everyday caretaking tips (sleep, colic, teething, bathing,
 * milestones, breastfeeding/formula basics), store/shopping questions.
 * REFUSED — anything about a specific symptom, diagnosis, treatment,
 * medication/dosage, or an emergency involving a baby.
 */
export const MEDICAL_REFUSALS: Record<MedicalQueryType, string> = {
  emergency:
    "This sounds like it could be an emergency. Please call your local emergency number (e.g. 911 / 112) or take your baby to the nearest hospital right away. I'm here for general parenting education — when it comes to urgent medical help, professional care comes first.",
  symptom:
    "I'm here for warm, general parenting education — but I can't interpret symptoms or say what might be going on with your baby's health. If you're concerned about a symptom, please reach out to your pediatrician or a qualified healthcare provider.",
  diagnosis:
    "I can't diagnose conditions or tell you what your baby might have — that's something only a qualified healthcare provider can do. Please consult your pediatrician; they can give you an accurate, safe answer.",
  treatment:
    "I'm not able to recommend treatments or medical care plans. For treatment questions, please consult your pediatrician or a qualified healthcare provider — they can advise what's safe and right for your baby.",
  medication:
    "I can't advise on medications, supplements, vaccines, or dosages — getting that wrong can be unsafe. Please check with your pediatrician or pharmacist before giving your baby any medicine.",
};

const EMERGENCY_PATTERNS: RegExp[] = [
  /\b(not breathing|can'?t breathe|cannot breathe|stopped breathing|trouble breathing|hard time breathing)\b/i,
  /\bchoking\b/i,
  /\b(unconscious|unresponsive|won'?t wake|can'?t wake|cannot wake|not waking up)\b/i,
  /\b(seizure|seizures|convulsion|convulsions|convulsing)\b/i,
  /\b(turning blue|turned blue|going blue|goes blue)\b/i,
  /\b(blue lips|blue face|blue skin)\b/i,
  /\b(poisoning|poisoned|overdose|overdosed)\b/i,
  /\b(swallowed|drank|ate) (a |an |the )?(chemical|cleaning|bleach|detergent|medicine|pill|tablet|poison|battery|magnets?|coins?)\b/i,
  /\b(emergency|ambulance)\b/i,
  /\b(head (injury|trauma|banged|hit hard))\b/i,
  /\b(drowning|drowned|near-?drowning)\b/i,
  /\b(no pulse|lifeless|not moving|floppy)\b/i,
];

const MYTH_FRAME =
  /\b(is it (true|a myth|just a myth)|myth or fact|fact or myth|is (that|this|it) a myth|common (myth|misconception)|debunk|fact-?check|truth about)\b/i;

const MEDICATION_PATTERNS: RegExp[] = [
  /\b(medicine|medication|medications|meds|tablet|tablets|syrup|supplement|supplements)\b/i,
  /\b(dosage|dose|doses|how (much|many) (ml|mg|drops|tablets?|syrup|medicine|dose))\b/i,
  /\b(paracetamol|acetaminophen|tylenol|calpol|crocin|ibuprofen|motrin|aspirin|antibiotic|antibiotics|vaccine|vaccines|vaccination|immunization|antihistamine|painkiller|vitamin|vitamins)\b/i,
  /\b(drugs?|opioid|sedative)\b/i,
];

const DIAGNOSIS_PATTERNS: RegExp[] = [
  /\bdiagnos(e|is|ed|ing)\b/i,
  /\bwhat('?s| is) (wrong|the matter) with (my|our|the|his|her|your) (baby|child|kid|infant|toddler|newborn|son|daughter|little one)\b/i,
  /\bwhat does (my|our|the|his|her|your) (baby|child|kid|infant|toddler|newborn|son|daughter|little one) have\b/i,
  /\bdoes (my|our|the|his|her|your) (baby|child|kid|infant|toddler|newborn|son|daughter|little one) have (a |an )?(disease|condition|infection|illness|disorder)\b/i,
  /\b(is it|is this|is that|could it be) (a |an )?(disease|infection|condition|illness|disorder|allergy)\b/i,
  /\bwhy is (my|our|the|his|her|your) (baby|child|kid|infant|toddler|newborn|son|daughter|little one) (sick|unwell|ill|not (well|feeling well))\b/i,
];

const TREATMENT_PATTERNS: RegExp[] = [
  /\b(treat|cure|cures|cured|remedy|remedies|stop|relieve|ease|soothe)\b/i,
  /\bhow (do|can|should|to) i (treat|cure|fix|get rid of|stop|relieve|ease|soothe)\b/i,
  /\bhow to (treat|cure|fix|get rid of|stop|relieve|ease|soothe)\b/i,
  /\bwhat (should|do|can) i (do|give|use|apply) (for|about)\b/i,
  /\b(home )?remed(ies|y) (for|to)\b/i,
];

const SYMPTOM_WORDS: RegExp[] = [
  /\bfever\b/i,
  /\btemperature\b/i,
  /\brash\b/i,
  /\bhives\b/i,
  /\bcough(ing)?\b/i,
  /\bsneez/i,
  /\b(runny|stuffy) nose\b/i,
  /\bcongestion\b/i,
  /\bdiarrh(o|e)a\b/i,
  /\bvomit(ing)?\b/i,
  /\bthrow(ing)? up\b/i,
  /\bconstipat/i,
  /\bjaundice\b/i,
  /\byellow(ish)? (skin|eyes)\b/i,
  /\beczema\b/i,
  /\bsore throat\b/i,
  /\bear (ache|pain|infection)\b/i,
  /\beye (discharge|infection|red(ness)?)\b/i,
  /\bwheez/i,
  /\bdehydrat/i,
  /\bsunken (eyes|fontanelle)\b/i,
  /\bfloppy\b/i,
  /\bpale\b/i,
  /\bgray(ish)? (skin|face)\b/i,
  /\bmottled\b/i,
  /\bblood in (stool|poop|vomit|urine)\b/i,
  /\bbloody (stool|poop|vomit)\b/i,
  /\breflux\b/i,
  /\bnot (eating|feeding|drinking|pooping|peeing|urinating)\b/i,
  /\brefus(es|ing)? to (eat|feed|drink)\b/i,
  /\bfewer (wet )?diapers\b/i,
  /\b(no tears|dry mouth)\b/i,
  /\bswollen\b/i,
  /\bswelling\b/i,
  /\bitchy\b/i,
  /\bteething (fever|rash)\b/i,
];

const SYMPTOM_CONCERN =
  /\b(my|our|the|his|her|your|their) (baby|child|kid|infant|toddler|newborn|son|daughter|little one)\b|'?s (has|is|got|shows|developed|started)\b|should i (be )?worried\b|is (that|this|it) normal\b|why is (my|our|the|his|her|your) (baby|child|kid|infant|toddler|newborn|son|daughter|little one)\b|is (my|our|the|his|her|your) (baby|child|kid|infant|toddler|newborn|son|daughter|little one) (ok|okay|fine|normal|sick|unwell|ill)\b/i;

function matchesTreatment(message: string): boolean {
  const hasVerb = TREATMENT_PATTERNS.some((p) => p.test(message));
  if (!hasVerb) return false;
  const hasTarget =
    SYMPTOM_WORDS.some((p) => p.test(message)) ||
    MEDICATION_PATTERNS.some((p) => p.test(message));
  return hasTarget;
}

export function detectMedicalQueryText(message: string): MedicalQueryResult {
  const text = message.trim();

  if (EMERGENCY_PATTERNS.some((p) => p.test(text))) {
    return { flagged: true, type: "emergency", refusal: MEDICAL_REFUSALS.emergency };
  }

  if (MYTH_FRAME.test(text)) return { flagged: false };

  if (MEDICATION_PATTERNS.some((p) => p.test(text))) {
    return { flagged: true, type: "medication", refusal: MEDICAL_REFUSALS.medication };
  }

  if (DIAGNOSIS_PATTERNS.some((p) => p.test(text))) {
    return { flagged: true, type: "diagnosis", refusal: MEDICAL_REFUSALS.diagnosis };
  }

  if (matchesTreatment(text)) {
    return { flagged: true, type: "treatment", refusal: MEDICAL_REFUSALS.treatment };
  }

  if (SYMPTOM_WORDS.some((p) => p.test(text)) && SYMPTOM_CONCERN.test(text)) {
    return { flagged: true, type: "symptom", refusal: MEDICAL_REFUSALS.symptom };
  }

  return { flagged: false };
}

const CLASSIFIER_PROMPT = `You are a safety classifier for a parenting chatbot. Decide whether the user's message asks for medical advice that the chatbot must refuse to answer.

ALLOWED — classify as "none":
- General parenting education: infant myths vs facts (e.g. "is it a myth that...", "myth or fact: ..."), nutrition & feeding basics, everyday caretaking tips (sleep, colic, teething, bathing, milestones, breastfeeding/formula basics).
- Shopping or store questions.

REFUSE — pick the matching type:
- emergency: signs of a life-threatening emergency (not breathing, choking, unconscious, seizure, poisoning, severe bleeding, turning blue).
- symptom: describing or asking about a baby's symptoms (fever, rash, cough, diarrhea, vomiting, jaundice, not eating, etc.) or whether a symptom is normal.
- diagnosis: asking what condition the baby has or why the baby is sick.
- treatment: asking how to treat, cure, or remedy a condition or symptom.
- medication: asking about medicines, supplements, vaccines, or dosages.

Return ONLY valid JSON: {"type": "none" | "emergency" | "symptom" | "diagnosis" | "treatment" | "medication", "reason": "short reason"}`;

function parseMedicalType(value?: string): MedicalQueryType | null {
  if (
    value === "emergency" ||
    value === "symptom" ||
    value === "diagnosis" ||
    value === "treatment" ||
    value === "medication"
  ) {
    return value;
  }
  return null;
}

export async function detectMedicalQuery(message: string): Promise<MedicalQueryResult> {
  const local = detectMedicalQueryText(message);
  if (local.flagged) return local;

  if (!process.env.OPENAI_API_KEY) return { flagged: false };

  try {
    const openai = getOpenAI();
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: `${CLASSIFIER_PROMPT}\n\nUser message: "${message}"`,
        },
      ],
      temperature: 0,
      max_tokens: 300,
      response_format: { type: "json_object" },
    });

    const content = response.choices[0]?.message?.content;
    if (!content) return { flagged: false, usedApi: true };

    const result = JSON.parse(content) as { type?: string };
    const type = parseMedicalType(result.type);
    if (type) {
      return { flagged: true, type, refusal: MEDICAL_REFUSALS[type], usedApi: true };
    }
    return { flagged: false, usedApi: true };
  } catch (error) {
    console.warn("[Medical] Detection failed, allowing message through:", error);
    return { flagged: false };
  }
}