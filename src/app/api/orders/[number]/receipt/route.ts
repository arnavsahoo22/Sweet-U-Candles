import { getOrderForViewer } from "@/lib/server/order-queries";
import { receiptPdf } from "@/lib/server/order-documents";
import { pdfResponse } from "@/lib/server/pdf";

export async function GET(request: Request, { params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const token = new URL(request.url).searchParams.get("t");
  const order = await getOrderForViewer(number, token);
  if (!order) return new Response("Order not found", { status: 404 });
  return pdfResponse(await receiptPdf(order, "receipt"), `sweet-u-receipt-${order.number}.pdf`);
}
