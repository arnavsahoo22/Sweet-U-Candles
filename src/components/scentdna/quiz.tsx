"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, RotateCcw } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { useStageLeavesWith, useStageScene, type StageScene } from "@/components/visualization";
import { cn } from "@/lib/cn";
import { rankDimensions } from "@/lib/domain/fragrance";
import { scentPersonality } from "@/lib/domain/scent-leads";
import { rungsOfQuestion, strandFromAnswers } from "@/lib/domain/scent-strand";
import { aggregateAnswers } from "@/lib/domain/scentdna";
import { SCENTDNA_QUESTIONS, findAnswer, type ScentAnswer } from "@/lib/domain/scentdna-questions";
import { useHydrated, useScentStore } from "@/lib/stores/scent-store";
import { StrandPoster } from "./strand-poster";

const TOTAL = SCENTDNA_QUESTIONS.length;

export function ScentDnaQuiz() {
  const router = useRouter();
  const hydrated = useHydrated();
  const { answers, setAnswer, complete, profile, reset } = useScentStore();
  const [step, setStep] = useState(0);
  const [started, setStarted] = useState(false);
  const [showSavedAnswer, setShowSavedAnswer] = useState(true);
  const [preview, setPreview] = useState<string | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusQuestion = useRef(false);

  useLayoutEffect(() => {
    if (!focusQuestion.current) return;
    focusQuestion.current = false;
    headingRef.current?.focus();
  }, [step]);

  // Resume where a guest left off (first unanswered question).
  useEffect(() => {
    if (!hydrated) return;
    const firstOpen = SCENTDNA_QUESTIONS.findIndex((q) => !answers[q.id]);
    setStep(firstOpen === -1 ? TOTAL - 1 : firstOpen);
    // Only on hydration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  const question = SCENTDNA_QUESTIONS[step];
  const selected = showSavedAnswer ? answers[question.id] : undefined;
  const answeredCount = SCENTDNA_QUESTIONS.filter((q) => answers[q.id]).length;
  const isLast = step === TOTAL - 1;
  const returning = hydrated && profile !== null && !started;

  const strand = useMemo(() => strandFromAnswers(answers), [answers]);
  const considered = findAnswer(question.id, preview ?? selected ?? "");
  const mood = considered
    ? rankDimensions({ floral: 0, woody: 0, sweet: 0, fresh: 0, citrus: 0, earthy: 0, ...considered.vector })[0].dimension
    : null;
  const { from, to } = rungsOfQuestion(step);
  const focusRung = (from + to) / 2;
  useStageLeavesWith(sectionRef);
  useStageScene(useMemo((): StageScene => ({ kind: "scentdna", strand, focusRung, view: returning ? "result" : "quiz", mood }), [strand, focusRung, returning, mood]));

  const goTo = (next: number) => {
    setPreview(null);
    // Show saved choices when going back to review them.
    if (next !== step) setShowSavedAnswer(next < step);
    const destination = Math.max(0, Math.min(TOTAL - 1, next));
    if (destination === step) headingRef.current?.focus();
    else {
      focusQuestion.current = true;
      setStep(destination);
    }
  };

  const finish = () => {
    const latest = useScentStore.getState().answers;
    const result = aggregateAnswers(latest);
    if (!result.isComplete) return goTo(SCENTDNA_QUESTIONS.findIndex((q) => !latest[q.id]));
    setStarted(true); // keeps "Welcome back" away while the results page opens
    complete(result.profile);
    router.push("/scentdna/results");
  };

  return (
    <section ref={sectionRef} className="relative -mt-[4.5rem] min-h-dvh">
      <StrandPoster />
      {/* On upright screens the strand runs behind the words, so it is veiled there. */}
      <div className="absolute inset-0 bg-linear-to-r from-shell/90 from-50% to-shell/55 lg:hidden" aria-hidden />
      <div className="relative mx-auto flex min-h-dvh max-w-[1400px] flex-col justify-center px-5 pb-6 pt-24 md:px-10 lg:pt-20">
        {returning && profile ? (
          <div className="fade-in max-w-xl">
            <h1 className="display-lg text-ink">Welcome back, {scentPersonality(profile).name.replace("The ", "")}.</h1>
            <p className="lede mt-5">Your strand is still here. See your matches again, or grow a new one.</p>
            <div className="mt-8 flex flex-wrap gap-2">
              <ButtonLink href="/scentdna/results" size="lg">See my results</ButtonLink>
              <Button variant="secondary" size="lg" onClick={() => { reset(); setStarted(true); setStep(0); }}>
                <RotateCcw className="size-4" aria-hidden /> Retake quiz
              </Button>
            </div>
          </div>
        ) : (
          <div className="lg:max-w-[36rem]">
            <h1 className="sr-only">ScentDNA</h1>
            <div className="flex items-center gap-4">
              <p className="tabular shrink-0 text-sm font-semibold text-rose-deep" aria-live="polite">Question {step + 1} of {TOTAL}</p>
              <Progress step={step} answeredCount={answeredCount} isAnswered={(index) => Boolean(answers[SCENTDNA_QUESTIONS[index].id])} onGoTo={goTo} />
            </div>
            <div key={question.id} className="fade-in">
              <h2 ref={headingRef} tabIndex={-1} className="display-md mt-4 scroll-mt-24 text-ink outline-none">{question.prompt}</h2>
              <p className="mt-2 text-ink-muted">{question.hint}</p>
              <fieldset className="mt-4" disabled={!hydrated} onPointerLeave={() => setPreview(null)}>
                <legend className="sr-only">{question.prompt}</legend>
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                  {question.answers.map((answer) => (
                    <Answer
                      key={answer.id}
                      name={question.id}
                      answer={answer}
                      checked={selected === answer.id}
                      onPreview={() => setPreview(answer.id)}
                      onChoose={() => {
                        setAnswer(question.id, answer.id);
                        setShowSavedAnswer(true);
                      }}
                    />
                  ))}
                </div>
              </fieldset>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Button onClick={() => (isLast ? finish() : goTo(step + 1))} disabled={!selected}>
                {isLast ? "Reveal my ScentDNA" : "Continue"} <ArrowRight className="size-4" aria-hidden />
              </Button>
              {step > 0 && (
                <Button variant="ghost" onClick={() => goTo(step - 1)}><ArrowLeft className="size-4" aria-hidden /> Back</Button>
              )}
              <Link href="/scent-lab" className="ml-auto text-sm text-ink-muted underline-offset-4 hover:text-ink hover:underline">Skip to the Scent Lab</Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function Progress({ step, answeredCount, isAnswered, onGoTo }: { step: number; answeredCount: number; isAnswered: (index: number) => boolean; onGoTo: (index: number) => void }) {
  return (
    <ol className="flex flex-1 gap-1.5" aria-label="Progress">
      {SCENTDNA_QUESTIONS.map((question, index) => (
        <li key={question.id} className="flex-1">
          <button
            type="button"
            onClick={() => onGoTo(index)}
            disabled={!isAnswered(index) && index > answeredCount}
            className="group block w-full py-3 disabled:cursor-default"
            aria-label={`Question ${index + 1}${isAnswered(index) ? " (answered)" : ""}`}
            aria-current={index === step ? "step" : undefined}
          >
            <span className={cn("block h-1 rounded-full transition-colors duration-300 group-enabled:group-hover:bg-rose/70", index === step ? "bg-rose" : isAnswered(index) ? "bg-petal" : "bg-line-strong")} />
          </button>
        </li>
      ))}
    </ol>
  );
}

interface AnswerProps {
  name: string;
  answer: ScentAnswer;
  checked: boolean;
  onPreview: () => void;
  onChoose: () => void;
}

function Answer({ name, answer, checked, onPreview, onChoose }: AnswerProps) {
  return (
    <label
      onPointerEnter={onPreview}
      className={cn(
        "block min-w-0 cursor-pointer overflow-hidden rounded-xl border transition-colors",
        "has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-rose",
        checked ? "border-rose bg-petal/30 ring-1 ring-rose" : "border-line-strong bg-shell hover:border-rose",
      )}
    >
      <input type="radio" name={name} value={answer.id} checked={checked} onFocus={onPreview} onChange={onChoose} className="sr-only" />
      <span className="relative block bg-petal/40">
        <Image
          src={`/scentdna/choices/${answer.id}.webp`}
          alt=""
          width={224}
          height={224}
          unoptimized
          loading="eager"
          className="aspect-[3/2] w-full object-cover sm:aspect-[2/1]"
        />
        {checked && (
          <span className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-rose-deep text-white shadow-soft" aria-hidden>
            <Check className="size-4" />
          </span>
        )}
      </span>
      <span className="block px-2.5 py-2 sm:px-3">
        <span className="block font-display text-[1.375rem] leading-none text-ink sm:text-[1.625rem]">{answer.label}</span>
        <span className="mt-1 block text-sm leading-snug text-ink-muted">{answer.caption}</span>
      </span>
    </label>
  );
}
