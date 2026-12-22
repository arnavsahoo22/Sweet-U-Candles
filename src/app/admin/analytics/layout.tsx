import { SubNav } from "@/components/ui/sub-nav";

export default function AnalyticsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <SubNav
        className="mb-6"
        items={[
          { href: "/admin/analytics", label: "Sales", exact: true },
          { href: "/admin/analytics/forecast", label: "Demand Forecasting" },
          { href: "/admin/analytics/reports", label: "Reports" },
        ]}
      />
      {children}
    </div>
  );
}
