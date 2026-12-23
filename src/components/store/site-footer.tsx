import Link from "next/link";
import { getSettings } from "@/lib/server/settings";

export async function SiteFooter() {
  const settings = await getSettings();
  return (
    <footer className="no-print relative overflow-hidden text-ink">
      <div className="mx-auto grid max-w-[1400px] gap-x-12 gap-y-10 px-5 pt-16 sm:grid-cols-2 md:px-10 lg:grid-cols-[1.6fr_1fr_1fr_1.2fr]">
        <p className="max-w-[20ch] font-display text-3xl leading-[1.05]">{settings.tagline}</p>
        <FooterColumn title="Shop">
          <FooterLink href="/shop">All candles</FooterLink>
          <FooterLink href="/scent-lab">Scent Lab</FooterLink>
          <FooterLink href="/scentdna">ScentDNA</FooterLink>
          <FooterLink href="/cart">Cart</FooterLink>
        </FooterColumn>
        <FooterColumn title="Account">
          <FooterLink href="/account">My account</FooterLink>
          <FooterLink href="/account/orders">Track an order</FooterLink>
          <FooterLink href="/login">Sign in</FooterLink>
          <FooterLink href="/register">Create account</FooterLink>
        </FooterColumn>
        <FooterColumn title="Contact">
          <a href={`mailto:${settings.contactEmail}`} className="break-words text-ink-muted hover:text-ink">{settings.contactEmail}</a>
          <span className="text-ink-muted">{settings.contactPhone}</span>
          <span className="text-ink-muted">{settings.addressLine}</span>
        </FooterColumn>
      </div>
      <div className="mx-auto mt-14 flex max-w-[1400px] flex-col gap-2 border-t border-ink/10 px-5 py-6 text-xs text-ink-muted md:flex-row md:justify-between md:px-10">
        <p>© {new Date().getFullYear()} Sweet U Candles. Built for the 2026–2027 FBLA Introduction to Programming event.</p>
        <p>Demonstration storefront: products, prices, customers and orders are sample data. Payments are simulated.</p>
      </div>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="font-semibold">{title}</h2>
      <div className="mt-3 flex flex-col gap-2 text-[0.9375rem]">{children}</div>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="w-fit text-ink-muted transition-colors hover:text-ink">
      {children}
    </Link>
  );
}
