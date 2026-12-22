import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { ToastProvider } from "@/components/ui/ToastProvider";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "DHL SmartTrack AI — Lacak Paket dan Tanya Asisten AI",
    template: "%s | DHL SmartTrack AI",
  },
  description:
    "Prototype akademik sistem informasi pelacakan paket dan layanan pelanggan berbasis AI: tracking real-time dari database, SmartTrack AI Assistant, dan pengelolaan keluhan.",
  applicationName: "DHL SmartTrack AI",
  keywords: ["tracking paket", "DHL", "SmartTrack", "AI chatbot", "keluhan pengiriman"],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FFCC00",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={inter.variable}>
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
