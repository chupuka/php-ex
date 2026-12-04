interface NxTableProps {
  head: string[];
  cols: string[];
  rows: Array<React.ReactNode[]>;
  scroll?: boolean;
  regionLabel: string;
}

export function NxTable({ head, cols, rows, scroll, regionLabel }: NxTableProps) {
  return (
    <div className={`nx-table-scroll ${scroll ? "nx-scroll" : ""}`} role="region" aria-label={regionLabel} tabIndex={0}>
      <table className="nx-table nx-profile-table">
        <caption className="nx-sr-only">{regionLabel}</caption>
        <thead>
          <tr>{head.map((text, i) => <th key={text} className={cols[i]}>{text}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((cells, rowIndex) => (
            <tr key={rowIndex}>{cells.map((cell, cellIndex) => <td key={cellIndex} className={cols[cellIndex]}>{cell}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
