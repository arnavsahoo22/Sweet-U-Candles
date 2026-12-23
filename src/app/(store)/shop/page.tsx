import type { Metadata } from "next";
import { getPublishedProducts, getSavedProfile } from "@/lib/server/catalog";
import { getCurrentUser } from "@/lib/server/auth";
import { getCartView } from "@/lib/server/cart";
import { ScentCabinet } from "@/components/store/scent-cabinet";
import { ShopClient } from "@/components/store/shop-client";

export const metadata: Metadata = { title: "Shop candles" };

export default async function ShopPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const [products, user, cart] = await Promise.all([getPublishedProducts(), getCurrentUser(), getCartView()]);
  const savedProfile = await getSavedProfile(user?.id);
  return (
    <>
      <h1 className="sr-only">Shop candles</h1>
      <ScentCabinet products={products} profile={savedProfile} />
      <section id="all-candles" aria-labelledby="list-heading" className="mx-auto max-w-[1400px] scroll-mt-20 overflow-x-clip px-5 pb-24 pt-20 md:px-10 lg:pt-28">
        <h2 id="list-heading" className="display-lg text-ink">Every candle, one list</h2>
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
