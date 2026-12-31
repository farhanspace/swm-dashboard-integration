import "./globals.css";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import { Providers } from "@/components/Providers";
import type { Lang } from "@/lib/i18n";

const sans = localFont({
  src: [
    { path: "../fonts/ibm-plex-sans-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/ibm-plex-sans-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/ibm-plex-sans-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-sans",
  display: "swap",
});

const mono = localFont({
  src: [
    { path: "../fonts/ibm-plex-mono-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/ibm-plex-mono-latin-500-normal.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-mono",
  display: "swap",
});

export const metadata = {
  title: "Data Pengisian Tabung RSUD Komodo",
  description: "Dashboard pencatatan pengisian tabung RSUD Komodo, Labuan Bajo. Dikelola oleh PT. Satya Wira Mandiri",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const theme = jar.get("swm_theme")?.value === "dark" ? "dark" : "light";
  const lang: Lang = jar.get("swm_lang")?.value === "en" ? "en" : "id";
  const themeClass = theme === "dark" ? "dark" : "";
  return (
    <html lang={lang} className={`${sans.variable} ${mono.variable} ${themeClass}`.trim()} suppressHydrationWarning>
      <body>
        <Providers initialLang={lang} initialTheme={theme}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
