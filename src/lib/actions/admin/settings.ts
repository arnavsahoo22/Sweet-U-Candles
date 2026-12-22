"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAdmin } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { emailSchema, phoneSchema } from "@/lib/domain/validation";
import { fail, invalid, ok, safeError, type ActionResult } from "../result";

const money = (label: string, max: number) => z.number({ invalid_type_error: `Enter ${label}.` }).min(0, `${label} cannot be negative.`).max(max, `${label} is limited to $${max}.`);
const pct = (label: string, min: number, max: number) => z.number({ invalid_type_error: `Enter ${label}.` }).min(min, `${label} must be between ${min}% and ${max}%.`).max(max, `${label} must be between ${min}% and ${max}%.`);

const settingsSchema = z
  .object({
    businessName: z.string().trim().min(2, "Enter the business name.").max(60),
    tagline: z.string().trim().max(120),
    contactEmail: emailSchema,
    contactPhone: phoneSchema,
    addressLine: z.string().trim().min(3, "Enter the pickup address.").max(160),
    pickupEnabled: z.boolean(),
    pickupInstructions: z.string().trim().max(300),
    deliveryEnabled: z.boolean(),
    deliveryFee: money("Delivery fee", 100),
    freeDeliveryThreshold: money("Free delivery threshold", 1000),
    taxRate: pct("Tax rate", 0, 20),
    defaultLowStockThreshold: z.number().int("Use a whole number.").min(0).max(1000),
    defaultTargetMargin: pct("Target margin", 0, 95),
    safetyStockWeeks: z.number().min(0, "Use 0 to 8 weeks.").max(8, "Use 0 to 8 weeks."),
    productionLeadDays: z.number().int("Use whole days.").min(0, "Use 0 to 60 days.").max(60, "Use 0 to 60 days."),
    customBasePrice: z.number().min(5, "Base price must be at least $5.").max(200, "Base price is limited to $200."),
    customLabor: money("Labor", 100),
    customOverhead: money("Overhead", 100),
    customWaxGrams: z.number().min(50, "Use 50 to 1,000 g.").max(1000, "Use 50 to 1,000 g."),
    customFragranceLoad: pct("Fragrance load", 1, 12),
    customMaxIngredients: z.number().int().min(1, "Allow 1 to 3 oils.").max(3, "Allow 1 to 3 oils."),
    customWaxMaterialId: z.string().min(1),
    customContainerMaterialId: z.string().min(1),
    customWickMaterialId: z.string().min(1),
    customLidMaterialId: z.string().min(1),
    customLabelMaterialId: z.string().min(1),
  })
  .superRefine((v, ctx) => {
    if (!v.pickupEnabled && !v.deliveryEnabled) ctx.addIssue({ code: "custom", path: ["deliveryEnabled"], message: "Keep pickup or delivery on, or customers cannot check out." });
    if (v.pickupEnabled && v.pickupInstructions.length < 5) ctx.addIssue({ code: "custom", path: ["pickupInstructions"], message: "Tell customers how pickup works." });
  });

export type SettingsInput = z.input<typeof settingsSchema>;

const cents = (dollars: number) => Math.round(dollars * 100);
const bps = (percent: number) => Math.round(percent * 100);

const MATERIAL_SLOTS = [
  ["customWaxMaterialId", "WAX"],
  ["customContainerMaterialId", "CONTAINER"],
  ["customWickMaterialId", "WICK"],
  ["customLidMaterialId", "LID"],
  ["customLabelMaterialId", "LABEL"],
] as const;

export async function saveSettingsAction(input: SettingsInput): Promise<ActionResult> {
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  try {
    const admin = await assertAdmin();
    const materials = await prisma.material.findMany({ where: { id: { in: MATERIAL_SLOTS.map(([key]) => v[key]) } }, select: { id: true, category: true } });
    for (const [key, category] of MATERIAL_SLOTS) {
      if (materials.find((m) => m.id === v[key])?.category !== category) return fail("Please check the highlighted fields.", { [key]: `Choose a ${category.toLowerCase()} material.` });
    }
    await prisma.$transaction([
      prisma.businessSettings.update({
        where: { id: 1 },
        data: {
          businessName: v.businessName,
          tagline: v.tagline,
          contactEmail: v.contactEmail,
          contactPhone: v.contactPhone,
          addressLine: v.addressLine,
          pickupEnabled: v.pickupEnabled,
          pickupInstructions: v.pickupInstructions,
          deliveryEnabled: v.deliveryEnabled,
          deliveryFeeCents: cents(v.deliveryFee),
          freeDeliveryThresholdCents: cents(v.freeDeliveryThreshold),
          taxRateBps: bps(v.taxRate),
          defaultLowStockThreshold: v.defaultLowStockThreshold,
          defaultTargetMarginBps: bps(v.defaultTargetMargin),
          safetyStockWeeks: v.safetyStockWeeks,
          productionLeadDays: v.productionLeadDays,
          customBasePriceCents: cents(v.customBasePrice),
          customLaborCents: cents(v.customLabor),
          customOverheadCents: cents(v.customOverhead),
          customWaxGrams: v.customWaxGrams,
          customFragranceLoadBps: bps(v.customFragranceLoad),
          customMaxIngredients: v.customMaxIngredients,
          customWaxMaterialId: v.customWaxMaterialId,
          customContainerMaterialId: v.customContainerMaterialId,
          customWickMaterialId: v.customWickMaterialId,
          customLidMaterialId: v.customLidMaterialId,
          customLabelMaterialId: v.customLabelMaterialId,
        },
      }),
      prisma.activityLog.create({ data: { type: "SETTINGS", message: "Business settings updated", actorUserId: admin.id } }),
    ]);
    revalidatePath("/", "layout");
    return ok(undefined, "Settings saved. New orders use them right away; past orders keep the figures they were placed with.");
  } catch (error) {
    return safeError(error);
  }
}
