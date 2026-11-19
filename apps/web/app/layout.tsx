import type { Metadata, Viewport } from "next";
import { AmbientBackground } from "@/components/ambient-background";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

export const metadata: Metadata = {
  title: "PHP-EX — блок обучения PHP | CodeEx",
  description:
    "40 задач по PHP 8.5 с автопроверкой, редактором кода и разборами решений. Теория → код → вердикт.",
  applicationName: "CodeEx",
};

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#0B0E1C",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Unbounded:wght@800&family=Golos+Text:wght@500;600;700&family=Manrope:wght@400;500;600;700;800&family=JetBrains+Mono:ital,wght@0,400;0,600;1,400&family=Caveat:wght@500;700&display=swap"
        />
      </head>
      <body>
        <a className="skip-link" href="#content">Перейти к содержимому</a>
        <AmbientBackground />
        <SiteHeader />
        <main id="content" tabIndex={-1}>{children}</main>
      </body>
    </html>
  );
}
