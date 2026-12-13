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
  title: "TrialOps",
  description: "Clinical Trial Management System with AI Agents",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${publicSans.variable} ${playfair.variable} antialiased`}>
        <div className="flex min-h-screen">
          <Suspense fallback={null}>
            <Sidebar />
          </Suspense>
          <div className="min-w-0 flex-1">{children}</div>
        </div>
      </body>
    </html>
  );
}