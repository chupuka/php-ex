import Link from "next/link";
import { NxShell } from "@/components/nx/nx-shell";

/** Русская 404 в стиле NX: срабатывает для notFound() в маршрутах и для несуществующих URL (например, /learn без модуля). */
export default function NotFound() {
  return (
    <NxShell>
      <section className="nx-page" aria-label="Страница не найдена">
        <header className="nx-page-head">
          <span className="nx-page-kicker">Ошибка 404</span>
          <h1 className="nx-page-title">Страница не найдена</h1>
          <p className="nx-page-lede">Такой страницы нет: возможно, ссылка устарела или в адресе опечатка.</p>
        </header>
        <div className="nx-empty">
          <p>Проверьте адрес или начните с главной — оттуда легко добраться до задач, теории и рейтинга.</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
            <Link className="nx-btn nx-btn-primary" href="/">На главную</Link>
            <Link className="nx-btn nx-btn-secondary" href="/tasks">К задачам</Link>
            <Link className="nx-btn nx-btn-secondary" href="/learn/M0">К теории</Link>
          </div>
        </div>
      </section>
    </NxShell>
  );
}
