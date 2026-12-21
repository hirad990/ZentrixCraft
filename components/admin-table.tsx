import type { ReactNode } from 'react';

export interface AdminColumn<T> {
  key: string;
  heading: string;
  render: (row: T) => ReactNode;
}

export function AdminTable<T extends { id: string }>({
  columns,
  rows,
  emptyLabel = 'No records to display.'
}: {
  columns: AdminColumn<T>[];
  rows: T[];
  emptyLabel?: string;
}) {
  if (rows.length === 0) return <div className="rounded-2xl border border-dashed border-border px-6 py-10 text-center text-sm text-muted">{emptyLabel}</div>;
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead className="bg-white/[.025] text-[11px] uppercase tracking-[.13em] text-slate-500"><tr>{columns.map((column) => <th key={column.key} className="px-5 py-4 font-bold">{column.heading}</th>)}</tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id} className="table-row hover:bg-white/[.02]">{columns.map((column) => <td key={column.key} className="px-5 py-4 text-slate-300">{column.render(row)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
