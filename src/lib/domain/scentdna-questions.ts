// ScentDNA questionnaire content and documented answer weights.
//
// Each answer carries a raw weight vector on a 0–10 scale across the six fragrance families.
// The questionnaire never asks about candle scents directly: it infers preference from places,
// seasons, food, memories and habits. Weights express "how strongly this experience evokes a
// family" and were chosen by hand for this project (they are not derived from a study).

import type { ScentDimension } from "./constants";

export type RawVector = Partial<Record<ScentDimension, number>>;

export interface ScentAnswer {
  id: string;
  label: string;
  caption: string;
  vector: RawVector;
}

export interface ScentQuestion {
  id: string;
  prompt: string;
  hint: string;
  answers: ScentAnswer[];
}

export const SCENTDNA_QUESTIONS: ScentQuestion[] = [
  {
    id: "landscape",
    prompt: "Where does your mind wander first?",
    hint: "Picture the place you would walk to if the afternoon were yours.",
    answers: [
      { id: "forest", label: "Pine forest after rain", caption: "Needles underfoot, cool bark, damp moss.", vector: { woody: 5, earthy: 4, fresh: 2 } },
      { id: "coast", label: "Coastline at first light", caption: "Salt air, pale sand, a quiet tide.", vector: { fresh: 6, citrus: 2, earthy: 1, floral: 1 } },
      { id: "garden", label: "Garden in full bloom", caption: "Petals warming in the sun.", vector: { floral: 7, fresh: 2, sweet: 1 } },
      { id: "orchard", label: "Sunlit citrus orchard", caption: "Bright peel and green leaves.", vector: { citrus: 6, fresh: 2, sweet: 2 } },
    ],
  },
  {
    id: "season",
    prompt: "Which season feels most like you?",
    hint: "Not your favorite weather. The season that matches your pace.",
    answers: [
      { id: "spring", label: "Early spring", caption: "Soft green, new buds, open windows.", vector: { floral: 5, fresh: 4, citrus: 1 } },
      { id: "summer", label: "High summer", caption: "Long evenings and cold lemonade.", vector: { citrus: 5, fresh: 4, sweet: 1 } },
      { id: "autumn", label: "Autumn evening", caption: "Crisp leaves and a heavy sweater.", vector: { woody: 4, sweet: 3, earthy: 3 } },
      { id: "winter", label: "Deep winter", caption: "Snow outside, spice and fire inside.", vector: { woody: 4, sweet: 4, earthy: 2 } },
    ],
  },
  {
    id: "atmosphere",
    prompt: "Choose the weather outside your window.",
    hint: "The kind of day you would happily stay in for.",
    answers: [
      { id: "rain", label: "Morning rain", caption: "Wet stone and a slow start.", vector: { fresh: 4, earthy: 5, woody: 1 } },
      { id: "golden", label: "Golden afternoon", caption: "Warm light across the floor.", vector: { sweet: 4, citrus: 3, floral: 3 } },
      { id: "mist", label: "Mist over the hills", caption: "Everything muted and still.", vector: { earthy: 4, woody: 3, fresh: 3 } },
      { id: "snow", label: "First snowfall", caption: "Clean, bright and very quiet.", vector: { fresh: 4, woody: 4, sweet: 2 } },
    ],
  },
  {
    id: "treat",
    prompt: "Pick something to savor.",
    hint: "Go with the one you can almost taste.",
    answers: [
      { id: "pastry", label: "Warm pastries", caption: "Butter, sugar and vanilla.", vector: { sweet: 8, woody: 1, earthy: 1 } },
      { id: "sorbet", label: "Citrus sorbet", caption: "Sharp, cold and zesty.", vector: { citrus: 7, fresh: 2, sweet: 1 } },
      { id: "tea", label: "Herbal tea", caption: "Chamomile, mint and honey.", vector: { earthy: 4, floral: 3, fresh: 3 } },
      { id: "chocolate", label: "Dark chocolate & spice", caption: "Cocoa, clove and cinnamon.", vector: { sweet: 4, woody: 3, earthy: 3 } },
    ],
  },
  {
    id: "memory",
    prompt: "Which memory would you keep in a jar?",
    hint: "The one that comes back when you are not looking for it.",
    answers: [
      { id: "kitchen", label: "Baking with family", caption: "Flour on the counter, oven humming.", vector: { sweet: 6, woody: 2, citrus: 2 } },
      { id: "campfire", label: "A night by the campfire", caption: "Smoke, cedar and starlight.", vector: { woody: 6, earthy: 4 } },
      { id: "market", label: "A flower market stroll", caption: "Buckets of peonies and roses.", vector: { floral: 7, fresh: 2, citrus: 1 } },
      { id: "breeze", label: "A walk by the water", caption: "Wind, light and open space.", vector: { fresh: 7, citrus: 2, earthy: 1 } },
    ],
  },
  {
    id: "unwind",
    prompt: "How do you unwind at the end of the day?",
    hint: "Your real evening, not the ideal one.",
    answers: [
      { id: "reading", label: "Reading under a blanket", caption: "One more chapter, then another.", vector: { sweet: 4, woody: 4, earthy: 2 } },
      { id: "dinner", label: "Dinner with friends", caption: "A full table and loud laughter.", vector: { citrus: 4, sweet: 3, floral: 3 } },
      { id: "stillness", label: "Stretching in silence", caption: "Slow breaths and an open mat.", vector: { earthy: 4, fresh: 4, floral: 2 } },
      { id: "bath", label: "A long, warm bath", caption: "Steam, soft towels, no phone.", vector: { floral: 5, fresh: 3, sweet: 2 } },
    ],
  },
  {
    id: "space",
    prompt: "Describe the room you would love to live in.",
    hint: "Think about the light and the materials.",
    answers: [
      { id: "cabin", label: "A timber cabin", caption: "Exposed beams and a wood stove.", vector: { woody: 6, earthy: 4 } },
      { id: "studio", label: "A bright, airy studio", caption: "White walls and tall windows.", vector: { fresh: 5, citrus: 5 } },
      { id: "cottage", label: "A romantic cottage", caption: "Linen curtains and climbing roses.", vector: { floral: 6, sweet: 4 } },
      { id: "shore", label: "A house by the shore", caption: "Driftwood, blue glass, sea air.", vector: { fresh: 6, floral: 2, citrus: 2 } },
    ],
  },
];

export function findAnswer(questionId: string, answerId: string): ScentAnswer | undefined {
  return SCENTDNA_QUESTIONS.find((q) => q.id === questionId)?.answers.find((a) => a.id === answerId);
}
