// Sweet U Candles demonstration dataset.
//
// EVERYTHING created here is synthetic demonstration data: products, prices, costs, suppliers,
// customers and sales are invented for the FBLA demonstration and are NOT verified business
// records. Records are flagged with isDemo = true where the schema allows it.
//
// The generator uses a fixed random seed, so every reset produces the same dataset (dates are
// relative to the day the seed runs so forecasts always have recent history).

import type { Prisma, PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { normalizeProfile, blendProfile, rankDimensions, compatibility, type ScentProfile } from "../src/lib/domain/fragrance";
import { aggregateAnswers } from "../src/lib/domain/scentdna";
import { SCENTDNA_QUESTIONS } from "../src/lib/domain/scentdna-questions";
import { computeCostBreakdown, type CostMaterialInput } from "../src/lib/domain/costing";
import { computeOrderTotals, customCandlePrice, type PromotionRule } from "../src/lib/domain/pricing";
import { customMaterialNeeds } from "../src/lib/domain/inventory";
import { describeBlend } from "../src/lib/domain/description";
import type { CandleComponentId } from "../src/lib/domain/constants";

import { DEMO_ACCOUNTS } from "../src/lib/demo/accounts";
import { DEMO_CANDLE_NAME, DEMO_CANDLE_SLUG } from "../src/lib/demo/featured";
const DAY = 86_400_000;

// ---------------------------------------------------------------------------------------------
// Static catalog definitions
// ---------------------------------------------------------------------------------------------
const SUPPLIERS = [
  { key: "wax", name: "Meadowline Wax Supply (demo)", leadTimeDays: 10, contactEmail: "orders@meadowline.example", phone: "(555) 010-1100" },
  { key: "glass", name: "Clearwater Glassworks (demo)", leadTimeDays: 21, contactEmail: "sales@clearwater.example", phone: "(555) 010-1200" },
  { key: "wick", name: "Northfield Wick Co. (demo)", leadTimeDays: 7, contactEmail: "hello@northfield.example", phone: "(555) 010-1300" },
  { key: "oils", name: "Aromatic Oils Collective (demo)", leadTimeDays: 14, contactEmail: "team@aromaticoils.example", phone: "(555) 010-1400" },
  { key: "print", name: "Printhouse Labels (demo)", leadTimeDays: 5, contactEmail: "print@printhouse.example", phone: "(555) 010-1500" },
];

// unitCostMicros = cost of ONE base unit in millionths of a dollar ($5.50/kg wax = 5,500 per gram)
const PACKAGING = [
  { sku: "WAX-SOY", name: "Soy wax blend", category: "WAX", unit: "g", unitCostMicros: 5_500, onHand: 52_000, threshold: 12_000, supplier: "wax" },
  { sku: "CON-CLASSIC", name: "Classic amber glass jar, 8 oz", category: "CONTAINER", unit: "each", unitCostMicros: 2_100_000, onHand: 140, threshold: 40, supplier: "glass" },
  { sku: "CON-GRAND", name: "Grand frosted glass jar, 14 oz", category: "CONTAINER", unit: "each", unitCostMicros: 3_400_000, onHand: 26, threshold: 30, supplier: "glass" },
  { sku: "CON-TIN", name: "Travel tin, 4 oz", category: "CONTAINER", unit: "each", unitCostMicros: 950_000, onHand: 210, threshold: 50, supplier: "glass" },
  { sku: "WICK-COTTON", name: "Cotton core wick", category: "WICK", unit: "each", unitCostMicros: 120_000, onHand: 640, threshold: 150, supplier: "wick" },
  { sku: "WICK-WOOD", name: "Wooden crackle wick", category: "WICK", unit: "each", unitCostMicros: 350_000, onHand: 85, threshold: 40, supplier: "wick" },
  { sku: "LID-CLASSIC", name: "Bamboo lid, classic", category: "LID", unit: "each", unitCostMicros: 850_000, onHand: 150, threshold: 40, supplier: "glass" },
  { sku: "LID-GRAND", name: "Bamboo lid, grand", category: "LID", unit: "each", unitCostMicros: 1_100_000, onHand: 34, threshold: 30, supplier: "glass" },
  { sku: "LID-TIN", name: "Tin slip lid", category: "LID", unit: "each", unitCostMicros: 200_000, onHand: 220, threshold: 50, supplier: "glass" },
  { sku: "LBL-STANDARD", name: "Printed product label", category: "LABEL", unit: "each", unitCostMicros: 180_000, onHand: 920, threshold: 200, supplier: "print" },
  { sku: "LBL-CUSTOM", name: "Personalized blend label", category: "LABEL", unit: "each", unitCostMicros: 300_000, onHand: 280, threshold: 60, supplier: "print" },
] as const;

interface IngredientDef {
  key: string;
  name: string;
  descriptor: string;
  color: string;
  profile: Partial<ScentProfile>;
  premiumCents: number;
  maxPct: number;
  costPerGramMicros: number;
  onHandGrams: number;
  thresholdGrams: number;
}

const INGREDIENTS: IngredientDef[] = [
  { key: "vanilla", name: "Vanilla Bean", descriptor: "creamy vanilla", color: "#E9D5B0", profile: { sweet: 0.85, woody: 0.1, earthy: 0.05 }, premiumCents: 0, maxPct: 100, costPerGramMicros: 110_000, onHandGrams: 3200, thresholdGrams: 600 },
  { key: "lavender", name: "Lavender", descriptor: "calming lavender", color: "#A68CC8", profile: { floral: 0.6, fresh: 0.3, earthy: 0.1 }, premiumCents: 100, maxPct: 100, costPerGramMicros: 95_000, onHandGrams: 2800, thresholdGrams: 600 },
  { key: "sandalwood", name: "Sandalwood", descriptor: "smooth sandalwood", color: "#C08A5B", profile: { woody: 0.8, sweet: 0.15, earthy: 0.05 }, premiumCents: 250, maxPct: 60, costPerGramMicros: 160_000, onHandGrams: 1500, thresholdGrams: 400 },
  { key: "bergamot", name: "Bergamot", descriptor: "sparkling bergamot", color: "#E2C35F", profile: { citrus: 0.7, fresh: 0.25, floral: 0.05 }, premiumCents: 100, maxPct: 100, costPerGramMicros: 90_000, onHandGrams: 2400, thresholdGrams: 500 },
  { key: "rose", name: "Damask Rose", descriptor: "velvety rose", color: "#D88AA6", profile: { floral: 0.9, sweet: 0.1 }, premiumCents: 300, maxPct: 60, costPerGramMicros: 175_000, onHandGrams: 1100, thresholdGrams: 400 },
  { key: "cedarwood", name: "Cedarwood", descriptor: "dry cedarwood", color: "#8C6A4F", profile: { woody: 0.7, earthy: 0.3 }, premiumCents: 100, maxPct: 100, costPerGramMicros: 80_000, onHandGrams: 2900, thresholdGrams: 600 },
  { key: "seasalt", name: "Sea Salt", descriptor: "mineral sea salt", color: "#93C2C6", profile: { fresh: 0.8, earthy: 0.1, citrus: 0.1 }, premiumCents: 50, maxPct: 100, costPerGramMicros: 85_000, onHandGrams: 2100, thresholdGrams: 500 },
  { key: "amber", name: "Amber", descriptor: "glowing amber", color: "#C8843A", profile: { sweet: 0.5, woody: 0.3, earthy: 0.2 }, premiumCents: 200, maxPct: 100, costPerGramMicros: 120_000, onHandGrams: 2300, thresholdGrams: 500 },
  { key: "fig", name: "Black Fig", descriptor: "ripe fig", color: "#8E6B8F", profile: { sweet: 0.4, earthy: 0.35, fresh: 0.25 }, premiumCents: 200, maxPct: 70, costPerGramMicros: 140_000, onHandGrams: 0, thresholdGrams: 400 },
  { key: "eucalyptus", name: "Eucalyptus", descriptor: "cool eucalyptus", color: "#86B095", profile: { fresh: 0.65, earthy: 0.3, woody: 0.05 }, premiumCents: 50, maxPct: 100, costPerGramMicros: 75_000, onHandGrams: 2600, thresholdGrams: 500 },
  { key: "patchouli", name: "Patchouli", descriptor: "deep patchouli", color: "#6B5A3A", profile: { earthy: 0.7, woody: 0.3 }, premiumCents: 150, maxPct: 40, costPerGramMicros: 130_000, onHandGrams: 1400, thresholdGrams: 300 },
  { key: "orangeblossom", name: "Orange Blossom", descriptor: "sunny orange blossom", color: "#EFB57E", profile: { floral: 0.55, citrus: 0.35, sweet: 0.1 }, premiumCents: 200, maxPct: 100, costPerGramMicros: 150_000, onHandGrams: 1600, thresholdGrams: 400 },
  { key: "lemongrass", name: "Lemongrass", descriptor: "zesty lemongrass", color: "#BFCB5C", profile: { citrus: 0.6, fresh: 0.3, earthy: 0.1 }, premiumCents: 50, maxPct: 100, costPerGramMicros: 70_000, onHandGrams: 2200, thresholdGrams: 500 },
  { key: "tonka", name: "Tonka Bean", descriptor: "toasted tonka", color: "#B5865D", profile: { sweet: 0.65, woody: 0.25, earthy: 0.1 }, premiumCents: 200, maxPct: 100, costPerGramMicros: 135_000, onHandGrams: 1700, thresholdGrams: 400 },
  { key: "jasmine", name: "Jasmine", descriptor: "honeyed jasmine", color: "#EADBB0", profile: { floral: 0.75, sweet: 0.2, fresh: 0.05 }, premiumCents: 350, maxPct: 40, costPerGramMicros: 190_000, onHandGrams: 140, thresholdGrams: 400 },
];

type VariantKind = "classic" | "grand" | "tin";
interface ProductDef {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  notes: [string, number][]; // ingredient key, share of fragrance load
  top: string;
  heart: string;
  base: string;
  preset: string;
  featured: boolean;
  status: "PUBLISHED" | "DRAFT";
  burnHours: number;
  variants: { kind: VariantKind; priceCents: number; finalAvailable: number }[];
  popularity: number; // relative weekly demand weight
  woodWick?: boolean;
  laborCents: number;
  overheadCents: number;
  weeksOnSale: number;
}

const PRODUCTS: ProductDef[] = [
  { slug: "lavender-haze", name: "Lavender Haze", tagline: "Lavender fields with a bright bergamot lift.", description: "A calming, clean fragrance built around lavender, brightened with bergamot and settled with a quiet thread of cedarwood. Made for slow evenings and freshly made beds.", notes: [["lavender", 50], ["bergamot", 30], ["cedarwood", 20]], top: "Bergamot", heart: "Lavender", base: "Cedarwood", preset: "lavender", featured: true, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 2800, finalAvailable: 34 }, { kind: "grand", priceCents: 3800, finalAvailable: 12 }], popularity: 1.4, laborCents: 450, overheadCents: 150, weeksOnSale: 30 },
  { slug: "vanilla-hearth", name: "Vanilla Hearth", tagline: "Warm vanilla, toasted tonka and soft amber.", description: "Our coziest blend: creamy vanilla bean folded into toasted tonka and a glow of amber. It smells like a kitchen on a winter afternoon.", notes: [["vanilla", 60], ["tonka", 25], ["amber", 15]], top: "Vanilla Bean", heart: "Tonka Bean", base: "Amber", preset: "cream", featured: true, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 2800, finalAvailable: 41 }, { kind: "grand", priceCents: 3800, finalAvailable: 15 }, { kind: "tin", priceCents: 1400, finalAvailable: 38 }], popularity: 1.7, laborCents: 450, overheadCents: 150, weeksOnSale: 30 },
  { slug: "cedar-cabin", name: "Cedar Cabin", tagline: "Split cedar, amber and a crackling wooden wick.", description: "Dry cedarwood and earthy patchouli warmed by amber, poured with a wooden wick that softly crackles as it burns.", notes: [["cedarwood", 50], ["amber", 30], ["patchouli", 20]], top: "Cedarwood", heart: "Amber", base: "Patchouli", preset: "cedar", featured: true, status: "PUBLISHED", burnHours: 40, variants: [{ kind: "classic", priceCents: 3000, finalAvailable: 22 }, { kind: "grand", priceCents: 4000, finalAvailable: 6 }], popularity: 1.2, woodWick: true, laborCents: 500, overheadCents: 150, weeksOnSale: 30 },
  { slug: "citrus-grove", name: "Citrus Grove", tagline: "Sun-warmed bergamot, lemongrass and orange blossom.", description: "A bright, energizing blend of bergamot and zesty lemongrass, rounded with a little orange blossom. Ideal for kitchens and morning routines.", notes: [["bergamot", 40], ["lemongrass", 35], ["orangeblossom", 25]], top: "Lemongrass", heart: "Bergamot", base: "Orange Blossom", preset: "citrus", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 2600, finalAvailable: 29 }, { kind: "tin", priceCents: 1300, finalAvailable: 44 }], popularity: 0.9, laborCents: 450, overheadCents: 150, weeksOnSale: 30 },
  { slug: "coastal-morning", name: "Coastal Morning", tagline: "Sea salt and eucalyptus on an open breeze.", description: "Mineral sea salt and cool eucalyptus with a squeeze of bergamot. Clean, airy and quietly uplifting.", notes: [["seasalt", 50], ["eucalyptus", 30], ["bergamot", 20]], top: "Bergamot", heart: "Sea Salt", base: "Eucalyptus", preset: "sea", featured: true, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 2800, finalAvailable: 31 }, { kind: "grand", priceCents: 3800, finalAvailable: 9 }], popularity: 1.1, laborCents: 450, overheadCents: 150, weeksOnSale: 30 },
  { slug: "rose-garden", name: "Rose Garden", tagline: "Velvety rose with jasmine and soft vanilla.", description: "Damask rose layered with honeyed jasmine and a soft vanilla base. Romantic without being heavy.", notes: [["rose", 55], ["vanilla", 25], ["jasmine", 20]], top: "Jasmine", heart: "Damask Rose", base: "Vanilla Bean", preset: "rose", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 3200, finalAvailable: 18 }, { kind: "grand", priceCents: 4200, finalAvailable: 7 }], popularity: 1.0, laborCents: 450, overheadCents: 150, weeksOnSale: 30 },
  { slug: "amber-nights", name: "Amber Nights", tagline: "Glowing amber over smooth sandalwood.", description: "Resinous amber and smooth sandalwood with a sweet vanilla finish. A deep, enveloping evening fragrance.", notes: [["amber", 50], ["sandalwood", 30], ["vanilla", 20]], top: "Vanilla Bean", heart: "Amber", base: "Sandalwood", preset: "amber", featured: true, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 3000, finalAvailable: 26 }, { kind: "grand", priceCents: 4000, finalAvailable: 10 }], popularity: 1.3, laborCents: 450, overheadCents: 150, weeksOnSale: 30 },
  { slug: "fig-and-fern", name: "Fig & Fern", tagline: "Ripe black fig, eucalyptus and green cedar.", description: "Jammy black fig balanced with cool eucalyptus and a green cedarwood base. Earthy, a little sweet and unexpectedly fresh.", notes: [["fig", 45], ["eucalyptus", 30], ["cedarwood", 25]], top: "Eucalyptus", heart: "Black Fig", base: "Cedarwood", preset: "fig", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 3000, finalAvailable: 0 }, { kind: "grand", priceCents: 4000, finalAvailable: 3 }], popularity: 0.8, laborCents: 450, overheadCents: 150, weeksOnSale: 30 },
  { slug: "orchard-spice", name: "Orchard Spice", tagline: "Tonka, bergamot and a dry cedar finish.", description: "Toasted tonka bean meets bright bergamot over a dry cedarwood base, like an orchard walk on a cool afternoon.", notes: [["tonka", 40], ["bergamot", 35], ["cedarwood", 25]], top: "Bergamot", heart: "Tonka Bean", base: "Cedarwood", preset: "spice", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 2800, finalAvailable: 24 }], popularity: 0.8, laborCents: 450, overheadCents: 150, weeksOnSale: 30 },
  { slug: "winter-evergreen", name: "Winter Evergreen", tagline: "Cedar boughs, eucalyptus and a little vanilla.", description: "Crisp cedarwood and eucalyptus with a gentle vanilla warmth underneath. Seasonal, clean and calm.", notes: [["cedarwood", 45], ["eucalyptus", 35], ["vanilla", 20]], top: "Eucalyptus", heart: "Cedarwood", base: "Vanilla Bean", preset: "evergreen", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 3000, finalAvailable: 14 }, { kind: "grand", priceCents: 4000, finalAvailable: 5 }], popularity: 1.0, laborCents: 450, overheadCents: 150, weeksOnSale: 12 },
  { slug: "honeyed-jasmine", name: "Honeyed Jasmine", tagline: "Jasmine petals, orange blossom and vanilla.", description: "A sunny floral of jasmine and orange blossom softened with vanilla bean. Light enough for daytime, warm enough for evening.", notes: [["jasmine", 40], ["orangeblossom", 35], ["vanilla", 25]], top: "Orange Blossom", heart: "Jasmine", base: "Vanilla Bean", preset: "jasmine", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 3200, finalAvailable: 4 }], popularity: 0.7, laborCents: 450, overheadCents: 150, weeksOnSale: 30 },
  { slug: "sandalwood-dusk", name: "Sandalwood Dusk", tagline: "Creamy sandalwood, amber and patchouli.", description: "Smooth sandalwood leads, warmed with amber and grounded by patchouli. Our most grown-up, quietly luxurious blend.", notes: [["sandalwood", 55], ["amber", 25], ["patchouli", 20]], top: "Amber", heart: "Sandalwood", base: "Patchouli", preset: "dusk", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 3400, finalAvailable: 17 }, { kind: "grand", priceCents: 4400, finalAvailable: 8 }], popularity: 0.9, laborCents: 500, overheadCents: 150, weeksOnSale: 30 },
  { slug: "rainwater-moss", name: "Rainwater Moss", tagline: "Wet stone, moss and eucalyptus after a storm.", description: "Cool eucalyptus and mineral sea salt over deep patchouli. Drafted for spring and waiting to be published.", notes: [["eucalyptus", 40], ["seasalt", 30], ["patchouli", 30]], top: "Sea Salt", heart: "Eucalyptus", base: "Patchouli", preset: "moss", featured: false, status: "DRAFT", burnHours: 45, variants: [{ kind: "classic", priceCents: 2800, finalAvailable: 20 }], popularity: 0, laborCents: 450, overheadCents: 150, weeksOnSale: 0 },

  // New arrivals. They fill every floor of the scent cabinet to five candles, and have no sales yet.
  { slug: "petal-parade", name: "Petal Parade", tagline: "Orange blossom and rose with a bright edge.", description: "Sunny orange blossom and damask rose, lifted with a little bergamot. A bouquet still wet from the market.", notes: [["orangeblossom", 50], ["rose", 35], ["bergamot", 15]], top: "Bergamot", heart: "Orange Blossom", base: "Damask Rose", preset: "rose", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 3200, finalAvailable: 21 }], popularity: 0.8, laborCents: 450, overheadCents: 150, weeksOnSale: 0 },
  { slug: "midnight-rose", name: "Midnight Rose", tagline: "Dark rose over sandalwood and amber.", description: "Damask rose after sunset: velvety petals resting on smooth sandalwood and a low glow of amber.", notes: [["rose", 60], ["sandalwood", 25], ["amber", 15]], top: "Damask Rose", heart: "Sandalwood", base: "Amber", preset: "dusk", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 3400, finalAvailable: 16 }], popularity: 0.8, laborCents: 450, overheadCents: 150, weeksOnSale: 0 },
  { slug: "fireside-library", name: "Fireside Library", tagline: "Sandalwood, dry cedar and toasted tonka.", description: "Old shelves, a deep chair and a fire going. Creamy sandalwood and dry cedarwood, sweetened with toasted tonka.", notes: [["sandalwood", 50], ["cedarwood", 30], ["tonka", 20]], top: "Cedarwood", heart: "Sandalwood", base: "Tonka Bean", preset: "cedar", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 3400, finalAvailable: 19 }], popularity: 0.8, laborCents: 450, overheadCents: 150, weeksOnSale: 0 },
  { slug: "toasted-marshmallow", name: "Toasted Marshmallow", tagline: "Vanilla and tonka, browned at the edges.", description: "Soft vanilla bean and toasted tonka over a little sandalwood smoke. The last hour of a campfire.", notes: [["vanilla", 55], ["tonka", 30], ["sandalwood", 15]], top: "Vanilla Bean", heart: "Tonka Bean", base: "Sandalwood", preset: "cream", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 2800, finalAvailable: 33 }], popularity: 0.8, laborCents: 450, overheadCents: 150, weeksOnSale: 0 },
  { slug: "honey-fig", name: "Honey Fig", tagline: "Ripe fig folded into vanilla and amber.", description: "Black fig and creamy vanilla bean with a spoonful of amber warmth. Sweet, soft and a little green.", notes: [["fig", 40], ["vanilla", 40], ["amber", 20]], top: "Black Fig", heart: "Vanilla Bean", base: "Amber", preset: "fig", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 3000, finalAvailable: 18 }], popularity: 0.8, laborCents: 450, overheadCents: 150, weeksOnSale: 0 },
  { slug: "orange-creamsicle", name: "Orange Creamsicle", tagline: "Vanilla cream with orange blossom and bergamot.", description: "Cool vanilla cream swirled with orange blossom and a bright squeeze of bergamot. Summer from the freezer drawer.", notes: [["vanilla", 60], ["orangeblossom", 25], ["bergamot", 15]], top: "Bergamot", heart: "Orange Blossom", base: "Vanilla Bean", preset: "citrus", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 2800, finalAvailable: 27 }], popularity: 0.8, laborCents: 450, overheadCents: 150, weeksOnSale: 0 },
  { slug: "linen-breeze", name: "Linen Breeze", tagline: "Sea air and lavender through clean sheets.", description: "Mineral sea salt and calming lavender with a hint of orange blossom, like sheets dried outside.", notes: [["seasalt", 50], ["lavender", 35], ["orangeblossom", 15]], top: "Orange Blossom", heart: "Lavender", base: "Sea Salt", preset: "lavender", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 2800, finalAvailable: 30 }], popularity: 0.8, laborCents: 450, overheadCents: 150, weeksOnSale: 0 },
  { slug: "eucalyptus-rain", name: "Eucalyptus Rain", tagline: "Cool eucalyptus and lavender, just washed.", description: "Cool eucalyptus with quiet lavender and a trace of sea salt. A long shower with the window open.", notes: [["eucalyptus", 60], ["lavender", 25], ["seasalt", 15]], top: "Sea Salt", heart: "Eucalyptus", base: "Lavender", preset: "evergreen", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 2800, finalAvailable: 25 }], popularity: 0.8, laborCents: 450, overheadCents: 150, weeksOnSale: 0 },
  { slug: "tide-pool", name: "Tide Pool", tagline: "Sea salt, driftwood and a little bergamot.", description: "Mineral sea salt over smooth sandalwood, with bergamot glinting on top like light on shallow water.", notes: [["seasalt", 65], ["sandalwood", 20], ["bergamot", 15]], top: "Bergamot", heart: "Sea Salt", base: "Sandalwood", preset: "sea", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 3000, finalAvailable: 22 }], popularity: 0.8, laborCents: 450, overheadCents: 150, weeksOnSale: 0 },
  { slug: "glasshouse", name: "Glasshouse", tagline: "Eucalyptus, lemongrass and jasmine under glass.", description: "Green eucalyptus and zesty lemongrass with jasmine in flower. Warm, leafy air behind old glass.", notes: [["eucalyptus", 50], ["lemongrass", 30], ["jasmine", 20]], top: "Lemongrass", heart: "Eucalyptus", base: "Jasmine", preset: "jasmine", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 3000, finalAvailable: 17 }], popularity: 0.8, laborCents: 450, overheadCents: 150, weeksOnSale: 0 },
  { slug: "sunday-lemonade", name: "Sunday Lemonade", tagline: "Lemongrass, bergamot and a little sugar.", description: "Zesty lemongrass and sparkling bergamot, sweetened with vanilla bean. A cold pitcher on a slow porch.", notes: [["lemongrass", 60], ["bergamot", 25], ["vanilla", 15]], top: "Lemongrass", heart: "Bergamot", base: "Vanilla Bean", preset: "citrus", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 2600, finalAvailable: 35 }], popularity: 0.8, laborCents: 450, overheadCents: 150, weeksOnSale: 0 },
  { slug: "bergamot-tea", name: "Bergamot Tea", tagline: "Bergamot steeped with lavender and tonka.", description: "Sparkling bergamot with soft lavender and toasted tonka, like the first cup of the afternoon.", notes: [["bergamot", 65], ["lavender", 20], ["tonka", 15]], top: "Bergamot", heart: "Lavender", base: "Tonka Bean", preset: "spice", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 2800, finalAvailable: 24 }], popularity: 0.8, laborCents: 450, overheadCents: 150, weeksOnSale: 0 },
  { slug: "harbor-noon", name: "Harbor Noon", tagline: "Bergamot and orange blossom by the water.", description: "Bright bergamot, mineral sea salt and sunny orange blossom. Lunch outdoors, close to the boats.", notes: [["bergamot", 55], ["seasalt", 25], ["orangeblossom", 20]], top: "Bergamot", heart: "Orange Blossom", base: "Sea Salt", preset: "sea", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 2800, finalAvailable: 20 }], popularity: 0.8, laborCents: 450, overheadCents: 150, weeksOnSale: 0 },
  { slug: "golden-zest", name: "Golden Zest", tagline: "Bergamot peel warmed by amber and cedar.", description: "Bright bergamot peel over glowing amber and dry cedarwood. Citrus for the colder months.", notes: [["bergamot", 60], ["amber", 25], ["cedarwood", 15]], top: "Bergamot", heart: "Amber", base: "Cedarwood", preset: "amber", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 2800, finalAvailable: 23 }], popularity: 0.8, laborCents: 450, overheadCents: 150, weeksOnSale: 0 },
  { slug: "forest-floor", name: "Forest Floor", tagline: "Patchouli, cedar and cool green leaves.", description: "Deep patchouli and dry cedarwood with a breath of eucalyptus. Boots, bark and fallen leaves.", notes: [["patchouli", 60], ["cedarwood", 25], ["eucalyptus", 15]], top: "Eucalyptus", heart: "Cedarwood", base: "Patchouli", preset: "moss", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 3000, finalAvailable: 18 }], popularity: 0.8, laborCents: 450, overheadCents: 150, weeksOnSale: 0 },
  { slug: "velvet-earth", name: "Velvet Earth", tagline: "Patchouli softened with rose and vanilla.", description: "Deep patchouli wrapped in damask rose and vanilla bean. Dark, soft and a little romantic.", notes: [["patchouli", 55], ["rose", 25], ["vanilla", 20]], top: "Damask Rose", heart: "Patchouli", base: "Vanilla Bean", preset: "dusk", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 3200, finalAvailable: 15 }], popularity: 0.8, laborCents: 450, overheadCents: 150, weeksOnSale: 0 },
  { slug: "garden-after-rain", name: "Garden After Rain", tagline: "Wet soil, eucalyptus and lavender.", description: "Earthy patchouli with cool eucalyptus and lavender, the way a garden smells when the rain stops.", notes: [["patchouli", 45], ["eucalyptus", 35], ["lavender", 20]], top: "Lavender", heart: "Eucalyptus", base: "Patchouli", preset: "evergreen", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 3000, finalAvailable: 21 }], popularity: 0.8, laborCents: 450, overheadCents: 150, weeksOnSale: 0 },
  { slug: "smoked-fig", name: "Smoked Fig", tagline: "Black fig, patchouli and toasted tonka.", description: "Ripe black fig over deep patchouli, rounded with toasted tonka. Rich, dusky and slow to fade.", notes: [["fig", 45], ["patchouli", 35], ["tonka", 20]], top: "Black Fig", heart: "Tonka Bean", base: "Patchouli", preset: "fig", featured: false, status: "PUBLISHED", burnHours: 45, variants: [{ kind: "classic", priceCents: 3200, finalAvailable: 16 }], popularity: 0.8, laborCents: 450, overheadCents: 150, weeksOnSale: 0 },
];

