import type { Metadata } from "next";
import { requireUser } from "@/lib/server/auth";
import { getCartView } from "@/lib/server/cart";
import { getSettings } from "@/lib/server/settings";
import { CartClient } from "@/components/store/cart-client";
import { localDemoEnabled } from "@/lib/demo/config";
import { getDemoStatus } from "@/lib/server/demo";

export const metadata: Metadata = { title: "Your cart" };

export default async function CartPage() {
  await requireUser("/cart");
  const [cart, settings] = await Promise.all([getCartView(), getSettings()]);
  const status = localDemoEnabled() ? await getDemoStatus() : null;
  const demo = status?.active === true && status.role === "customer";
  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-24 pt-12 md:px-8">
      <h1 className="display-lg text-ink">Your cart</h1>
      <CartClient cart={cart} pickupEnabled={settings.pickupEnabled} deliveryEnabled={settings.deliveryEnabled} demo={demo} />
    </div>
  );
}
