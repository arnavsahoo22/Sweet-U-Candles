import type { Metadata } from "next";
import { getCartView } from "@/lib/server/cart";
import { getSettings } from "@/lib/server/settings";
import { CartClient } from "@/components/store/cart-client";

export const metadata: Metadata = { title: "Your cart" };

export default async function CartPage() {
  const [cart, settings] = await Promise.all([getCartView(), getSettings()]);
  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-24 pt-12 md:px-8">
      <h1 className="display-lg text-plum">Your cart</h1>
      <CartClient cart={cart} pickupEnabled={settings.pickupEnabled} deliveryEnabled={settings.deliveryEnabled} />
    </div>
  );
}
