import { useMemo, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { downloadCsv } from '../lib/format';

export function Button({ variant = 'primary', className = '', children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' }) {
  return <button className={`button button-${variant} ${className}`} {...props}>{children}</button>;
}
export function Badge({ tone = 'neutral', children }: { tone?: 'green' | 'amber' | 'red' | 'blue' | 'neutral'; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}
export function Card({ children, className = '', title, subtitle, actions }: { children: ReactNode; className?: string; title?: string; subtitle?: string; actions?: ReactNode }) {
  return <section className={`card ${className}`}>
    {(title || actions) && <header className="card-header"><div>{title && <h2>{title}</h2>}{subtitle && <p>{subtitle}</p>}</div>{actions}</header>}
    {children}
  </section>;
}
export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description: string; actions?: ReactNode }) {
  return <div className="page-header"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1><p>{description}</p></div>{actions && <div className="page-actions">{actions}</div>}</div>;
}
export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className="field"><span className="field-label">{label}</span>{children}{hint && <span className="field-hint">{hint}</span>}</label>;
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><div className="empty-mark">◇</div><h3>{title}</h3>{children && <p>{children}</p>}</div>;
}
export function Stat({ label, value, detail, tone = 'default' }: { label: string; value: ReactNode; detail?: ReactNode; tone?: 'default' | 'green' | 'amber' }) {
  return <div className={`stat stat-${tone}`}><span className="stat-label">{label}</span><strong>{value}</strong>{detail && <span className="stat-detail">{detail}</span>}</div>;
}
export function InlineNote({ tone = 'info', title, children }: { tone?: 'info' | 'warning' | 'danger'; title: string; children: ReactNode }) {
  return <div className={`inline-note note-${tone}`} role={tone === 'danger' ? 'alert' : 'note'}><strong>{title}</strong><div>{children}</div></div>;
}
export interface Column<T> { key: string; label: string; render: (row: T) => ReactNode; sortValue?: (row: T) => string | number | bigint; csv?: (row: T) => unknown; }
export function DataTable<T>({ rows, columns, getRowId, exportName, emptyTitle = 'No records yet', initialSort }: { rows: T[]; columns: Column<T>[]; getRowId: (row: T) => string | number; exportName?: string; emptyTitle?: string; initialSort?: string }) {
  const [sort, setSort] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: initialSort || columns[0]?.key, direction: 'desc' });
  const sorted = useMemo(() => {
    const column = columns.find(c => c.key === sort.key);
    if (!column?.sortValue) return rows;
    return [...rows].sort((a, b) => {
      const av = column.sortValue!(a); const bv = column.sortValue!(b);
      const result = typeof av === 'bigint' && typeof bv === 'bigint' ? (av < bv ? -1 : av > bv ? 1 : 0)
        : typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv));
      return sort.direction === 'asc' ? result : -result;
    });
  }, [rows, columns, sort]);
  const exportCsv = () => downloadCsv(`${exportName || 'tandapay-records'}.csv`, columns.map(c => c.label), sorted.map(row => columns.map(c => c.csv ? c.csv(row) : c.sortValue ? c.sortValue(row) : c.render(row))));
  if (!rows.length) return <Empty title={emptyTitle}>Records will appear after the next confirmed chain event.</Empty>;
  return <div className="table-wrap"><div className="table-toolbar"><span>{rows.length} record{rows.length === 1 ? '' : 's'}</span>{exportName && <Button variant="ghost" onClick={exportCsv}>↓ Export CSV</Button>}</div>
    <table><thead><tr>{columns.map(column => <th key={column.key} aria-sort={sort.key === column.key ? sort.direction === 'asc' ? 'ascending' : 'descending' : 'none'}>
      {column.sortValue ? <button className="sort-button" onClick={() => setSort(current => ({ key: column.key, direction: current.key === column.key && current.direction === 'desc' ? 'asc' : 'desc' }))}>{column.label}<span aria-hidden="true">{sort.key === column.key ? sort.direction === 'asc' ? ' ↑' : ' ↓' : ' ↕'}</span></button> : column.label}
    </th>)}</tr></thead><tbody>{sorted.map(row => <tr key={getRowId(row)}>{columns.map(column => <td key={column.key}>{column.render(row)}</td>)}</tr>)}</tbody></table>
  </div>;
}
