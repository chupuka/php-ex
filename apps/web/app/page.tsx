import Link from "next/link";
import { PaperSketch } from "@/components/paper-sketch";
import { TaskTable } from "@/components/task-table";
import { getRanking } from "@/lib/ranking";
import { getTaskRows } from "@/lib/tasks";

export const dynamic = "force-dynamic";

const FLOW_BOXES = [
  { x: 20, label: "Браузер" },
  { x: 200, label: "API" },
  { x: 380, label: "Очередь" },
  { x: 560, label: "Песочница" },
  { x: 740, label: "Вердикт" },
];

const STEPS = [
  "Откройте задачу.",
  "Напишите функцию.",
  "Отправьте — judge прогонит 6 тестов.",
];

export default async function HomePage() {
  const [rows, ranking] = await Promise.all([getTaskRows(8), getRanking("all")]);
  const top = ranking.rows.slice(0, 5);

  return (
    <>
      <div className="container page-grid" style={{ paddingBlockStart: "calc(var(--nav-h) + 28px)" }}>
        <div>
          <div className="eyebrow">Блок PHP · портал CodeEx</div>
          <h1>Тренажёр PHP</h1>
          <p className="lead">40 задач с автопроверкой. Модель sql-ex, язык PHP 8.5.</p>
          <div style={{ display: "flex", gap: 8, marginBlock: "18px 20px", flexWrap: "wrap" }}>
            <Link className="btn btn-primary" href="/tasks/20">Решить задачу 20</Link>
            <Link className="btn btn-outline" href="/track">Карта модулей</Link>
            <Link className="btn btn-ghost" href="/tasks">Все задачи</Link>
          </div>

          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, marginBlockEnd: 8 }}>
            <h3 style={{ fontSize: 14 }}>Первые задачи</h3>
            <Link className="meta" href="/tasks" style={{ textDecoration: "none" }}>весь каталог</Link>
          </div>
          <TaskTable rows={rows} />
        </div>

        <aside aria-label="Сводка по блоку PHP">
          <div className="card card-pad">
            <div className="sidebar-title">Программа</div>
            <ul className="sidebar-list">
              <li><span>Задач</span><span>40</span></li>
              <li><span>Модулей</span><span>8</span></li>
              <li><span>Тестов на задачу</span><span>6</span></li>
              <li><span>Версия PHP</span><span>8.5</span></li>
              <li><span>Лимит времени</span><span>2 с</span></li>
            </ul>
          </div>
          <div className="card card-pad" style={{ marginBlockStart: 12 }}>
            <div className="sidebar-title">Топ-5 рейтинга</div>
            {top.length === 0 ? (
              <p className="empty-note">Пока нет решений. Станьте первым.</p>
            ) : (
              <ol className="top-list">
                {top.map((row) => (
                  <li key={row.userId}>
                    <span className="mono">{row.place}</span>
                    <Link href={`/u/${row.nick}`}>{row.nick}</Link>
                    <span className="mono">{row.rating > 0 ? `+${row.rating}` : row.rating}</span>
                  </li>
                ))}
              </ol>
            )}
            <Link className="meta" href="/rating" style={{ display: "inline-block", marginBlockStart: 10, textDecoration: "none" }}>
              Весь рейтинг
            </Link>
          </div>
        </aside>
      </div>

      <section className="section">
        <div className="container">
          <div className="eyebrow">01 · Механика</div>
          <h2 className="section-title">Как это работает</h2>
          <ol className="how-steps">
            {STEPS.map((step, index) => (
              <li key={step}><span className="mono">{index + 1}.</span> {step}</li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="eyebrow">02 · Изоляция</div>
          <h2 className="section-title">Путь отправки кода</h2>
          <PaperSketch
            title="От отправки до вердикта"
            subtitle="браузер → API → очередь → песочница → вердикт"
            label="Схема: браузер, API, очередь, Docker-песочница и вердикт"
          >
            <g fill="none" stroke="var(--pencil)" strokeWidth="1.6" strokeLinecap="round">
              {FLOW_BOXES.map((box) => (
                <g key={box.x}>
                  <path d={`M${box.x + 2} 102 q70 -5 138 1 l-2 66 q-70 5 -138 -2 z`} />
                  <path d={`M${box.x + 5} 104 q68 -3 132 0`} opacity="0.45" />
                </g>
              ))}
              {[0, 1, 2, 3].map((index) => (
                <path key={index} d={`M${FLOW_BOXES[index].x + 142} 135 q18 -8 36 0 m-10 -7 l10 7 -10 7`} />
              ))}
            </g>
            {FLOW_BOXES.map((box) => (
              <text key={box.x} x={box.x + 70} y="140" textAnchor="middle" fontSize="21">{box.label}</text>
            ))}
            <text x="450" y="205" textAnchor="middle" fontSize="17">php:8.5-cli-alpine · no-network · read-only · 2 с / 128 МБ</text>
          </PaperSketch>
        </div>
      </section>
    </>
  );
}
