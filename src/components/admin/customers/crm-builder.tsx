"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Send, ShieldCheck } from "lucide-react";
import { createCampaignAction } from "@/lib/actions/admin/customers";
import { buildAudience, renderTemplate, type CrmCustomer } from "@/lib/domain/crm";
import { profileToPercentages, rankDimensions, roundScore, type ScentProfile } from "@/lib/domain/fragrance";
import { describeDiscount } from "@/lib/domain/promotions";
import { formatCents } from "@/lib/domain/money";
import { Panel, Table, td, th } from "@/components/admin/ui";
import { ProfileBar } from "@/components/store/profile-chart";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";

export interface CrmProduct {
  id: string;
  name: string;
  family: string;
  profile: ScentProfile;
}
export interface CrmPromotion {
  id: string;
  code: string;
  description: string;
  type: string;
  percentBps: number | null;
  amountCents: number | null;
  minSubtotalCents: number;
  productId: string | null;
  productName: string | null;
}

const DEFAULT_SUBJECT = "{firstName}, {productName} is a {match} match for you";
const DEFAULT_MESSAGE =
  "Hi {firstName},\n\nYour ScentDNA profile points to {productName}, a {match} match with the scents you told us you love. It is hand-poured in small batches, so this is a good moment to try it.\n\nWarmly,\nSweet U Candles";
const PLACEHOLDERS = ["{firstName}", "{productName}", "{match}", "{code}"] as const;
const PREVIEW_ROWS = 10;
const EXCLUSION_LABELS = {
  NO_CONSENT: { label: "Not opted in", hint: "Never agreed to marketing" },
  UNSUBSCRIBED: { label: "Unsubscribed", hint: "Opted out after agreeing" },
  NO_PROFILE: { label: "No ScentDNA", hint: "Nothing to match against" },
} as const;

