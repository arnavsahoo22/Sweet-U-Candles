import { toCsv } from "@/lib/domain/csv";
import { getEmailList } from "@/lib/server/admin/scent-leads";
import { getCurrentUser } from "@/lib/server/auth";

/** Only people who agreed to marketing email are exported. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user?.isAdmin) return new Response("Administrator access is required.", { status: 403 });
  const entries = (await getEmailList()).filter((entry) => entry.canEmail);
  const csv = toCsv(
    ["Name", "Email", "Scent personality", "Source", "Added"],
    entries.map((entry) => [entry.name, entry.email, entry.personality, entry.source, entry.addedAt.toISOString().slice(0, 10)]),
  );
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="sweet-u-email-list.csv"', "Cache-Control": "no-store" } });
}
