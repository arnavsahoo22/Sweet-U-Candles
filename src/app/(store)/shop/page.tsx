import type { Metadata } from "next";
import { getPublishedProducts, getSavedProfile } from "@/lib/server/catalog";
import { getCurrentUser } from "@/lib/server/auth";
import { getCartView } from "@/lib/server/cart";
import { ShopClient } from "@/components/store/shop-client";

export const metadata: Metadata = { title: "Shop candles" };

export default async function ShopPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const [products, user, cart] = await Promise.all([getPublishedProducts(), getCurrentUser(), getCartView()]);
  const savedProfile = await getSavedProfile(user?.id);
  return (
    <div className="mx-auto max-w-[1320px] px-5 pb-24 pt-12 md:px-8">
      <header className="max-w-2xl">
        <h1 className="display-lg text-plum">The collection</h1>
        <p className="lede mt-3">Search by name or note, filter by fragrance family, or let your ScentDNA sort the shelf for you.</p>
      </header>
      <ShopClient
        products={products}
        savedProfile={savedProfile}
        cart={{ lines: cart.lines.map((l) => ({ productId: l.productId, unitPriceCents: l.unitPriceCents, quantity: l.quantity })), promotion: cart.promotion, fulfillment: cart.fulfillment, pricing: cart.pricing, budget: cart.budget }}
        initialQuery={typeof params.q === "string" ? params.q : ""}
        initialFamily={typeof params.family === "string" ? params.family : null}
        initialSort={typeof params.sort === "string" ? params.sort : null}
      />
    </div>
  );
}
