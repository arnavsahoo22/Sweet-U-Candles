import type { Metadata } from "next";
import Link from "next/link";
import { DEMO_CANDLE_SLUG } from "@/lib/demo/featured";
import { localDemoEnabled } from "@/lib/demo/config";
import { getPublishedProducts, getSavedProfile } from "@/lib/server/catalog";
import { requireUser } from "@/lib/server/auth";
import { getCartView } from "@/lib/server/cart";
import { ScentCabinet } from "@/components/store/scent-cabinet";
import { ShopClient } from "@/components/store/shop-client";

export const metadata: Metadata = { title: "Shop candles" };

export default async function ShopPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const user = await requireUser("/shop", params);
  const [products, cart, savedProfile] = await Promise.all([getPublishedProducts(), getCartView(), getSavedProfile(user.id)]);
  const demoCandle = localDemoEnabled() ? products.find((product) => product.slug === DEMO_CANDLE_SLUG) : undefined;
  return (
    <>
      <h1 className="sr-only">Shop candles</h1>
      <ScentCabinet products={products} profile={savedProfile} />
      <section id="all-candles" aria-labelledby="list-heading" className="mx-auto max-w-[1400px] scroll-mt-20 overflow-x-clip px-5 pb-24 pt-20 md:px-10 lg:pt-28">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="list-heading" className="display-lg text-ink">Every candle, one list</h2>
          {demoCandle && <Link href={`/shop/${demoCandle.slug}`} className="text-sm font-semibold text-rose-deep underline-offset-4 hover:underline">Featured candle · {demoCandle.name}</Link>}
        </div>
        <ShopClient
          products={products}
          savedProfile={savedProfile}
          cart={{ lines: cart.lines.map((l) => ({ productId: l.productId, unitPriceCents: l.unitPriceCents, quantity: l.quantity })), promotion: cart.promotion, fulfillment: cart.fulfillment, pricing: cart.pricing, budget: cart.budget }}
          initialQuery={typeof params.q === "string" ? params.q : ""}
          initialFamily={typeof params.family === "string" ? params.family : null}
          initialSort={typeof params.sort === "string" ? params.sort : null}
        />
      </section>
    </>
  );
}
