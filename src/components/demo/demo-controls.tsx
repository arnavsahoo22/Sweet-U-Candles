"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { beginDemoBusinessAction, runDemoAction, type DemoCommand } from "@/lib/actions/demo";
import type { DemoRole } from "@/lib/demo/accounts";
import type { DemoOrderNotice } from "@/lib/demo/order-notice";
import { DemoOrderNotification } from "./order-notification";
import { SCENTDNA_QUESTIONS } from "@/lib/domain/scentdna-questions";
import { useScentStore } from "@/lib/stores/scent-store";

const shortcuts = [
  { key: "1", title: "Customer homepage", path: "/", role: "customer" },
  { key: "2", title: "Shop", path: "/shop", role: "customer" },
  { key: "3", title: "ScentDNA", path: "/scentdna", role: "customer" },
  { key: "4", title: "Scent Lab", path: "/scent-lab", role: "customer" },
  { key: "5", title: "Cart", path: "/cart", role: "customer" },
  { key: "6", title: "Business overview", path: "/admin", role: "owner" },
  { key: "7", title: "Business orders", path: "/admin/orders", role: "owner" },
  { key: "8", title: "Products", path: "/admin/products", role: "owner" },
  { key: "9", title: "Analytics", path: "/admin/analytics", role: "owner" },
  { key: "0", title: "Customers", path: "/admin/customers", role: "owner" },
] as const;

