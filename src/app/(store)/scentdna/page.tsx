import type { Metadata } from "next";
import { ScentDnaQuiz } from "@/components/scentdna/quiz";

export const metadata: Metadata = {
  title: "ScentDNA",
  description: "Seven short questions reveal the fragrance families you love and match you to candles.",
};

export default function ScentDnaPage() {
  return <ScentDnaQuiz />;
}
