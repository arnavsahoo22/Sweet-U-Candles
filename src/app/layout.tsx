import type { Metadata, Viewport } from "next";
import "@fontsource-variable/hanken-grotesk";
import "@fontsource-variable/imbue/standard.css";
import "./globals.css";
import { ToastViewport } from "@/components/ui/toast";

export const metadata: Metadata = {
  title: { default: "Sweet U Candles", template: "%s · Sweet U Candles" },
  description: "Hand-poured candles, blended around you. Discover your ScentDNA and create a signature fragrance in the Scent Lab.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#f8dae4",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh">
        {children}
        <ToastViewport />
      </body>
    </html>
  );
}
