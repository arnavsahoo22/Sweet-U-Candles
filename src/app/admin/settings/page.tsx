import type { Metadata } from "next";
import { prisma } from "@/lib/server/db";
import { getSettings } from "@/lib/server/settings";
import { PageHeader } from "@/components/admin/ui";
import { SettingsForm, type SettingsFormValues } from "@/components/admin/settings-form";

export const metadata: Metadata = { title: "Settings" };

const dollars = (cents: number) => (cents / 100).toFixed(2);
const percent = (bps: number) => String(bps / 100);

export default async function SettingsPage() {
  const [s, materials] = await Promise.all([
    getSettings(),
    prisma.material.findMany({ where: { category: { in: ["WAX", "CONTAINER", "WICK", "LID", "LABEL"] } }, orderBy: { name: "asc" }, select: { id: true, name: true, category: true } }),
  ]);
  const initial: SettingsFormValues = {
    businessName: s.businessName,
    tagline: s.tagline,
    contactEmail: s.contactEmail,
    contactPhone: s.contactPhone,
    addressLine: s.addressLine,
    pickupEnabled: s.pickupEnabled,
    pickupInstructions: s.pickupInstructions,
    deliveryEnabled: s.deliveryEnabled,
    deliveryFee: dollars(s.deliveryFeeCents),
    freeDeliveryThreshold: dollars(s.freeDeliveryThresholdCents),
    taxRate: percent(s.taxRateBps),
    defaultLowStockThreshold: String(s.defaultLowStockThreshold),
    defaultTargetMargin: percent(s.defaultTargetMarginBps),
    safetyStockWeeks: String(s.safetyStockWeeks),
    productionLeadDays: String(s.productionLeadDays),
    customBasePrice: dollars(s.customBasePriceCents),
    customLabor: dollars(s.customLaborCents),
    customOverhead: dollars(s.customOverheadCents),
    customWaxGrams: String(s.customWaxGrams),
    customFragranceLoad: percent(s.customFragranceLoadBps),
    customMaxIngredients: String(s.customMaxIngredients),
    customWaxMaterialId: s.customWaxMaterialId,
    customContainerMaterialId: s.customContainerMaterialId,
    customWickMaterialId: s.customWickMaterialId,
    customLidMaterialId: s.customLidMaterialId,
    customLabelMaterialId: s.customLabelMaterialId,
  };
  return (
    <div>
      <PageHeader title="Settings" description="How the shop runs: contact details, fulfillment, tax, stock planning and custom candle pricing. Orders already placed keep the figures they were placed with." />
      <SettingsForm initial={initial} materials={materials} />
    </div>
  );
}
