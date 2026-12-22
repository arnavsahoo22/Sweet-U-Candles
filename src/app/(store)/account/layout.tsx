import { requireUser } from "@/lib/server/auth";
import { SubNav } from "@/components/ui/sub-nav";
import { logoutAction } from "@/lib/actions/auth";
import { LogOut } from "lucide-react";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/account");
  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-24 pt-10 md:px-8 md:pt-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-ink-muted">Signed in as {user.email}</p>
          <h1 className="display-md mt-1 text-plum">Hello, {user.name.split(" ")[0]}</h1>
        </div>
        <form action={logoutAction}>
          <button type="submit" className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-lilac-soft hover:text-plum">
            <LogOut className="size-4" aria-hidden /> Sign out
          </button>
        </form>
      </div>
      <SubNav
        className="mt-8"
        items={[
          { href: "/account", label: "Overview", exact: true },
          { href: "/account/orders", label: "Orders" },
        ]}
      />
      <div className="pt-8">{children}</div>
    </div>
  );
}
