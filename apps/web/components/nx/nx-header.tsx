"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flame, Menu, Search, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useState } from "react";
import { apiGetJson } from "@/lib/api-cache";
import { pluralDays } from "@/lib/plural";

interface MePayload {
  nick: string;
  rating: number;
  streak: number;
  solved: number;
}

/**
 * Компактная верхняя панель статуса.
 * Логотип + 4 пункта меню слева; поиск Ctrl+K и бейджи профиля справа.
 */
export function NxHeader() {
  const [muted, setMuted] = useState(false);
  const [me, setMe] = useState<MePayload | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMuted(window.localStorage.getItem("php-ex:sound") === "off");
    let active = true;
    const loadMe = () => {
      void apiGetJson<MePayload>("/api/me")
        .then((data) => { if (active) setMe(data?.nick ? data : null); })
        .catch(() => { if (active) setMe(null); });
    };
    loadMe();
    window.addEventListener("focus", loadMe);
    window.addEventListener("php-ex:auth-changed", loadMe);
    return () => {
      active = false;
      window.removeEventListener("focus", loadMe);
      window.removeEventListener("php-ex:auth-changed", loadMe);
    };
  }, []);

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    window.localStorage.setItem("php-ex:sound", next ? "off" : "on");
    window.dispatchEvent(new CustomEvent("php-ex:sound", { detail: { muted: next } }));
  };

  const openSearch = () => window.dispatchEvent(new Event("php-ex:open-command"));

  const pathname = usePathname() ?? "/";
  const nav = [
    { href: "/", label: "Главная" },
    { href: "/tasks", label: "Курс" },
    { href: "/learn/M0", label: "Теория" },
    { href: "/rating", label: "Рейтинг" },
  ];
  const isCurrent = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

  return (
    <header className="nx-topbar nx-statusbar">
      <div className="nx-topbar-left">
        <Link href="/" className="nx-brand" aria-label="PHP-EX — на главную">
          <span className="nx-brand-mark" aria-hidden="true">&lt;/&gt;</span>
          <span className="nx-brand-name">phpex</span>
        </Link>
        <nav className="nx-nav" aria-label="Основная навигация">
          {nav.map((item) => (
            <Link key={item.href} href={item.href} aria-current={isCurrent(item.href) ? "page" : undefined}>{item.label}</Link>
          ))}
        </nav>
      </div>

      <div className="nx-topbar-right">
      <button className="nx-status-search" type="button" onClick={openSearch}>
        <Search size={15} />
        <span>Поиск задачи или модуля…</span>
        <kbd>Ctrl+K</kbd>
      </button>

      <div className="nx-top-right">
        <button
          className="nx-chip nx-menu-toggle"
          type="button"
          aria-label={menuOpen ? "Закрыть меню" : "Открыть меню"}
          aria-expanded={menuOpen}
          aria-controls="nx-mobile-nav"
          onClick={() => setMenuOpen((value) => !value)}
        >{menuOpen ? <X size={16} /> : <Menu size={16} />}</button>
        <span className="nx-streak"><Flame size={15} fill="currentColor" /><strong>{me?.streak ?? 0}</strong><span>{pluralDays(me?.streak ?? 0)} подряд</span></span>
        <button className="nx-chip" type="button" onClick={toggleSound} aria-pressed={!muted} aria-label={muted ? "Звук выключен, включить" : "Звук включён, выключить"}>
          {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
        </button>
        <span className="nx-chip nx-status-progress" title="Решено задач">
          <span>Прогресс</span><strong>{me?.solved ?? 0}</strong>
        </span>
        {me ? (
          <Link className="nx-chip nx-user" href={`/u/${me.nick}`}><span className="nx-avatar">{me.nick.slice(0, 1).toUpperCase()}</span><span>{me.nick}</span></Link>
        ) : (
          <Link className="nx-chip nx-user" href="/auth/register"><span className="nx-avatar">Г</span><span>Гость</span></Link>
        )}
      </div>
      </div>

      {menuOpen ? (
        <nav className="nx-mobile-nav" id="nx-mobile-nav" aria-label="Мобильная навигация">
          <Link href="/" onClick={() => setMenuOpen(false)}>Главная</Link>
          <Link href="/tasks" onClick={() => setMenuOpen(false)}>Курс</Link>
          <Link href="/learn/M0" onClick={() => setMenuOpen(false)}>Теория</Link>
          <Link href="/rating" onClick={() => setMenuOpen(false)}>Рейтинг</Link>
        </nav>
      ) : null}
    </header>
  );
}
