import type { Metadata, Viewport } from "next";
import { Libre_Baskerville, Source_Sans_3 } from "next/font/google";
import { Shell } from "@/components/Shell";
import "./globals.css";
import "./visual-refinement.css";
import "./table-compact.css";

const display = Libre_Baskerville({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-display",
  display: "swap",
});

const sans = Source_Sans_3({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Diniyah — Bani Husen Pangandaran",
  description:
    "Catatan pembayaran iuran Peringatan Isra' Mi'raj Nabi Muhammad SAW, Haul Masyayikh, dan Khotmil Qur'an wal Kutub Pondok Pesantren Bani Husen Pangandaran.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${display.variable} ${sans.variable}`}>
      <body className={sans.className}>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
