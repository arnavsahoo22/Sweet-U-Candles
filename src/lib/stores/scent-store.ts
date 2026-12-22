"use client";

import { useEffect, useState } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ScentProfile } from "@/lib/domain/fragrance";
import type { ScentAnswers } from "@/lib/domain/scentdna";

// Guest ScentDNA results live in localStorage so visitors can explore before creating an
// account; signed-in customers also save them to the database.
interface ScentState {
  answers: ScentAnswers;
  profile: ScentProfile | null;
  completedAt: string | null;
  setAnswer: (questionId: string, answerId: string) => void;
  complete: (profile: ScentProfile) => void;
  reset: () => void;
}

export const useScentStore = create<ScentState>()(
  persist(
    (set) => ({
      answers: {},
      profile: null,
      completedAt: null,
      setAnswer: (questionId, answerId) => set((s) => ({ answers: { ...s.answers, [questionId]: answerId } })),
      complete: (profile) => set({ profile, completedAt: new Date().toISOString() }),
      reset: () => set({ answers: {}, profile: null, completedAt: null }),
    }),
    { name: "suc-scentdna", version: 1 },
  ),
);

/** Avoids hydration mismatches: true only after the component has mounted in the browser. */
export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}
