import type { Metadata, Viewport } from "next";
import { AppShellFrame } from "@/components/magic/app-shell-frame";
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
  title: "PHP-EX - блок обучения PHP | CodeEx",
  description:
    "100 задач на PHP 8.6 с автопроверкой, редактором кода и разбором решений. Старт за 1 клик, без регистрации.",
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
        {/* Шрифты self-hosted: локальные WOFF2 в public/fonts, без запросов в Google. */}
      </head>
      <body>
        <AppShellFrame>{children}</AppShellFrame>
      </body>
    </html>
  );
}
