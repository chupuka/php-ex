"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { SoundToggle } from "./sound-toggle";
import { AccountMenu } from "./auth/account-menu";

const NAV = [
  { href: "/", label: "Главная" },
  { href: "/track", label: "Карта" },
  { href: "/tasks", label: "Задачи" },
  { href: "/learn/M0", label: "Теория" },
  { href: "/rating", label: "Рейтинг" },
];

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

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href.split("/").slice(0, 2).join("/"));

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link href="/" className="logo">
          <svg width="30" height="22" viewBox="0 0 64 40" aria-hidden="true">
            <ellipse cx="32" cy="20" rx="29" ry="16" fill="none" stroke="var(--php)" strokeWidth="3" />
            <text x="32" y="26" textAnchor="middle" fontFamily="var(--f-mono)" fontWeight="700" fontSize="16" fill="var(--cyan)">php</text>
          </svg>
          <span className="logo-word">CodeEx</span>
          <span className="logo-tag">PHP-EX</span>
        </Link>

        <nav className="nav-links" aria-label="Основная навигация">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} prefetch={false} aria-current={isActive(item.href) ? "page" : undefined}>
              {item.label}
            </Link>
          ))}
        </nav>
        <SoundToggle />
        <AccountMenu />
      </div>
      <div className="reading-progress" ref={progressRef} aria-hidden="true" />
    </header>
  );
}
