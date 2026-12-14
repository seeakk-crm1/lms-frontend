import React, { memo, useMemo } from 'react';
import { format } from 'date-fns';
import { ChevronLeft, ChevronRight, ChevronsUpDown } from 'lucide-react';
import type { LeadApprovalListItem } from '../../../../types/lead.types';
import ApprovalRow from './ApprovalRow';
import StatusBadge from './StatusBadge';
import { formatCurrency } from '../../../../utils/currency';

interface ApprovalTableProps {
  items: LeadApprovalListItem[];
  isLoading: boolean;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  canAct: boolean;
  sortBy: 'createdAt' | 'updatedAt' | 'status' | 'leadName';
  sortDirection: 'asc' | 'desc';
  onPageChange: (page: number) => void;
  onSort: (key: 'createdAt' | 'updatedAt' | 'status' | 'leadName') => void;
  onReview: (approval: LeadApprovalListItem) => void;
  onHistory: (approval: LeadApprovalListItem) => void;
}

const ApprovalTable: React.FC<ApprovalTableProps> = ({
  items,
  isLoading,
  page,
  limit,
  total,
  totalPages,
  canAct,
  sortBy,
  sortDirection,
  onPageChange,
  onSort,
  onReview,
  onHistory,
}) => {
  const pageNumbers = useMemo(() => {
    const numbers: number[] = [];
    const start = Math.max(1, page - 1);
    const end = Math.min(totalPages, start + 2);
    for (let index = start; index <= end; index += 1) {
      numbers.push(index);
    }
    return numbers;
  }, [page, totalPages]);

  const rangeStart = total === 0 ? 0 : (page - 1) * limit + 1;
  const rangeEnd = total === 0 ? 0 : Math.min(page * limit, total);

  const sortableHeadingClass = (key: 'createdAt' | 'updatedAt' | 'status' | 'leadName') =>
    `inline-flex items-center gap-1 transition-colors ${sortBy === key ? 'text-ink' : 'text-ink-soft hover:text-ink'}`;

  return (
    <div>
      <div className="hidden overflow-x-auto lg:block">
        <table className="ui-table min-w-[1180px]">
          <thead>
            <tr>
              <th className="ui-th">Action</th>
              <th className="ui-th">
                <button type="button" onClick={() => onSort('leadName')} className={sortableHeadingClass('leadName')}>
                  <span>Lead Name</span>
                  <ChevronsUpDown className="h-3.5 w-3.5" />
                </button>
              </th>
              <th className="ui-th">Assignee</th>
              <th className="ui-th">From Stage</th>
              <th className="ui-th">To Stage</th>
              <th className="ui-th">
                <button type="button" onClick={() => onSort('status')} className={sortableHeadingClass('status')}>
                  <span>Status</span>
                  <ChevronsUpDown className="h-3.5 w-3.5" />
                </button>
              </th>
              <th className="ui-th">
                <button type="button" onClick={() => onSort('createdAt')} className={sortableHeadingClass('createdAt')}>
                  <span>Created Date</span>
                  <ChevronsUpDown className="h-3.5 w-3.5" />
                </button>
              </th>
              <th className="ui-th">
                <button type="button" onClick={() => onSort('updatedAt')} className={sortableHeadingClass('updatedAt')}>
                  <span>Modified Date</span>
                  <ChevronsUpDown className="h-3.5 w-3.5" />
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 8 }).map((_, index) => (
                <tr key={`approval-skeleton-${index}`} className="animate-pulse">
                  {Array.from({ length: 8 }).map((__, cellIndex) => (
                    <td key={`approval-cell-${cellIndex}`} className="ui-td">
                      <div className="h-5 rounded-control shimmer-bg" />
                    </td>
                  ))}
                </tr>
              ))
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={8} className="ui-td py-16 text-center">
                  <div className="mx-auto max-w-md">
                    <h3 className="text-base font-semibold text-ink">No approval requests match the current filters</h3>
                    <p className="mt-2 text-sm text-ink-faint">
                      Try widening the status or date window to review more lead stage approval activity.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              items.map((approval) => (
                <ApprovalRow
                  key={approval.id}
                  approval={approval}
                  canAct={canAct}
                  onReview={onReview}
                  onHistory={onHistory}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="space-y-3 lg:hidden">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, index) => (
            <div key={`approval-mobile-skeleton-${index}`} className="ui-surface p-5 animate-pulse">
              <div className="h-5 rounded-control shimmer-bg" />
              <div className="mt-3 h-4 rounded-control shimmer-bg" />
              <div className="mt-3 h-4 rounded-control shimmer-bg" />
            </div>
          ))
        ) : items.length === 0 ? (
          <div className="rounded-surface border border-dashed border-line bg-canvas px-6 py-12 text-center">
            <h3 className="text-base font-semibold text-ink">No pending approvals found</h3>
            <p className="mt-2 text-sm text-ink-faint">Adjust filters or try a different status range.</p>
          </div>
        ) : (
          items.map((approval) => (
            <div key={approval.id} className="ui-surface p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="text-base font-semibold text-ink">{approval.lead?.name || 'Unknown lead'}</div>
                  <div className="mt-1 text-sm text-ink-faint">
                    {approval.type === 'ADVANCE_PAYMENT'
                      ? `Advance Request: ${formatCurrency((approval.requestData as any)?.amount)}`
                      : `${approval.fromStage?.name || 'Unknown'} to ${approval.toStage?.name || 'Unknown'}`}
                  </div>
                </div>
                <StatusBadge status={approval.status} />
              </div>

              <div className="mt-4 grid gap-3 text-sm text-ink-soft sm:grid-cols-2">
                <div>
                  <span className="text-xs text-ink-faint">Assignee</span>
                  <div className="mt-1 text-ink">{approval.assignedTo?.displayName || approval.assignedTo?.name || 'Open queue'}</div>
                </div>
                <div>
                  <span className="text-xs text-ink-faint">Created</span>
                  <div className="mt-1 text-ink">{format(new Date(approval.createdAt), 'dd MMM yyyy, hh:mm a')}</div>
                </div>
                <div>
                  <span className="text-xs text-ink-faint">Updated</span>
                  <div className="mt-1 text-ink">{format(new Date(approval.updatedAt), 'dd MMM yyyy, hh:mm a')}</div>
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => onReview(approval)}
                  disabled={!canAct || approval.status !== 'PENDING'}
                  className="ui-btn ui-btn-primary w-full sm:flex-1"
                >
                  Review
                </button>
                <button
                  type="button"
                  onClick={() => onHistory(approval)}
                  className="ui-btn ui-btn-secondary w-full sm:w-auto"
                >
                  History
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="flex flex-col gap-3 pt-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-ink-faint">
          Showing <span className="text-ink">{rangeStart}-{rangeEnd}</span> of <span className="text-ink">{total}</span> approval requests
        </p>
        <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end sm:self-auto">
          <button
            type="button"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            className="ui-icon-btn h-8 w-8"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-2">
            {pageNumbers.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => onPageChange(item)}
                className="ui-page-btn"
              aria-current={item === page ? 'page' : undefined}
              >
                {item}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            className="ui-icon-btn h-8 w-8"
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default memo(ApprovalTable);
