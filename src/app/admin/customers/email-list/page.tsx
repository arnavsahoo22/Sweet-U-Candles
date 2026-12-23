import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { formatDate } from "@/components/admin/format";
import { CopyAddresses, RemoveLead } from "@/components/admin/customers/email-list-actions";
import { PageHeader, Table, td, th } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusTag } from "@/components/ui/status";
import { cn } from "@/lib/cn";
import { getEmailList } from "@/lib/server/admin/scent-leads";

export const metadata: Metadata = { title: "Email list" };

export default async function EmailListPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const showQuiz = (await searchParams).show === "scentdna";
  const all = await getEmailList();
  const emailable = all.filter((entry) => entry.canEmail);
  const signUps = all.filter((entry) => entry.source === "ScentDNA");
  const rows = showQuiz ? signUps : emailable;
  const tabs = [
    { href: "/admin/customers/email-list", label: "Can be emailed", count: emailable.length, active: !showQuiz },
    { href: "/admin/customers/email-list?show=scentdna", label: "All ScentDNA sign-ups", count: signUps.length, active: showQuiz },
  ];

  return (
    <div>
      <PageHeader
        title="Email list"
        description="People who left their details after the ScentDNA quiz, together with customers who opted in to marketing. The download and the copied addresses only include people who agreed to be emailed."
        actions={
          emailable.length > 0 && (
            <>
              <CopyAddresses addresses={emailable.map((entry) => entry.email)} />
              <ButtonLink href="/api/admin/email-list" size="sm"><Download className="size-4" aria-hidden /> Download list</ButtonLink>
            </>
          )
        }
      />
      <nav aria-label="Who to show" className="mb-4 inline-flex flex-wrap rounded-lg border border-line bg-panel p-0.5">
        {tabs.map((tab) => (
          <Link key={tab.href} href={tab.href} aria-current={tab.active ? "true" : undefined} className={cn("rounded-md px-3 py-1.5 text-xs font-semibold", tab.active ? "bg-surface text-ink shadow-sm" : "text-ink-muted hover:text-ink")}>
            {tab.label} <span className="tabular ml-1 text-ink-subtle">{tab.count}</span>
          </Link>
        ))}
      </nav>
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        {rows.length === 0 ? (
          <EmptyState title="Nobody here yet">Names appear as soon as someone finishes the ScentDNA quiz and leaves their email.</EmptyState>
        ) : (
          <Table caption="Email list">
            <thead className="border-b border-line bg-canvas">
              <tr>
                <th className={th}>Person</th>
                <th className={th}>Scent personality</th>
                <th className={th}>Came from</th>
                <th className={th}>Marketing</th>
                <th className={th}>Added</th>
                <th className={th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((entry) => (
                <tr key={entry.email} className="border-b border-line last:border-0 hover:bg-canvas" data-testid="email-list-row">
                  <td className={td}>
                    <span className="font-semibold text-ink">{entry.name}</span>
                    <span className="block text-xs text-ink-subtle">{entry.email}</span>
                  </td>
                  <td className={td}>{entry.personality ?? <span className="text-xs text-ink-subtle">Not taken</span>}</td>
                  <td className={`${td} text-ink-muted`}>{entry.source === "ScentDNA" ? "ScentDNA quiz" : "Customer account"}</td>
                  <td className={td}><StatusTag tone={entry.canEmail ? "success" : "neutral"}>{entry.canEmail ? "Can email" : "Do not email"}</StatusTag></td>
                  <td className={`${td} whitespace-nowrap text-ink-muted`}>{formatDate(entry.addedAt)}</td>
                  <td className={`${td} text-right`}>{entry.leadId && <RemoveLead id={entry.leadId} name={entry.name} />}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </div>
  );
}
