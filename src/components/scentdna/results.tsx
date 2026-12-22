"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight, Check, FlaskConical, RotateCcw, Sparkles } from "lucide-react";
import type { StorefrontProduct } from "@/lib/server/catalog";
import { useHydrated, useScentStore } from "@/lib/stores/scent-store";
import { saveScentProfileAction } from "@/lib/actions/account";
import { compatibility, dominantDimensions, profileToPercentages, type ScentProfile } from "@/lib/domain/fragrance";
import { explainProfile } from "@/lib/domain/scentdna";
import { rankMatches } from "@/lib/domain/catalog-search";
import { DIMENSION_COLORS, DIMENSION_LABELS, SCENT_DIMENSIONS } from "@/lib/domain/constants";
import { ProfilePetals } from "@/components/store/profile-chart";
import { ProductCard } from "@/components/store/product-card";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/toast";

export function ScentDnaResults({ products, savedProfile, signedIn }: { products: StorefrontProduct[]; savedProfile: ScentProfile | null; signedIn: boolean }) {
  const hydrated = useHydrated();
  const localProfile = useScentStore((s) => s.profile);
  const answers = useScentStore((s) => s.answers);
  const profile = (hydrated ? localProfile : null) ?? savedProfile;
  const [savedNow, setSavedNow] = useState(false);
  const [pending, start] = useTransition();

  const matches = useMemo(() => (profile ? rankMatches(products, profile, null).slice(0, 6) : []), [products, profile]);

  if (!hydrated && !savedProfile) return <div className="min-h-[60vh]" aria-busy="true" />;
  if (!profile) {
    return (
      <EmptyState icon={<Sparkles />} title="No ScentDNA yet" action={<ButtonLink href="/scentdna">Take the quiz</ButtonLink>} className="py-24">
        Answer seven picture questions to see your fragrance profile and the candles that suit it.
      </EmptyState>
    );
  }

  const percentages = profileToPercentages(profile);
  const dominant = dominantDimensions(profile, 2);
  const alreadySaved = savedNow || (savedProfile !== null && compatibility(profile, savedProfile) >= 99.9);
  const canSave = Boolean(localProfile) && Object.keys(answers).length > 0;

  const save = () =>
    start(async () => {
      const result = await saveScentProfileAction(answers);
      if (result.ok) {
        setSavedNow(true);
        toast.success(result.message ?? "Saved.");
      } else toast.error(result.error);
    });

  return (
    <>
      <section className="relative overflow-hidden bg-plum text-ivory">
        <div className="mx-auto grid max-w-[1240px] items-center gap-10 px-5 py-14 md:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:py-20">
          <div className="relative mx-auto w-full max-w-[420px] [animation:fade-in_700ms_var(--ease-out-expo)_both]">
            <ProfilePetals profile={profile} tone="dark" className="w-full" />
          </div>
          <div>
            <p className="font-display text-lg italic text-mauve">Your ScentDNA</p>
            <h1 className="mt-2 font-display text-[clamp(2.25rem,4.5vw,3.75rem)] leading-[1.05] text-ivory">
              {dominant.map((d) => d.label).join(" & ")}
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-ivory/85">{explainProfile(profile)}</p>
            <ul className="mt-8 grid max-w-md grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-3" aria-label="Fragrance family breakdown">
              {SCENT_DIMENSIONS.map((d) => (
                <li key={d} className="text-sm">
                  <span className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-ivory/80"><span className="size-2 rounded-full" style={{ background: DIMENSION_COLORS[d] }} />{DIMENSION_LABELS[d]}</span>
                    <span className="tabular font-semibold">{percentages[d]}%</span>
                  </span>
                  <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-white/10">
                    <span className="block h-full rounded-full" style={{ width: `${percentages[d]}%`, background: DIMENSION_COLORS[d] }} />
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-10 flex flex-wrap gap-3">
              <ButtonLink href="#matches" variant="tertiary" size="lg">Discover my matches <ArrowDown className="size-4" aria-hidden /></ButtonLink>
              <ButtonLink href="/scent-lab?from=dna" variant="secondary" size="lg" className="border-ivory/40 text-ivory hover:bg-white/10">
                <FlaskConical className="size-4" aria-hidden /> Create my scent
              </ButtonLink>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              {alreadySaved ? (
                <span className="flex items-center gap-1.5 text-ivory/80"><Check className="size-4 text-mauve" aria-hidden /> Saved to your account</span>
              ) : signedIn ? (
                canSave && <Button variant="ghost" size="sm" onClick={save} loading={pending} className="text-ivory hover:bg-white/10">Save to my account</Button>
              ) : (
                <Link href="/login?next=/scentdna/results" className="font-semibold text-ivory underline-offset-4 hover:underline">Sign in to save this profile</Link>
              )}
              <Link href="/scentdna" onClick={() => useScentStore.getState().reset()} className="inline-flex items-center gap-1.5 text-ivory/70 hover:text-ivory">
                <RotateCcw className="size-3.5" aria-hidden /> Retake
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section id="matches" aria-labelledby="matches-heading" className="mx-auto max-w-[1240px] scroll-mt-24 px-5 py-16 md:px-8 md:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="matches-heading" className="display-md text-plum">Your closest matches</h2>
            <p className="mt-2 max-w-xl text-ink-muted">Ranked by how closely each candle&apos;s fragrance profile matches yours. In-stock candles come first.</p>
          </div>
          <Link href="/shop?sort=match" className="inline-flex items-center gap-1.5 text-sm font-semibold text-amethyst hover:underline">
            Shop the full collection by match <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <ul className="mt-10 grid grid-cols-1 gap-x-7 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {matches.map((m) => {
            const p = m.product as StorefrontProduct;
            return (
              <li key={p.id}>
                <ProductCard
                  product={{
                    id: p.id, slug: p.slug, name: p.name, tagline: p.tagline, family: p.family, imagePreset: p.imagePreset, imagePath: p.imagePath,
                    fromPriceCents: m.fromPriceCents, variants: p.variants, match: m.match, promotionLabel: p.promotion?.label ?? null,
                  }}
                />
              </li>
            );
          })}
        </ul>
        <div className="mt-16 flex flex-col items-start justify-between gap-6 rounded-2xl bg-lilac px-6 py-8 text-plum md:flex-row md:items-center md:px-10">
          <div>
            <p className="font-display text-2xl">Nothing quite you? Blend it.</p>
            <p className="mt-1 text-sm text-plum/80">The Scent Lab builds a three-ingredient recipe from this profile that you can fine-tune.</p>
          </div>
          <ButtonLink href="/scent-lab?from=dna">Create my scent <ArrowRight className="size-4" aria-hidden /></ButtonLink>
        </div>
      </section>
    </>
  );
}
