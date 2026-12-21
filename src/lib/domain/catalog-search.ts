// Shop search, filtering and sorting (runs on the product list already loaded from the database).
//
// Relevance scoring for a search query, per query word:
//   +6 exact word in the name, +4 name starts with / contains the word,
//   +3 matches a fragrance note, +2 matches the family, +1 found in the description.
// Products scoring 0 for any word are excluded (every word must match somewhere).

import { compatibility, type ScentProfile } from "./fragrance";

export interface CatalogVariant {
  id: string;
  label: string;
  sizeOz: number;
  priceCents: number;
  available: number;
}

export interface CatalogProduct {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  family: string;
  notes: string[];
  profile: ScentProfile;
  variants: CatalogVariant[];
  unitsSold: number;
  featured: boolean;
  createdAt: string;
}

export type SortOption = "relevance" | "price-asc" | "price-desc" | "popular" | "match" | "newest";
export type AvailabilityFilter = "all" | "in-stock";

export interface CatalogFilters {
  query: string;
  families: string[];
  minPriceCents: number | null;
  maxPriceCents: number | null;
  sizes: string[];
  availability: AvailabilityFilter;
  minMatch: number | null;
  withinBudgetCents: number | null;
  sort: SortOption;
}

export const DEFAULT_FILTERS: CatalogFilters = {
  query: "",
  families: [],
  minPriceCents: null,
  maxPriceCents: null,
  sizes: [],
  availability: "all",
  minMatch: null,
  withinBudgetCents: null,
  sort: "relevance",
};

export interface CatalogResult {
  product: CatalogProduct;
  relevance: number;
  match: number | null;
  fromPriceCents: number;
  inStock: boolean;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s&-]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 0);
}

export function relevanceScore(product: CatalogProduct, query: string): number {
  const words = tokenize(query);
  if (words.length === 0) return 0;
  const nameWords = tokenize(product.name);
  const name = product.name.toLowerCase();
  const notes = product.notes.map((n) => n.toLowerCase());
  const description = `${product.tagline} ${product.description}`.toLowerCase();
  let total = 0;
  for (const word of words) {
    let score = 0;
    if (nameWords.includes(word)) score += 6;
    else if (name.includes(word)) score += 4;
    if (notes.some((note) => note.includes(word))) score += 3;
    if (product.family.toLowerCase().startsWith(word)) score += 2;
    if (description.includes(word)) score += 1;
    if (score === 0) return 0; // every word must match somewhere
    total += score;
  }
  return total;
}

/** Cheapest variant that satisfies the size / price / stock filters (or null if none). */
function matchingVariants(product: CatalogProduct, filters: CatalogFilters): CatalogVariant[] {
  return product.variants.filter((variant) => {
    if (filters.sizes.length && !filters.sizes.includes(variant.label)) return false;
    if (filters.minPriceCents !== null && variant.priceCents < filters.minPriceCents) return false;
    if (filters.maxPriceCents !== null && variant.priceCents > filters.maxPriceCents) return false;
    if (filters.availability === "in-stock" && variant.available <= 0) return false;
    if (filters.withinBudgetCents !== null && variant.priceCents > filters.withinBudgetCents) return false;
    return true;
  });
}

export function searchCatalog(
  products: CatalogProduct[],
  filters: CatalogFilters,
  customerProfile: ScentProfile | null,
): CatalogResult[] {
  const query = filters.query.trim();
  const results: CatalogResult[] = [];
  for (const product of products) {
    if (filters.families.length && !filters.families.includes(product.family)) continue;
    const variants = matchingVariants(product, filters);
    if (variants.length === 0) continue;
    const relevance = query ? relevanceScore(product, query) : 0;
    if (query && relevance === 0) continue;
    const match = customerProfile ? compatibility(customerProfile, product.profile) : null;
    if (filters.minMatch !== null && (match === null || match < filters.minMatch)) continue;
    results.push({
      product,
      relevance,
      match,
      fromPriceCents: Math.min(...variants.map((v) => v.priceCents)),
      inStock: product.variants.some((v) => v.available > 0),
    });
  }
  return sortResults(results, filters.sort, query.length > 0);
}

export function sortResults(results: CatalogResult[], sort: SortOption, hasQuery: boolean): CatalogResult[] {
  const byName = (a: CatalogResult, b: CatalogResult) => a.product.name.localeCompare(b.product.name);
  const sorted = [...results];
  switch (sort) {
    case "price-asc":
      return sorted.sort((a, b) => a.fromPriceCents - b.fromPriceCents || byName(a, b));
    case "price-desc":
      return sorted.sort((a, b) => b.fromPriceCents - a.fromPriceCents || byName(a, b));
    case "popular":
      return sorted.sort((a, b) => b.product.unitsSold - a.product.unitsSold || byName(a, b));
    case "newest":
      return sorted.sort((a, b) => b.product.createdAt.localeCompare(a.product.createdAt) || byName(a, b));
    case "match":
      return sorted.sort((a, b) => (b.match ?? -1) - (a.match ?? -1) || byName(a, b));
    case "relevance":
    default:
      // With a query: best text match first. Without one: featured, in stock, then popular.
      return sorted.sort((a, b) => {
        if (hasQuery && b.relevance !== a.relevance) return b.relevance - a.relevance;
        if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
        if (a.product.featured !== b.product.featured) return a.product.featured ? -1 : 1;
        return b.product.unitsSold - a.product.unitsSold || byName(a, b);
      });
  }
}

/**
 * Discover My Matches ranking: compatibility first, but sold-out products drop to the end and
 * products that exceed the remaining budget are marked so the UI can suggest alternatives.
 */
export function rankMatches(
  products: CatalogProduct[],
  profile: ScentProfile,
  remainingBudgetCents: number | null,
): { product: CatalogProduct; match: number; fromPriceCents: number; inStock: boolean; fitsBudget: boolean }[] {
  return products
    .map((product) => {
      const inStockVariants = product.variants.filter((v) => v.available > 0);
      const pool = inStockVariants.length ? inStockVariants : product.variants;
      const fromPriceCents = Math.min(...pool.map((v) => v.priceCents));
      return {
        product,
        match: compatibility(profile, product.profile),
        fromPriceCents,
        inStock: inStockVariants.length > 0,
        fitsBudget: remainingBudgetCents === null || fromPriceCents <= remainingBudgetCents,
      };
    })
    .sort((a, b) => {
      if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
      if (a.fitsBudget !== b.fitsBudget) return a.fitsBudget ? -1 : 1;
      return b.match - a.match || a.product.name.localeCompare(b.product.name);
    });
}