const VARIANT_SPECS: Record<VariantKind, { label: string; sizeOz: number; wax: { quantity: number; unit: string }; fragranceGrams: number; container: string; lid: string; wicks: number; sortOrder: number; lowStock: number }> = {
  classic: { label: "Classic Jar", sizeOz: 8, wax: { quantity: 200, unit: "g" }, fragranceGrams: 16, container: "CON-CLASSIC", lid: "LID-CLASSIC", wicks: 1, sortOrder: 1, lowStock: 8 },
  grand: { label: "Grand Jar", sizeOz: 14, wax: { quantity: 0.35, unit: "kg" }, fragranceGrams: 28, container: "CON-GRAND", lid: "LID-GRAND", wicks: 2, sortOrder: 2, lowStock: 5 },
  tin: { label: "Travel Tin", sizeOz: 4, wax: { quantity: 100, unit: "g" }, fragranceGrams: 8, container: "CON-TIN", lid: "LID-TIN", wicks: 1, sortOrder: 0, lowStock: 10 },
};

const FIRST_NAMES = ["Olivia", "Liam", "Amara", "Noah", "Sofia", "Mateo", "Priya", "Ethan", "Hannah", "Jonah", "Leila", "Marcus", "Grace", "Daniel", "Naomi", "Caleb", "Zara", "Owen", "Elena", "Isaac", "Maya", "Julian", "Aisha", "Theo", "Clara", "Ravi", "Nora", "Samuel", "Imani", "Lucas", "Ruby", "Andre", "Ivy", "Kenji", "Lena", "Diego", "Harper", "Felix", "Mira", "Tobias", "Quinn", "Selena"];
const LAST_NAMES = ["Bennett", "Okafor", "Nguyen", "Ramirez", "Patel", "Hughes", "Kim", "Carter", "Silva", "Brooks", "Haddad", "Foster", "Lindqvist", "Moreau", "Adeyemi", "Sullivan", "Chen", "Duarte", "Novak", "Reyes", "Ellison", "Tanaka", "Walsh", "Mensah", "Romero", "Iyer", "Kowalski", "Barnes", "Osei", "Marino", "Fischer", "Rowe", "Sato", "Delgado", "Grant", "Ahmed", "Lowe", "Jensen", "Vance", "Park", "Quintero", "Hale"];

