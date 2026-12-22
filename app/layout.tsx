import type { Metadata, Viewport } from "next";
import { Onest } from "next/font/google";
import "./globals.css";
import OfflineBanner from "./_components/OfflineBanner";

const onest = Onest({ subsets: ["latin", "cyrillic"], variable: "--font-onest", display: "swap" });

export const metadata: Metadata = {
  title: "Завози в секондах",
  description: "Трекер завозів у секонд-хендах",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#141517" },
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk" className={onest.variable}>
      <body>
        <OfflineBanner />
        {children}
      </body>
    </html>
  );
}
