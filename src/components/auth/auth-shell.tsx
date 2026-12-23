import { CandleStill } from "@/components/visualization";

/** Two-column sign-in layout: form on the left, a quiet lit candle on the right. */
export function AuthShell({ title, intro, children, aside }: { title: string; intro: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-[1180px] gap-12 px-5 pb-24 pt-12 md:px-8 lg:grid-cols-[minmax(0,460px)_1fr] lg:gap-20 lg:pt-20">
      <div>
        <h1 className="display-md text-ink">{title}</h1>
        <p className="mt-3 text-ink-muted">{intro}</p>
        <div className="mt-8">{children}</div>
      </div>
      <div className="relative hidden overflow-hidden rounded-t-[240px] bg-blush lg:block" aria-hidden>
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-t from-petal/30 to-transparent" />
        <div className="relative flex h-full min-h-[520px] flex-col items-center justify-end pb-16">
          <div className="w-72">
            <CandleStill pose="lit" sizes="18rem" />
          </div>
          {aside && <div className="mt-10 max-w-xs text-center text-sm text-ink/80">{aside}</div>}
        </div>
      </div>
    </div>
  );
}
