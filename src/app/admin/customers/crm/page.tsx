import type { Metadata } from "next";
import { localDemoEnabled } from "@/lib/demo/config";
import { DEMO_CANDLE_SLUG } from "@/lib/demo/featured";
import Link from "next/link";
import { getCampaignHistory, getCrmProducts, getRedeemablePromotions, loadCrmCustomers } from "@/lib/server/admin/customers";
import { roundScore } from "@/lib/domain/fragrance";
import { CrmBuilder } from "@/components/admin/customers/crm-builder";
import { PageHeader, Panel, Table, td, th } from "@/components/admin/ui";
import { formatDateTime } from "@/components/admin/format";
import { StatusTag } from "@/components/ui/status";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Smart CRM" };

export default async function CrmPage({ searchParams }: { searchParams: Promise<{ product?: string }> }) {
  const { product } = await searchParams;
  const [products, customers, promotions, campaigns] = await Promise.all([getCrmProducts(), loadCrmCustomers(), getRedeemablePromotions(), getCampaignHistory()]);

  return (
    <div>
      <PageHeader
        title="Smart CRM"
        description="Find the customers whose ScentDNA is closest to a candle, then send them a simulated campaign. Customers who have not opted in to marketing, or who unsubscribed, are never included."
      />
      {products.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface">
          <EmptyState title="No published candles">Publish a candle in Products to build an audience for it.</EmptyState>
        </div>
      ) : (
        <CrmBuilder products={products} customers={customers} promotions={promotions} initialProductId={product ?? (localDemoEnabled() ? products.find((candle) => candle.slug === DEMO_CANDLE_SLUG)?.id : undefined)} />
      )}

      <Panel title="Campaign history" description="Every simulated send, newest first." className="mt-8" bodyClassName="">
        {campaigns.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-ink-muted">No campaigns yet. Your first one will appear here.</p>
        ) : (
          <Table caption="Campaign history">
            <thead className="border-b border-line bg-canvas">
              <tr><th className={th}>Sent</th><th className={th}>Candle</th><th className={th}>Subject</th><th className={`${th} text-right`}>Minimum</th><th className={`${th} text-right`}>Recipients</th><th className={`${th} text-right`}>Avg match</th><th className={th}>Code</th><th className={th}>Status</th></tr>
            </thead>
            <tbody>
              {campaigns.map((c) => (
                <tr key={c.id} className="border-b border-line last:border-0" data-testid="campaign-row">
                  <td className={`${td} whitespace-nowrap text-ink-muted`}>{formatDateTime(c.createdAt)}<span className="block text-xs text-ink-subtle">by {c.createdBy.name}</span></td>
                  <td className={td}><Link href={`/admin/products/${c.product.id}`} className="hover:text-ink hover:underline">{c.product.name}</Link></td>
                  <td className={`${td} max-w-xs text-ink-muted`}><span className="line-clamp-2">{c.subject}</span></td>
                  <td className={`${td} tabular text-right`}>{c.thresholdPct}%</td>
                  <td className={`${td} tabular text-right font-medium`}>{c.recipientCount}</td>
                  <td className={`${td} tabular text-right`}>{roundScore(c.avgCompatibility)}%</td>
                  <td className={`${td} text-ink-muted`}>{c.promotion?.code ?? "—"}</td>
                  <td className={td}><StatusTag tone="info">Simulated send</StatusTag></td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>
    </div>
  );
}
