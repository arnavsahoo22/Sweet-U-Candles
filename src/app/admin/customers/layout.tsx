import { SubNav } from "@/components/ui/sub-nav";

export default function CustomersLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <SubNav
        className="mb-6"
        items={[
          { href: "/admin/customers", label: "Directory", exclude: ["/admin/customers/crm", "/admin/customers/promotions", "/admin/customers/email-list"] },
          { href: "/admin/customers/email-list", label: "Email list" },
          { href: "/admin/customers/crm", label: "Smart CRM" },
          { href: "/admin/customers/promotions", label: "Promotions" },
        ]}
      />
      {children}
    </div>
  );
}
