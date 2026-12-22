import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FlaskConical, Package, Sparkles } from "lucide-react";
import { prisma } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { getCustomerOrders } from "@/lib/server/order-queries";
import { profileFromRecord } from "@/lib/domain/fragrance";
import { explainProfile } from "@/lib/domain/scentdna";
import { formatCents } from "@/lib/domain/money";
import { ProfileLegend, ProfilePetals } from "@/components/store/profile-chart";
import { OrderStatusTag } from "@/components/ui/status";
import { ButtonLink } from "@/components/ui/button";
import { ProfileForm, ConsentToggle } from "@/components/account/account-forms";

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { welcome } = await searchParams;
  const user = await requireUser("/account");
  const [profile, orders, blends] = await Promise.all([
    prisma.customerProfile.findUnique({ where: { userId: user.id }, include: { scentProfile: true } }),
    getCustomerOrders(user.id),
    prisma.customRecipe.count({ where: { userId: user.id } }),
  ]);
  const scent = profile?.scentProfile ? profileFromRecord(profile.scentProfile) : null;
  const recent = orders.slice(0, 3);
  const active = orders.filter((o) => !["COMPLETED", "CANCELLED"].includes(o.status)).length;

  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_380px]">
      <div className="space-y-12">
        {welcome && (
          <div className="rise-in rounded-xl bg-lilac px-6 py-5">
            <p className="font-display text-xl text-plum">Your account is ready.</p>
            <p className="mt-1 text-sm text-plum/80">Take the ScentDNA quiz to get candle matches and a starting recipe for the Scent Lab.</p>
          </div>
        )}

        <section aria-labelledby="dna-heading">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="dna-heading" className="font-display text-2xl text-plum">Your ScentDNA</h2>
            {scent && <Link href="/scentdna" className="text-sm font-semibold text-amethyst hover:underline">Retake</Link>}
          </div>
          {scent ? (
            <div className="mt-5 grid items-center gap-8 rounded-xl bg-plum px-6 py-8 text-ivory sm:grid-cols-[240px_1fr] md:px-8">
              <ProfilePetals profile={scent} tone="dark" className="mx-auto w-full max-w-[240px]" />
              <div>
                <p className="text-ivory/85">{explainProfile(scent)}</p>
                <ProfileLegend profile={scent} className="mt-5 text-ivory/80 [&_*]:text-inherit" />
                <div className="mt-6 flex flex-wrap gap-2">
                  <ButtonLink href="/scentdna/results" variant="tertiary" size="sm">See my matches</ButtonLink>
                  <ButtonLink href="/scent-lab?from=dna" variant="ghost" size="sm" className="text-ivory hover:bg-white/10">Create my scent</ButtonLink>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-5 flex flex-col items-start gap-4 rounded-xl border border-dashed border-line-strong px-6 py-8 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex gap-4">
                <Sparkles className="mt-0.5 size-6 shrink-0 text-mauve" aria-hidden />
                <div>
                  <p className="font-semibold">No profile saved yet</p>
                  <p className="mt-1 text-sm text-ink-muted">Seven quick picture questions reveal which scent families you love.</p>
                </div>
              </div>
              <ButtonLink href="/scentdna" size="sm">Take the quiz</ButtonLink>
            </div>
          )}
        </section>

        <section aria-labelledby="recent-heading">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="recent-heading" className="font-display text-2xl text-plum">Recent orders</h2>
            {orders.length > 0 && <Link href="/account/orders" className="text-sm font-semibold text-amethyst hover:underline">All orders ({orders.length})</Link>}
          </div>
          {recent.length === 0 ? (
            <div className="mt-5 flex items-center justify-between gap-4 rounded-xl border border-dashed border-line-strong px-6 py-8">
              <div className="flex gap-4">
                <Package className="size-6 shrink-0 text-mauve" aria-hidden />
                <p className="text-sm text-ink-muted">You haven&apos;t placed an order yet.</p>
              </div>
              <ButtonLink href="/shop" size="sm" variant="secondary">Shop candles</ButtonLink>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {recent.map((order) => (
                <li key={order.id}>
                  <Link href={`/account/orders/${order.id}`} className="group grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-4 sm:grid-cols-[190px_1fr_auto_auto]">
                    <span className="whitespace-nowrap font-semibold tabular group-hover:text-amethyst">{order.number}</span>
                    <span className="order-3 col-span-2 text-sm text-ink-muted sm:order-none sm:col-span-1">
                      {order.placedAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · {pluralItems(order.items.reduce((n, i) => n + i.quantity, 0))}
                    </span>
                    <OrderStatusTag status={order.status} />
                    <span className="hidden tabular text-sm font-semibold sm:block">{formatCents(order.totalCents)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <aside className="space-y-8">
        <dl className="grid grid-cols-3 divide-x divide-line rounded-xl border border-line bg-surface text-center">
          <div className="px-3 py-4"><dt className="text-xs text-ink-muted">Orders</dt><dd className="tabular mt-1 text-xl font-semibold">{orders.length}</dd></div>
          <div className="px-3 py-4"><dt className="text-xs text-ink-muted">In progress</dt><dd className="tabular mt-1 text-xl font-semibold">{active}</dd></div>
          <div className="px-3 py-4"><dt className="text-xs text-ink-muted">Blends</dt><dd className="tabular mt-1 text-xl font-semibold">{blends}</dd></div>
        </dl>
        <section aria-labelledby="details-heading" className="rounded-xl border border-line bg-surface p-6">
          <h2 id="details-heading" className="font-semibold">Your details</h2>
          <ProfileForm name={user.name} phone={user.phone ?? ""} />
        </section>
        <section aria-labelledby="prefs-heading" className="rounded-xl border border-line bg-surface p-6">
          <h2 id="prefs-heading" className="font-semibold">Email preferences</h2>
          <ConsentToggle initial={profile?.marketingConsent ?? false} unsubscribedAt={profile?.unsubscribedAt?.toISOString() ?? null} />
        </section>
        <Link href="/scent-lab" className="group flex items-center gap-4 rounded-xl bg-lilac px-6 py-5 text-plum">
          <FlaskConical className="size-6 shrink-0" aria-hidden />
          <span className="flex-1 text-sm font-semibold">Open the Scent Lab</span>
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
      </aside>
    </div>
  );
}

function pluralItems(count: number) {
  return `${count} ${count === 1 ? "item" : "items"}`;
}
