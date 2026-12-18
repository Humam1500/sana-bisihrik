import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic, Reem_Kufi } from "next/font/google";
import { TransitionProvider } from "@/components/PageTransition";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";

const display = Reem_Kufi({
  subsets: ["arabic", "latin"],
  weight: ["400", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

const body = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: "صنع بسحرك — تمييز المقامات العربية",
  description: "ارفع تسجيلاً صوتياً ويحدد النظام المقام وطبقة القرار ويرسم السلّم.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${display.variable} ${body.variable}`}>
      <body>
        <Analytics />
        <TransitionProvider>{children}</TransitionProvider>
      </body>
    </html>
  );
}
