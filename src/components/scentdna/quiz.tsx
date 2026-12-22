"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, RotateCcw } from "lucide-react";
import { SCENTDNA_QUESTIONS } from "@/lib/domain/scentdna-questions";
import { aggregateAnswers } from "@/lib/domain/scentdna";
import { useHydrated, useScentStore } from "@/lib/stores/scent-store";
import { Button, ButtonLink } from "@/components/ui/button";
import { AnswerScene } from "./answer-scene";
import { cn } from "@/lib/cn";

const TOTAL = SCENTDNA_QUESTIONS.length;

export function ScentDnaQuiz() {
  const router = useRouter();
  const hydrated = useHydrated();
  const { answers, setAnswer, complete, profile, reset } = useScentStore();
  const [step, setStep] = useState(0);
  const [started, setStarted] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const advanceTimer = useRef<number | undefined>(undefined);

  // Resume where a guest left off (first unanswered question).
  useEffect(() => {
    if (!hydrated) return;
    const firstOpen = SCENTDNA_QUESTIONS.findIndex((q) => !answers[q.id]);
    setStep(firstOpen === -1 ? TOTAL - 1 : firstOpen);
    // Only on hydration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  useEffect(() => () => window.clearTimeout(advanceTimer.current), []);

  const question = SCENTDNA_QUESTIONS[step];
  const selected = answers[question.id];
  const answeredCount = SCENTDNA_QUESTIONS.filter((q) => answers[q.id]).length;
  const isLast = step === TOTAL - 1;

  const goTo = (next: number) => {
    window.clearTimeout(advanceTimer.current);
    setStep(Math.max(0, Math.min(TOTAL - 1, next)));
    requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
  };

  const finish = () => {
    const result = aggregateAnswers(useScentStore.getState().answers);
    if (!result.isComplete) {
      goTo(SCENTDNA_QUESTIONS.findIndex((q) => !useScentStore.getState().answers[q.id]));
      return;
    }
    complete(result.profile);
    router.push("/scentdna/results");
  };

  if (hydrated && profile && !started) {
    return (
      <div className="rise-in flex flex-col gap-6 rounded-2xl bg-lilac px-6 py-10 text-plum md:flex-row md:items-center md:justify-between md:px-10">
        <div>
          <p className="font-display text-2xl">You already have a ScentDNA profile.</p>
          <p className="mt-2 text-sm text-plum/80">See your matches again, or retake the quiz to start fresh.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/scentdna/results">See my results</ButtonLink>
          <Button variant="secondary" onClick={() => { reset(); setStarted(true); setStep(0); }}>
            <RotateCcw className="size-4" aria-hidden /> Retake quiz
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
      <div className="lg:sticky lg:top-28 lg:self-start">
        <p className="tabular text-sm font-semibold text-amethyst-dark" aria-live="polite">
          Question {step + 1} of {TOTAL}
        </p>
        <ol className="mt-3 flex gap-1.5" aria-label="Progress">
          {SCENTDNA_QUESTIONS.map((q, i) => (
            <li key={q.id} className="flex-1">
              <button
                type="button"
                onClick={() => (answers[q.id] || i <= answeredCount ? goTo(i) : undefined)}
                disabled={!answers[q.id] && i > answeredCount}
                className={cn(
                  "block h-1.5 w-full rounded-full transition-colors duration-300",
                  i === step ? "bg-amethyst" : answers[q.id] ? "bg-mauve" : "bg-line-strong",
                  "disabled:cursor-default enabled:hover:bg-amethyst/70",
                )}
                aria-label={`Question ${i + 1}${answers[q.id] ? " (answered)" : ""}`}
                aria-current={i === step ? "step" : undefined}
              />
            </li>
          ))}
        </ol>
        <h2 ref={headingRef} tabIndex={-1} key={question.id} className="display-md mt-8 text-plum outline-none [animation:fade-in_400ms_var(--ease-out-expo)_both]">
          {question.prompt}
        </h2>
        <p className="mt-3 text-ink-muted">{question.hint}</p>
        <div className="mt-10 hidden items-center gap-3 lg:flex">
          <QuizNav step={step} isLast={isLast} canContinue={Boolean(selected)} onBack={() => goTo(step - 1)} onNext={() => (isLast ? finish() : goTo(step + 1))} />
        </div>
      </div>

      <fieldset key={question.id}>
        <legend className="sr-only">{question.prompt}</legend>
        <div className="grid grid-cols-2 gap-3 sm:gap-5">
          {question.answers.map((answer, i) => {
            const checked = selected === answer.id;
            return (
              <label
                key={answer.id}
                style={{ animationDelay: `${i * 60}ms` }}
                className={cn(
                  "group relative flex cursor-pointer flex-col overflow-hidden rounded-t-[96px] rounded-b-xl sm:rounded-t-[140px] border bg-surface transition-[border-color,box-shadow,transform] duration-200 [animation:rise-in_480ms_var(--ease-out-expo)_both]",
                  "hover:-translate-y-0.5 hover:shadow-[0_18px_36px_-22px_rgba(63,38,57,0.45)]",
                  "has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-amethyst/35",
                  checked ? "border-amethyst shadow-[0_0_0_1px_var(--color-amethyst)]" : "border-line",
                )}
                onClick={(e) => {
                  // Pointer clicks move on automatically; keyboard users stay put and press Continue.
                  if (e.detail > 0 && !isLast) {
                    window.clearTimeout(advanceTimer.current);
                    advanceTimer.current = window.setTimeout(() => goTo(step + 1), 450);
                  }
                }}
              >
                <input
                  type="radio"
                  name={question.id}
                  value={answer.id}
                  checked={checked}
                  onChange={() => setAnswer(question.id, answer.id)}
                  className="sr-only"
                />
                <AnswerScene answerId={answer.id} vector={answer.vector} className="aspect-[4/3.4] w-full lg:aspect-[16/9]" />
                <span className="flex flex-1 flex-col gap-1 px-3.5 pb-4 pt-3 sm:px-5">
                  <span className="text-sm font-semibold leading-snug text-charcoal sm:text-base">{answer.label}</span>
                  <span className="text-xs leading-relaxed text-ink-muted sm:text-sm">{answer.caption}</span>
                </span>
                <span
                  className={cn(
                    "absolute right-3 top-3 sm:right-5 sm:top-5 grid size-7 place-items-center rounded-full bg-amethyst text-white transition-[opacity,transform] duration-200",
                    checked ? "scale-100 opacity-100" : "scale-75 opacity-0",
                  )}
                  aria-hidden
                >
                  <Check className="size-4" />
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="sticky bottom-0 -mx-5 flex items-center justify-between gap-3 border-t border-line bg-ivory/95 px-5 py-3 backdrop-blur lg:hidden">
        <QuizNav step={step} isLast={isLast} canContinue={Boolean(selected)} onBack={() => goTo(step - 1)} onNext={() => (isLast ? finish() : goTo(step + 1))} />
      </div>
      <p className="text-xs text-ink-subtle lg:col-start-1">
        Your answers stay in this browser until you choose to save them. <Link href="/scent-lab" className="underline underline-offset-2 hover:text-plum">Skip to the Scent Lab</Link>
      </p>
    </div>
  );
}

function QuizNav({ step, isLast, canContinue, onBack, onNext }: { step: number; isLast: boolean; canContinue: boolean; onBack: () => void; onNext: () => void }) {
  return (
    <>
      <Button variant="ghost" onClick={onBack} disabled={step === 0}>
        <ArrowLeft className="size-4" aria-hidden /> Back
      </Button>
      <Button onClick={onNext} disabled={!canContinue}>
        {isLast ? "Reveal my ScentDNA" : "Continue"} <ArrowRight className="size-4" aria-hidden />
      </Button>
    </>
  );
}
