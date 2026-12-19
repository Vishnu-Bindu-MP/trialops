import type { Metadata } from "next";
import { Playfair_Display, Public_Sans } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import Sidebar from "./Sidebar";

// Body font: clean and easy to read
const publicSans = Public_Sans({
  subsets: ["latin"],
  variable: "--font-public-sans",
});

// Heading font: the serif you liked ("Dashboard · Clinical Trials")
const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["600"],
  style: ["normal", "italic"],
  variable: "--font-playfair",
});

export const metadata: Metadata = {
  // Each page sets its own name, e.g. "Patients" -> tab shows "Patients · TrialOps"
  title: { default: "TrialOps", template: "%s · TrialOps" },
  description: "Clinical Trial Management System with AI Agents",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${publicSans.variable} ${playfair.variable} antialiased`}>
        {/* Phone: top bar above the page. Laptop: sidebar beside the page. */}
        <div className="flex min-h-screen flex-col lg:flex-row">
          <Suspense fallback={null}>
            <Sidebar />
          </Suspense>
          {/* overflow-x-auto: a wide table scrolls sideways on phones
              instead of shrinking the whole page */}
          <div className="min-w-0 flex-1 overflow-x-auto">{children}</div>
        </div>
      </body>
    </html>
  );
}