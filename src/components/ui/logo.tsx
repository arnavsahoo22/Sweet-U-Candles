import { cn } from "@/lib/cn";

/** The Sweet U mark: a high-contrast serif U cradling a warm oak flame (from the brand board). */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <path
        className="fill-ink"
        d="M10 12h31v3.6l-5.4 1V55c0 15.6 7.2 24.2 17.6 24.2 10.8 0 17.8-8.6 17.8-24.2V16.6l-6.2-1V12H86v3.6l-5.6 1V56.4C80.4 79.2 68.8 92 50.6 92 31.4 92 22.4 79.6 22.4 57.8V16.6l-12.4-1z"
      />
      <path className="fill-rose" d="M52.5 73c-9.8-9.6-9.2-22.3 1.4-32.2 7.9-7.4 9.9-17.2 5-29.8 11.2 9.3 14.1 23.6 5.5 35-6.4 8.5-10.3 15.6-11.9 27z" />
      <path className="fill-petal" d="M60.2 69.5c-1.6-8.1 1.6-13.5 6.1-18.6 3.6-4.1 5.1-9.4 4.2-15.2 5.5 6.5 6.2 15.4.9 22.6-3.8 5.1-8 7.3-11.2 11.2z" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark className="size-9 shrink-0" />
      <span className="shrink-0 whitespace-nowrap font-display text-[1.65rem] leading-none tracking-[-0.01em] text-ink" aria-hidden>
        Sweet U Candles
      </span>
      <span className="sr-only">Sweet U Candles</span>
    </span>
  );
}
