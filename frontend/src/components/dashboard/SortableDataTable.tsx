import { useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table';
import { Button } from '../ui/button';
import { cn } from '../ui/utils';

export type SortDirection = 'asc' | 'desc';

export interface SortableColumn<T> {
  id: string;
  header: string;
  className?: string;
  sortable?: boolean;
  accessor: (row: T) => ReactNode;
  sortFn?: (a: T, b: T) => number;
}

export interface SortableDataTableProps<T> {
  columns: SortableColumn<T>[];
  data: T[];
  getRowKey: (row: T, index: number) => string;
  emptyMessage?: string;
  emptyDescription?: string;
  className?: string;
}

export function SortableDataTable<T>({
  columns,
  data,
  getRowKey,
  emptyMessage = 'No data',
  emptyDescription,
  className,
}: SortableDataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<SortDirection>('asc');

  const sorted = useMemo(() => {
    if (!sortKey) return data;
    const col = columns.find((c) => c.id === sortKey);
    if (!col?.sortFn) return data;
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...data].sort((a, b) => col.sortFn!(a, b) * dir);
  }, [data, columns, sortKey, sortDir]);

  const toggleSort = (id: string) => {
    const col = columns.find((c) => c.id === id);
    if (!col?.sortable || !col.sortFn) return;
    if (sortKey === id) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(id);
      setSortDir('asc');
    }
  };

  if (data.length === 0) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted/30 px-6 py-12 text-center',
          className,
        )}
      >
        <p className="text-sm font-medium text-foreground">{emptyMessage}</p>
        {emptyDescription && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{emptyDescription}</p>}
      </div>
    );
  }

  return (
    <div className={cn('rounded-lg border border-border bg-card', className)}>
      <Table>
        <TableHeader>
          <TableRow className="border-border hover:bg-transparent">
            {columns.map((col) => (
              <TableHead key={col.id} className={cn('h-11 text-xs font-semibold uppercase tracking-wide text-muted-foreground', col.className)}>
                {col.sortable && col.sortFn ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="-ml-3 h-8 gap-1 px-3 font-semibold text-muted-foreground hover:text-foreground"
                    onClick={() => toggleSort(col.id)}
                  >
                    {col.header}
                    {sortKey === col.id ? (
                      sortDir === 'asc' ? (
                        <ArrowUp className="size-3.5 opacity-70" />
                      ) : (
                        <ArrowDown className="size-3.5 opacity-70" />
                      )
                    ) : (
                      <ArrowUpDown className="size-3.5 opacity-40" />
                    )}
                  </Button>
                ) : (
                  col.header
                )}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((row, i) => (
            <TableRow key={getRowKey(row, i)} className="border-border">
              {columns.map((col) => (
                <TableCell key={col.id} className={cn('py-3 text-sm', col.className)}>
                  {col.accessor(row)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
