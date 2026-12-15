import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import type { LeadLifeCycle } from '../../../types/admin/lead-life-cycle/leadLifeCycle.types';

interface Props {
  items: LeadLifeCycle[];
  isLoading: boolean;
  search: string;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  onSearchChange: (value: string) => void;
  onPageChange: (value: number) => void;
  onEdit: (item: LeadLifeCycle) => void;
  onDelete: (item: LeadLifeCycle) => void;
  onCreate: () => void;
}

const EmptyIllustration: React.FC = () => (
  <svg viewBox="0 0 240 140" className="mx-auto h-28 w-48 text-emerald-800" fill="none" aria-hidden="true">
    <rect x="12" y="30" width="216" height="92" rx="14" className="fill-emerald-50 stroke-emerald-100" />
    <rect x="30" y="48" width="80" height="12" rx="6" className="fill-emerald-200" />
    <rect x="30" y="68" width="60" height="9" rx="4" className="fill-emerald-100" />
    <rect x="132" y="48" width="78" height="8" rx="4" className="fill-emerald-200" />
    <circle cx="156" cy="86" r="14" className="fill-white stroke-emerald-200" />
    <path d="M156 80v12M150 86h12" className="stroke-emerald-500" strokeLinecap="round" />
  </svg>
);

const LeadLifeCycleTable: React.FC<Props> = ({
  items,
  isLoading,
  search,
  page,
  limit,
  total,
  totalPages,
  onSearchChange,
  onPageChange,
  onEdit,
  onDelete,
  onCreate,
}) => {
  const pages = useMemo(() => Array.from({ length: totalPages }, (_, idx) => idx + 1), [totalPages]);
  const safeFrom = total === 0 ? 0 : (page - 1) * limit + 1;
  const safeTo = Math.min(total, page * limit);

  return (
    <div className="space-y-3">
      <div className="ui-surface p-3 sm:p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search lead life cycles..."
            className="ui-input pl-9"
            aria-label="Search lead life cycles"
          />
        </div>
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="ui-table min-w-[980px]">
          <thead>
            <tr>
              <th className="ui-th">Cycle Title</th>
              <th className="ui-th">Is Default</th>
              <th className="ui-th">Created Date</th>
              <th className="ui-th">Modified Date</th>
              <th className="ui-th">Created By</th>
              <th className="ui-th text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 6 }).map((_, rowIndex) => (
                <tr key={`skeleton-${rowIndex}`} className="animate-pulse">
                  {Array.from({ length: 6 }).map((__, colIndex) => (
                    <td key={`skeleton-col-${rowIndex}-${colIndex}`} className="ui-td">
                      <div className="h-4 w-24 rounded shimmer-bg" />
                    </td>
                  ))}
                </tr>
              ))
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className="ui-td py-16 text-center">
                  <EmptyIllustration />
                  <p className="mt-2 text-sm font-semibold text-ink">No life cycles created yet</p>
                  <p className="mt-1 text-xs text-ink-faint">Create your first lifecycle to define lead progression.</p>
                  <button
                    onClick={onCreate}
                    className="ui-btn ui-btn-primary mx-auto mt-4"
                  >
                    <Plus className="h-4 w-4" />
                    Create Life Cycle
                  </button>
                </td>
              </tr>
            ) : (
              items.map((item, index) => (
                <motion.tr
                  key={item.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: index * 0.02 }}
                >
                  <td className="ui-td font-medium text-ink">{item.name}</td>
                  <td className="ui-td">
                    {item.isDefault ? (
                      <span className="ui-chip border-transparent bg-accent-soft text-emerald-800">
                        Default
                      </span>
                    ) : (
                      <span className="ui-chip">
                        No
                      </span>
                    )}
                  </td>
                  <td className="ui-td text-ink-faint">
                    {format(new Date(item.createdAt), 'dd MMM yyyy')}
                  </td>
                  <td className="ui-td text-ink-faint">
                    {format(new Date(item.updatedAt), 'dd MMM yyyy')}
                  </td>
                  <td className="ui-td text-gray-700">{item.createdBy || 'System'}</td>
                  <td className="ui-td text-right">
                    <div className="inline-flex gap-2">
                      <button
                        onClick={() => onEdit(item)}
                        className="ui-icon-btn"
                        title="Edit life cycle"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => onDelete(item)}
                        className="ui-icon-btn hover:bg-red-50 hover:text-red-700"
                        title="Delete life cycle"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </motion.tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="ui-surface divide-y divide-line overflow-hidden md:hidden">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, index) => (
            <div key={`mobile-skeleton-${index}`} className="space-y-3 p-4 animate-pulse">
              <div className="h-4 w-2/3 rounded shimmer-bg" />
              <div className="h-3 w-1/3 rounded shimmer-bg" />
              <div className="h-9 w-full rounded shimmer-bg" />
            </div>
          ))
        ) : items.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <EmptyIllustration />
            <p className="mt-2 text-sm font-semibold text-ink">No life cycles created yet</p>
            <button
              onClick={onCreate}
              className="ui-btn ui-btn-primary mx-auto mt-4"
            >
              <Plus className="h-4 w-4" />
              Create Life Cycle
            </button>
          </div>
        ) : (
          items.map((item) => (
            <div key={item.id} className="space-y-3 p-4 transition-colors hover:bg-accent-faint">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-ink">{item.name}</p>
                  <p className="mt-0.5 text-xs font-medium text-ink-faint">Created By: {item.createdBy || 'System'}</p>
                </div>
                {item.isDefault ? (
                  <span className="ui-chip border-transparent bg-accent-soft text-emerald-800">
                    Default
                  </span>
                ) : null}
              </div>

              <p className="text-xs font-medium text-ink-faint">
                Created: {format(new Date(item.createdAt), 'dd MMM yyyy')} | Modified:{' '}
                {format(new Date(item.updatedAt), 'dd MMM yyyy')}
              </p>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => onEdit(item)}
                  className="ui-btn ui-btn-secondary"
                >
                  Edit
                </button>
                <button
                  onClick={() => onDelete(item)}
                  className="ui-btn ui-btn-secondary text-red-700 hover:bg-red-50 hover:text-red-800"
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="flex flex-col items-center justify-between gap-3 px-1 sm:flex-row">
        <span className="text-sm text-ink-soft">
          Showing {safeFrom}-{safeTo} of {total} cycles
        </span>
        <div className="flex items-center gap-1 overflow-x-auto">
          {pages.map((entry) => (
            <button
              key={entry}
              onClick={() => onPageChange(entry)}
              className="ui-page-btn"
              aria-current={entry === page ? 'page' : undefined}
            >
              {entry}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default React.memo(LeadLifeCycleTable);
