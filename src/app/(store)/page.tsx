import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { HomeHero } from "@/components/store/home-hero";
import { CraftSection } from "@/components/store/craft-section";
import { ProductCard } from "@/components/store/product-card";
import { ProfilePetals } from "@/components/store/profile-chart";
import { ButtonLink } from "@/components/ui/button";
import { CandleIllustration } from "@/components/visualization";
import { getPublishedProducts, getSavedProfile } from "@/lib/server/catalog";
import { getCurrentUser } from "@/lib/server/auth";
import { getSettings } from "@/lib/server/settings";
import { toCardData } from "@/lib/catalog/to-card";
import { normalizeProfile } from "@/lib/domain/fragrance";

export default async function HomePage() {
  const [products, user, settings] = await Promise.all([getPublishedProducts(), getCurrentUser(), getSettings()]);
  const profile = await getSavedProfile(user?.id);
  const featured = products.filter((p) => p.featured).slice(0, 5);
  const [lead, ...rest] = featured.map((p) => toCardData(p, profile));
  const exampleProfile = normalizeProfile({ floral: 34, fresh: 24, sweet: 16, woody: 12, citrus: 9, earthy: 5 });

  return (
    <>
      <HomeHero />

      <CraftSection />

      <section aria-labelledby="featured-heading" className="mx-auto max-w-[1320px] px-5 py-24 md:px-8 lg:py-32">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h2 id="featured-heading" className="display-lg text-plum">This season&apos;s pours</h2>
            <p className="lede mt-3">A few of the candles our customers keep coming back for, each one hand-poured in small batches.</p>
          </div>
          <Link href="/shop" className="group inline-flex items-center gap-2 text-sm font-semibold text-amethyst-dark">
            Shop the full collection <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
          </Link>
        </div>
        {lead && (
          <div className="mt-14 grid gap-x-8 gap-y-14 md:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr]">
            <div className="md:col-span-2 lg:col-span-1 lg:row-span-2">
              <ProductCard product={lead} size="feature" priority />
            </div>
            {rest.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="dna-heading" className="bg-plum text-ivory">
        <div className="mx-auto grid max-w-[1320px] items-center gap-14 px-5 py-24 md:px-8 lg:grid-cols-[1fr_1fr] lg:py-28">
          <div className="max-w-xl">
            <p className="font-display text-xl italic text-amber">ScentDNA</p>
            <h2 id="dna-heading" className="display-lg mt-3">Seven questions. No perfume vocabulary required.</h2>
            <p className="mt-6 text-[1.0625rem] leading-relaxed text-ivory/80">
              Choose the places, seasons and small rituals that feel like you. ScentDNA turns your answers into a six-part fragrance profile, then ranks every candle by how closely it matches.
            </p>
            <ul className="mt-8 grid gap-3 text-sm text-ivory/85 sm:grid-cols-2">
              <li className="border-t border-ivory/15 pt-3">Matches ranked by compatibility, stock and budget</li>
              <li className="border-t border-ivory/15 pt-3">Send your profile to the Scent Lab as a starting blend</li>
            </ul>
            <div className="mt-10">
              <ButtonLink href="/scentdna" size="lg" className="bg-ivory text-plum hover:bg-lilac">
                Find my ScentDNA <ArrowRight className="size-4" aria-hidden />
              </ButtonLink>
            </div>
          </div>
          <div className="mx-auto w-full max-w-[440px]">
            <ProfilePetals profile={exampleProfile} tone="dark" />
            <p className="mt-2 text-center text-xs text-ivory/60">An example profile: mostly floral and fresh, with a sweet finish.</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="lab-heading" className="overflow-hidden bg-lilac-soft">
        <div className="mx-auto grid max-w-[1320px] items-center gap-12 px-5 py-24 md:px-8 lg:grid-cols-[1.1fr_1fr] lg:py-28">
          <div className="relative order-2 mx-auto aspect-square w-full max-w-[520px] lg:order-1" aria-hidden>
            <BlendComposition />
          </div>
          <div className="order-1 max-w-xl lg:order-2">
            <p className="font-display text-xl italic text-amethyst">Scent Lab</p>
            <h2 id="lab-heading" className="display-lg mt-3 text-plum">Blend a candle no one else owns.</h2>
            <p className="lede mt-6">
              Choose up to {settings.customMaxIngredients} fragrance oils, set the balance between them and watch the blend take shape. Every proportion change rebalances the rest, so your recipe always adds up to exactly 100%.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <ButtonLink href="/scent-lab" size="lg">
                Open the Scent Lab <ArrowRight className="size-4" aria-hidden />
              </ButtonLink>
              <ButtonLink href="/scentdna" size="lg" variant="tertiary">
                Start from my ScentDNA
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="story-heading" className="mx-auto grid max-w-[1320px] gap-12 px-5 py-24 md:grid-cols-[0.9fr_1.1fr] md:px-8 lg:py-32">
        <h2 id="story-heading" className="display-lg max-w-[14ch] text-plum">A local candle business, under one roof.</h2>
        <div className="max-w-[62ch] space-y-5 text-[1.0625rem] leading-relaxed text-ink-muted">
          <p>
            {settings.businessName} is a local candle business. This site puts the shop and the back office in the same place: every candle you browse, every blend you create and every order you place updates the same inventory and records the business manages.
          </p>
          <p>
            Questions about an order or a custom blend? Write to <a className="font-medium text-amethyst-dark underline decoration-mauve underline-offset-4" href={`mailto:${settings.contactEmail}`}>{settings.contactEmail}</a> or call {settings.contactPhone}.
          </p>
          <p className="text-sm text-ink-subtle">This is a demonstration build. Product details, burn times, prices and stock levels are sample data, not verified business records.</p>
        </div>
      </section>
    </>
  );
}

function BlendComposition() {
  const drops = [
    { name: "Vanilla Bean", pct: 50, color: "#E9D5B0", x: 34, y: 34, r: 26 },
    { name: "Lavender", pct: 30, color: "#A68CC8", x: 64, y: 30, r: 20 },
    { name: "Sandalwood", pct: 20, color: "#C08A5B", x: 52, y: 58, r: 16 },
  ];
  return (
    <div className="relative size-full">
      {drops.map((drop) => (
        <div key={drop.name} className="absolute rounded-full mix-blend-multiply" style={{ left: `${drop.x - drop.r}%`, top: `${drop.y - drop.r}%`, width: `${drop.r * 2}%`, height: `${drop.r * 2}%`, background: drop.color, opacity: 0.75 }}>
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
            <p className="tabular font-display text-3xl text-plum">{drop.pct}%</p>
            <p className="text-xs font-semibold text-plum/80">{drop.name}</p>
          </div>
        </div>
      ))}
      <div className="absolute bottom-0 right-[4%] w-[36%]">
        <CandleIllustration presetKey="signature" name="My Blend" className="h-auto w-full" title="" />
      </div>
    </div>
  );
}
