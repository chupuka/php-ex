"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";
import { SoundToggle } from "./sound-toggle";
import { AccountMenu } from "./auth/account-menu";

const NAV = [
  { href: "/", label: "Главная" },
  { href: "/track", label: "Карта" },
  { href: "/tasks", label: "Задачи" },
  { href: "/learn/M0", label: "Теория" },
  { href: "/rating", label: "Рейтинг" },
];

function sectionLabel(pathname: string): string {
  if (pathname.startsWith("/auth")) return "Авторизация";
  if (pathname.startsWith("/track")) return "Карта модулей";
  if (pathname.startsWith("/tasks")) return "Каталог задач";
  if (pathname.startsWith("/learn")) return "Теория";
  if (pathname.startsWith("/rating")) return "Рейтинг";
  return "Главная";
}

export function SiteHeader() {
  const pathname = usePathname();
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const value = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      progressRef.current?.style.setProperty("--progress", value.toFixed(4));
      frame = 0;
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  const section = useMemo(() => sectionLabel(pathname), [pathname]);
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href.split("/").slice(0, 2).join("/"));

  return (
    <header className="status-bar">
      <span className="status-label">
        <span className="status-dot" aria-hidden="true" />
        {section}
      </span>
      <nav className="nav-links" aria-label="Основная навигация">
        {NAV.map((item) => (
          <Link key={item.href} href={item.href} prefetch={false} aria-current={isActive(item.href) ? "page" : undefined}>
            {item.label}
          </Link>
        ))}
      </nav>
      <SoundToggle />
      <AccountMenu />
      <div className="reading-progress" ref={progressRef} aria-hidden="true" />
    </header>
  );
}
