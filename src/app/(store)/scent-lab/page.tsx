import type { Metadata } from "next";
import { getLabIngredients, getSavedProfile } from "@/lib/server/catalog";
import { requireUser } from "@/lib/server/auth";
import { getCartView, toPriced } from "@/lib/server/cart";
import { getSettings } from "@/lib/server/settings";
import { LabClient, type LabEditTarget } from "@/components/lab/lab-client";

export const metadata: Metadata = {
  title: "Scent Lab",
  description: "Blend up to three fragrance ingredients into your own hand-poured candle.",
};

export default async function ScentLabPage({ searchParams }: { searchParams: Promise<{ edit?: string; from?: string }> }) {
  const params = await searchParams;
  const { edit, from } = params;
  const user = await requireUser("/scent-lab", params);
  const [ingredients, cart, settings, savedProfile] = await Promise.all([getLabIngredients(), getCartView(), getSettings(), getSavedProfile(user.id)]);
  const editLine = edit ? cart.lines.find((l) => l.id === edit && l.recipe) : undefined;
  const editTarget: LabEditTarget | null = editLine?.recipe
    ? { cartItemId: editLine.id, name: editLine.recipe.name, quantity: editLine.quantity, components: editLine.recipe.components.map((c) => ({ ingredientId: c.ingredientId, pct: c.pct })) }
    : null;
  return (
    <LabClient
      ingredients={ingredients}
      savedProfile={savedProfile}
      maxIngredients={settings.customMaxIngredients}
      basePriceCents={settings.customBasePriceCents}
      edit={editTarget}
      startFromDna={from === "dna"}
      cart={{
        lines: cart.lines.filter((l) => l.id !== editTarget?.cartItemId).map(toPriced),
        promotion: cart.promotion,
        fulfillment: cart.fulfillment,
        pricing: cart.pricing,
        budgetCents: cart.budget.active ? cart.budget.budgetCents : null,
      }}
    />
  );
}
