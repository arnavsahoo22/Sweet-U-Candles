import { ArrowRight } from "lucide-react";
import { LabFilm } from "@/components/lab/lab-film";
import { ButtonLink } from "@/components/ui/button";

/** The way into the Scent Lab: the pour itself, filling the page, with the words laid over its quiet side. */
export function LabInvitation({ maxIngredients }: { maxIngredients: number }) {
  return (
    <section aria-labelledby="lab-heading" className="relative overflow-x-clip pb-10 lg:min-h-dvh">
      <LabFilm className="pointer-events-none max-lg:-mx-[12%] max-lg:h-auto max-lg:w-[124%] max-lg:max-w-none lg:absolute lg:-right-[6%] lg:top-0 lg:h-full lg:w-[76%] lg:object-cover" />
      <div className="relative mx-auto flex max-w-[1400px] flex-col justify-center px-5 md:px-10 lg:min-h-dvh">
        <h2 id="lab-heading" className="display-lg max-w-[9ch] text-ink">Or pour one of your own.</h2>
        <p className="lede mt-5 max-w-[19rem]">The oils are lined up on the shelf in the Scent Lab. Pick up to {maxIngredients}, watch them go in, and name the candle yourself.</p>
        <ButtonLink href="/scent-lab" size="lg" className="mt-8 self-start">
          Open the Scent Lab <ArrowRight className="size-4" aria-hidden />
        </ButtonLink>
      </div>
    </section>
  );
}
