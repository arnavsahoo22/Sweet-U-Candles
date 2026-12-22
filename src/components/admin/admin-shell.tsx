"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BarChart3, ChevronDown, ExternalLink, LayoutDashboard, LogOut, Menu, Package, Settings, ShoppingBag, Users, X } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { logoutAction } from "@/lib/actions/auth";
import { cn } from "@/lib/cn";

// Exactly five primary sections. Settings and Logout live in the profile menu.
export const ADMIN_NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/admin/customers", label: "Customers", icon: Users },
] as const;

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <ul className="space-y-0.5">
      {ADMIN_NAV.map((item) => {
        const active = "exact" in item && item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150",
                active ? "bg-lilac text-plum" : "text-ink-muted hover:bg-panel hover:text-charcoal",
              )}
            >
              <Icon className={cn("size-[18px]", active ? "text-amethyst" : "text-ink-subtle")} strokeWidth={1.75} aria-hidden />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function ProfileMenu({ user }: { user: { name: string; email: string } }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const initials = user.name.split(/\s+/).map((p) => p[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2.5 transition-colors hover:bg-panel"
      >
        <span className="grid size-8 place-items-center rounded-full bg-amethyst text-xs font-semibold text-white">{initials}</span>
        <span className="hidden text-left sm:block">
          <span className="block text-sm font-semibold leading-tight">{user.name}</span>
          <span className="block text-xs leading-tight text-ink-muted">Administrator</span>
        </span>
        <ChevronDown className={cn("size-4 text-ink-subtle transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-[var(--z-dropdown)] mt-2 w-60 origin-top-right rounded-xl border border-line bg-surface p-1.5 shadow-[var(--shadow-lift)] [animation:toast-in_180ms_var(--ease-out-expo)_both]">
          <p className="truncate px-3 pb-2 pt-1.5 text-xs text-ink-muted">{user.email}</p>
          <Link role="menuitem" href="/admin/settings" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-panel">
            <Settings className="size-4 text-ink-subtle" aria-hidden /> Settings
          </Link>
          <Link role="menuitem" href="/" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-panel">
            <ExternalLink className="size-4 text-ink-subtle" aria-hidden /> View storefront
          </Link>
          <form action={logoutAction} className="mt-1 border-t border-line pt-1">
            <button role="menuitem" type="submit" className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-danger hover:bg-danger-soft">
              <LogOut className="size-4" aria-hidden /> Log out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export function AdminShell({ user, children }: { user: { name: string; email: string }; children: React.ReactNode }) {
  const [drawer, setDrawer] = useState(false);
  const pathname = usePathname();
  useEffect(() => setDrawer(false), [pathname]);
  return (
    <div className="min-h-dvh bg-canvas text-charcoal">
      <a href="#admin-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[var(--z-toast)] focus:rounded-md focus:bg-surface focus:px-4 focus:py-2">Skip to content</a>
      <aside className="fixed inset-y-0 left-0 z-[var(--z-sticky)] hidden w-60 flex-col border-r border-line bg-surface lg:flex" aria-label="Admin">
        <div className="flex h-16 items-center px-5">
          <Link href="/admin" aria-label="Sweet U Candles admin home"><Logo /></Link>
        </div>
        <nav className="flex-1 px-3 pt-4" aria-label="Admin sections"><NavLinks /></nav>
        <p className="px-5 pb-5 text-[11px] leading-relaxed text-ink-subtle">Demonstration data. Payments, refunds and campaigns are simulated.</p>
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-[var(--z-modal)] lg:hidden" role="dialog" aria-modal="true" aria-label="Admin navigation">
          <button className="absolute inset-0 bg-plum-deep/35" onClick={() => setDrawer(false)} aria-label="Close menu" />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col bg-surface p-4 shadow-[var(--shadow-lift)] [animation:rise-in_260ms_var(--ease-out-expo)_both]">
            <div className="mb-6 flex items-center justify-between">
              <Logo />
              <button onClick={() => setDrawer(false)} className="rounded-md p-2 text-ink-muted hover:bg-panel" aria-label="Close menu"><X className="size-5" /></button>
            </div>
            <nav aria-label="Admin sections"><NavLinks onNavigate={() => setDrawer(false)} /></nav>
          </div>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="sticky top-0 z-[var(--z-sticky)] flex h-16 items-center justify-between gap-4 border-b border-line bg-surface/90 px-4 backdrop-blur md:px-8">
          <div className="flex items-center gap-3">
            <button onClick={() => setDrawer(true)} className="rounded-md p-2 text-ink-muted hover:bg-panel lg:hidden" aria-label="Open menu"><Menu className="size-5" /></button>
            <span className="lg:hidden"><Logo compact /></span>
            <span className="hidden text-sm text-ink-muted lg:block">Sweet U Candles · Business dashboard</span>
          </div>
          <ProfileMenu user={user} />
        </header>
        <main id="admin-main" className="mx-auto max-w-[1400px] px-4 pb-16 pt-6 md:px-8 md:pt-8">{children}</main>
      </div>
    </div>
  );
}
