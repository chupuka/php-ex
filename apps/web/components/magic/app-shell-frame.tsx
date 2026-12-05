"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NxHeader } from "@/components/nx/nx-header";
import { CommandDock } from "@/components/magic/command-dock";
import { DotMatrixLogo } from "@/components/magic/dot-matrix-logo";
import { SpotlightEnhancer } from "@/components/magic/spotlight";
import { AmbientBackground } from "@/components/magic/ambient-background";

/**
 * v2.0: общий каркас без левого сайдбара — навигация только в NxHeader.
 * `/auth/*` (route-группа `(auth)`) — изолированный лейаут без шапки с метриками гостя.
 */
export function AppShellFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const isAuth = pathname === "/auth" || pathname.startsWith("/auth/");

  return (
    <>
      <AmbientBackground />
      <a className="skip-link" href="#content">Перейти к содержимому</a>
      {isAuth ? null : <NxHeader />}
      <main id="content" tabIndex={-1} className={isAuth ? "app-main--auth" : undefined}>{children}</main>
      {isAuth ? null : (
        <footer className="nx-global-foot">
          <span>PHP-EX · блок обучения PHP в портале CodeEx</span>
          <span>ядро бесплатно · без пейвола</span>
          <span className="nx-foot-spacer"><Link href="/tasks">Курс</Link> · <Link href="/learn/M0">Теория</Link> · <Link href="/rating">Рейтинг</Link></span>
          <DotMatrixLogo />
        </footer>
      )}
      {isAuth ? null : <CommandDock />}
      <SpotlightEnhancer />
    </>
  );
}
