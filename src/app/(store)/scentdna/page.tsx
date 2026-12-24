import type { Metadata } from "next";
import { ScentDnaQuiz } from "@/components/scentdna/quiz";
import { requireUser } from "@/lib/server/auth";

export const metadata: Metadata = {
  title: "ScentDNA",
  description: "Seven short questions reveal the fragrance families you love and match you to candles.",
};

export default async function ScentDnaPage() {
  await requireUser("/scentdna");
  return <ScentDnaQuiz />;
}
