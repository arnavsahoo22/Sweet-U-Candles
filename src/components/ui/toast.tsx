"use client";

import { create } from "zustand";
import { CheckCircle2, AlertCircle, X } from "lucide-react";
import { useEffect } from "react";
import { cn } from "@/lib/cn";

interface Toast {
  id: number;
  tone: "success" | "error" | "info";
  message: string;
}

interface ToastStore {
  toasts: Toast[];
  push: (tone: Toast["tone"], message: string) => void;
  dismiss: (id: number) => void;
}

let counter = 0;

export const useToasts = create<ToastStore>((set) => ({
  toasts: [],
  push: (tone, message) => set((state) => ({ toasts: [...state.toasts.slice(-2), { id: ++counter, tone, message }] })),
  dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));

export const toast = {
  success: (message: string) => useToasts.getState().push("success", message),
  error: (message: string) => useToasts.getState().push("error", message),
  info: (message: string) => useToasts.getState().push("info", message),
};

function ToastItem({ item }: { item: Toast }) {
  const dismiss = useToasts((s) => s.dismiss);
  useEffect(() => {
    const timer = setTimeout(() => dismiss(item.id), item.tone === "error" ? 7000 : 4000);
    return () => clearTimeout(timer);
  }, [dismiss, item.id, item.tone]);
  const Icon = item.tone === "error" ? AlertCircle : CheckCircle2;
  return (
    <div
      role={item.tone === "error" ? "alert" : "status"}
      className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border border-line bg-surface px-4 py-3 text-sm text-charcoal shadow-[var(--shadow-lift)] [animation:toast-in_280ms_var(--ease-out-expo)_both]"
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", item.tone === "error" ? "text-danger" : item.tone === "success" ? "text-success" : "text-amethyst")} aria-hidden />
      <p className="flex-1 leading-snug">{item.message}</p>
      <button onClick={() => dismiss(item.id)} className="rounded p-0.5 text-ink-subtle hover:text-charcoal" aria-label="Dismiss notification">
        <X className="size-4" />
      </button>
    </div>
  );
}

export function ToastViewport() {
  const toasts = useToasts((s) => s.toasts);
  return (
    <div aria-live="polite" className="no-print pointer-events-none fixed bottom-5 right-5 z-[var(--z-toast)] flex w-[calc(100%-2.5rem)] max-w-sm flex-col gap-2">
      {toasts.map((t) => (
        <ToastItem key={t.id} item={t} />
      ))}
    </div>
  );
}
