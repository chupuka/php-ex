import { Star } from "lucide-react";
import Link from "next/link";

export interface TaskRow {
  id: number;
  title: string;
  module: string;
  difficulty: number;
  solvedCount: number;
  startedCount: number;
}

export function TaskTable({ rows, showModule = false }: { rows: TaskRow[]; showModule?: boolean }) {
  return (
    <div className="table-panel">
      <div className="table-scroll" role="region" aria-label="Таблица задач" tabIndex={0}>
        <table className="task-table">
          <caption className="sr-only">Каталог задач с номером, названием, сложностью и долей решивших</caption>
          <thead>
            <tr>
              <th scope="col" style={{ width: 56 }}>№</th>
              <th scope="col">Задача</th>
              {showModule ? <th scope="col" style={{ width: 96 }}>Модуль</th> : null}
              <th scope="col" style={{ width: 96 }}>Сложн.</th>
              <th scope="col" style={{ width: 96 }}>Решено</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const percent = row.startedCount > 0 ? Math.round((100 * row.solvedCount) / row.startedCount) : 0;
              return (
                <tr key={row.id}>
                  <td className="num">{row.id}</td>
                  <td><Link className="row-link" href={`/tasks/${row.id}`}>{row.title}</Link></td>
                  {showModule ? <td className="num">{row.module}</td> : null}
                  <td>
                    <span className="stars-inline" aria-label={`Сложность ${row.difficulty} из 5`}>
                      <Star aria-hidden="true" />
                      <span className="mono">{row.difficulty}</span>
                    </span>
                  </td>
                  <td className="pct">{row.startedCount > 0 ? `${percent}%` : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