export function CrmBuilder({ products, customers, promotions, initialProductId }: { products: CrmProduct[]; customers: CrmCustomer[]; promotions: CrmPromotion[]; initialProductId?: string }) {
  const router = useRouter();
  const [productId, setProductId] = useState(initialProductId && products.some((p) => p.id === initialProductId) ? initialProductId : (products[0]?.id ?? ""));
  const [threshold, setThreshold] = useState(70);
  const [subject, setSubject] = useState(DEFAULT_SUBJECT);
  const [message, setMessage] = useState(DEFAULT_MESSAGE);
  const [promotionId, setPromotionId] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const messageRef = useRef<HTMLTextAreaElement>(null);

  const product = products.find((p) => p.id === productId) ?? null;
  const result = useMemo(() => (product ? buildAudience(product.profile, customers, threshold) : null), [product, customers, threshold]);
  const promotion = promotions.find((p) => p.id === promotionId) ?? null;
  const usesCode = subject.includes("{code}") || message.includes("{code}");
  const sample = result?.audience[0] ?? null;
  const render = (template: string) => (product && sample ? renderTemplate(template, { firstName: sample.name.split(" ")[0], productName: product.name, match: roundScore(sample.score), code: promotion?.code ?? "{code}" }) : template);

  const maxBand = Math.max(1, ...(result?.bands.map((b) => b.count) ?? [1]));
  const audienceCount = result?.audience.length ?? 0;
  const problem = !product ? "Choose a candle." : audienceCount === 0 ? "No customers meet this threshold. Lower it to reach more people." : usesCode && !promotion ? "Your message uses {code}, so attach a promotion or remove the placeholder." : subject.trim().length < 3 ? "Write a subject line." : message.trim().length < 10 ? "Write a short message." : null;

  const insert = (token: string) => {
    const el = messageRef.current;
    if (!el) return setMessage((m) => `${m}${token}`);
    const startPos = el.selectionStart ?? message.length;
    const endPos = el.selectionEnd ?? message.length;
    const next = `${message.slice(0, startPos)}${token}${message.slice(endPos)}`;
    setMessage(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(startPos + token.length, startPos + token.length);
    });
  };

  const send = () =>
    start(async () => {
      const res = await createCampaignAction({ productId, threshold, subject, message, promotionId: promotionId || null });
      setConfirming(false);
      if (res.ok) {
        toast.success(res.message ?? "Campaign recorded.");
        setError(null);
        setFieldErrors({});
        router.refresh();
      } else {
        setError(res.error);
        setFieldErrors(res.fieldErrors ?? {});
      }
    });

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(360px,1fr)]">
      <div className="min-w-0 space-y-6">
        <Panel title="Audience" description="Match each customer's saved ScentDNA against the candle's fragrance profile.">
          <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <Field label="Candle to promote">
              {(p) => (
                <Select {...p} value={productId} onChange={(e) => setProductId(e.target.value)} data-testid="crm-product">
                  {products.map((prod) => <option key={prod.id} value={prod.id}>{prod.name}</option>)}
                </Select>
              )}
            </Field>
            <div className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between">
                <label htmlFor="crm-threshold" className="text-[0.8125rem] font-semibold text-charcoal">Minimum match</label>
                <output htmlFor="crm-threshold" className="tabular text-sm font-semibold text-plum">{threshold}%</output>
              </div>
              <input
                id="crm-threshold"
                type="range"
                min={0}
                max={100}
                step={1}
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
                className="range mt-1"
                style={{ "--range-pct": `${threshold}%` } as React.CSSProperties}
                aria-describedby="crm-threshold-hint"
                data-testid="crm-threshold"
              />
              <p id="crm-threshold-hint" className="text-xs text-ink-subtle">Higher means fewer, closer matches.</p>
            </div>
          </div>
          {product && (
            <div className="mt-5">
              <p className="mb-1.5 text-xs text-ink-muted">
                <span className="font-medium text-charcoal">{product.name}</span> smells{" "}
                {rankDimensions(product.profile).filter((d) => d.value > 0.05).slice(0, 3).map((d) => `${d.label.toLowerCase()} ${profileToPercentages(product.profile)[d.dimension]}%`).join(", ")}
              </p>
              <ProfileBar profile={product.profile} height={6} />
            </div>
          )}

          {result && (
            <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              <div>
                <h3 className="text-xs font-semibold text-charcoal">Match scores of eligible customers</h3>
                <ul className="mt-3 space-y-2" aria-label="Customers by match score">
                  {result.bands.map((band) => (
                    <li key={band.label} className="grid grid-cols-[4.5rem_minmax(0,1fr)_2rem] items-center gap-3 text-xs">
                      <span className={cn("tabular", band.inAudience ? "font-semibold text-charcoal" : "text-ink-muted")}>{band.label}</span>
                      <span className="h-3 rounded-full bg-panel">
                        <span className={cn("block h-full rounded-full transition-[width] duration-300", band.inAudience ? "bg-amethyst" : "bg-line-strong")} style={{ width: band.count ? `${Math.max(3, (band.count / maxBand) * 100)}%` : 0 }} />
                      </span>
                      <span className="tabular text-right font-medium">{band.count}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 flex items-center gap-2 text-xs text-ink-muted"><span className="inline-block size-2.5 rounded-full bg-amethyst" aria-hidden /> Bands that reach the {threshold}% minimum</p>
              </div>
              <dl className="grid content-start gap-3">
                <div className="rounded-lg bg-lilac/50 px-4 py-3">
                  <dt className="text-xs font-medium text-plum">Will receive the campaign</dt>
                  <dd className="mt-1 flex items-baseline gap-2">
                    <span className="tabular text-2xl font-semibold text-plum" data-testid="crm-audience-count">{audienceCount}</span>
                    <span className="text-xs text-ink-muted">{result.averageScore === null ? "customers" : `customers · ${roundScore(result.averageScore)}% average match`}</span>
                  </dd>
                </div>
                <div>
                  <dt className="flex items-center gap-1.5 text-xs font-semibold text-charcoal"><ShieldCheck className="size-3.5 text-success" aria-hidden /> Always left out</dt>
                  <dd>
                    <ul className="mt-2 divide-y divide-line text-xs">
                      {(Object.keys(EXCLUSION_LABELS) as (keyof typeof EXCLUSION_LABELS)[]).map((key) => (
                        <li key={key} className="flex items-center justify-between gap-3 py-2">
                          <span><span className="block font-medium text-charcoal">{EXCLUSION_LABELS[key].label}</span><span className="block text-ink-subtle">{EXCLUSION_LABELS[key].hint}</span></span>
                          <span className="tabular font-semibold" data-testid={`crm-excluded-${key}`}>{result.excluded[key]}</span>
                        </li>
                      ))}
                    </ul>
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </Panel>

        <Panel title="Recipients" description={audienceCount > PREVIEW_ROWS ? `Closest ${PREVIEW_ROWS} of ${audienceCount}` : undefined} bodyClassName="">
          {audienceCount === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-ink-muted">Nobody reaches a {threshold}% match for this candle. Try a lower minimum.</p>
          ) : (
            <Table caption="Campaign recipients">
              <thead className="border-b border-line bg-canvas"><tr><th className={th}>Customer</th><th className={`${th} text-right`}>Orders</th><th className={`${th} text-right`}>Spent</th><th className={`${th} text-right`}>Match</th></tr></thead>
              <tbody>
                {result!.audience.slice(0, PREVIEW_ROWS).map((c) => (
                  <tr key={c.userId} className="border-b border-line last:border-0">
                    <td className={td}><Link href={`/admin/customers/${c.userId}`} className="font-medium hover:text-plum hover:underline">{c.name}</Link><span className="block text-xs text-ink-subtle">{c.email}</span></td>
                    <td className={`${td} tabular text-right`}>{c.orderCount}</td>
                    <td className={`${td} tabular text-right`}>{formatCents(c.totalSpentCents)}</td>
                    <td className={`${td} tabular text-right font-semibold`}>{roundScore(c.score)}%</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Panel>
      </div>

      <div className="min-w-0">
        <Panel title="Message" description="Placeholders are filled in for each customer." className="xl:sticky xl:top-6">
          <div className="space-y-4">
            <Field label="Subject" error={fieldErrors.subject}>{(p) => <Input {...p} value={subject} maxLength={120} onChange={(e) => setSubject(e.target.value)} />}</Field>
            <Field label="Message" error={fieldErrors.message}>{(p) => <Textarea {...p} ref={messageRef} value={message} maxLength={1000} rows={10} onChange={(e) => setMessage(e.target.value)} />}</Field>
            <div className="flex flex-wrap items-center gap-1.5" aria-label="Insert placeholder">
              <span className="mr-1 text-xs text-ink-muted">Insert</span>
              {PLACEHOLDERS.map((token) => (
                <button key={token} type="button" onClick={() => insert(token)} className="rounded-full border border-line-strong px-2.5 py-1 font-mono text-[11px] text-charcoal hover:border-amethyst hover:text-plum">{token}</button>
              ))}
            </div>
            <Field label="Promotion" optional error={fieldErrors.promotionId} hint={promotion ? describeDiscount(promotion) : "Attach a code to give recipients a reason to order."}>
              {(p) => (
                <Select {...p} value={promotionId} onChange={(e) => setPromotionId(e.target.value)}>
                  <option value="">No promotion</option>
                  {promotions.map((promo) => <option key={promo.id} value={promo.id}>{promo.code}: {describeDiscount(promo)}</option>)}
                </Select>
              )}
            </Field>
            {promotion && !usesCode && (
              <p className="text-xs text-ink-muted">Recipients will not see the code unless the message includes <button type="button" className="font-mono text-plum underline" onClick={() => insert("{code}")}>{"{code}"}</button>.</p>
            )}

            <div className="rounded-lg border border-line bg-canvas p-4">
              <p className="text-xs text-ink-subtle">{sample ? <>Preview for <span className="font-medium text-ink-muted">{sample.name}</span></> : "Preview"}</p>
              <p className="mt-2 text-sm font-semibold text-charcoal">{render(subject)}</p>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-muted" data-testid="crm-preview">{render(message)}</p>
            </div>

            <FormError message={error} />
            <Button className="w-full" onClick={() => { setError(null); setConfirming(true); }} disabled={Boolean(problem)} data-testid="crm-send">
              <Send className="size-4" aria-hidden /> Send to {audienceCount} {audienceCount === 1 ? "customer" : "customers"}
            </Button>
            <p className="text-center text-xs text-ink-subtle">{problem ?? "Simulated: the campaign is recorded, no email leaves the system."}</p>
          </div>
        </Panel>
      </div>

      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={`Send to ${audienceCount} ${audienceCount === 1 ? "customer" : "customers"}?`}
        description="This records a simulated campaign and lists it on each customer's page. No real email is sent."
        footer={<><Button size="sm" variant="quiet" onClick={() => setConfirming(false)}>Cancel</Button><Button size="sm" onClick={send} loading={pending} data-testid="crm-confirm">Record campaign</Button></>}
      >
        <dl className="grid grid-cols-[8rem_minmax(0,1fr)] gap-y-2 text-sm">
          <dt className="text-ink-muted">Candle</dt><dd className="font-medium">{product?.name}</dd>
          <dt className="text-ink-muted">Minimum match</dt><dd className="tabular">{threshold}%</dd>
          <dt className="text-ink-muted">Average match</dt><dd className="tabular">{result?.averageScore === null || !result ? "—" : `${roundScore(result.averageScore)}%`}</dd>
          <dt className="text-ink-muted">Promotion</dt><dd>{promotion?.code ?? "None"}</dd>
        </dl>
      </Dialog>
    </div>
  );
}
