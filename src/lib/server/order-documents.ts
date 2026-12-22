import "server-only";
import { renderPdf } from "./pdf";
import { parseRecipe, type OrderWithDetails } from "./order-queries";
import { getSettings } from "./settings";
import { formatCents } from "@/lib/domain/money";
import { STATUS_LABELS } from "@/lib/domain/order-status";
import type { OrderStatus } from "@/lib/domain/constants";

const date = (d: Date) => d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

function itemRows(order: OrderWithDetails, withPrices: boolean): string[][] {
  return order.items.map((item) => {
    const recipe = parseRecipe(item.recipeSnapshot);
    const detail = recipe ? recipe.components.map((c) => `${c.name} ${c.pct}%`).join(", ") : item.variantLabel;
    const base = [`${item.name}`, detail, String(item.quantity)];
    return withPrices ? [...base, formatCents(item.unitPriceCents), formatCents(item.lineTotalCents)] : [...base, "[  ]"];
  });
}

function summaryRows(order: OrderWithDetails): [string, string][] {
  const rows: [string, string][] = [["Subtotal", formatCents(order.subtotalCents)]];
  if (order.discountCents) rows.push([`Discount${order.promotionCode ? ` (${order.promotionCode})` : ""}`, `-${formatCents(order.discountCents)}`]);
  rows.push([order.fulfillmentMethod === "DELIVERY" ? "Delivery" : "Pickup", order.deliveryFeeCents ? formatCents(order.deliveryFeeCents) : "Free"]);
  rows.push(["Tax", formatCents(order.taxCents)]);
  if (order.refundedCents) rows.push(["Refunded (simulated)", `-${formatCents(order.refundedCents)}`]);
  rows.push(["Total", formatCents(order.totalCents)]);
  return rows;
}

function fulfillmentLine(order: OrderWithDetails): string {
  return order.fulfillmentMethod === "DELIVERY" ? `Delivery to ${order.addressLine1}, ${order.city}, ${order.state} ${order.postalCode}` : "Pickup at the studio";
}

export async function receiptPdf(order: OrderWithDetails, kind: "receipt" | "invoice"): Promise<Uint8Array> {
  const settings = await getSettings();
  return renderPdf({
    title: kind === "receipt" ? "Receipt" : "Invoice",
    subtitle: `Order ${order.number} - placed ${date(order.placedAt)}. Payment simulated (reference ${order.paymentReference}).`,
    meta: [
      ["Customer", order.customerName],
      ["Order status", STATUS_LABELS[order.status as OrderStatus] ?? order.status],
      ["Email", order.email],
      ["Phone", order.phone],
      ["Fulfillment", fulfillmentLine(order)],
      ["Payment", order.paymentStatus.replace("_", " ").toLowerCase()],
    ],
    tables: [{ columns: [{ label: "Item", width: 3 }, { label: "Details", width: 4 }, { label: "Qty", width: 1, align: "right" }, { label: "Unit", width: 1.5, align: "right" }, { label: "Total", width: 1.5, align: "right" }], rows: itemRows(order, true) }],
    summary: summaryRows(order),
    footer: `${settings.businessName} - ${settings.contactEmail} - ${settings.contactPhone} - Demonstration document; no real payment was taken.`,
  });
}

export async function packingSlipPdf(order: OrderWithDetails): Promise<Uint8Array> {
  const settings = await getSettings();
  const custom = order.items
    .map((item) => ({ item, recipe: parseRecipe(item.recipeSnapshot) }))
    .filter((x) => x.recipe);
  return renderPdf({
    title: "Packing slip",
    subtitle: `Order ${order.number} - ${fulfillmentLine(order)}`,
    meta: [
      ["Customer", order.customerName],
      ["Phone", order.phone],
      ["Placed", date(order.placedAt)],
      ["Notes", order.notes ?? "None"],
    ],
    tables: [{ columns: [{ label: "Item", width: 3 }, { label: "Details", width: 5 }, { label: "Qty", width: 1, align: "right" }, { label: "Packed", width: 1, align: "right" }], rows: itemRows(order, false) }],
    sections: custom.map(({ item, recipe }) => ({
      heading: `Custom formulation: ${item.name} (x${item.quantity})`,
      lines: [recipe!.components.map((c) => `${c.name}: ${c.pct}%`).join("   "), recipe!.description, "Formulations must be approved by the business before pouring."],
    })),
    footer: `${settings.businessName} packing slip - prices intentionally omitted`,
  });
}
