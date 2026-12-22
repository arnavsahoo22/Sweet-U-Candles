import type { Metadata } from "next";
import { ScentDnaQuiz } from "@/components/scentdna/quiz";

export const metadata: Metadata = {
  title: "ScentDNA",
  description: "Seven picture questions reveal the fragrance families you love and match you to candles.",
};

export default function ScentDnaPage() {
  return (
    <div className="mx-auto max-w-[1240px] px-5 pb-20 pt-10 md:px-8 md:pt-14">
      <header className="mb-10 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 border-b border-line pb-6">
        <h1 className="font-display text-3xl text-plum md:text-4xl">ScentDNA</h1>
        <p className="max-w-md text-sm text-ink-muted">No perfume vocabulary needed. Choose the picture that feels most like you; we translate it into six fragrance families.</p>
      </header>
      <ScentDnaQuiz />
    </div>
  );
}
