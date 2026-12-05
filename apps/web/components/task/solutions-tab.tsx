"use client";

/* Вкладка «Решения» (вынесено из nx-task-layout). */
export interface SolutionView {
  title: string;
  code: string;
  note: string;
}

export function SolutionsTab({ solutions }: { solutions: SolutionView[] }) {
  return (
    <div className="nx-solutions nx-panel-section">
      {solutions.length === 0 ? (
        <p className="nx-hint-note">Решения откроются после верной проверки (AC).</p>
      ) : solutions.map((solution) => (
        <article key={solution.title} className="nx-solution">
          <h4>{solution.title}</h4><p>{solution.note}</p><pre>{solution.code}</pre>
        </article>
      ))}
    </div>
  );
}
