import {
  Bath, BookOpen, ChefHat, Citrus, CloudFog, CloudRain, Coffee, Cookie, Croissant, Feather, Flame, Flower, Flower2, House,
  IceCreamCone, Leaf, Palette, Sailboat, Snowflake, Sprout, Sun, Sunset, TentTree, TreePine, Trees, UtensilsCrossed, Waves, Wind,
  type LucideIcon,
} from "lucide-react";
import { DIMENSION_COLORS, SCENT_DIMENSIONS, type ScentDimension } from "@/lib/domain/constants";
import type { RawVector } from "@/lib/domain/scentdna-questions";
import { cn } from "@/lib/cn";

// Each answer gets a small illustrated "scene": a wash in the colours of the families it
// evokes, rolling hills, and a line icon in the brand's icon style. Colour therefore carries
// meaning (an orchard glows citrus-gold, a forest settles into woody browns and moss).
const SCENES: Record<string, { icon: LucideIcon; horizon: "hills" | "waves" | "flat" | "peaks"; sun?: boolean }> = {
  forest: { icon: TreePine, horizon: "peaks" },
  coast: { icon: Waves, horizon: "waves", sun: true },
  garden: { icon: Flower2, horizon: "hills", sun: true },
  orchard: { icon: Citrus, horizon: "hills", sun: true },
  spring: { icon: Sprout, horizon: "hills" },
  summer: { icon: Sun, horizon: "flat" },
  autumn: { icon: Leaf, horizon: "hills" },
  winter: { icon: Snowflake, horizon: "peaks" },
  rain: { icon: CloudRain, horizon: "flat" },
  golden: { icon: Sunset, horizon: "hills" },
  mist: { icon: CloudFog, horizon: "peaks" },
  snow: { icon: Snowflake, horizon: "hills" },
  pastry: { icon: Croissant, horizon: "flat" },
  sorbet: { icon: IceCreamCone, horizon: "flat" },
  tea: { icon: Coffee, horizon: "flat" },
  chocolate: { icon: Cookie, horizon: "flat" },
  kitchen: { icon: ChefHat, horizon: "flat" },
  campfire: { icon: Flame, horizon: "peaks" },
  market: { icon: Flower, horizon: "flat" },
  breeze: { icon: Wind, horizon: "waves" },
  reading: { icon: BookOpen, horizon: "flat" },
  dinner: { icon: UtensilsCrossed, horizon: "flat" },
  stillness: { icon: Feather, horizon: "hills" },
  bath: { icon: Bath, horizon: "flat" },
  cabin: { icon: TentTree, horizon: "peaks" },
  studio: { icon: Palette, horizon: "flat", sun: true },
  cottage: { icon: House, horizon: "hills" },
  shore: { icon: Sailboat, horizon: "waves", sun: true },
};

const HORIZONS = {
  hills: ["M0 78 C 40 62, 70 70, 100 64 S 150 58, 160 66 V120 H0Z", "M0 92 C 30 82, 70 90, 110 82 S 150 84, 160 88 V120 H0Z"],
  waves: ["M0 80 Q 20 72 40 80 T 80 80 T 120 80 T 160 80 V120 H0Z", "M0 94 Q 20 88 40 94 T 80 94 T 120 94 T 160 94 V120 H0Z"],
  flat: ["M0 84 H160 V120 H0Z", "M0 100 C 50 96, 110 96, 160 100 V120 H0Z"],
  peaks: ["M0 82 L 28 56 L 50 74 L 82 44 L 112 72 L 134 58 L 160 76 V120 H0Z", "M0 94 L 36 78 L 70 92 L 104 80 L 160 96 V120 H0Z"],
};

function topDimensions(vector: RawVector): ScentDimension[] {
  return [...SCENT_DIMENSIONS].filter((d) => (vector[d] ?? 0) > 0).sort((a, b) => (vector[b] ?? 0) - (vector[a] ?? 0)).slice(0, 2);
}

export function AnswerScene({ answerId, vector, className }: { answerId: string; vector: RawVector; className?: string }) {
  const scene = SCENES[answerId] ?? { icon: Trees, horizon: "hills" as const };
  const [first, second = first] = topDimensions(vector);
  const a = DIMENSION_COLORS[first ?? "floral"];
  const b = DIMENSION_COLORS[second ?? "floral"];
  const Icon = scene.icon;
  const [back, front] = HORIZONS[scene.horizon];
  return (
    <div
      className={cn("relative isolate overflow-hidden", className)}
      style={{ background: `linear-gradient(170deg, color-mix(in oklch, ${a} 14%, #faf7f2) 0%, color-mix(in oklch, ${b} 30%, #faf7f2) 100%)` }}
      aria-hidden
    >
      <svg viewBox="0 0 160 120" preserveAspectRatio="none" className="absolute inset-0 size-full">
        {scene.sun && <circle cx="122" cy="34" r="13" fill="#C79A63" opacity="0.35" />}
        <path d={back} fill={`color-mix(in oklch, ${b} 38%, #faf7f2)`} />
        <path d={front} fill={`color-mix(in oklch, ${a} 46%, #faf7f2)`} />
      </svg>
      <div className="absolute inset-x-0 top-[16%] flex justify-center">
        <span className="grid size-14 place-items-center rounded-full bg-ivory/75 text-plum shadow-[0_6px_18px_-8px_rgba(63,38,57,0.35)]">
          <Icon className="size-7" strokeWidth={1.4} />
        </span>
      </div>
    </div>
  );
}
