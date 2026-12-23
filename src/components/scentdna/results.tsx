"use client";

import Link from "next/link";
import { useMemo, useRef, useState, useTransition } from "react";
import { ArrowDown, ArrowRight, Check, FlaskConical, RotateCcw, Sparkles } from "lucide-react";
import { useMotionValueEvent, useScroll } from "motion/react";
import { ProductCard } from "@/components/store/product-card";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/toast";
import { useStageLeavesWith, useStageScene, type StageScene } from "@/components/visualization";
import { saveScentProfileAction } from "@/lib/actions/account";
import { toCardData } from "@/lib/catalog/to-card";
import { rankMatches } from "@/lib/domain/catalog-search";
import { DIMENSION_COLORS } from "@/lib/domain/constants";
import { compatibility, dominantDimensions, profileToPercentages, rankDimensions, type ScentProfile } from "@/lib/domain/fragrance";
import { scentPersonality } from "@/lib/domain/scent-leads";
import { strandFromAnswers, strandFromProfile } from "@/lib/domain/scent-strand";
import { aggregateAnswers, explainProfile, type ScentAnswers } from "@/lib/domain/scentdna";
import type { StorefrontProduct } from "@/lib/server/catalog";
import { useHydrated, useScentStore } from "@/lib/stores/scent-store";
import { LeadForm } from "./lead-form";
import { StrandPoster } from "./strand-poster";

interface ResultsProps {
  products: StorefrontProduct[];
  savedProfile: ScentProfile | null;
  signedIn: boolean;
}

