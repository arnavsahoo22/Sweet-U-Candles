import { cn } from "@/lib/cn";

export function EmptyState({ icon, title, children, action, className }: { icon?: React.ReactNode; title: string; children?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-14 text-center", className)}>
      {icon && <div className="mb-4 text-mauve [&_svg]:size-8 [&_svg]:stroke-[1.25]">{icon}</div>}
      <h3 className="text-base font-semibold text-charcoal">{title}</h3>
      {children && <div className="mt-1.5 max-w-sm text-sm text-ink-muted">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
