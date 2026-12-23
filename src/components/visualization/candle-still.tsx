import Image from "next/image";

export type CandlePoseStill = "closed" | "lit" | "exploded";

interface Props {
  pose?: CandlePoseStill;
  alt?: string;
  /** Must size the picture; by default it fills its container's width. */
  className?: string;
  sizes?: string;
  priority?: boolean;
}

/** A studio still of the candle on a transparent ground, made by scripts/render-stills.mjs. */
export function CandleStill({ pose = "closed", alt = "", className = "h-auto w-full", sizes = "(min-width: 1024px) 30vw, 80vw", priority }: Props) {
  return <Image src={`/images/candle/${pose}.webp`} alt={alt} width={960} height={1200} sizes={sizes} priority={priority} className={className} />;
}
