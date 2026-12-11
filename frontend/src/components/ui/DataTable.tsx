import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right' | 'center';
  mono?: boolean;
  className?: string;
  render: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  columns: Array<DataTableColumn<T>>;
  rows: T[];
  rowKey: (row: T) => string | number;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  className?: string;
}

const ALIGN_CLASSES: Record<'left' | 'right' | 'center', string> = {
  left: 'text-left',
  right: 'text-right',
  center: 'text-center',
};

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  emptyTitle = 'Sin registros para mostrar',
  emptyDescription = 'Probá ajustando los filtros o creá un nuevo registro.',
  emptyAction,
  className,
}: DataTableProps<T>) {
  if (!loading && rows.length === 0) {
    return (
      <div
        className={cn(
          'rounded-lg border border-hairline bg-canvas px-6 py-12 text-center',
          className,
        )}
      >
        <div className="text-title-sm text-ink">{emptyTitle}</div>
        <p className="text-body-sm mx-auto mt-1 max-w-md text-muted">{emptyDescription}</p>
        {emptyAction && <div className="mt-5 flex justify-center">{emptyAction}</div>}
      </div>
    );
  }

  return (
    <div className={cn('overflow-hidden rounded-lg border border-hairline bg-canvas', className)}>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-hairline bg-surface-soft text-caption text-muted">
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={cn(
                    'px-4 py-3 font-medium whitespace-nowrap',
                    ALIGN_CLASSES[col.align ?? 'left'],
                    col.className,
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: 4 }).map((_, rowIdx) => (
                  <tr
                    key={`skeleton-${rowIdx}`}
                    className="border-b border-hairline-soft last:border-b-0"
                  >
                    {columns.map((col) => (
                      <td key={col.key} className="px-4 py-3.5">
                        <div className="h-4 w-full max-w-[140px] animate-pulse rounded-xs bg-surface-card" />
                      </td>
                    ))}
                  </tr>
                ))
              : rows.map((row) => (
                  <tr
                    key={rowKey(row)}
                    className="border-b border-hairline-soft last:border-b-0 hover:bg-surface-soft/50 transition-colors duration-150"
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={cn(
                          'px-4 py-3.5 align-middle',
                          col.mono ? 'font-mono-tabular text-ink' : 'text-body-sm text-body',
                          ALIGN_CLASSES[col.align ?? 'left'],
                          col.className,
                        )}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
