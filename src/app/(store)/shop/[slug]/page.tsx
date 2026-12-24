import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { getPublishedProductBySlug, getPublishedProducts, getSavedProfile } from "@/lib/server/catalog";
import { requireUser } from "@/lib/server/auth";
import { getCartView } from "@/lib/server/cart";
import { ProductDetail } from "@/components/store/product-detail";
import { ProductCard } from "@/components/store/product-card";
import { toCardData } from "@/lib/catalog/to-card";
import { compatibility } from "@/lib/domain/fragrance";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const product = await getPublishedProductBySlug((await params).slug);
  return { title: product?.name ?? "Candle not found", description: product?.tagline };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await requireUser(`/shop/${encodeURIComponent(slug)}`);
  const product = await getPublishedProductBySlug(slug);
  if (!product) notFound();
  const [all, cart, savedProfile] = await Promise.all([getPublishedProducts(), getCartView(), getSavedProfile(user.id)]);
  // Related: the other candles whose fragrance profile is closest to this one.
  const related = all
    .filter((p) => p.id !== product.id)
    .map((p) => ({ p, score: compatibility(p.profile, product.profile) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ p }) => toCardData(p, savedProfile));
  const inCart = Object.fromEntries(cart.lines.filter((l) => l.variantId).map((l) => [l.variantId as string, l.quantity]));

  return (
    <div className="mx-auto max-w-[1400px] px-5 pb-24 pt-6 md:px-10">
      <nav aria-label="Breadcrumb" className="mb-6 text-xs text-ink-muted">
        <ol className="flex items-center gap-1.5">
          <li><Link href="/shop" className="hover:text-ink">Shop</Link></li>
          <li aria-hidden><ChevronRight className="size-3" /></li>
          <li aria-current="page" className="font-medium text-ink">{product.name}</li>
        </ol>
      </nav>
      <ProductDetail product={product} savedProfile={savedProfile} inCart={inCart} />
      <section aria-labelledby="related-heading" className="mt-28">
        <h2 id="related-heading" className="display-md text-ink">If you like {product.name}</h2>
        <p className="mt-2 text-sm text-ink-muted">Ranked by how similar their fragrance profiles are.</p>
        <ul className="mt-10 grid gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {related.map((p) => (
            <li key={p.id}><ProductCard product={p} /></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
