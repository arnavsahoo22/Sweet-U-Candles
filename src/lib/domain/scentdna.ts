// ScentDNA profile algorithm.
//
// 1. Look up the weight vector of every selected answer.
// 2. Add the vectors together (unanswered or unknown answers are skipped).
// 3. Normalize the total so the six families sum to 100%.

import { SCENT_DIMENSIONS, type ScentDimension } from "./constants";
import { emptyProfile, normalizeProfile, type ScentProfile, dominantDimensions, profileToPercentages } from "./fragrance";
import { SCENTDNA_QUESTIONS, findAnswer } from "./scentdna-questions";

export type ScentAnswers = Record<string, string>; // questionId -> answerId

export interface ScentDnaResult {
  profile: ScentProfile;
  answeredCount: number;
  totalQuestions: number;
  isComplete: boolean;
}

export function aggregateAnswers(answers: ScentAnswers): ScentDnaResult {
  const total = emptyProfile();
  let answeredCount = 0;
  for (const question of SCENTDNA_QUESTIONS) {
    const answerId = answers[question.id];
    if (!answerId) continue;
    const answer = findAnswer(question.id, answerId);
    if (!answer) continue; // ignore tampered or outdated answer ids
    answeredCount++;
    for (const dimension of SCENT_DIMENSIONS) {
      const weight = answer.vector[dimension] ?? 0;
      if (Number.isFinite(weight) && weight > 0) total[dimension] += weight;
    }
  }
  return {
    profile: normalizeProfile(total),
    answeredCount,
    totalQuestions: SCENTDNA_QUESTIONS.length,
    isComplete: answeredCount === SCENTDNA_QUESTIONS.length,
  };
}

/** Only well-formed answers (known question + known answer) survive; used before saving. */
export function sanitizeAnswers(input: unknown): ScentAnswers {
  const clean: ScentAnswers = {};
  if (!input || typeof input !== "object") return clean;
  for (const [questionId, answerId] of Object.entries(input as Record<string, unknown>)) {
    if (typeof answerId === "string" && findAnswer(questionId, answerId)) clean[questionId] = answerId;
  }
  return clean;
}

export const FAMILY_PHRASES: Record<ScentDimension, string> = {
  floral: "soft petals and blooming gardens",
  woody: "cedar, sandalwood and quiet forests",
  sweet: "vanilla, amber and warm kitchens",
  fresh: "clean air, water and open windows",
  citrus: "bright peel and sunlit mornings",
  earthy: "rain on stone, moss and herbs",
};

/** A short human-readable explanation of a profile, built from deterministic templates. */
export function explainProfile(profile: ScentProfile): string {
  const dominant = dominantDimensions(profile, 2);
  const percentages = profileToPercentages(profile);
  const first = dominant[0];
  if (dominant.length === 1) {
    return `Your answers lean clearly ${first.label.toLowerCase()} (${percentages[first.dimension]}%). You are drawn to ${FAMILY_PHRASES[first.dimension]}.`;
  }
  const second = dominant[1];
  return `Your answers balance ${first.label.toLowerCase()} (${percentages[first.dimension]}%) with ${second.label.toLowerCase()} (${percentages[second.dimension]}%). You are drawn to ${FAMILY_PHRASES[first.dimension]}, softened by ${FAMILY_PHRASES[second.dimension]}.`;
}
