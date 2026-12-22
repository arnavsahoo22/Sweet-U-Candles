import type { Metadata } from "next";
import { getLabIngredients, getSavedProfile } from "@/lib/server/catalog";
import { getCurrentUser } from "@/lib/server/auth";
import { getCartView, toPriced } from "@/lib/server/cart";
import { getSettings } from "@/lib/server/settings";
import { LabClient, type LabEditTarget } from "@/components/lab/lab-client";

export const metadata: Metadata = {
  title: "Scent Lab",
  description: "Blend up to three fragrance ingredients into your own hand-poured candle.",
};

export default async function ScentLabPage({ searchParams }: { searchParams: Promise<{ edit?: string; from?: string }> }) {
  const { edit, from } = await searchParams;
  const [ingredients, user, cart, settings] = await Promise.all([getLabIngredients(), getCurrentUser(), getCartView(), getSettings()]);
  const savedProfile = await getSavedProfile(user?.id);
  const editLine = edit ? cart.lines.find((l) => l.id === edit && l.recipe) : undefined;
  const editTarget: LabEditTarget | null = editLine?.recipe
    ? { cartItemId: editLine.id, name: editLine.recipe.name, quantity: editLine.quantity, components: editLine.recipe.components.map((c) => ({ ingredientId: c.ingredientId, pct: c.pct })) }
    : null;
  return (
    <div className="mx-auto max-w-[1320px] px-5 pb-20 pt-8 md:px-8 md:pt-12">
      <header className="mb-8 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
        <h1 className="font-display text-3xl text-plum md:text-4xl">{editTarget ? "Edit your blend" : "Scent Lab"}</h1>
        <p className="max-w-lg text-sm text-ink-muted">
          Choose up to {settings.customMaxIngredients} fragrance oils and set their shares. Proportions always balance to 100%; lock a share to keep it fixed while you adjust the rest.
        </p>
      </header>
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
    </div>
  );
}
