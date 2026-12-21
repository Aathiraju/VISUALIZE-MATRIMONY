import "./globals.css";

import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import { type ReactNode, Suspense } from "react";

import { BackButton } from "./ui/back-button";

import { LabelGaps } from "./label-gaps";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-poppins", display: "swap" });

export const metadata: Metadata = {
  title: "Vision Jodii",
  description: "Vision Jodii registration (lite)",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Colour palette preview: "?theme=coral" (see /colours) opens a page in that
// palette. Runs before paint so there is no flash of the default colours.
const THEME_SCRIPT = `try{var q=new URLSearchParams(location.search),t=q.get("theme");if(/^[a-z]+$/.test(t||""))document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={poppins.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-white text-gray-900 antialiased">
        <Suspense fallback={null}>
          <BackButton />
        </Suspense>
        {children}
        <LabelGaps />
      </body>
    </html>
  );
}
