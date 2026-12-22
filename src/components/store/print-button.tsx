"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintButton({ label = "Print" }: { label?: string }) {
  return (
    <Button variant="quiet" size="sm" onClick={() => window.print()}>
      <Printer className="size-3.5" aria-hidden /> {label}
    </Button>
  );
}
