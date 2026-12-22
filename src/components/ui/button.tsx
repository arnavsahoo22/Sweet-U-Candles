import Link from "next/link";
import { forwardRef } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "tertiary" | "ghost" | "danger" | "quiet";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap select-none transition-[background-color,color,border-color,box-shadow,transform] duration-200 ease-[var(--ease-out-quart)] disabled:pointer-events-none disabled:opacity-50 active:translate-y-px";

const variants: Record<Variant, string> = {
  // Brand-board pill buttons: Primary (amethyst), Secondary (outlined), Tertiary (lilac).
  primary: "rounded-full bg-amethyst text-white hover:bg-amethyst-dark shadow-[0_1px_0_rgb(255_255_255/0.15)_inset]",
  secondary: "rounded-full border border-amethyst text-amethyst-dark bg-transparent hover:bg-lilac-soft",
  tertiary: "rounded-full bg-lilac text-plum hover:bg-[#e2d1df]",
  ghost: "rounded-md text-charcoal hover:bg-lilac-soft",
  quiet: "rounded-md border border-line bg-surface text-charcoal hover:border-line-strong hover:bg-canvas",
  danger: "rounded-full bg-danger text-white hover:bg-[#8a3131]",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3.5 text-[0.8125rem]",
  md: "h-10 px-5 text-sm",
  lg: "h-12 px-7 text-[0.9375rem]",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading = false, className, children, disabled, type = "button", ...props },
  ref,
) {
  return (
    <button ref={ref} type={type} className={cn(base, variants[variant], sizes[size], className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: { href: string; variant?: Variant; size?: Size; className?: string; children: React.ReactNode } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  const classes = cn(base, variants[variant], sizes[size], className);
  // Files (PDFs, CSV exports) are served by API routes: a plain link downloads them directly,
  // whereas next/link would try to prefetch them as pages in the background.
  if (href.startsWith("/api/")) {
    return (
      <a href={href} className={classes} {...props}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={classes} {...props}>
      {children}
    </Link>
  );
}
