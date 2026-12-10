import "./globals.css";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { cookies } from "next/headers";
import { Providers } from "@/components/Providers";
import type { Lang } from "@/lib/i18n";

const sans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
  display: "swap",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata = {
  title: "SWM Fill log",
  description: "Shift log for medical gas cylinder filling, with hospital verification.",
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
