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
    hint: "Which of these places would you most like to visit?",
    answers: [
      { id: "forest", label: "Pine forest after rain", caption: "A wet trail with pine trees and moss.", vector: { woody: 5, earthy: 4, fresh: 2 } },
      { id: "coast", label: "Coastline at sunrise", caption: "A sandy beach with gentle waves.", vector: { fresh: 6, citrus: 2, earthy: 1, floral: 1 } },
      { id: "garden", label: "Garden in full bloom", caption: "Pink flowers warming in the sun.", vector: { floral: 7, fresh: 2, sweet: 1 } },
      { id: "orchard", label: "Sunny citrus orchard", caption: "Ripe oranges hanging from leafy trees.", vector: { citrus: 6, fresh: 2, sweet: 2 } },
    ],
  },
  {
    id: "season",
    prompt: "Which season feels most like you?",
    hint: "Pick the seasonal scene that feels most like you.",
    answers: [
      { id: "spring", label: "Early spring", caption: "New blossoms by an open window.", vector: { floral: 5, fresh: 4, citrus: 1 } },
      { id: "summer", label: "Hot summer day", caption: "An iced lemonade in the sunshine.", vector: { citrus: 5, fresh: 4, sweet: 1 } },
      { id: "autumn", label: "Autumn evening", caption: "Crisp leaves and a heavy sweater.", vector: { woody: 4, sweet: 3, earthy: 3 } },
      { id: "winter", label: "Deep winter", caption: "Snow outside and a warm fireplace inside.", vector: { woody: 4, sweet: 4, earthy: 2 } },
    ],
  },
  {
    id: "atmosphere",
    prompt: "Choose the weather outside your window.",
    hint: "The kind of day you would happily stay in for.",
    answers: [
      { id: "rain", label: "Morning rain", caption: "Rain on the glass and a wet garden path.", vector: { fresh: 4, earthy: 5, woody: 1 } },
      { id: "golden", label: "Golden afternoon", caption: "Warm light across the floor.", vector: { sweet: 4, citrus: 3, floral: 3 } },
      { id: "mist", label: "Mist over the hills", caption: "Low fog drifting between green hills.", vector: { earthy: 4, woody: 3, fresh: 3 } },
      { id: "snow", label: "First snowfall", caption: "Fresh snow dusting the tree branches.", vector: { fresh: 4, woody: 4, sweet: 2 } },
    ],
  },
  {
    id: "treat",
    prompt: "Which treat would you pick?",
    hint: "Imagine taking the first bite or sip.",
    answers: [
      { id: "pastry", label: "Warm pastries", caption: "Flaky, buttery croissants fresh from the oven.", vector: { sweet: 8, woody: 1, earthy: 1 } },
      { id: "sorbet", label: "Citrus sorbet", caption: "A scoop of tart, frozen lemon dessert.", vector: { citrus: 7, fresh: 2, sweet: 1 } },
      { id: "tea", label: "Herbal tea", caption: "Chamomile, mint and honey.", vector: { earthy: 4, floral: 3, fresh: 3 } },
      { id: "chocolate", label: "Dark chocolate & spice", caption: "Cocoa, clove and cinnamon.", vector: { sweet: 4, woody: 3, earthy: 3 } },
    ],
  },
  {
    id: "memory",
    prompt: "Which memory would you keep in a jar?",
    hint: "Which moment would you most like to relive?",
    answers: [
      { id: "kitchen", label: "Baking with family", caption: "Cutting cookie shapes at a floury counter.", vector: { sweet: 6, woody: 2, citrus: 2 } },
      { id: "campfire", label: "A night by the campfire", caption: "Smoke, cedar and starlight.", vector: { woody: 6, earthy: 4 } },
      { id: "market", label: "A flower market stroll", caption: "Buckets of peonies and roses.", vector: { floral: 7, fresh: 2, citrus: 1 } },
      { id: "breeze", label: "A walk by the water", caption: "A breezy path beside blue water.", vector: { fresh: 7, citrus: 2, earthy: 1 } },
    ],
  },
  {
    id: "unwind",
    prompt: "How do you unwind at the end of the day?",
    hint: "Pick the evening activity that helps you relax.",
    answers: [
      { id: "reading", label: "Reading under a blanket", caption: "A good book and a soft knit blanket.", vector: { sweet: 4, woody: 4, earthy: 2 } },
      { id: "dinner", label: "Dinner with friends", caption: "A full table and loud laughter.", vector: { citrus: 4, sweet: 3, floral: 3 } },
      { id: "stillness", label: "Stretching in silence", caption: "Gentle stretches on a yoga mat.", vector: { earthy: 4, fresh: 4, floral: 2 } },
      { id: "bath", label: "A long, warm bath", caption: "Steam, soft towels, no phone.", vector: { floral: 5, fresh: 3, sweet: 2 } },
    ],
  },
  {
    id: "space",
    prompt: "Describe the room you would love to live in.",
    hint: "Which of these rooms would you feel most at home in?",
    answers: [
      { id: "cabin", label: "A timber cabin", caption: "Wooden walls, overhead beams and a stove.", vector: { woody: 6, earthy: 4 } },
      { id: "studio", label: "A bright, airy studio", caption: "White walls and tall windows.", vector: { fresh: 5, citrus: 5 } },
      { id: "cottage", label: "A romantic cottage", caption: "Linen curtains and climbing roses.", vector: { floral: 6, sweet: 4 } },
      { id: "shore", label: "A house by the shore", caption: "Driftwood, blue glass, sea air.", vector: { fresh: 6, floral: 2, citrus: 2 } },
    ],
  },
];

export function findAnswer(questionId: string, answerId: string): ScentAnswer | undefined {
  return SCENTDNA_QUESTIONS.find((q) => q.id === questionId)?.answers.find((a) => a.id === answerId);
}
