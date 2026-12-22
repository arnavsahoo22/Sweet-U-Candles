import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCartView } from "@/lib/server/cart";
import { getSettings } from "@/lib/server/settings";
import { getCurrentUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { CheckoutClient } from "@/components/store/checkout-client";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const [cart, settings, user] = await Promise.all([getCartView(), getSettings(), getCurrentUser()]);
  if (cart.lines.length === 0) redirect("/cart");
  if (cart.hasIssues) redirect("/cart");
  const profile = user ? await prisma.customerProfile.findUnique({ where: { userId: user.id } }) : null;
  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-24 pt-12 md:px-8">
      <h1 className="display-lg text-plum">Checkout</h1>
      <CheckoutClient
        cart={cart}
        settings={{ pickupEnabled: settings.pickupEnabled, deliveryEnabled: settings.deliveryEnabled, pickupInstructions: settings.pickupInstructions, addressLine: settings.addressLine }}
        prefill={{
          customerName: user?.name ?? "",
          email: user?.email ?? "",
          phone: user?.phone ?? "",
          addressLine1: profile?.addressLine1 ?? "",
          city: profile?.city ?? "",
          state: profile?.state ?? "",
          postalCode: profile?.postalCode ?? "",
        }}
        signedIn={Boolean(user)}
      />
    </div>
  );
}
