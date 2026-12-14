import React, { memo, useMemo } from 'react';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Eye, History, RotateCcw, Wallet } from 'lucide-react';
import StageChip from '../../../components/common/StageChip';
import WhatsAppActionButton from '../../../components/common/WhatsAppActionButton';
import { LEAD_WHATSAPP_PERMISSIONS } from '../../../constants/whatsappPermissions';
import type { LeadListItem } from '../../../types/lead.types';
import { formatPhoneWithFlag } from '../../../utils/phoneUtils';

interface ClosedLeadsTableProps {
  items: LeadListItem[];
  isLoading: boolean;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  canReopen: boolean;
  onPageChange: (page: number) => void;
  onView: (lead: LeadListItem, tab?: 'overview' | 'history') => void;
  onReopen: (lead: LeadListItem) => void;
}

import { formatCurrency } from '../../../utils/currency';

const ClosedLeadsTable: React.FC<ClosedLeadsTableProps> = ({
  items,
  isLoading,
  page,
  limit,
  total,
  totalPages,
  canReopen,
  onPageChange,
  onView,
  onReopen,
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

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="ui-table min-w-[1250px]">
          <thead>
            <tr>
              {[
                'Action',
                'Lead Name',
                'Assigned To',
                'Stage',
                'Life Cycle',
                'Source',
                'Expected Revenue',
                'Generated Revenue',
                'Created Date',
                'Modified Date',
              ].map((heading) => (
                <th
                  key={heading}
                  className="ui-th whitespace-nowrap"
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 6 }).map((_, index) => (
                <tr key={`closed-lead-skeleton-${index}`} className="animate-pulse">
                  {Array.from({ length: 10 }).map((__, cellIndex) => (
                    <td key={`closed-cell-${cellIndex}`} className="ui-td">
                      <div className="h-4 rounded-control shimmer-bg" />
                    </td>
                  ))}
                </tr>
              ))
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={10} className="ui-td py-16 text-center">
                  <div className="mx-auto max-w-sm">
                    <h3 className="text-base font-medium text-ink">No closed leads match the current filters</h3>
                    <p className="mt-1 text-xs text-ink-faint">
                      Try widening the closure type, ownership, or revenue range to inspect more deals.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              items.map((lead, index) => (
                <motion.tr
                  key={lead.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.02 }}
                  className="group"
                >
                  <td className="ui-td">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onView(lead, 'overview')}
                        className="ui-icon-btn h-8 w-8"
                        aria-label={`View ${lead.name}`}
                        title="View overview"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onView(lead, 'history')}
                        className="ui-icon-btn h-8 w-8"
                        aria-label={`View ${lead.name} history`}
                        title="View history"
                      >
                        <History className="h-4 w-4" />
                      </button>
                      {canReopen ? (
                        <button
                          type="button"
                          onClick={() => onReopen(lead)}
                          className="ui-icon-btn h-8 w-8"
                          aria-label={`Reopen ${lead.name}`}
                          title="Reopen lead"
                        >
                          <RotateCcw className="h-4 w-4" />
                        </button>
                      ) : null}
                      <WhatsAppActionButton
                        phone={lead.phone}
                        variant="table"
                        stopPropagation
                        requiredPermissions={LEAD_WHATSAPP_PERMISSIONS}
                        audit={{
                          entityType: 'Lead',
                          entityId: lead.id,
                          entityName: lead.name,
                        }}
                      />
                    </div>
                  </td>

                  <td className="ui-td">
                    <div className="max-w-[200px]">
                      <div className="truncate text-sm font-semibold text-ink">{lead.name}</div>
                      <div className="mt-0.5 space-y-0.5">
                        <div className="truncate text-xs text-ink-faint">{lead.email || 'No email'}</div>
                        <div className="flex items-center gap-1 min-w-0">
                          <div className="truncate text-xs text-ink-faint">{lead.phone ? formatPhoneWithFlag(lead.phone) : 'No phone'}</div>
                          <WhatsAppActionButton
                            phone={lead.phone}
                            variant="inline"
                            stopPropagation
                            requiredPermissions={LEAD_WHATSAPP_PERMISSIONS}
                            audit={{
                              entityType: 'Lead',
                              entityId: lead.id,
                              entityName: lead.name,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="ui-td">
                    <div className="text-xs font-medium text-ink truncate">{lead.assignedTo?.displayName || 'Unassigned'}</div>
                    <div className="text-xs text-ink-faint truncate">{lead.assignedTo?.email || 'No owner email'}</div>
                  </td>

                  <td className="ui-td">
                    <StageChip name={lead.stage?.name || 'Closed'} color={lead.stage?.color} />
                  </td>

                  <td className="ui-td text-ink-soft">{lead.lifecycle?.name || '—'}</td>
                  <td className="ui-td text-ink-soft">{lead.source?.name || '—'}</td>

                  <td className="ui-td text-ink-faint">
                    {formatCurrency(lead.expectedRevenue || 0)}
                  </td>

                  <td className="ui-td">
                    <div className={`text-sm font-medium ${lead.closureType === 'WON' ? 'text-emerald-700' : 'text-ink'}`}>
                      {formatCurrency(lead.totalAmount || lead.generatedRevenue || 0)}
                    </div>
                    <div className="text-xs text-ink-faint">
                      {lead.closureType || 'Pending'}
                    </div>
                  </td>

                  <td className="ui-td">
                    <div className="text-xs font-medium text-ink">{format(new Date(lead.createdAt), 'dd MMM yyyy')}</div>
                    <div className="text-xs text-ink-faint">{format(new Date(lead.createdAt), 'hh:mm a')}</div>
                  </td>

                  <td className="ui-td">
                    <div className="text-xs font-medium text-ink">{format(new Date(lead.updatedAt), 'dd MMM yyyy')}</div>
                    <div className="text-xs text-ink-faint">{format(new Date(lead.updatedAt), 'hh:mm a')}</div>
                  </td>
                </motion.tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-ink-faint">
          Showing <span className="text-ink font-medium">{rangeStart}-{rangeEnd}</span> of <span className="text-ink font-medium">{total}</span> closed leads
        </p>
        <div className="flex items-center gap-1 self-end sm:self-auto">
          <button
            type="button"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            className="ui-icon-btn h-8 w-8"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          {pageNumbers.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              className="ui-page-btn"
              aria-current={item === page ? 'page' : undefined}
              aria-label={`Page ${item}`}
            >
              {item}
            </button>
          ))}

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

export default memo(ClosedLeadsTable);
