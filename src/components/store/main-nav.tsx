"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { FlaskConical, Home, LayoutGrid, Menu, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/cn";

export const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/shop", label: "Shop", icon: LayoutGrid },
  { href: "/scent-lab", label: "Scent Lab", icon: FlaskConical },
  { href: "/scentdna", label: "ScentDNA", icon: Sparkles },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function MainNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="hidden md:block">
      <ul className="flex items-center gap-1">
        {NAV_ITEMS.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative block px-4 py-2 text-[0.875rem] font-medium tracking-[0.01em] transition-colors duration-200",
                  active ? "text-ink" : "text-ink-muted hover:text-ink",
                )}
              >
                {item.label}
                <span className={cn("absolute inset-x-4 -bottom-0.5 h-px origin-center bg-rose transition-transform duration-300 ease-[var(--ease-out-quart)]", active ? "scale-x-100" : "scale-x-0")} aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function MobileNav({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);
  return (
    <div className="md:hidden">
      <button type="button" onClick={() => setOpen(true)} className="grid size-10 place-items-center rounded-full hover:bg-surface/60" aria-label="Open menu" aria-expanded={open} aria-controls="mobile-menu">
        <Menu className="size-5" />
      </button>
      {open && (
        <div id="mobile-menu" role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-0 z-[var(--z-modal)] flex">
          <button className="absolute inset-0 bg-ink/35 fade-in" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div className="relative flex w-[min(84vw,340px)] flex-col bg-shell px-6 pb-8 pt-5 shadow-[var(--shadow-lift)] [animation:rise-in_320ms_var(--ease-out-expo)_both]">
            <div className="flex justify-end">
              <button type="button" onClick={() => setOpen(false)} className="grid size-10 place-items-center rounded-full hover:bg-surface/60" aria-label="Close menu">
                <X className="size-5" />
              </button>
            </div>
            <ul className="mt-4 flex flex-col">
              {NAV_ITEMS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} onClick={() => setOpen(false)} className={cn("flex items-center gap-3 border-b border-line py-4 font-display text-4xl", isActive(pathname, item.href) ? "text-rose" : "text-ink")}>
                    <item.icon className="size-5 stroke-[1.4] text-petal" aria-hidden />
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-auto flex flex-col gap-2 text-sm">
              <Link href={signedIn ? "/account" : "/login"} onClick={() => setOpen(false)} className="py-2 font-medium">{signedIn ? "My account" : "Sign in or create an account"}</Link>
              <Link href="/cart" onClick={() => setOpen(false)} className="py-2 font-medium">Cart</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
