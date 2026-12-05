import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { AppSidebar } from "@/components/magic/app-sidebar";
import { CommandDock } from "@/components/magic/command-dock";
import { DotMatrixLogo } from "@/components/magic/dot-matrix-logo";
import { SpotlightEnhancer } from "@/components/magic/spotlight";
import { NxHeader } from "@/components/nx/nx-header";
import { AmbientBackground } from "@/components/magic/ambient-background";
import "./styles/tokens.css";
import "./styles/fonts.css";
import "./globals.css";
import "./nx.css";
import "./styles/home-tui.css";
import "./styles/tui-tasks.css";
import "./styles/tui-task.css";
import "./styles/app-shell.css";
import "./styles/app-pages.css";
import "./styles/app-catalog.css";
import "./styles/app-learn-rating.css";
import "./styles/app-auth.css";
import "./styles/app-task-split.css";
import "./styles/magic-logo.css";
import "./styles/magic-command.css";
import "./styles/magic-spotlight.css";
import "./styles/magic-progress.css";
import "./styles/mesh-glass.css";
import "./styles/magic-sidebar.css";
import "./styles/statusbar.css";
import "./styles/app-unified.css";

export const metadata: Metadata = {
  title: "PHP-EX — блок обучения PHP | CodeEx",
  description:
    "100 задач по PHP 8.6 с автопроверкой, редактором кода и разборами решений. Теория → код → вердикт.",
  applicationName: "CodeEx",
};

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#0b0e14",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <head>
        {/* Шрифты self-hosted: локальные WOFF2 в public/fonts, без запросов к Google. */}
      </head>
      <body>
        <AmbientBackground />
        <a className="skip-link" href="#content">Перейти к содержимому</a>
        <AppSidebar />
        <NxHeader />
        <main id="content" tabIndex={-1}>{children}</main>
        <footer className="nx-global-foot">
          <span>PHP-EX · блок обучения PHP в портале CodeEx</span>
          <span>ядро бесплатно · без пейвола</span>
          <span className="nx-foot-spacer"><Link href="/tasks">Курс</Link> · <Link href="/learn/M0">Теория</Link> · <Link href="/rating">Рейтинг</Link></span>
          <DotMatrixLogo />
        </footer>
        <CommandDock />
        <SpotlightEnhancer />
      </body>
    </html>
  );
}
