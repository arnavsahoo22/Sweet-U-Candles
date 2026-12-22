import "server-only";
import { cache } from "react";
import { prisma } from "./db";
import type { PricingSettings } from "@/lib/domain/pricing";
import type { CustomFormulation } from "@/lib/domain/inventory";

export const getSettings = cache(async () => {
  const settings = await prisma.businessSettings.findUnique({ where: { id: 1 } });
  if (!settings) throw new Error("Business settings are missing. Run `npm run setup` to seed the database.");
  return settings;
});

export type Settings = Awaited<ReturnType<typeof getSettings>>;

export function pricingSettings(settings: Settings): PricingSettings {
  return { taxRateBps: settings.taxRateBps, deliveryFeeCents: settings.deliveryFeeCents, freeDeliveryThresholdCents: settings.freeDeliveryThresholdCents };
}

export function customFormulation(settings: Settings): CustomFormulation {
  return {
    waxGrams: settings.customWaxGrams,
    fragranceLoadBps: settings.customFragranceLoadBps,
    waxMaterialId: settings.customWaxMaterialId,
    containerMaterialId: settings.customContainerMaterialId,
    wickMaterialId: settings.customWickMaterialId,
    lidMaterialId: settings.customLidMaterialId,
    labelMaterialId: settings.customLabelMaterialId,
  };
}
