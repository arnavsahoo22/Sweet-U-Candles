import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { getSettings } from "@/lib/server/settings";

export async function SiteFooter() {
  const settings = await getSettings();
  return (
    <footer className="no-print bg-plum-deep text-ivory">
      <div className="mx-auto grid max-w-[1320px] gap-12 px-5 py-16 md:grid-cols-[1.4fr_1fr_1fr_1fr] md:px-8">
        <div className="max-w-xs">
          <Logo tone="ivory" />
          <p className="mt-5 text-sm leading-relaxed text-ivory/75">{settings.tagline}</p>
        </div>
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
          <a href={`mailto:${settings.contactEmail}`} className="text-sm text-ivory/80 hover:text-ivory">{settings.contactEmail}</a>
          <span className="text-sm text-ivory/80">{settings.contactPhone}</span>
          <span className="text-sm leading-relaxed text-ivory/60">{settings.addressLine}</span>
        </FooterColumn>
      </div>
      <div className="border-t border-ivory/10">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-2 px-5 py-6 text-xs text-ivory/60 md:flex-row md:items-center md:justify-between md:px-8">
          <p>© {new Date().getFullYear()} Sweet U Candles. Built for the 2026–2027 FBLA Introduction to Programming event.</p>
          <p>Demonstration storefront: products, prices, customers and orders are sample data. Payments are simulated.</p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="font-display text-lg text-ivory">{title}</h2>
      <div className="mt-4 flex flex-col gap-2.5">{children}</div>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="text-sm text-ivory/80 transition-colors hover:text-ivory">
      {children}
    </Link>
  );
}
