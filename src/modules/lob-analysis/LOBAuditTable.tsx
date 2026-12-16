import React from 'react';
import { format } from 'date-fns';
import { ChevronLeft, ChevronRight, ClipboardList } from 'lucide-react';
import type { LOBAuditItem } from './types/lobAnalysis.types';

interface LOBAuditTableProps {
  data: LOBAuditItem[];
  loading?: boolean;
  page: number;
  totalPages: number;
  total: number;
  emptyTitle?: string;
  emptyDescription?: string;
  onPageChange: (page: number) => void;
}

const LOBAuditTable: React.FC<LOBAuditTableProps> = ({
  data,
  loading,
  page,
  totalPages,
  total,
  emptyTitle = 'No LOB audit records found',
  emptyDescription = 'Adjust the filters or wait for new LOB movements to appear.',
  onPageChange,
}) => (
  <section className="ui-surface ui-solid overflow-hidden">
    <div className="px-3.5 py-3 border-b border-line flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2.5">
        <div className="flex h-7 w-7 items-center justify-center rounded-control bg-emerald-50 text-emerald-700 border border-emerald-100/80">
          <ClipboardList size={15} />
        </div>
        <div>
          <h2 className="text-xs sm:text-sm font-semibold text-ink">LOB Movement Log</h2>
          <p className="text-xs text-ink-faint">Comprehensive audit trail of stage transitions into LOB</p>
        </div>
      </div>
      <div className="text-xs font-medium text-gray-600 bg-gray-50 border border-line rounded-control px-2.5 py-1 self-start sm:self-auto">
        <span className="font-semibold text-ink">{total.toLocaleString()}</span> records
      </div>
    </div>

    <div className="overflow-x-auto">
      <table className="min-w-[880px] w-full border-collapse text-left">
        <thead className="bg-gray-50/80 border-b border-line">
          <tr>
            <th className="ui-th">Lead</th>
            <th className="ui-th">Previous Stage</th>
            <th className="ui-th">Reason</th>
            <th className="ui-th">Changed By</th>
            <th className="ui-th">Remarks / Comment</th>
            <th className="ui-th">Date & Time</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line bg-white">
          {loading ? (
            Array.from({ length: 6 }).map((_, index) => (
              <tr key={index} className="animate-pulse">
                {Array.from({ length: 6 }).map((__, cellIndex) => (
                  <td key={cellIndex} className="px-3 py-3">
                    <div className="h-4 rounded bg-gray-100" />
                  </td>
                ))}
              </tr>
            ))
          ) : data.length ? (
            data.map((row) => (
              <tr key={`${row.lead_id}-${row.created_at}`} className="transition-colors hover:bg-emerald-50/30">
                <td className="px-3 py-2.5">
                  <div className="text-xs font-semibold text-ink">{row.lead_name}</div>
                  <div className="text-xs font-mono text-ink-faint mt-0.5">{row.lead_id}</div>
                </td>
                <td className="px-3 py-2.5">
                  <span className="inline-flex items-center rounded-control bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-700 border border-line">
                    {row.from_stage}
                  </span>
                </td>
                <td className="px-3 py-2.5">
                  <span className="text-xs font-semibold text-gray-800">{row.reason}</span>
                </td>
                <td className="px-3 py-2.5">
                  <span className="text-xs font-medium text-gray-700">{row.changed_by}</span>
                </td>
                <td className="px-3 py-2.5">
                  <span
                    className={`text-xs ${
                      row.comment ? 'text-gray-600' : 'italic text-ink-faint'
                    } line-clamp-1`}
                    title={row.comment || undefined}
                  >
                    {row.comment || 'No remarks'}
                  </span>
                </td>
                <td className="px-3 py-2.5 whitespace-nowrap">
                  <div className="text-xs font-semibold text-ink">
                    {format(new Date(row.created_at), 'dd MMM yyyy')}
                  </div>
                  <div className="text-xs text-ink-faint mt-0.5">
                    {format(new Date(row.created_at), 'hh:mm a')}
                  </div>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={6} className="px-3 py-12 text-center">
                <p className="text-xs sm:text-sm font-semibold text-gray-800">{emptyTitle}</p>
                <p className="mt-1 text-xs text-ink-faint">{emptyDescription}</p>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>

    <div className="px-3.5 py-2.5 border-t border-line bg-gray-50/50 flex items-center justify-between">
      <span className="text-xs text-ink-faint">
        Showing page <span className="font-semibold text-gray-800">{page}</span> of{' '}
        <span className="font-semibold text-gray-800">{Math.max(1, totalPages)}</span>
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="inline-flex h-7.5 w-7.5 items-center justify-center rounded-control border border-line bg-white text-gray-600 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
          aria-label="Previous page"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="inline-flex h-7.5 w-7.5 items-center justify-center rounded-control border border-line bg-white text-gray-600 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
          aria-label="Next page"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  </section>
);

export default LOBAuditTable;