// Persona answer preferences bias the questionnaire so customer profiles vary meaningfully.
const PERSONAS: Record<string, string[]> = {
  cozy: ["forest", "winter", "snow", "pastry", "kitchen", "reading", "cabin"],
  floral: ["garden", "spring", "golden", "tea", "market", "bath", "cottage"],
  fresh: ["coast", "summer", "rain", "sorbet", "breeze", "stillness", "shore"],
  citrus: ["orchard", "summer", "golden", "sorbet", "kitchen", "dinner", "studio"],
  woodsy: ["forest", "autumn", "mist", "chocolate", "campfire", "reading", "cabin"],
  earthy: ["forest", "autumn", "rain", "tea", "campfire", "stillness", "cabin"],
};

async function seed(prisma: Prisma.TransactionClient, presentation: boolean) {
  // Each seed run starts the same deterministic random sequence.
  let seedState = 20262027;
  function random(): number {
    seedState |= 0;
    seedState = (seedState + 0x6d2b79f5) | 0;
    let t = Math.imul(seedState ^ (seedState >>> 15), 1 | seedState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const randInt = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const pick = <T,>(items: T[]): T => items[Math.floor(random() * items.length)];
  function weightedPick<T>(items: T[], weights: number[]): T {
    const total = weights.reduce((a, b) => a + b, 0);
    let r = random() * total;
    for (let i = 0; i < items.length; i++) {
      r -= weights[i];
      if (r <= 0) return items[i];
    }
    return items[items.length - 1];
  }
  const token = (length: number) => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let out = "";
    for (let i = 0; i < length; i++) out += chars[Math.floor(random() * chars.length)];
    return out;
  };

  function personaAnswers(persona: string): Record<string, string> {
    const preferred = PERSONAS[persona];
    const answers: Record<string, string> = {};
    for (const question of SCENTDNA_QUESTIONS) {
      const options = question.answers.map((a) => a.id);
      const favorite = options.find((id) => preferred.includes(id));
      answers[question.id] = favorite && random() < 0.75 ? favorite : pick(options);
    }
    return answers;
  }

  const now = new Date();

  // Clear existing data (children first).
  await prisma.campaignRecipient.deleteMany();
  await prisma.campaign.deleteMany();
  await prisma.promotionRedemption.deleteMany();
  await prisma.inventoryTransaction.deleteMany();
  await prisma.orderStatusEvent.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.cart.deleteMany();
  await prisma.customRecipeComponent.deleteMany();
  await prisma.customRecipe.deleteMany();
  await prisma.promotion.deleteMany();
  await prisma.activityLog.deleteMany();
  await prisma.scentLead.deleteMany();
  await prisma.scentDnaAnswer.deleteMany();
  await prisma.scentDnaResponse.deleteMany();
  await prisma.session.deleteMany();
  await prisma.customerProfile.deleteMany();
  await prisma.user.deleteMany();
  await prisma.role.deleteMany();
  await prisma.productMaterialRequirement.deleteMany();
  await prisma.productFragranceNote.deleteMany();
  await prisma.productVariant.deleteMany();
  await prisma.product.deleteMany();
  await prisma.fragranceIngredient.deleteMany();
  await prisma.material.deleteMany();
  await prisma.supplier.deleteMany();
  await prisma.businessSettings.deleteMany();
  await prisma.fragranceProfile.deleteMany();

  // Roles & accounts ------------------------------------------------------------------------
  const customerRole = await prisma.role.create({ data: { name: "CUSTOMER" } });
  const adminRole = await prisma.role.create({ data: { name: "ADMIN" } });
  const adminHash = await bcrypt.hash(DEMO_ACCOUNTS.owner.password, 10);
  const customerHash = await bcrypt.hash(DEMO_ACCOUNTS.customer.password, 10);
  const admin = await prisma.user.create({
    data: { email: DEMO_ACCOUNTS.owner.email, name: "Jordan Avery (demo owner)", passwordHash: adminHash, roleId: adminRole.id, isDemo: true },
  });

  // Suppliers & materials --------------------------------------------------------------------
  const supplierIds: Record<string, string> = {};
  for (const s of SUPPLIERS) {
    const supplier = await prisma.supplier.create({ data: { name: s.name, leadTimeDays: s.leadTimeDays, contactEmail: s.contactEmail, phone: s.phone } });
    supplierIds[s.key] = supplier.id;
  }
  const materialBySku: Record<string, { id: string; unit: string; unitCostMicros: number; name: string; category: string; onHand: number; threshold: number; supplier: string; leadTimeDays: number }> = {};
  for (const m of PACKAGING) {
    const material = await prisma.material.create({
      data: { sku: m.sku, name: m.name, category: m.category, unit: m.unit, unitCostMicros: m.unitCostMicros, quantityOnHand: m.onHand, lowStockThreshold: m.threshold, supplierId: supplierIds[m.supplier] },
    });
    const supplier = SUPPLIERS.find((s) => s.key === m.supplier)!;
    materialBySku[m.sku] = { id: material.id, unit: m.unit, unitCostMicros: m.unitCostMicros, name: m.name, category: m.category, onHand: m.onHand, threshold: m.threshold, supplier: supplier.name, leadTimeDays: supplier.leadTimeDays };
  }

  // Fragrance ingredients (each linked to its fragrance-oil material) -------------------------
  const ingredientByKey: Record<string, { id: string; materialId: string; profile: ScentProfile; def: IngredientDef }> = {};
  for (const ing of INGREDIENTS) {
    const profile = normalizeProfile(ing.profile);
    const sku = `OIL-${ing.key.toUpperCase()}`;
    const material = await prisma.material.create({
      data: { sku, name: `${ing.name} fragrance oil`, category: "FRAGRANCE", unit: "g", unitCostMicros: ing.costPerGramMicros, quantityOnHand: ing.onHandGrams, lowStockThreshold: ing.thresholdGrams, supplierId: supplierIds.oils },
    });
    materialBySku[sku] = { id: material.id, unit: "g", unitCostMicros: ing.costPerGramMicros, name: `${ing.name} fragrance oil`, category: "FRAGRANCE", onHand: ing.onHandGrams, threshold: ing.thresholdGrams, supplier: SUPPLIERS[3].name, leadTimeDays: SUPPLIERS[3].leadTimeDays };
    const fp = await prisma.fragranceProfile.create({ data: profile });
    const created = await prisma.fragranceIngredient.create({
      data: { key: ing.key, name: ing.name, descriptor: ing.descriptor, color: ing.color, profileId: fp.id, materialId: material.id, premiumCents: ing.premiumCents, minPct: 10, maxPct: ing.maxPct },
    });
    ingredientByKey[ing.key] = { id: created.id, materialId: material.id, profile, def: ing };
  }

  // Business settings --------------------------------------------------------------------------
  const settings = await prisma.businessSettings.create({
    data: {
      id: 1,
      businessName: "Sweet U Candles",
      tagline: "Hand-poured candles, blended around you.",
      contactEmail: "hello@sweetucandles.example",
      contactPhone: "(555) 010-2026",
      addressLine: "Pickup studio address (demonstration placeholder; set in Settings)",
      pickupEnabled: true,
      pickupInstructions: "Pickup orders are ready after we confirm by email. Bring your order number.",
      deliveryEnabled: true,
      deliveryFeeCents: 795,
      freeDeliveryThresholdCents: 7500,
      taxRateBps: 700,
      defaultLowStockThreshold: 8,
      defaultTargetMarginBps: 6000,
      safetyStockWeeks: 1,
      productionLeadDays: 7,
      customBasePriceCents: 3400,
      customLaborCents: 550,
      customOverheadCents: 150,
      customWaxGrams: 200,
      customFragranceLoadBps: 800,
      customMaxIngredients: 3,
      customWaxMaterialId: materialBySku["WAX-SOY"].id,
      customContainerMaterialId: materialBySku["CON-CLASSIC"].id,
      customWickMaterialId: materialBySku["WICK-COTTON"].id,
      customLidMaterialId: materialBySku["LID-CLASSIC"].id,
      customLabelMaterialId: materialBySku["LBL-CUSTOM"].id,
    },
  });

  // Products, variants and bills of materials -------------------------------------------------
  interface SeedVariant { id: string; productId: string; slug: string; kind: VariantKind; label: string; priceCents: number; unitCostCents: number; finalAvailable: number; family: string; productName: string; preset: string }
  const variants: SeedVariant[] = [];
  const productInfo: Record<string, { id: string; profile: ScentProfile; def: ProductDef; family: string; createdAt: Date }> = {};
  for (const catalogEntry of PRODUCTS) {
    const def = presentation && catalogEntry.slug === DEMO_CANDLE_SLUG
      ? { ...catalogEntry, name: DEMO_CANDLE_NAME, featured: true, weeksOnSale: 30 }
      : catalogEntry;
    const profile = blendProfile(def.notes.map(([key, share]) => ({ profile: ingredientByKey[key].profile, weight: share })));
    const family = rankDimensions(profile)[0].dimension.toUpperCase();
    const fp = await prisma.fragranceProfile.create({ data: profile });
    const createdAt = new Date(now.getTime() - (def.weeksOnSale * 7 + 3) * DAY);
    const product = await prisma.product.create({
      data: {
        slug: def.slug, name: def.name, tagline: def.tagline, description: def.description, family,
        topNotes: def.top, heartNotes: def.heart, baseNotes: def.base,
        ingredientsText: "Soy wax blend, fragrance oils, cotton or wooden wick. Demonstration ingredient list; confirm with the business before publishing.",
        burnTimeHours: def.burnHours, burnTimeVerified: false, status: def.status, featured: def.featured, profileId: fp.id,
        imagePreset: def.preset, laborCostCents: def.laborCents, overheadCents: def.overheadCents, createdAt,
        publishedAt: def.status === "PUBLISHED" ? createdAt : null,
        notes: { create: def.notes.map(([key, share]) => ({ ingredientId: ingredientByKey[key].id, sharePct: share })) },
      },
    });
    productInfo[def.slug] = { id: product.id, profile, def, family, createdAt };

    for (const v of def.variants) {
      const spec = VARIANT_SPECS[v.kind];
      const reqs: { materialSku: string; component: CandleComponentId; quantity: number; unit: string }[] = [
        { materialSku: spec.container, component: "CONTAINER", quantity: 1, unit: "each" },
        { materialSku: "WAX-SOY", component: "WAX", quantity: spec.wax.quantity, unit: spec.wax.unit },
        { materialSku: def.woodWick ? "WICK-WOOD" : "WICK-COTTON", component: "WICK", quantity: spec.wicks, unit: "each" },
        { materialSku: spec.lid, component: "LID", quantity: 1, unit: "each" },
        { materialSku: "LBL-STANDARD", component: "LABEL", quantity: 1, unit: "each" },
        ...def.notes.map(([key, share]) => ({ materialSku: `OIL-${key.toUpperCase()}`, component: "FRAGRANCE" as CandleComponentId, quantity: Math.round(spec.fragranceGrams * share) / 100, unit: "g" })),
      ];
      const costInputs: CostMaterialInput[] = reqs.map((r) => {
        const m = materialBySku[r.materialSku];
        return { materialId: m.id, name: m.name, component: r.component, baseUnit: m.unit, requiredQuantity: r.quantity, requiredUnit: r.unit, unitCostMicros: m.unitCostMicros, availableQuantity: m.onHand, lowStockThreshold: m.threshold, supplierName: m.supplier, leadTimeDays: m.leadTimeDays };
      });
      const breakdown = computeCostBreakdown(costInputs, { laborCostCents: def.laborCents, overheadCents: def.overheadCents, sellingPriceCents: v.priceCents, targetMarginBps: 6000 });
      const variant = await prisma.productVariant.create({
        data: {
          productId: product.id, label: spec.label, sizeOz: spec.sizeOz, sku: `SU-${def.slug.toUpperCase().replace(/-/g, "").slice(0, 10)}-${v.kind.toUpperCase()}`,
          priceCents: v.priceCents, stockOnHand: 0, lowStockThreshold: spec.lowStock, sortOrder: spec.sortOrder,
          requirements: { create: reqs.map((r) => ({ materialId: materialBySku[r.materialSku].id, component: r.component, quantity: r.quantity, unit: r.unit })) },
        },
      });
      variants.push({ id: variant.id, productId: product.id, slug: def.slug, kind: v.kind, label: spec.label, priceCents: v.priceCents, unitCostCents: breakdown.manufacturingCostCents, finalAvailable: presentation && def.slug === "cedar-cabin" && v.kind === "classic" ? 2 : v.finalAvailable, family, productName: def.name, preset: def.preset });
    }
  }

  // Customers -----------------------------------------------------------------------------------
  interface SeedCustomer { id: string; name: string; email: string; phone: string; profile: ScentProfile | null; address: { addressLine1: string; city: string; state: string; postalCode: string }; joinedAt: Date; loyalty: number }
  const customers: SeedCustomer[] = [];
  const personaKeys = Object.keys(PERSONAS);
  const streets = ["Maple Ave", "Willow Ln", "Harbor St", "Orchard Rd", "Linden Ct", "Birch Way", "Juniper Dr", "Elm St"];
  const cities = [["Riverton", "GA"], ["Fairview", "GA"], ["Brookside", "GA"], ["Lakemont", "GA"]];

  async function createCustomer(i: number, opts: { email?: string; name?: string; hash?: string; persona?: string; consent?: boolean; unsubscribed?: boolean; withProfile?: boolean; joinedDaysAgo?: number; loyalty?: number }) {
    const first = FIRST_NAMES[i % FIRST_NAMES.length];
    const last = LAST_NAMES[(i * 7) % LAST_NAMES.length];
    const name = opts.name ?? `${first} ${last}`;
    const email = opts.email ?? `${first}.${last}${i}@example.com`.toLowerCase();
    const phone = `(555) 01${String(i % 10)}-${String(3000 + i).padStart(4, "0")}`;
    const [city, state] = cities[i % cities.length];
    const address = { addressLine1: `${100 + i * 7} ${streets[i % streets.length]}`, city, state, postalCode: `30${String(100 + i).padStart(3, "0")}` };
    const persona = opts.persona ?? personaKeys[i % personaKeys.length];
    const withProfile = opts.withProfile ?? random() < 0.78;
    const consent = opts.consent ?? (withProfile ? random() < 0.7 : random() < 0.3);
    // Most customers joined over the past eight months; a handful signed up in the last few weeks.
    const joinedDaysAgo = opts.joinedDaysAgo ?? (i % 8 === 3 ? randInt(2, 26) : randInt(30, 240));
    const createdAt = new Date(now.getTime() - joinedDaysAgo * DAY - randInt(0, 20) * 3_600_000);
    // How often they come back: occasional, regular or devoted.
    const loyalty = opts.loyalty ?? weightedPick([0.25, 1, 2.6], [0.35, 0.45, 0.2]);
    const user = await prisma.user.create({
      data: { email, name, phone, passwordHash: opts.hash ?? customerHash, roleId: customerRole.id, isDemo: true, createdAt },
    });
    let profile: ScentProfile | null = null;
    let profileId: string | null = null;
    if (withProfile) {
      const answers = personaAnswers(persona);
      profile = aggregateAnswers(answers).profile;
      const responseProfile = await prisma.fragranceProfile.create({ data: profile });
      await prisma.scentDnaResponse.create({
        data: { userId: user.id, profileId: responseProfile.id, createdAt, answers: { create: Object.entries(answers).map(([questionId, answerId]) => ({ questionId, answerId })) } },
      });
      const saved = await prisma.fragranceProfile.create({ data: profile });
      profileId = saved.id;
    }
    await prisma.customerProfile.create({
      data: {
        userId: user.id, marketingConsent: consent, consentUpdatedAt: createdAt, scentProfileId: profileId,
        unsubscribedAt: opts.unsubscribed ? new Date(now.getTime() - randInt(3, 30) * DAY) : null, ...address,
      },
    });
    const customer = { id: user.id, name, email, phone, profile, address, joinedAt: createdAt, loyalty };
    customers.push(customer);
    return customer;
  }

  await createCustomer(0, { email: DEMO_ACCOUNTS.customer.email, name: "Maya Ellison (demo)", persona: "floral", consent: true, withProfile: true, joinedDaysAgo: 205, loyalty: 1.4 });
  for (let i = 1; i < 46; i++) await createCustomer(i, { unsubscribed: i % 15 === 0 });

  // Promotions --------------------------------------------------------------------------------
  const lavenderId = productInfo["lavender-haze"].id;
  const promoDefs = [
    { code: "WELCOME10", description: "10% off your first order", type: "PERCENT", percentBps: 1000, amountCents: null, minSubtotalCents: 0, productId: null, startsAt: new Date(now.getTime() - 220 * DAY), expiresAt: null, usageLimit: null, active: true },
    { code: "SAVE5", description: "$5 off orders of $40 or more", type: "FIXED", percentBps: null, amountCents: 500, minSubtotalCents: 4000, productId: null, startsAt: new Date(now.getTime() - 120 * DAY), expiresAt: new Date(now.getTime() + 60 * DAY), usageLimit: 200, active: true },
    { code: "LAVENDER15", description: "15% off Lavender Haze", type: "PERCENT", percentBps: 1500, amountCents: null, minSubtotalCents: 0, productId: lavenderId, startsAt: new Date(now.getTime() - 40 * DAY), expiresAt: new Date(now.getTime() + 30 * DAY), usageLimit: 100, active: true },
    { code: "FALL20", description: "Autumn collection, 20% off (ended)", type: "PERCENT", percentBps: 2000, amountCents: null, minSubtotalCents: 3000, productId: null, startsAt: new Date(now.getTime() - 110 * DAY), expiresAt: new Date(now.getTime() - 50 * DAY), usageLimit: null, active: true },
    { code: "FLASH25", description: "Flash sale, first 12 orders", type: "PERCENT", percentBps: 2500, amountCents: null, minSubtotalCents: 0, productId: null, startsAt: new Date(now.getTime() - 75 * DAY), expiresAt: new Date(now.getTime() + 20 * DAY), usageLimit: 12, active: true },
    { code: "SPRING8", description: "Spring preview (paused)", type: "FIXED", percentBps: null, amountCents: 800, minSubtotalCents: 5000, productId: null, startsAt: null, expiresAt: null, usageLimit: null, active: false },
  ] as const;
  const promotions: (PromotionRule & { id: string })[] = [];
  for (const p of promoDefs) {
    const created = await prisma.promotion.create({ data: { ...p, createdAt: p.startsAt ?? now } });
    promotions.push({ id: created.id, code: p.code, type: p.type, percentBps: p.percentBps, amountCents: p.amountCents, minSubtotalCents: p.minSubtotalCents, productId: p.productId, startsAt: p.startsAt, expiresAt: p.expiresAt, usageLimit: p.usageLimit, usedCount: 0, active: p.active });
  }

  // Orders --------------------------------------------------------------------------------------
  const pricingSettings = { taxRateBps: settings.taxRateBps, deliveryFeeCents: settings.deliveryFeeCents, freeDeliveryThresholdCents: settings.freeDeliveryThresholdCents };
  const formulation = {
    waxGrams: settings.customWaxGrams, fragranceLoadBps: settings.customFragranceLoadBps, waxMaterialId: settings.customWaxMaterialId,
    containerMaterialId: settings.customContainerMaterialId, wickMaterialId: settings.customWickMaterialId, lidMaterialId: settings.customLidMaterialId, labelMaterialId: settings.customLabelMaterialId,
  };
  // Unit cost of a custom candle: base materials + oils + labor + overhead (oil mix priced per recipe).
  const baseCustomMaterialsMicros =
    settings.customWaxGrams * materialBySku["WAX-SOY"].unitCostMicros + materialBySku["CON-CLASSIC"].unitCostMicros + materialBySku["WICK-COTTON"].unitCostMicros + materialBySku["LID-CLASSIC"].unitCostMicros + materialBySku["LBL-CUSTOM"].unitCostMicros;
  const fragranceGrams = (settings.customWaxGrams * settings.customFragranceLoadBps) / 10_000;

  const fulfilledByVariant = new Map<string, number>();
  const reservedByVariant = new Map<string, number>();
  const consumedByMaterial = new Map<string, number>();
  const restoredByMaterial = new Map<string, number>();
  const salesTx: { variantId: string | null; materialId: string | null; type: string; quantityDelta: number; reservedDelta: number; orderId: string; createdAt: Date; note: string }[] = [];
  const usedNumbers = new Set<string>();
  let orderCount = 0;
  const historyWeeks = 30;

  const blendPresets: { name: string; parts: [string, number][] }[] = [
    { name: "Sunday Morning", parts: [["vanilla", 50], ["lavender", 30], ["sandalwood", 20]] },
    { name: "Grandma's Porch", parts: [["tonka", 45], ["orangeblossom", 35], ["cedarwood", 20]] },
    { name: "Salt & Petals", parts: [["seasalt", 50], ["rose", 30], ["bergamot", 20]] },
    { name: "Study Hall", parts: [["eucalyptus", 40], ["lemongrass", 35], ["cedarwood", 25]] },
    { name: "Velvet Hour", parts: [["amber", 50], ["rose", 30], ["patchouli", 20]] },
    { name: "Citrus Daydream", parts: [["bergamot", 60], ["vanilla", 40]] },
  ];

  for (let week = historyWeeks; week >= 0; week--) {
    // Gentle growth plus a holiday ramp in the final weeks of the year.
    const weekStart = new Date(now.getTime() - week * 7 * DAY - 6 * DAY);
    const month = weekStart.getMonth();
    const seasonal = month === 10 ? 1.35 : month === 11 ? 1.6 : month >= 8 ? 1.1 : 1;
    const trend = 1 + (historyWeeks - week) * 0.015;
    const ordersThisWeek = Math.round((6 + random() * 4) * seasonal * trend);
    for (let n = 0; n < ordersThisWeek; n++) {
      const placedAt = new Date(weekStart.getTime() + random() * 7 * DAY);
      if (placedAt > now) continue;
      const ageDays = (now.getTime() - placedAt.getTime()) / DAY;
      // Only people who had already signed up can order from their account; busier customers order more often.
      const joined = customers.filter((c) => c.joinedAt < placedAt);
      const isGuest = random() < 0.18 || joined.length === 0;
      const customer = isGuest ? null : weightedPick(joined, joined.map((c) => c.loyalty));
      const guestIndex = randInt(1, 999);
      const contact = customer
        ? { name: customer.name, email: customer.email, phone: customer.phone, address: customer.address }
        : { name: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`, email: `guest${guestIndex}@example.com`, phone: `(555) 019-${String(1000 + guestIndex).slice(-4)}`, address: { addressLine1: `${randInt(10, 900)} ${pick(streets)}`, city: "Riverton", state: "GA", postalCode: "30188" } };

      // Choose candles: popularity × (ScentDNA affinity when the customer has a profile).
      const available = variants.filter((v) => {
        const info = productInfo[v.slug];
        return info.def.status === "PUBLISHED" && placedAt.getTime() > info.createdAt.getTime() + 3 * DAY;
      });
      if (available.length === 0) continue;
      const weights = available.map((v) => {
        const info = productInfo[v.slug];
        const affinity = customer?.profile ? Math.pow(compatibility(customer.profile, info.profile) / 100, 3) * 3 + 0.2 : 1;
        const sizeWeight = v.kind === "classic" ? 1 : v.kind === "grand" ? 0.45 : 0.55;
        return info.def.popularity * affinity * sizeWeight;
      });
      type Line = { kind: "STANDARD"; variant: SeedVariant; quantity: number } | { kind: "CUSTOM"; preset: (typeof blendPresets)[number]; quantity: number };
      const lines: Line[] = [];
      const lineCount = weightedPick([1, 2, 3], [0.6, 0.3, 0.1]);
      for (let l = 0; l < lineCount; l++) {
        const variant = weightedPick(available, weights);
        if (lines.some((line) => line.kind === "STANDARD" && line.variant.id === variant.id)) continue;
        lines.push({ kind: "STANDARD", variant, quantity: weightedPick([1, 2, 3], [0.75, 0.2, 0.05]) });
      }
      if (customer && random() < 0.09 && week < 26) lines.push({ kind: "CUSTOM", preset: pick(blendPresets), quantity: 1 });
      // One unusually large gift order to exercise outlier dampening in forecasts.
      if (week === 9 && n === 0) lines.splice(0, lines.length, { kind: "STANDARD", variant: variants.find((v) => v.slug === "vanilla-hearth" && v.kind === "classic")!, quantity: 24 });

      // Status by age.
      let status: string;
      if (ageDays > 12) status = random() < 0.05 ? "CANCELLED" : "COMPLETED";
      else if (ageDays > 6) status = weightedPick(["COMPLETED", "READY_OR_SHIPPED", "CANCELLED"], [0.7, 0.25, 0.05]);
      else if (ageDays > 3) status = weightedPick(["PREPARING", "READY_OR_SHIPPED", "CONFIRMED"], [0.45, 0.35, 0.2]);
      else status = weightedPick(["PLACED", "CONFIRMED", "PREPARING"], [0.5, 0.35, 0.15]);
      const method = random() < 0.55 ? "PICKUP" : "DELIVERY";
      if (status === "READY_OR_SHIPPED") status = method === "PICKUP" ? "READY" : "SHIPPED";

      // Custom recipe records & item pricing.
      const itemsData: { kind: string; productId: string | null; variantId: string | null; customRecipeId: string | null; name: string; variantLabel: string; family: string; unitPriceCents: number; quantity: number; lineTotalCents: number; unitCostCents: number; recipeSnapshot: string | null; imagePreset: string }[] = [];
      const customNeeds: { materialId: string; quantity: number }[] = [];
      for (const line of lines) {
        if (line.kind === "STANDARD") {
          itemsData.push({ kind: "STANDARD", productId: line.variant.productId, variantId: line.variant.id, customRecipeId: null, name: line.variant.productName, variantLabel: line.variant.label, family: line.variant.family, unitPriceCents: line.variant.priceCents, quantity: line.quantity, lineTotalCents: line.variant.priceCents * line.quantity, unitCostCents: line.variant.unitCostCents, recipeSnapshot: null, imagePreset: line.variant.preset });
        } else {
          const comps = line.preset.parts.map(([key, pct]) => ({ ingredient: ingredientByKey[key], pct }));
          const profile = blendProfile(comps.map((c) => ({ profile: c.ingredient.profile, weight: c.pct })));
          const description = describeBlend(comps.map((c) => ({ name: c.ingredient.def.name, descriptor: c.ingredient.def.descriptor, pct: c.pct, dominantDimension: rankDimensions(c.ingredient.profile)[0].dimension })), profile);
          const price = customCandlePrice(settings.customBasePriceCents, comps.map((c) => ({ pct: c.pct, premiumCents: c.ingredient.def.premiumCents })));
          const oilMicros = comps.reduce((s, c) => s + ((fragranceGrams * c.pct) / 100) * c.ingredient.def.costPerGramMicros, 0);
          const unitCost = Math.round((baseCustomMaterialsMicros + oilMicros) / 10_000) + settings.customLaborCents + settings.customOverheadCents;
          const fp = await prisma.fragranceProfile.create({ data: profile });
          const recipe = await prisma.customRecipe.create({
            data: { name: line.preset.name, description, userId: customer?.id ?? null, profileId: fp.id, createdAt: placedAt, components: { create: comps.map((c, i) => ({ ingredientId: c.ingredient.id, pct: c.pct, sortOrder: i })) } },
          });
          const family = rankDimensions(profile)[0].dimension.toUpperCase();
          itemsData.push({
            kind: "CUSTOM", productId: null, variantId: null, customRecipeId: recipe.id, name: line.preset.name, variantLabel: "Signature Blend, Classic Jar", family,
            unitPriceCents: price.totalCents, quantity: line.quantity, lineTotalCents: price.totalCents * line.quantity, unitCostCents: unitCost,
            recipeSnapshot: JSON.stringify({ name: line.preset.name, description, components: comps.map((c) => ({ ingredientId: c.ingredient.id, key: c.ingredient.def.key, name: c.ingredient.def.name, pct: c.pct, color: c.ingredient.def.color })), profile, basePriceCents: price.basePriceCents, premiumCents: price.premiumCents }),
            imagePreset: "signature",
          });
          customNeeds.push(...customMaterialNeeds(comps.map((c) => ({ materialId: c.ingredient.materialId, pct: c.pct })), formulation, line.quantity));
        }
      }
      if (itemsData.length === 0) continue;

      // Promotion: valid codes at the time of the order, used on some orders.
      let promotion: (typeof promotions)[number] | null = null;
      if (random() < 0.16) {
        const candidates = promotions.filter((p) => p.active && (!p.startsAt || p.startsAt <= placedAt) && (!p.expiresAt || p.expiresAt >= placedAt) && (p.usageLimit === null || p.usedCount < p.usageLimit));
        if (candidates.length) promotion = pick(candidates);
      }
      const pricedLines = itemsData.map((i) => ({ productId: i.productId, unitPriceCents: i.unitPriceCents, quantity: i.quantity }));
      const totals = computeOrderTotals({ lines: pricedLines, promotion, fulfillment: method as "PICKUP" | "DELIVERY", settings: pricingSettings, now: placedAt });
      if (promotion && totals.promotionError) promotion = null;
      const finalTotals = promotion ? totals : computeOrderTotals({ lines: pricedLines, promotion: null, fulfillment: method as "PICKUP" | "DELIVERY", settings: pricingSettings, now: placedAt });

      let number: string;
      do {
        const d = placedAt;
        number = `SU-${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${token(4)}`;
      } while (usedNumbers.has(number));
      usedNumbers.add(number);

      // Status timeline.
      const path = status === "CANCELLED"
        ? ["PLACED", ...(random() < 0.5 ? ["CONFIRMED"] : [])]
        : ["PLACED", "CONFIRMED", "PREPARING", method === "PICKUP" ? "READY" : "SHIPPED", "COMPLETED"].slice(0, ["PLACED", "CONFIRMED", "PREPARING", "READY", "COMPLETED"].indexOf(status === "SHIPPED" ? "READY" : status) + 1);
      const events: { fromStatus: string | null; toStatus: string; actor: string; createdAt: Date; note: string | null }[] = [];
      let eventTime = placedAt.getTime();
      const maxEventTime = Math.min(now.getTime(), placedAt.getTime() + 10 * DAY);
      path.forEach((s, i) => {
        if (i > 0) eventTime = Math.min(maxEventTime, eventTime + (0.3 + random() * 2) * DAY);
        events.push({ fromStatus: i === 0 ? null : path[i - 1], toStatus: s, actor: i === 0 ? "CUSTOMER" : "ADMIN", createdAt: new Date(eventTime), note: null });
      });
      if (status === "CANCELLED") {
        eventTime = Math.min(now.getTime(), eventTime + 0.5 * DAY);
        events.push({ fromStatus: path[path.length - 1], toStatus: "CANCELLED", actor: random() < 0.5 ? "CUSTOMER" : "ADMIN", createdAt: new Date(eventTime), note: "Cancelled at customer request" });
      }
      const fulfillmentEvent = events.find((e) => e.toStatus === "READY" || e.toStatus === "SHIPPED");
      const lastEvent = events[events.length - 1];

      const order = await prisma.order.create({
        data: {
          number, accessToken: token(24), idempotencyKey: `seed-${number}`, userId: customer?.id ?? null,
          customerName: contact.name, email: contact.email, phone: contact.phone, fulfillmentMethod: method,
          ...(method === "DELIVERY" ? contact.address : {}),
          status, paymentStatus: status === "CANCELLED" ? "REFUNDED" : "PAID", paymentReference: `SIM-${token(10)}`,
          subtotalCents: finalTotals.subtotalCents, discountCents: finalTotals.discountCents, taxCents: finalTotals.taxCents,
          deliveryFeeCents: finalTotals.deliveryFeeCents, totalCents: finalTotals.totalCents, refundedCents: status === "CANCELLED" ? finalTotals.totalCents : 0,
          costOfGoodsCents: itemsData.reduce((s, i) => s + i.unitCostCents * i.quantity, 0), promotionCode: promotion?.code ?? null,
          isDemo: true, placedAt, updatedAt: lastEvent.createdAt, cancelledAt: status === "CANCELLED" ? lastEvent.createdAt : null,
          cancelReason: status === "CANCELLED" ? "Customer request (demonstration data)" : null,
          items: { create: itemsData },
          events: { create: events },
        },
      });
      orderCount++;
      if (promotion) {
        promotion.usedCount += status === "CANCELLED" ? 0 : 1;
        await prisma.promotionRedemption.create({ data: { promotionId: promotion.id, orderId: order.id, discountCents: finalTotals.discountCents, voided: status === "CANCELLED", createdAt: placedAt } });
      }

      // Inventory ledger for this order.
      for (const item of itemsData) {
        if (!item.variantId) continue;
        salesTx.push({ variantId: item.variantId, materialId: null, type: "RESERVE", quantityDelta: 0, reservedDelta: item.quantity, orderId: order.id, createdAt: placedAt, note: `Reserved for ${number}` });
        if (status === "CANCELLED") {
          salesTx.push({ variantId: item.variantId, materialId: null, type: "RELEASE", quantityDelta: 0, reservedDelta: -item.quantity, orderId: order.id, createdAt: lastEvent.createdAt, note: `Released after ${number} was cancelled` });
        } else if (fulfillmentEvent) {
          salesTx.push({ variantId: item.variantId, materialId: null, type: "FULFILL", quantityDelta: -item.quantity, reservedDelta: -item.quantity, orderId: order.id, createdAt: fulfillmentEvent.createdAt, note: `Fulfilled ${number}` });
          fulfilledByVariant.set(item.variantId, (fulfilledByVariant.get(item.variantId) ?? 0) + item.quantity);
        } else {
          reservedByVariant.set(item.variantId, (reservedByVariant.get(item.variantId) ?? 0) + item.quantity);
        }
      }
      for (const need of customNeeds) {
        salesTx.push({ variantId: null, materialId: need.materialId, type: "CONSUME", quantityDelta: -need.quantity, reservedDelta: 0, orderId: order.id, createdAt: placedAt, note: `Made-to-order materials for ${number}` });
        consumedByMaterial.set(need.materialId, (consumedByMaterial.get(need.materialId) ?? 0) + need.quantity);
        if (status === "CANCELLED") {
          salesTx.push({ variantId: null, materialId: need.materialId, type: "RESTORE", quantityDelta: need.quantity, reservedDelta: 0, orderId: order.id, createdAt: lastEvent.createdAt, note: `Restored after ${number} was cancelled` });
          restoredByMaterial.set(need.materialId, (restoredByMaterial.get(need.materialId) ?? 0) + need.quantity);
        }
      }
    }
  }

  // FLASH25 demonstrates an exhausted code: its limit equals the redemptions already recorded.
  const flash = promotions.find((p) => p.code === "FLASH25")!;
  await prisma.promotion.update({ where: { id: flash.id }, data: { usageLimit: Math.max(1, flash.usedCount), description: "Flash sale, limited redemptions (all used)" } });

  // Finished-good stock: choose the opening count so today's numbers equal the target.
  //   opening = target available + still reserved + already fulfilled
  const startDate = new Date(now.getTime() - (historyWeeks * 7 + 10) * DAY);
  const txRows: typeof salesTx = [];
  for (const v of variants) {
    const reserved = reservedByVariant.get(v.id) ?? 0;
    const fulfilled = fulfilledByVariant.get(v.id) ?? 0;
    const onHandNow = v.finalAvailable + reserved;
    const opening = onHandNow + fulfilled;
    txRows.push({ variantId: v.id, materialId: null, type: "INITIAL", quantityDelta: opening, reservedDelta: 0, orderId: "", createdAt: startDate, note: "Opening stock count (demonstration data)" });
    await prisma.productVariant.update({ where: { id: v.id }, data: { stockOnHand: onHandNow, stockReserved: reserved } });
  }
  // Raw materials: opening = current + consumed − restored.
  for (const m of Object.values(materialBySku)) {
    const opening = m.onHand + (consumedByMaterial.get(m.id) ?? 0) - (restoredByMaterial.get(m.id) ?? 0);
    txRows.push({ variantId: null, materialId: m.id, type: "INITIAL", quantityDelta: Math.round(opening * 100) / 100, reservedDelta: 0, orderId: "", createdAt: startDate, note: "Opening stock count (demonstration data)" });
  }
  txRows.push(...salesTx);
  // Running balances, in chronological order per item.
  txRows.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || (a.type === "INITIAL" ? -1 : 0));
  const balances = new Map<string, number>();
  const rows = txRows.map((t) => {
    const key = t.variantId ?? t.materialId!;
    const balance = Math.round(((balances.get(key) ?? 0) + t.quantityDelta) * 100) / 100;
    balances.set(key, balance);
    return { variantId: t.variantId, materialId: t.materialId, type: t.type, quantityDelta: t.quantityDelta, reservedDelta: t.reservedDelta, balanceAfter: balance, orderId: t.orderId || null, note: t.note, createdAt: t.createdAt, actorUserId: t.type === "INITIAL" ? admin.id : null };
  });
  for (let i = 0; i < rows.length; i += 500) await prisma.inventoryTransaction.createMany({ data: rows.slice(i, i + 500) });

  // Simulated campaign history -------------------------------------------------------------------
  const eligible = customers.filter((c) => c.profile);
  const consented = await prisma.customerProfile.findMany({ where: { marketingConsent: true, unsubscribedAt: null, scentProfileId: { not: null } }, select: { userId: true } });
  const consentSet = new Set(consented.map((c) => c.userId));
  for (const [slug, threshold, daysAgo, subject] of [["amber-nights", 75, 48, "An evening fragrance picked for you"], ["coastal-morning", 80, 19, "Your ScentDNA says: open the windows"]] as const) {
    const info = productInfo[slug];
    const recipients = eligible.filter((c) => consentSet.has(c.id)).map((c) => ({ c, score: compatibility(c.profile, info.profile) })).filter((r) => r.score >= threshold);
    if (!recipients.length) continue;
    await prisma.campaign.create({
      data: {
        name: `${info.def.name} ScentDNA match`, productId: info.id, thresholdPct: threshold, subject,
        message: "Hi {firstName}, based on your ScentDNA profile, {productName} is a {match} match for you.",
        recipientCount: recipients.length, avgCompatibility: recipients.reduce((s, r) => s + r.score, 0) / recipients.length,
        createdById: admin.id, createdAt: new Date(now.getTime() - daysAgo * DAY),
        recipients: { create: recipients.map((r) => ({ userId: r.c.id, compatibility: r.score, createdAt: new Date(now.getTime() - daysAgo * DAY) })) },
      },
    });
  }

  await prisma.activityLog.createMany({
    data: [
      { type: "SETTINGS", message: "Demonstration dataset loaded", actorUserId: admin.id, createdAt: new Date(now.getTime() - 2 * DAY) },
      { type: "PRODUCT", message: "Rainwater Moss saved as a draft", actorUserId: admin.id, createdAt: new Date(now.getTime() - 1.5 * DAY) },
      { type: "INVENTORY", message: "Jasmine fragrance oil fell below its reorder threshold", createdAt: new Date(now.getTime() - 1 * DAY) },
    ],
  });

  if (presentation) {
    await prisma.promotion.create({
      data: { code: "SWEET15", description: "15% off your demo order", type: "PERCENT", percentBps: 1500, active: true },
    });
  }
  return { variants: variants.length, customers: customers.length, orders: orderCount };
}

export function seedDemoData(prisma: PrismaClient, presentation = false) {
  return prisma.$transaction((tx) => seed(tx, presentation), { timeout: 60_000, maxWait: 10_000 });
}
