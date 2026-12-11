import type { Metadata, Viewport } from "next";
import { Anton, Inter, Montserrat } from "next/font/google";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { ThemeProvider } from "@/shared/contexts/theme-context";
import { THEME_COOKIE, parseTheme } from "@/shared/theme/theme";
import { getMessages } from "@/shared/i18n/messages";
import "./globals.css";

const display = Anton({ weight: "400", subsets: ["latin"], variable: "--font-display", display: "swap" });
const heading = Montserrat({ weight: ["700", "800", "900"], subsets: ["latin"], variable: "--font-heading", display: "swap" });
const body = Inter({ weight: ["400", "500", "600", "700"], subsets: ["latin"], variable: "--font-body", display: "swap" });

const messages = getMessages();

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: { default: messages.metadata.siteName, template: `%s · LTDD` },
  description: messages.metadata.defaultDescription,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);

  return (
    <html
      lang="fr"
      data-theme={theme === "light" ? "light" : undefined}
      className={`${display.variable} ${heading.variable} ${body.variable}`}
    >
      <body>
        <ThemeProvider initialTheme={theme}>{children}</ThemeProvider>
      </body>
    </html>
  );
}
