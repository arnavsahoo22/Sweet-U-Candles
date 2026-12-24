import type { Metadata } from "next";
import { getPublishedProducts, getSavedProfile } from "@/lib/server/catalog";
import { requireUser } from "@/lib/server/auth";
import { ScentDnaResults } from "@/components/scentdna/results";

export const metadata: Metadata = { title: "Your ScentDNA" };

export default async function ResultsPage() {
  const user = await requireUser("/scentdna/results");
  const [products, savedProfile] = await Promise.all([getPublishedProducts(), getSavedProfile(user.id)]);
  return <ScentDnaResults products={products} savedProfile={savedProfile} />;
}
