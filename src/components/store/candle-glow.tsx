import { CandleStill } from "@/components/visualization";
import { familyTheme } from "@/lib/catalog/family-theme";
import { cn } from "@/lib/cn";

/**
 * A candle standing in its fragrance family's light. Inside a `group` element, hovering or focusing
 * lifts the lid and lights the wicks (a swap between two stills that share the same framing).
 */
export function CandleGlow({ family, className, sizes }: { family: string; className?: string; sizes?: string }) {
  const { glow } = familyTheme(family);
  const swap = "h-auto w-full transition-opacity duration-500 ease-[var(--ease-out-quart)]";
  return (
    <div className={cn("relative isolate", className)}>
      <div
        className="absolute inset-x-[-5%] bottom-[-4%] top-[8%] -z-10 transition-transform duration-1000 ease-[var(--ease-out-expo)] group-hover:scale-110"
        style={{ background: `radial-gradient(closest-side, ${glow}, transparent)` }}
        aria-hidden
      />
      <div className="absolute inset-x-[20%] bottom-[4.5%] -z-10 h-[5%] rounded-[50%] bg-ink/35 blur-xl" aria-hidden />
      <CandleStill pose="closed" sizes={sizes} className={cn(swap, "group-focus-within:opacity-0 group-hover:opacity-0")} />
      <CandleStill pose="lit" sizes={sizes} className={cn(swap, "absolute inset-0 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100")} />
    </div>
  );
}
