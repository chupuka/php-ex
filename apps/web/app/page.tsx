import Link from "next/link";
import { ActivityHeatmap } from "@/components/magic/activity-heatmap";
import { OFFLINE_LEADERS, OFFLINE_MODULES, OFFLINE_TASKS } from "@/lib/offline";

/**
 * Главная полностью статична: данные из локального снимка, без серверных
 * запросов. Клиентские компоненты пробуют /api/* и при недоступности
 * остаются на локальных данных.
 */

const SAMPLE_CODE_HTML = [
  `<span class="t-tag">&lt;?php</span>`,
  ``,
  `<span class="t-keyword">function</span> <span class="t-fn">sumEven</span>(<span class="t-keyword">array</span> <span class="t-var">$nums</span>): <span class="t-keyword">int</span> {`,
  `  <span class="t-var">$sum</span> = <span class="t-number">0</span>;`,
  `  <span class="t-keyword">foreach</span> (<span class="t-var">$nums</span> <span class="t-keyword">as</span> <span class="t-var">$n</span>) {`,
  `    <span class="t-keyword">if</span> (<span class="t-var">$n</span> % <span class="t-number">2</span> === <span class="t-number">0</span>) {`,
  `      <span class="t-var">$sum</span> += <span class="t-var">$n</span>;`,
  `    }`,
  `  }`,
  `  <span class="t-keyword">return</span> <span class="t-var">$sum</span>;`,
  `}`,
].join("\n");

function percent(solved: number, started: number) {
  return started > 0 ? Math.round((100 * solved) / started) : 0;
}

