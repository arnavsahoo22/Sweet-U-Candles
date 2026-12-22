import Link from "next/link";
import { ShoppingBag, User } from "lucide-react";
import { getCurrentUser } from "@/lib/server/auth";
import { getCartView } from "@/lib/server/cart";
import { Logo } from "@/components/ui/logo";
import { MainNav, MobileNav } from "./main-nav";

export async function SiteHeader() {
  const [user, cart] = await Promise.all([getCurrentUser(), getCartView()]);
  const accountHref = user ? (user.isAdmin ? "/admin" : "/account") : "/login";
  return (
    <header className="no-print sticky top-0 z-[var(--z-sticky)] border-b border-line/70 bg-ivory/92 backdrop-blur-md supports-[backdrop-filter]:bg-ivory/80">
      <div className="mx-auto grid h-[4.5rem] max-w-[1320px] grid-cols-[1fr_auto_1fr] items-center gap-4 px-5 md:px-8">
        <div className="flex items-center gap-3">
          <MobileNav signedIn={Boolean(user)} />
          <Link href="/" className="rounded-md" aria-label="Sweet U Candles home">
            <Logo />
          </Link>
        </div>
        <MainNav />
        <div className="flex items-center justify-end gap-1">
          <Link href={accountHref} className="group flex h-10 items-center gap-2 rounded-full px-3 text-sm font-medium text-charcoal transition-colors hover:bg-lilac-soft" aria-label={user ? `Account for ${user.name}` : "Sign in"}>
            <User className="size-[1.15rem] stroke-[1.6]" aria-hidden />
            <span className="hidden lg:inline">{user ? (user.isAdmin ? "Dashboard" : user.name.split(" ")[0]) : "Sign in"}</span>
          </Link>
          <Link href="/cart" className="relative flex h-10 items-center gap-2 rounded-full px-3 text-sm font-medium text-charcoal transition-colors hover:bg-lilac-soft" aria-label={`Cart, ${cart.itemCount} ${cart.itemCount === 1 ? "item" : "items"}`}>
            <ShoppingBag className="size-[1.15rem] stroke-[1.6]" aria-hidden />
            <span className="hidden lg:inline">Cart</span>
            {cart.itemCount > 0 && (
              <span className="tabular grid min-w-5 place-items-center rounded-full bg-amethyst px-1.5 text-[0.6875rem] font-semibold leading-5 text-white" data-testid="cart-count">
                {cart.itemCount}
              </span>
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}
