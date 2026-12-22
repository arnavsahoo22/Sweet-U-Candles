import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Mail, MapPin, Phone } from "lucide-react";
import { getCrmProducts, getCustomerDetail } from "@/lib/server/admin/customers";
import { CONSENT_LABELS } from "@/lib/domain/customers";
import { compatibility, roundScore } from "@/lib/domain/fragrance";
import { explainProfile } from "@/lib/domain/scentdna";
import { formatCents } from "@/lib/domain/money";
import { KpiStrip, PageHeader, Panel, Table, td, th } from "@/components/admin/ui";
import { formatDate, formatDateTime, timeAgo } from "@/components/admin/format";
import { ProfileLegend, ProfilePetals } from "@/components/store/profile-chart";
import { OrderStatusTag, StatusTag } from "@/components/ui/status";

export const metadata: Metadata = { title: "Customer" };

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [detail, products] = await Promise.all([getCustomerDetail(id), getCrmProducts()]);
  if (!detail) notFound();
  const { user, profile, consent, summary } = detail;
  const now = new Date();
  const cp = user.customerProfile;
  const matches = profile ? products.map((p) => ({ ...p, match: compatibility(profile, p.profile) })).sort((a, b) => b.match - a.match).slice(0, 4) : [];
  const address = cp?.addressLine1 ? [cp.addressLine1, [cp.city, cp.state].filter(Boolean).join(", "), cp.postalCode].filter(Boolean).join(" · ") : null;

  return (
    <div>
      <Link href="/admin/customers" className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-ink-muted hover:text-plum"><ChevronLeft className="size-4" aria-hidden /> Directory</Link>
      <PageHeader title={user.name} description={`Customer since ${formatDate(user.createdAt)}${user.isDemo ? " · demonstration account" : ""}`} />

      <KpiStrip
        items={[
          { label: "Orders", value: String(summary.orderCount), hint: "Not counting cancelled orders" },
          { label: "Lifetime spend", value: formatCents(summary.spentCents), hint: "Amount paid, minus simulated refunds" },
          { label: "Average order", value: summary.averageOrderCents === null ? "—" : formatCents(summary.averageOrderCents) },
          { label: "Last order", value: timeAgo(summary.lastOrderAt, now) },
          { label: "Cancelled", value: String(summary.cancelledCount) },
          { label: "Saved blends", value: String(detail.customRecipeCount), hint: "Custom Scent Lab recipes" },
        ]}
      />

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
        <div className="min-w-0 space-y-6">
          <Panel title="Orders" description={user.orders.length ? `${user.orders.length} ${user.orders.length === 1 ? "order" : "orders"} in total` : undefined} bodyClassName="">
            {user.orders.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-ink-muted">This customer has not placed an order yet.</p>
            ) : (
              <Table caption="Customer orders">
                <thead className="border-b border-line bg-canvas"><tr><th className={th}>Order</th><th className={th}>Placed</th><th className={th}>Items</th><th className={th}>Status</th><th className={`${th} text-right`}>Total</th></tr></thead>
                <tbody>
                  {user.orders.map((o) => {
                    const units = o.items.reduce((s, i) => s + i.quantity, 0);
                    return (
                      <tr key={o.id} className="border-b border-line last:border-0 hover:bg-canvas">
                        <td className={`${td} whitespace-nowrap`}><Link href={`/admin/orders/${o.id}`} className="font-semibold text-plum hover:underline">{o.number}</Link></td>
                        <td className={`${td} whitespace-nowrap text-ink-muted`}>{formatDateTime(o.placedAt)}</td>
                        <td className={`${td} text-ink-muted`}>
                          <span className="line-clamp-1">{o.items.map((i) => i.name).join(", ")}</span>
                          <span className="text-xs text-ink-subtle">{units} {units === 1 ? "candle" : "candles"}</span>
                        </td>
                        <td className={td}><OrderStatusTag status={o.status} /></td>
                        <td className={`${td} tabular text-right font-medium`}>{formatCents(o.totalCents)}{o.refundedCents > 0 && o.status !== "CANCELLED" && <span className="block text-xs font-normal text-ink-subtle">−{formatCents(o.refundedCents)} refunded</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            )}
          </Panel>

          <Panel title="Campaigns received" description="Simulated Smart CRM messages. No real email is sent." bodyClassName="">
            {user.campaignReceipts.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-ink-muted">No campaigns have included this customer.</p>
            ) : (
              <Table caption="Campaigns received">
                <thead className="border-b border-line bg-canvas"><tr><th className={th}>Sent</th><th className={th}>Campaign</th><th className={th}>Code</th><th className={`${th} text-right`}>Match</th></tr></thead>
                <tbody>
                  {user.campaignReceipts.map((r) => (
                    <tr key={r.id} className="border-b border-line last:border-0">
                      <td className={`${td} whitespace-nowrap text-ink-muted`}>{formatDate(r.campaign.createdAt)}</td>
                      <td className={td}>{r.campaign.product.name}<span className="block text-xs text-ink-subtle">{r.campaign.subject}</span></td>
                      <td className={`${td} text-ink-muted`}>{r.campaign.promotion?.code ?? "—"}</td>
                      <td className={`${td} tabular text-right font-medium`}>{roundScore(r.compatibility)}%</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Contact">
            <ul className="space-y-2.5 text-sm">
              <li className="flex items-start gap-2.5"><Mail className="mt-0.5 size-4 shrink-0 text-ink-subtle" aria-hidden /><span className="break-all">{user.email}</span></li>
              <li className="flex items-start gap-2.5"><Phone className="mt-0.5 size-4 shrink-0 text-ink-subtle" aria-hidden />{user.phone ?? <span className="text-ink-subtle">No phone saved</span>}</li>
              <li className="flex items-start gap-2.5"><MapPin className="mt-0.5 size-4 shrink-0 text-ink-subtle" aria-hidden />{address ?? <span className="text-ink-subtle">No delivery address saved</span>}</li>
            </ul>
          </Panel>

          <Panel title="Marketing">
            <div className="flex items-center justify-between gap-3">
              <StatusTag tone={consent === "OPTED_IN" ? "success" : consent === "UNSUBSCRIBED" ? "warning" : "neutral"}>{CONSENT_LABELS[consent]}</StatusTag>
              {cp?.consentUpdatedAt && <span className="text-xs text-ink-subtle">Updated {formatDate(cp.consentUpdatedAt)}</span>}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-ink-muted">
              {consent === "OPTED_IN"
                ? "Can be included in Smart CRM campaigns when their ScentDNA match is high enough."
                : consent === "UNSUBSCRIBED"
                  ? `Unsubscribed ${formatDate(cp?.unsubscribedAt)}. Smart CRM always leaves them out.`
                  : "Has not agreed to marketing, so Smart CRM always leaves them out."}{" "}
              Only the customer can change this, from their account page.
            </p>
          </Panel>

          <Panel title="ScentDNA" description={profile && detail.lastQuizAt ? `Last taken ${formatDate(detail.lastQuizAt)}` : undefined}>
            {profile ? (
              <>
                <ProfilePetals profile={profile} labels={false} className="mx-auto w-full max-w-[200px]" />
                <ProfileLegend profile={profile} className="mt-4" />
                <p className="mt-4 text-sm leading-relaxed text-ink-muted">{explainProfile(profile)}</p>
                <h3 className="mt-5 text-xs font-semibold text-charcoal">Best matches</h3>
                <ul className="mt-2 divide-y divide-line text-sm">
                  {matches.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-3 py-2">
                      <Link href={`/admin/products/${m.id}`} className="hover:text-plum hover:underline">{m.name}</Link>
                      <span className="tabular font-semibold">{roundScore(m.match)}%</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-sm text-ink-muted">This customer has not saved a ScentDNA profile, so Smart CRM cannot match them to candles.</p>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
