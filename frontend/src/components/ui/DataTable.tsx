import { ArrowDown, ArrowUp, ArrowUpDown, Database } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { DemoBadge } from './DemoDataBanner';
import { ErrorState } from './ErrorState';
import { SkeletonTable } from './LoadingState';
import { SearchInput } from './SearchInput';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right' | 'center';
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  render: (row: T) => ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  title?: string;
  subtitle?: string;
  data: T[];
  columns: Array<DataTableColumn<T>>;
  rowKey: (row: T) => string;
  searchable?: boolean;
  searchPlaceholder?: string;
  searchFilter?: (row: T, query: string) => boolean;
  pageSize?: number;
  isDemo?: boolean;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onRowClick?: (row: T) => void;
  selectedRowKey?: string | null;
  toolbarExtras?: ReactNode;
  emptyMessage?: string;
}

export function DataTable<T>({
  title,
  subtitle,
  data,
  columns,
  rowKey,
  searchable = true,
  searchPlaceholder = 'Filter records...',
  searchFilter,
  pageSize = 8,
  isDemo = false,
  loading = false,
  error = null,
  onRetry,
  onRowClick,
  selectedRowKey,
  toolbarExtras,
  emptyMessage = 'No matching records found.',
}: DataTableProps<T>) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  const filteredData = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return data;
    if (searchFilter) {
      return data.filter((row) => searchFilter(row, trimmed));
    }
    return data.filter((row) =>
      JSON.stringify(row).toLowerCase().includes(trimmed)
    );
  }, [data, query, searchFilter]);

  const sortedData = useMemo(() => {
    if (!sortKey) return filteredData;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return filteredData;

    const getVal = col.sortValue;
    return [...filteredData].sort((a, b) => {
      const av = getVal(a);
      const bv = getVal(b);
      if (av === bv) return 0;
      const cmp =
        typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av).localeCompare(String(bv));
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [filteredData, sortKey, sortDir, columns]);

  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedData = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, safePage, pageSize]);

  const handleSort = (columnKey: string) => {
    if (sortKey === columnKey) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(columnKey);
      setSortDir('asc');
    }
  };

  const handleQueryChange = (val: string) => {
    setQuery(val);
    setPage(1);
  };

  return (
    <section className="overflow-hidden rounded-lg border border-[#222630] bg-[#12141a]">
      {title || searchable || toolbarExtras ? (
        <div className="flex flex-col gap-3 border-b border-[#1f232c] px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-0.5">
            {title ? (
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[14px] font-semibold text-[#f0f2f6]">
                  {title}
                </h2>
                {isDemo ? <DemoBadge /> : null}
              </div>
            ) : null}
            {subtitle ? (
              <p className="text-xs text-[#848c9c]">{subtitle}</p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {searchable ? (
              <SearchInput
                value={query}
                onChange={handleQueryChange}
                placeholder={searchPlaceholder}
                ariaLabel={searchPlaceholder}
                className="w-full sm:w-64"
              />
            ) : null}
            {toolbarExtras}
          </div>
        </div>
      ) : null}

      {loading ? (
        <SkeletonTable rows={Math.min(pageSize, 6)} />
      ) : error ? (
        <div className="p-4">
          <ErrorState message={error} onRetry={onRetry} compact />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#1f232c] bg-[#0e1015] text-[11px] font-medium text-[#7c8496]">
                  {columns.map((col) => {
                    const alignClass =
                      col.align === 'right'
                        ? 'text-right'
                        : col.align === 'center'
                          ? 'text-center'
                          : 'text-left';
                    const isSorted = sortKey === col.key;
                    return (
                      <th
                        key={col.key}
                        className={`whitespace-nowrap px-4 py-2.5 ${alignClass} ${col.className ?? ''}`}
                      >
                        {col.sortable && col.sortValue ? (
                          <button
                            type="button"
                            onClick={() => handleSort(col.key)}
                            className={`inline-flex items-center gap-1 transition hover:text-[#d8dde6] ${
                              col.align === 'right' ? 'flex-row-reverse' : ''
                            }`}
                          >
                            <span>{col.header}</span>
                            {isSorted ? (
                              sortDir === 'asc' ? (
                                <ArrowUp className="h-3 w-3 text-[#6c98eb]" />
                              ) : (
                                <ArrowDown className="h-3 w-3 text-[#6c98eb]" />
                              )
                            ) : (
                              <ArrowUpDown className="h-3 w-3 text-[#4d5464]" />
                            )}
                          </button>
                        ) : (
                          col.header
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1b1f28]">
                {paginatedData.length === 0 ? (
                  <tr>
                    <td
                      colSpan={columns.length}
                      className="px-4 py-10 text-center text-[#7c8496]"
                    >
                      <Database
                        className="mx-auto mb-2 h-4 w-4 text-[#545c6e]"
                        aria-hidden="true"
                      />
                      {emptyMessage}
                    </td>
                  </tr>
                ) : (
                  paginatedData.map((row) => {
                    const key = rowKey(row);
                    const isSelected = selectedRowKey === key;
                    return (
                      <tr
                        key={key}
                        onClick={onRowClick ? () => onRowClick(row) : undefined}
                        className={`transition-colors ${
                          onRowClick ? 'cursor-pointer' : ''
                        } ${
                          isSelected
                            ? 'bg-[#1a2233]'
                            : 'hover:bg-[#171a22]'
                        }`}
                      >
                        {columns.map((col) => {
                          const alignClass =
                            col.align === 'right'
                              ? 'text-right'
                              : col.align === 'center'
                                ? 'text-center'
                                : 'text-left';
                          return (
                            <td
                              key={col.key}
                              className={`whitespace-nowrap px-4 py-2.5 text-[#d4d8e1] ${alignClass} ${col.className ?? ''}`}
                            >
                              {col.render(row)}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1f232c] bg-[#0e1015]/70 px-4 py-2.5 text-xs text-[#7c8496]">
            <span className="font-mono text-[11px] tabular-nums">
              {paginatedData.length} / {sortedData.length} rows
            </span>
            {totalPages > 1 ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded border border-[#262b36] bg-[#151820] px-2 py-1 text-[11px] text-[#c8cdd7] transition hover:border-[#373e4e] hover:text-white disabled:opacity-40"
                >
                  Prev
                </button>
                <span className="px-1 font-mono text-[11px] text-[#a5adb9] tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded border border-[#262b36] bg-[#151820] px-2 py-1 text-[11px] text-[#c8cdd7] transition hover:border-[#373e4e] hover:text-white disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}
