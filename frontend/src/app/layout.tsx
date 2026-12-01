import "./globals.css";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Toaster } from "sileo";
import SiteHeader from "@/components/SiteHeader";
import { ConfirmHost } from "@/components/ui/confirm-dialog";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";

// Geist: a neutral geometric sans with clear numerals for data screens.
// Caveat: a handwritten accent used for one word at a time, echoing the
// crayon-drawn logo. All self-hosted (SIL OFL, see ./fonts/LICENSE-OFL.txt):
// no request to Google at build or run time.
const geist = localFont({
  src: "./fonts/geist-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-geist",
  display: "swap",
});

const geistMono = localFont({
  src: "./fonts/geist-mono-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-geist-mono",
  display: "swap",
});

const caveat = localFont({
  src: "./fonts/caveat-latin-700-normal.woff2",
  weight: "700",
  variable: "--font-caveat",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "ChemSafe — GHS-Lens",
    template: "%s · ChemSafe",
  },
  description: "Chemical hazard label recognition on your device, and live PPE compliance for workplace zones.",
  keywords: "chemical safety, GHS, hazard detection, PPE monitoring, workplace safety",
  openGraph: {
    title: "ChemSafe — GHS-Lens",
    description: "Chemical hazard label recognition on your device, and live PPE compliance for workplace zones.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#faf8f5",
  colorScheme: "light",
};

const apiOrigin = process.env.NEXT_PUBLIC_API_URL;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable} ${caveat.variable}`}>
      <head>
        {apiOrigin && <link rel="preconnect" href={apiOrigin} crossOrigin="anonymous" />}
      </head>
      <body className="min-h-dvh bg-canvas text-fg antialiased">
        <ServiceWorkerRegister />
        <SiteHeader />
        <div id="main">{children}</div>
        <ConfirmHost />
        {/* Sileo's "light" theme draws dark toasts: an ink pill on the paper UI. */}
        <Toaster position="top-center" theme="light" offset={{ top: 18 }} options={{ fill: "#1c1917", roundness: 18 }} />
      </body>
    </html>
  );
}
