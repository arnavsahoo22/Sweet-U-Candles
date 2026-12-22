import { SubNav } from "@/components/ui/sub-nav";

export function ProductsNav() {
  return (
    <SubNav
      className="mb-6"
      items={[
        { href: "/admin/products", label: "Catalog", exact: true },
        { href: "/admin/products/inventory", label: "Inventory" },
      ]}
    />
  );
}