export default function HomePage() {
  const rows = OFFLINE_TASKS.slice(0, 8);
  const top = OFFLINE_LEADERS.slice(0, 5);

  const moduleStats = OFFLINE_MODULES.map((module, index) => {
    const items = OFFLINE_TASKS.filter((row) => row.module === module.slug);
    const solved = items.reduce((sum, row) => sum + row.solvedCount, 0);
    const started = items.reduce((sum, row) => sum + row.startedCount, 0);
    return { slug: module.slug, title: module.title, percent: percent(solved, started), index };
  });

  return (
    <div className="home-tui">
      <div className="home-tui__inner">
        <div className="home-tui__status">
          <span><b>PHP-EX</b> / CodeEx</span>
          <span>php <b>8.6</b></span>
          <span><b>{OFFLINE_TASKS.length}</b> задач</span>
          <span><b>{OFFLINE_TASKS.length * 6}</b> тестов</span>
          <span><b>{OFFLINE_MODULES.length}</b> модулей</span>
          <span>judge <b>docker / 2s</b></span>
          <span className="home-tui__live"><i aria-hidden="true" />judge ready</span>
        </div>

        <section className="home-tui__hero" aria-label="Начать обучение">
          <div className="home-tui__lead">
            <p className="home-tui__mono">PHP 8.6 · {OFFLINE_TASKS.length} задач · judge 2 с</p>
            <h1>Учись PHP, решая задачи</h1>
            <p>{OFFLINE_TASKS.length} задач с автопроверкой: пишешь функцию и получаешь вердикт за 2 секунды.</p>
            <div className="home-tui__actions">
              <Link className="home-tui__btn home-tui__btn--primary" href="/tasks/20">Решить задачу 20</Link>
              <Link className="home-tui__btn" href="/track">Карта модулей</Link>
            </div>
          </div>
          <div className="home-tui__sample" aria-label="Пример решения на PHP">
            <div className="home-tui__sample-head"><span>task_20.php</span><span>PHP 8.6</span></div>
            <pre><code dangerouslySetInnerHTML={{ __html: SAMPLE_CODE_HTML }} /></pre>
            <div className="home-tui__sample-foot"><span>6 тестов · 2 с · 128 МБ</span><span className="home-tui__sample-verdict">AC</span></div>
          </div>
        </section>

        <div className="home-tui__content">
          <div className="home-tui__main">
            <section className="home-tui__block home-tui__tasks" aria-label="Первые задачи">
              <div className="home-tui__block-head"><h2>Первые задачи</h2><Link href="/tasks">Все задачи</Link></div>
              <div className="home-tui__table-wrap" role="region" aria-label="Первые задачи курса" tabIndex={0}>
                <table className="home-tui__table">
                  <caption>Первые задачи курса PHP</caption>
                  <thead><tr><th scope="col">№</th><th scope="col">Задача</th><th scope="col">Модуль</th><th scope="col">Сложн.</th><th scope="col" className="home-tui__right">Решено</th></tr></thead>
                  <tbody>
                    {rows.map((row) => {
                      const solved = percent(row.solvedCount, row.startedCount);
                      return (
                        <tr key={row.id}>
                          <td className="home-tui__num" data-label="№">{String(row.id).padStart(2, "0")}</td>
                          <td className="home-tui__title" data-label="Задача"><Link href={`/tasks/${row.id}`}>{row.title}</Link></td>
                          <td className="home-tui__mono" data-label="Модуль">{row.module}</td>
                          <td className="home-tui__difficulty" data-label="Сложн.">
                            <span aria-hidden="true">{Array.from({ length: 5 }, (_, i) => <span className={`home-tui__pip${i < row.difficulty ? " is-on" : ""}`} key={i} />)}</span>
                            <span className="nx-sr-only">Сложность {row.difficulty} из 5</span>
                          </td>
                          <td className="home-tui__mono home-tui__right home-tui__pct" data-label="Решено" data-high={solved >= 70} data-zero={solved === 0}>
                            <span className="home-tui__pbar" aria-hidden="true"><i style={{ width: `${solved}%` }} /></span>{solved}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="home-tui__block home-tui__moduleblock" aria-label="Модули курса">
              <div className="home-tui__block-head"><h2>Модули</h2><Link href="/track">Все модули →</Link></div>
              <div className="home-tui__modulegrid">
                {moduleStats.map((item) => (
                  <div className="home-tui__modulecard" key={item.slug}>
                    <span className="home-tui__modulecode">{item.slug}</span>
                    <strong className="home-tui__moduletitle">{item.title}</strong>
                    <span className="home-tui__modulepct">{item.percent}%</span>
                    <i className="home-tui__modulemeter" aria-hidden="true"><em style={{ width: `${item.percent}%` }} /></i>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside className="home-tui__sidebar" aria-label="Прогресс и рейтинг">
            <section className="home-tui__block home-tui__progress" aria-label="Ваш прогресс">
              <div className="home-tui__block-head"><h2>Ваш прогресс</h2></div>
              <p className="home-tui__progress-num"><b>0</b><span>/ {OFFLINE_TASKS.length} решено</span></p>
              <div className="home-tui__meter" aria-hidden="true"><i style={{ width: "0%" }} /></div>
              <div className="home-tui__kv"><span>Рейтинг</span><b>—</b></div>
              <div className="home-tui__kv"><span>Место</span><b>—</b></div>
              <div className="home-tui__kv"><span>Решают в среднем</span><b>{percent(OFFLINE_TASKS.reduce((s, r) => s + r.solvedCount, 0), OFFLINE_TASKS.reduce((s, r) => s + r.startedCount, 0))}%</b></div>
              <ActivityHeatmap />
              <Link className="home-tui__btn home-tui__btn--primary" href="/auth/login">Войти и сохранить прогресс</Link>
              <p className="home-tui__hint">В статической версии прогресс хранится локально в браузере.</p>
              <Link href="/rating" className="nx-sr-only">Весь рейтинг</Link>
            </section>

            <section className="home-tui__block home-tui__leaders" aria-label="Лидеры рейтинга">
              <div className="home-tui__block-head"><h2>Лидеры рейтинга</h2><Link href="/rating">Весь рейтинг →</Link></div>
              <ol className="home-tui__leaderlist">
                {top.map((row) => (
                  <li key={row.nick}>
                    <span className="home-tui__leaderplace">{String(row.place).padStart(2, "0")}</span>
                    <Link href={`/u/${row.nick}`} className="home-tui__leadernick">{row.nick}</Link>
                    <span className="home-tui__leaderrating">{row.rating > 0 ? `+${row.rating}` : row.rating}</span>
                  </li>
                ))}
              </ol>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