export function DemoControls({ active, role }: { active: boolean; role: DemoRole | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pending, setPending] = useState(false);
  const [received, setReceived] = useState<DemoOrderNotice | null>(null);
  const busy = useRef(false);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    setReceived(null);
    return () => clearTimeout(noticeTimer.current);
  }, [pathname]);

  const beginBusiness = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    clearTimeout(noticeTimer.current);
    setReceived(null);
    try {
      const result = await beginDemoBusinessAction();
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      if (window.location.pathname === "/admin") setReceived(result.data);
    } catch {
      toast.error("The demo order could not be loaded.");
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    if (!active || role !== "owner" || pathname !== "/admin" || sessionStorage.getItem("suc-demo-show-order") !== "1") return;
    sessionStorage.removeItem("suc-demo-show-order");
    noticeTimer.current = setTimeout(() => void beginBusiness(), 1000);
    return () => clearTimeout(noticeTimer.current);
  }, [active, role, pathname, beginBusiness]);

  useEffect(() => {
    if (!active) return;
    for (const answer of SCENTDNA_QUESTIONS[0].answers) {
      preload(`/scentdna/choices/${answer.id}.webp`, { as: "image" });
    }
  }, [active]);

  const close = useCallback(() => {
    setOpen(false);
    setConfirmReset(false);
  }, []);

  const perform = useCallback(async (command: DemoCommand, destination?: string) => {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    try {
      const result = await runDemoAction(command);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      close();
      clearTimeout(noticeTimer.current);
      setReceived(null);
      if (command === "reset") useScentStore.getState().reset();
      if (destination && destination !== pathname) router.push(destination);
      else router.refresh();
      if (command === "activate") toast.info("Demo Mode Activated");
      if (command === "reset") toast.success("Demo data reset");
      if (command === "clear-cart") toast.success("Demo cart cleared");
    } catch {
      toast.error("The demo action could not finish. Please try again.");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }, [close, pathname, router]);

  useEffect(() => {
    let matched = 0;
    let lastKeyAt = 0;
    const activation = "demo";
    function onKeyDown(event: KeyboardEvent) {
      const insideEditor = event.composedPath().some((target) => target instanceof HTMLElement &&
        (target.isContentEditable || target.matches("input, textarea, select, [role=textbox]")));
      if (insideEditor || event.isComposing || event.repeat || event.defaultPrevented || busy.current) return;
      if (event.metaKey || event.ctrlKey) return;

      if (event.altKey) {
        if (!active) return;
        if (event.code === "KeyD" || event.key.toLowerCase() === "d") {
          event.preventDefault();
          setConfirmReset(false);
          setOpen((wasOpen) => !wasOpen);
          return;
        }
        if (event.shiftKey) return;
        const key = /^(?:Digit|Numpad)(\d)$/.exec(event.code)?.[1] ?? event.key;
        const shortcut = shortcuts.find((entry) => entry.key === key);
        if (!shortcut) return;
        event.preventDefault();
        close();
        if (key === "6") sessionStorage.setItem("suc-demo-show-order", "1");
        else sessionStorage.removeItem("suc-demo-show-order");
        if (key === "6" && role === "owner" && pathname === "/admin") {
          sessionStorage.removeItem("suc-demo-show-order");
          clearTimeout(noticeTimer.current);
          noticeTimer.current = setTimeout(() => void beginBusiness(), 1000);
          return;
        }
        if (role === shortcut.role) router.push(shortcut.path);
        else void perform(shortcut.role, shortcut.path);
        return;
      }

      const key = event.key.toLowerCase();
      if (key.length !== 1) return;
      const now = performance.now();
      if (now - lastKeyAt >= 3000) matched = 0;
      lastKeyAt = now;
      matched = key === activation[matched] ? matched + 1 : Number(key === "d");
      if (matched !== activation.length) return;
      matched = 0;
      if (pathname === "/admin" && role === "owner") {
        close();
        void beginBusiness();
        return;
      }
      const needsHome = pathname.startsWith("/admin") || pathname === "/login" || pathname === "/register";
      void perform(active ? "exit" : "activate", active || needsHome ? "/" : undefined);
    }
    window.addEventListener("keydown", onKeyDown);
    document.documentElement.dataset.demoKeyboard = "ready";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      delete document.documentElement.dataset.demoKeyboard;
    };
  }, [active, role, beginBusiness, close, pathname, perform, router]);

  return (
    <>
    {active && received && pathname === "/admin" && <DemoOrderNotification order={received} received fullScreen onOpen={() => setReceived(null)} />}
    {active && open && (
    <Dialog
      open
      onClose={close}
      title={confirmReset ? "Reset Demo Data?" : "Demo controls"}
      description={confirmReset
        ? "This restores the isolated presentation data and clears its orders, cart changes, and saved edits."
        : `Demo Mode active · ${role === "owner" ? "Demo owner" : role === "customer" ? "Demo customer" : "Signed out"}`}
      className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
      footer={confirmReset ? (
        <>
          <Button variant="secondary" disabled={pending} onClick={() => setConfirmReset(false)}>Cancel</Button>
          <Button variant="danger" loading={pending} onClick={() => void perform("reset", "/")}>Confirm reset</Button>
        </>
      ) : undefined}
    >
      {!confirmReset && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={pending} onClick={() => void perform("customer", "/")}>Switch to customer</Button>
            <Button variant="secondary" disabled={pending} onClick={() => void perform("owner", "/admin")}>Switch to owner</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="quiet" disabled={pending || !role} onClick={() => void perform("clear-cart")}>Clear Demo Cart</Button>
            <Button variant="quiet" disabled={pending || !role} onClick={() => setConfirmReset(true)}>Reset Demo Data</Button>
            <Button variant="ghost" disabled={pending} onClick={() => void perform("exit", "/")}>Exit Demo Mode</Button>
          </div>
          <dl className="grid grid-cols-1 gap-x-5 gap-y-2 border-t border-line pt-4 text-sm sm:grid-cols-2">
            {shortcuts.map(({ key, title }) => (
              <div key={key} className="flex items-baseline gap-2">
                <dt><kbd className="whitespace-nowrap font-mono text-xs">Alt + {key}</kbd></dt>
                <dd className="text-ink-muted">{title}</dd>
              </div>
            ))}
            <div className="flex items-baseline gap-2">
              <dt><kbd className="whitespace-nowrap font-mono text-xs">Alt + D</kbd></dt>
              <dd className="text-ink-muted">Demo controls</dd>
            </div>
          </dl>
        </div>
      )}
    </Dialog>
    )}
    </>
  );
}
