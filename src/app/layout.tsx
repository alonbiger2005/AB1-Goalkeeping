import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Inter } from "next/font/google";
import { siteUrl } from "@/lib/request";
import "./globals.css";

const display = Barlow_Condensed({ subsets: ["latin"], weight: ["600", "700", "800"], style: ["normal", "italic"], variable: "--font-barlow-condensed", display: "swap" });
const sans = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "AB1 Goalkeeping | Goalkeeper Training with Alon Biger — Brentwood & Maryville, TN",
    template: "%s | AB1 Goalkeeping",
  },
  description:
    "Specialized goalkeeper training with Alon Biger — NCAA Division III goalkeeper at Maryville College. Individual, small-group and group sessions in Brentwood / Nashville and Maryville / Knoxville, Tennessee.",
  applicationName: "AB1 Goalkeeping",
  keywords: [
    "AB1 Goalkeeping",
    "Alon Biger goalkeeper",
    "goalkeeper training Brentwood TN",
    "private goalkeeper coach Brentwood",
    "goalkeeper training Nashville",
    "goalkeeper training Franklin TN",
    "goalkeeper training Knoxville",
    "goalkeeper training Maryville TN",
    "youth goalkeeper training Tennessee",
  ],
  openGraph: {
    type: "website",
    siteName: "AB1 Goalkeeping",
    locale: "en_US",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "AB1 Goalkeeping — Train with purpose. Play with confidence." }],
  },
  twitter: { card: "summary_large_image", images: ["/og-image.png"] },
  alternates: { canonical: "/" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#0B0D0F",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${display.variable} ${sans.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
