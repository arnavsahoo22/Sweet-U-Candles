// Turns ScentDNA answers into the 30 rungs of the DNA strand on screen, so the strand a visitor
// watches grow is a true picture of their answers rather than decoration.

import { SCENT_DIMENSIONS, type ScentDimension } from "./constants";
import { normalizeProfile, type ScentProfile } from "./fragrance";
import type { ScentAnswers } from "./scentdna";
import { SCENTDNA_QUESTIONS, findAnswer, type RawVector } from "./scentdna-questions";

export const RUNG_COUNT = 30;

/** One fragrance family per rung, from the foot of the strand up; null has not grown yet. */
export type ScentStrand = (ScentDimension | null)[];

/** Rungs [from, to) that belong to a question. Together the questions cover the whole strand. */
export function rungsOfQuestion(index: number): { from: number; to: number } {
  const total = SCENTDNA_QUESTIONS.length;
  return { from: Math.floor((index * RUNG_COUNT) / total), to: Math.floor(((index + 1) * RUNG_COUNT) / total) };
}

/** Shares `count` rungs between the families by weight (largest remainder), strongest family first. */
export function shareRungs(vector: RawVector, count: number): ScentDimension[] {
  const weights = normalizeProfile(vector);
  const shares = SCENT_DIMENSIONS.map((dimension) => {
    const exact = weights[dimension] * count;
    return { dimension, exact, rungs: Math.floor(exact) };
  });
  const left = count - shares.reduce((sum, share) => sum + share.rungs, 0);
  const byRemainder = [...shares].sort((a, b) => b.exact - Math.floor(b.exact) - (a.exact - Math.floor(a.exact)));
  for (const share of byRemainder.slice(0, left)) share.rungs++;
  return shares.sort((a, b) => b.exact - a.exact).flatMap(({ dimension, rungs }) => Array<ScentDimension>(rungs).fill(dimension));
}

export function strandFromAnswers(answers: ScentAnswers): ScentStrand {
  return SCENTDNA_QUESTIONS.flatMap((question, index): ScentStrand => {
    const { from, to } = rungsOfQuestion(index);
    const answer = findAnswer(question.id, answers[question.id] ?? "");
    return answer ? shareRungs(answer.vector, to - from) : Array<null>(to - from).fill(null);
  });
}

/** For a saved profile whose separate answers are not at hand. */
export function strandFromProfile(profile: ScentProfile): ScentStrand {
  return shareRungs(profile, RUNG_COUNT);
}