export function ScentDnaResults({ products, savedProfile, signedIn }: ResultsProps) {
  const hydrated = useHydrated();
  const localProfile = useScentStore((s) => s.profile);
  const answers = useScentStore((s) => s.answers);
  const profile = (hydrated ? localProfile : null) ?? savedProfile;
  const matches = useMemo(() => (profile ? rankMatches(products, profile, null).slice(0, 6) : []), [products, profile]);

  if (!hydrated && !savedProfile) return <div className="min-h-dvh" aria-busy="true" />;
  if (!profile) {
    return (
      <EmptyState icon={<Sparkles />} title="No ScentDNA yet" action={<ButtonLink href="/scentdna">Take the quiz</ButtonLink>} className="py-24">
        Answer seven short questions to see your fragrance profile and the candles that suit it.
      </EmptyState>
    );
  }

  return (
    <>
      <Reveal profile={profile} answers={hydrated && localProfile ? answers : {}} savedProfile={savedProfile} signedIn={signedIn} />
      <section id="matches" aria-labelledby="matches-heading" className="mx-auto max-w-[1400px] scroll-mt-24 px-5 py-16 md:px-10 md:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="matches-heading" className="display-md text-ink">Your closest matches</h2>
            <p className="mt-2 max-w-xl text-ink-muted">Ranked by how closely each candle&apos;s fragrance profile matches yours. In-stock candles come first.</p>
          </div>
          <Link href="/shop?sort=match" className="inline-flex items-center gap-1.5 text-sm font-semibold text-rose-deep hover:underline">
            Shop everything by match <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <ul className="mt-10 grid grid-cols-1 gap-x-7 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {matches.map(({ product }) => (
            <li key={product.id}>
              <ProductCard product={toCardData(product as StorefrontProduct, profile)} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

/** Two screens over the finished strand: who you are, then what it is made of and the sign-up. */
function Reveal({ profile, answers, savedProfile, signedIn }: { profile: ScentProfile; answers: ScentAnswers; savedProfile: ScentProfile | null; signedIn: boolean }) {
  const sectionRef = useRef<HTMLElement>(null);
  const [close, setClose] = useState(false);
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (progress) => setClose(progress > 0.45));

  const complete = aggregateAnswers(answers).isComplete;
  const strand = useMemo(() => (complete ? strandFromAnswers(answers) : strandFromProfile(profile)), [complete, answers, profile]);
  const dominant = dominantDimensions(profile, 2);
  const mood = dominant[0].dimension;
  useStageLeavesWith(sectionRef);
  useStageScene(useMemo((): StageScene => ({ kind: "scentdna", strand, focusRung: strand.length / 2, view: close ? "detail" : "result", mood }), [strand, close, mood]));

  const personality = scentPersonality(profile);
  const percentages = profileToPercentages(profile);
  return (
    <section ref={sectionRef} className="relative -mt-[4.5rem]">
      <div className="sticky top-0 h-0"><div className="relative h-dvh"><StrandPoster /></div></div>
      <div className="absolute inset-0 bg-linear-to-r from-shell/90 from-50% to-shell/55 lg:hidden" aria-hidden />

      <div className="relative mx-auto flex min-h-dvh max-w-[1400px] flex-col justify-center px-5 pb-8 pt-24 md:px-10">
        <div className="rise-in lg:max-w-[38rem]">
          <p className="text-lg text-rose-deep">Your scent personality</p>
          <h1 className="display-lg mt-2 text-ink">{personality.name}</h1>
          <p className="mt-4 font-display text-2xl leading-tight text-ink">{personality.line}</p>
          <p className="lede mt-4">{explainProfile(profile)}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <ButtonLink href="#matches" size="lg">Discover my matches <ArrowDown className="size-4" aria-hidden /></ButtonLink>
            <ButtonLink href="/scent-lab?from=dna" variant="secondary" size="lg"><FlaskConical className="size-4" aria-hidden /> Create my scent</ButtonLink>
          </div>
        </div>
      </div>

      <div className="relative mx-auto flex min-h-dvh max-w-[1400px] flex-col justify-center px-5 py-16 md:px-10 lg:items-end">
        <div className="w-full lg:max-w-[36rem]">
          <h2 className="display-md text-ink">What your strand is made of</h2>
          <ul className="mt-6 grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-3" aria-label="Fragrance family breakdown">
            {rankDimensions(profile).map(({ dimension, label }) => (
              <li key={dimension} className="flex items-center gap-2.5">
                <span className="size-4 shrink-0 rounded-full" style={{ background: `radial-gradient(circle at 32% 28%, #fff 0, ${DIMENSION_COLORS[dimension]} 45%)` }} aria-hidden />
                <span className="text-ink-muted">{label}</span>
                <span className="tabular ml-auto font-semibold text-ink">{percentages[dimension]}%</span>
              </li>
            ))}
          </ul>
          <div className="mt-10">
            <h2 className="font-display text-3xl leading-none text-ink">Keep your ScentDNA</h2>
            <div className="mt-5">
              {signedIn ? (
                <SaveToAccount profile={profile} answers={answers} complete={complete} savedProfile={savedProfile} />
              ) : complete ? (
                <LeadForm answers={answers} />
              ) : null}
            </div>
          </div>
          <p className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            {!signedIn && <Link href="/login?next=/scentdna/results" className="font-semibold text-ink underline-offset-4 hover:underline">Sign in to save it to an account</Link>}
            <Link href="/scentdna" onClick={() => useScentStore.getState().reset()} className="inline-flex items-center gap-1.5 text-ink-muted hover:text-ink">
              <RotateCcw className="size-3.5" aria-hidden /> Retake the quiz
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

function SaveToAccount({ profile, answers, complete, savedProfile }: { profile: ScentProfile; answers: ScentAnswers; complete: boolean; savedProfile: ScentProfile | null }) {
  const [savedNow, setSavedNow] = useState(false);
  const [pending, start] = useTransition();
  const save = () =>
    start(async () => {
      const result = await saveScentProfileAction(answers);
      if (result.ok) {
        setSavedNow(true);
        toast.success(result.message ?? "Saved.");
      } else toast.error(result.error);
    });
  if (savedNow || (savedProfile !== null && compatibility(profile, savedProfile) >= 99.9)) {
    return <p className="flex items-center gap-2 text-ink"><Check className="size-4 text-rose" aria-hidden /> Saved to your account</p>;
  }
  return complete ? <Button onClick={save} loading={pending}>Save to my account</Button> : null;
}
