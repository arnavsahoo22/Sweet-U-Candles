import type { Metadata } from "next";
import { getPublishedProducts, getSavedProfile } from "@/lib/server/catalog";
import { getCurrentUser } from "@/lib/server/auth";
import { ScentDnaResults } from "@/components/scentdna/results";

export const metadata: Metadata = { title: "Your ScentDNA" };

export default async function ResultsPage() {
  const [products, user] = await Promise.all([getPublishedProducts(), getCurrentUser()]);
  const savedProfile = await getSavedProfile(user?.id);
  return <ScentDnaResults products={products} savedProfile={savedProfile} signedIn={Boolean(user)} />;
}
