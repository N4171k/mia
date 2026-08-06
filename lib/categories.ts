import type { CategoryId } from "./types";

export interface Category {
  id: CategoryId;
  label: string;
  emoji: string;
  description: string;
  promptContext: string;
}

export const CATEGORIES: Category[] = [
  {
    id: "general",
    label: "General Parenting",
    emoji: "🧸",
    description: "Everyday parenting questions",
    promptContext:
      "The user selected the 'General Parenting' category. Focus on practical, everyday parenting guidance: behavior, routines, development milestones, and family logistics. Keep advice general and age-appropriate.",
  },
  {
    id: "sleep",
    label: "Sleep",
    emoji: "😴",
    description: "Baby & child sleep",
    promptContext:
      "The user selected the 'Sleep' category. Focus on safe-sleep practices, sleep routines, naps, night waking, and age-appropriate sleep expectations. Always respect safe-sleep guidelines (e.g., back to sleep, firm sleep surface) and defer medical questions (e.g., suspected sleep disorders) to a pediatrician.",
  },
  {
    id: "nutrition",
    label: "Nutrition",
    emoji: "🥕",
    description: "Feeding, weaning & nutrition",
    promptContext:
      "The user selected the 'Nutrition' category. Focus on feeding, weaning, introducing solids, picky eating, portion guidance, and balanced family meals. Never prescribe specific doses of supplements, vitamins, or medications — defer to a pediatrician.",
  },
  {
    id: "something-else",
    label: "Something Else",
    emoji: "🌼",
    description: "Anything else — checked against trusted sources",
    promptContext:
      "The user selected 'Something Else' (an open-ended query). Treat the question as open-ended: assess scope carefully, and if the question is parenting-adjacent, answer with the scoped trusted-source search context provided (if any). If it is out of scope, decline politely and suggest what M.I.A. can help with.",
  },
];

export function getCategory(id: string | null | undefined): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
}

export function isTrustedSearchCategory(id: string): boolean {
  return id === "something-else";
}
