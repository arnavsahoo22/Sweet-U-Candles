// Shared Zod schemas. The server always re-validates with these, whatever the browser sent.

import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().min(1, "Enter your email address.").max(254).email("Enter a valid email address.");

// Accepts common US formats: (555) 123-4567, 555-123-4567, +1 555 123 4567, 5551234567.
export const phoneSchema = z
  .string()
  .trim()
  .min(1, "Enter a phone number.")
  .refine((value) => {
    const digits = value.replace(/\D/g, "");
    return /^[\d\s()+.-]+$/.test(value) && (digits.length === 10 || (digits.length === 11 && digits.startsWith("1")));
  }, "Enter a 10-digit phone number, e.g. (555) 123-4567.");

export const nameSchema = z.string().trim().min(2, "Enter your full name.").max(80, "Names are limited to 80 characters.");

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(128, "Passwords are limited to 128 characters.")
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), "Include at least one letter and one number.");

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  marketingConsent: z.boolean().default(false),
});

export const scentLeadSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  marketingConsent: z.boolean().default(false),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password.").max(128),
});

export const quantitySchema = z.coerce
  .number({ invalid_type_error: "Quantity must be a number." })
  .refine(Number.isInteger, "Quantity must be a whole number.")
  .refine((v) => v >= 1, "Quantity must be at least 1.")
  .refine((v) => v <= 50, "You can order up to 50 of one item.");

export const BLEND_NAME_MAX = 40;
export const blendNameSchema = z
  .string()
  .trim()
  .min(2, "Give your fragrance a name (at least 2 characters).")
  .max(BLEND_NAME_MAX, `Fragrance names are limited to ${BLEND_NAME_MAX} characters.`)
  .regex(/^[\p{L}\p{N} '&.,!-]+$/u, "Use letters, numbers, spaces and simple punctuation only.");

export const blendComponentSchema = z.object({
  ingredientId: z.string().min(1).max(64),
  pct: z.number().int("Proportions must be whole percentages.").min(0).max(100),
});

export const customBlendSchema = z.object({
  name: blendNameSchema,
  components: z.array(blendComponentSchema).min(1, "Add at least one ingredient.").max(10),
  quantity: quantitySchema,
});

export const addressSchema = z.object({
  addressLine1: z.string().trim().min(4, "Enter a street address.").max(120),
  city: z.string().trim().min(2, "Enter a city.").max(60),
  state: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "Use a 2-letter state code."),
  postalCode: z.string().trim().regex(/^\d{5}(-\d{4})?$/, "Enter a 5-digit ZIP code."),
});

export const checkoutSchema = z
  .object({
    idempotencyKey: z.string().uuid("Refresh the page and try again."),
    customerName: nameSchema,
    email: emailSchema,
    phone: phoneSchema,
    fulfillmentMethod: z.enum(["PICKUP", "DELIVERY"], { errorMap: () => ({ message: "Choose pickup or delivery." }) }),
    addressLine1: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    postalCode: z.string().optional(),
    notes: z.string().trim().max(300, "Notes are limited to 300 characters.").optional(),
    paymentConfirmed: z.literal(true, { errorMap: () => ({ message: "Confirm the simulated payment to continue." }) }),
  })
  .superRefine((value, ctx) => {
    if (value.fulfillmentMethod !== "DELIVERY") return;
    const parsed = addressSchema.safeParse(value);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) ctx.addIssue({ ...issue, path: issue.path });
    }
  });

export const budgetInputSchema = z
  .string()
  .trim()
  .regex(/^\$?\d{1,5}(\.\d{1,2})?$/, "Enter an amount like 60 or 75.50.");

export const promoCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(3, "Enter a promotion code.")
  .max(24, "Promotion codes are at most 24 characters.")
  .regex(/^[A-Z0-9-]+$/, "Codes use letters, numbers and dashes only.");

export const productFormSchema = z.object({
  name: z.string().trim().min(2, "Name is required.").max(60),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes."),
  tagline: z.string().trim().min(4, "Add a short tagline.").max(90),
  description: z.string().trim().min(20, "Description should be at least 20 characters.").max(1200),
  topNotes: z.string().trim().min(2).max(120),
  heartNotes: z.string().trim().min(2).max(120),
  baseNotes: z.string().trim().min(2).max(120),
  ingredientsText: z.string().trim().min(4).max(400),
  burnTimeHours: z.coerce.number().int().min(1).max(400).nullable(),
  burnTimeVerified: z.boolean(),
  imagePreset: z.string().min(1),
  featured: z.boolean(),
  laborCostCents: z.number().int().min(0).max(100_000),
  overheadCents: z.number().int().min(0).max(100_000),
});

export const variantFormSchema = z.object({
  id: z.string().optional(),
  label: z.string().trim().min(2).max(40),
  sizeOz: z.coerce.number().positive("Size must be positive.").max(64),
  sku: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,32}$/, "SKU uses letters, numbers and dashes."),
  priceCents: z.number().int().min(100, "Price must be at least $1.00.").max(100_000),
  lowStockThreshold: z.number().int().min(0).max(10_000),
  active: z.boolean(),
});

export const promotionFormSchema = z
  .object({
    code: promoCodeSchema,
    description: z.string().trim().min(3).max(120),
    type: z.enum(["PERCENT", "FIXED"]),
    percent: z.number().min(1, "Percent must be between 1 and 90.").max(90, "Percent must be between 1 and 90.").nullable(),
    amountCents: z.number().int().min(1).max(100_000).nullable(),
    minSubtotalCents: z.number().int().min(0).max(1_000_000),
    productId: z.string().nullable(),
    startsAt: z.date().nullable(),
    expiresAt: z.date().nullable(),
    usageLimit: z.number().int().min(1).max(100_000).nullable(),
    active: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.type === "PERCENT" && v.percent === null) ctx.addIssue({ code: "custom", path: ["percent"], message: "Enter a percentage." });
    if (v.type === "FIXED" && v.amountCents === null) ctx.addIssue({ code: "custom", path: ["amountCents"], message: "Enter an amount." });
    if (v.startsAt && v.expiresAt && v.expiresAt <= v.startsAt) ctx.addIssue({ code: "custom", path: ["expiresAt"], message: "Expiry must be after the start date." });
  });

/** Turns a ZodError into { field: firstMessage } for forms. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
