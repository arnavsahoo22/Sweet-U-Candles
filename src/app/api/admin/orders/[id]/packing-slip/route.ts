import { getCurrentUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { packingSlipPdf } from "@/lib/server/order-documents";
import { pdfResponse } from "@/lib/server/pdf";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user?.isAdmin) return new Response("Administrator access is required.", { status: 403 });
  const { id } = await params;
  const order = await prisma.order.findUnique({
    where: { id },
    include: { items: { orderBy: { id: "asc" } }, events: { orderBy: { createdAt: "asc" } }, user: { select: { id: true, name: true, email: true } } },
  });
  if (!order) return new Response("Order not found", { status: 404 });
  return pdfResponse(await packingSlipPdf(order), `sweet-u-packing-slip-${order.number}.pdf`);
}
