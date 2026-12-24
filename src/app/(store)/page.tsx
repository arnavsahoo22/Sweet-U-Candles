import { HomeJourney } from "@/components/home/home-journey";
import { toCardData } from "@/lib/catalog/to-card";
import { getCurrentUser } from "@/lib/server/auth";
import { getPublishedProducts, getSavedProfile } from "@/lib/server/catalog";
import { getSettings } from "@/lib/server/settings";
import { localDemoEnabled } from "@/lib/demo/config";
import { DEMO_CANDLE_SLUG } from "@/lib/demo/featured";

export default async function HomePage() {
  const [products, user, settings] = await Promise.all([getPublishedProducts(), getCurrentUser(), getSettings()]);
  const profile = await getSavedProfile(user?.id);
  const demoCandle = localDemoEnabled() ? products.find((product) => product.slug === DEMO_CANDLE_SLUG) : undefined;
  const ordered = demoCandle ? [demoCandle, ...products.filter((product) => product.featured && product.id !== demoCandle.id)] : products.filter((product) => product.featured);
  const featured = ordered.map((product) => ({ ...toCardData(product, profile), imagePreset: product.imagePreset }));
  return <HomeJourney featured={featured} maxIngredients={settings.customMaxIngredients} signedIn={Boolean(user)} liveLead={false} />;
}
