"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

/** Secondary navigation inside a page (tabs that are real links, so they work without JS). */
export function SubNav({ items, className }: { items: { href: string; label: string; exact?: boolean; exclude?: string[] }[]; className?: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Section" className={cn("flex gap-1 border-b border-line", className)}>
      {items.map((item) => {
        const excluded = item.exclude?.some((p) => pathname === p || pathname.startsWith(`${p}/`)) ?? false;
        const active = !excluded && (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative -mb-px border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors duration-150",
              active ? "border-amethyst text-plum" : "border-transparent text-ink-muted hover:text-charcoal",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Button-style segmented control for in-page state (not navigation). */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  size = "md",
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
  size?: "sm" | "md";
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border border-line bg-panel p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "rounded-md font-medium transition-[background-color,color,box-shadow] duration-150",
            size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-sm",
            value === option.value ? "bg-surface text-plum shadow-[0_1px_2px_rgb(43_34_48/0.12)]" : "text-ink-muted hover:text-charcoal",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
