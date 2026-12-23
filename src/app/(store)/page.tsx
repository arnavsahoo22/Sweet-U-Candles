import { HomeJourney } from "@/components/home/home-journey";
import { toCardData } from "@/lib/catalog/to-card";
import { getCurrentUser } from "@/lib/server/auth";
import { getPublishedProducts, getSavedProfile } from "@/lib/server/catalog";
import { getSettings } from "@/lib/server/settings";

export default async function HomePage() {
  const [products, user, settings] = await Promise.all([getPublishedProducts(), getCurrentUser(), getSettings()]);
  const profile = await getSavedProfile(user?.id);
  const featured = products.filter((product) => product.featured).map((product) => ({ ...toCardData(product, profile), imagePreset: product.imagePreset }));
  return <HomeJourney featured={featured} maxIngredients={settings.customMaxIngredients} />;
}
