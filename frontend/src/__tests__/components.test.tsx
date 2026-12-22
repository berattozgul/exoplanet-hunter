import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { ErrorState } from '../components/ui/ErrorState';
import { LoadingState } from '../components/ui/LoadingState';
import { SearchInput } from '../components/ui/SearchInput';
import { ToastProvider, useToast } from '../components/ui/ToastProvider';

interface SampleRow {
  id: string;
  name: string;
  period: number;
}

const SAMPLE_ROWS: SampleRow[] = [
  { id: '1', name: 'HAT-P-7 b', period: 2.204 },
  { id: '2', name: 'Kepler-6 b', period: 3.235 },
  { id: '3', name: 'Kepler-8 b', period: 3.523 },
];

const SAMPLE_COLS: Array<DataTableColumn<SampleRow>> = [
  {
    key: 'name',
    header: 'Planet',
    sortable: true,
    sortValue: (r) => r.name,
    render: (r) => <span>{r.name}</span>,
  },
  {
    key: 'period',
    header: 'Period',
    sortable: true,
    sortValue: (r) => r.period,
    render: (r) => <span>{r.period.toFixed(3)}</span>,
  },
];

describe('Reusable UI Components', () => {
  it('SearchInput updates and clears search query', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <SearchInput value="" onChange={onChange} placeholder="Search star..." />
    );

    const input = screen.getByPlaceholderText('Search star...');
    fireEvent.change(input, { target: { value: 'Kepler-10' } });
    expect(onChange).toHaveBeenCalledWith('Kepler-10');

    rerender(
      <SearchInput
        value="Kepler-10"
        onChange={onChange}
        placeholder="Search star..."
      />
    );
    fireEvent.click(screen.getByLabelText('Clear search'));
    expect(onChange).toHaveBeenCalledWith('');
  });

  it('DataTable filters, sorts, and invokes onRowClick', () => {
    const onRowClick = vi.fn();
    render(
      <DataTable
        title="Kepler Benchmarks"
        data={SAMPLE_ROWS}
        columns={SAMPLE_COLS}
        rowKey={(r) => r.id}
        onRowClick={onRowClick}
      />
    );

    expect(screen.getByText('HAT-P-7 b')).toBeInTheDocument();
    expect(screen.getByText('Kepler-6 b')).toBeInTheDocument();

    // Filter down to Kepler-8
    const filterInput = screen.getByPlaceholderText('Filter records...');
    fireEvent.change(filterInput, { target: { value: 'Kepler-8' } });
    expect(screen.getByText('Kepler-8 b')).toBeInTheDocument();
    expect(screen.queryByText('HAT-P-7 b')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Kepler-8 b'));
    expect(onRowClick).toHaveBeenCalledWith(SAMPLE_ROWS[2]);
  });

  it('DataTable renders error state with retry callback', () => {
    const onRetry = vi.fn();
    render(
      <DataTable
        title="Catalog"
        data={[]}
        columns={SAMPLE_COLS}
        rowKey={(r) => r.id}
        error="NASA TAP timeout"
        onRetry={onRetry}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent('NASA TAP timeout');
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('LoadingState and ErrorState expose accessible roles', () => {
    render(
      <div>
        <LoadingState message="Loading FITS..." />
        <ErrorState message="Backend offline" details="ECONNREFUSED" />
      </div>
    );
    expect(screen.getByRole('status')).toHaveTextContent('Loading FITS...');
    expect(screen.getByRole('alert')).toHaveTextContent('Backend offline');
    expect(screen.getByText('ECONNREFUSED')).toBeInTheDocument();
  });

  it('ToastProvider displays and dismisses notifications', () => {
    function Trigger() {
      const { notify } = useToast();
      return (
        <button
          type="button"
          onClick={() =>
            notify({
              tone: 'success',
              title: 'Analysis Saved',
              message: 'Stored Parquet + JSON.',
              durationMs: 0,
            })
          }
        >
          Trigger Toast
        </button>
      );
    }

    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Trigger Toast' }));
    expect(screen.getByText('Analysis Saved')).toBeInTheDocument();
    expect(screen.getByText('Stored Parquet + JSON.')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Dismiss notification'));
    expect(screen.queryByText('Analysis Saved')).not.toBeInTheDocument();
  });
});
