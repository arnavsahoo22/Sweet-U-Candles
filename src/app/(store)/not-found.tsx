import { ButtonLink } from "@/components/ui/button";
import { CandleStill } from "@/components/visualization";

export default function NotFound() {
  return (
    <div className="mx-auto grid max-w-[1180px] items-center gap-10 px-5 pb-24 pt-16 md:grid-cols-[1fr_280px] md:px-8">
      <div>
        <p className="font-display text-lg italic text-petal">Page not found</p>
        <h1 className="display-lg mt-2 text-ink">This wick has gone out.</h1>
        <p className="lede mt-4">The page you were looking for has moved or never existed. The shop is still warm, though.</p>
        <div className="mt-8 flex flex-wrap gap-2">
          <ButtonLink href="/shop">Browse candles</ButtonLink>
          <ButtonLink href="/" variant="secondary">Go home</ButtonLink>
        </div>
      </div>
      <CandleStill sizes="16rem" className="mx-auto h-auto w-64" />
    </div>
  );
}
