import React, { useCallback, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Calendar, CheckCircle2, Pencil, Search, Trash2, User, XCircle } from 'lucide-react';
import { format } from 'date-fns';
import { LeadSource } from '../../../types/leadSource.types';

interface LeadSourceTableProps {
  items: LeadSource[];
  isLoading: boolean;
  canEdit: boolean;
  canDelete: boolean;
  search: string;
  status?: 'ACTIVE' | 'INACTIVE';
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  onSearchChange: (value: string) => void;
  onStatusChange: (value?: 'ACTIVE' | 'INACTIVE') => void;
  onPageChange: (page: number) => void;
  onEdit: (item: LeadSource) => void;
  onToggleStatus: (id: string) => void;
  onDelete: (item: LeadSource) => void;
}

const LeadSourceTable: React.FC<LeadSourceTableProps> = ({
  items,
  isLoading,
  canEdit,
  canDelete,
  search,
  status,
  page,
  limit,
  total,
  totalPages,
  onSearchChange,
  onStatusChange,
  onPageChange,
  onEdit,
  onToggleStatus,
  onDelete,
}) => {
  const pageButtons = useMemo(() => Array.from({ length: totalPages }, (_, index) => index + 1), [totalPages]);
  const isTempId = useCallback((id: string) => id.startsWith('temp-'), []);

  const safeFrom = total === 0 ? 0 : (page - 1) * limit + 1;
  const safeTo = Math.min(page * limit, total);

  const handleFilterAll = useCallback(() => onStatusChange(undefined), [onStatusChange]);
  const handleFilterActive = useCallback(() => onStatusChange('ACTIVE'), [onStatusChange]);
  const handleFilterInactive = useCallback(() => onStatusChange('INACTIVE'), [onStatusChange]);

  return (
    <div className="space-y-3">
      <div className="ui-surface p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative group flex-1 max-w-full sm:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-faint group-focus-within:text-emerald-700 transition-colors" />
          <input
            type="text"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search lead sources..."
            aria-label="Search lead sources"
            className="ui-input pl-10"
          />
        </div>
        <div className="flex gap-1 self-start rounded-control border border-line bg-white p-1">
          <button
            onClick={handleFilterAll}
            className={`px-3 py-1.5 text-xs font-medium rounded-control transition-colors ${
              status === undefined ? 'bg-accent-soft text-emerald-900' : 'text-ink-soft hover:text-ink'
            }`}
          >
            All
          </button>
          <button
            onClick={handleFilterActive}
            className={`px-3 py-1.5 text-xs font-medium rounded-control transition-colors ${
              status === 'ACTIVE' ? 'bg-accent-soft text-emerald-900' : 'text-ink-soft hover:text-ink'
            }`}
          >
            Active
          </button>
          <button
            onClick={handleFilterInactive}
            className={`px-3 py-1.5 text-xs font-medium rounded-control transition-colors ${
              status === 'INACTIVE' ? 'bg-accent-soft text-emerald-900' : 'text-ink-soft hover:text-ink'
            }`}
          >
            Inactive
          </button>
        </div>
      </div>

      <div className="hidden md:block overflow-x-auto">
        <table className="ui-table min-w-[980px]">
          <thead>
            <tr>
              <th className="ui-th">Lead Source Name</th>
              <th className="ui-th">Created By</th>
              <th className="ui-th">Status</th>
              <th className="ui-th">Created Date</th>
              <th className="ui-th">Modified Date</th>
              <th className="ui-th text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 6 }).map((_, index) => (
                <tr key={`skeleton-${index}`} className="animate-pulse">
                  <td className="ui-td"><div className="h-4 w-40 rounded shimmer-bg" /></td>
                  <td className="ui-td"><div className="h-4 w-24 rounded shimmer-bg" /></td>
                  <td className="ui-td"><div className="h-6 w-20 rounded-full shimmer-bg" /></td>
                  <td className="ui-td"><div className="h-4 w-28 rounded shimmer-bg" /></td>
                  <td className="ui-td"><div className="h-4 w-28 rounded shimmer-bg" /></td>
                  <td className="ui-td"><div className="h-8 w-20 ml-auto rounded shimmer-bg" /></td>
                </tr>
              ))
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className="ui-td py-20 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-16 h-16 bg-accent-soft rounded-full flex items-center justify-center">
                      <Search className="w-8 h-8 text-gray-300" />
                    </div>
                    <p className="text-ink-soft font-medium text-sm">No lead sources available</p>
                    <p className="text-ink-faint text-xs">Create your first lead source</p>
                  </div>
                </td>
              </tr>
            ) : (
              items.map((item, index) => (
                <motion.tr
                  key={item.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.03, duration: 0.2 }}
                >
                  <td className="ui-td font-medium text-ink">{item.name}</td>
                  <td className="ui-td">
                    <span className="ui-chip">
                      <User className="w-3 h-3" />
                      {item.createdBy || 'System'}
                    </span>
                  </td>
                  <td className="ui-td">
                    <span
                      className={`ui-chip border-transparent ${
                        item.status === 'ACTIVE' ? 'bg-accent-soft text-emerald-800' : 'bg-gray-100 text-ink-soft'
                      }`}
                    >
                      {item.status === 'ACTIVE' ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                      {item.status === 'ACTIVE' ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="ui-td text-ink-faint">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3 opacity-50" />
                      {format(new Date(item.createdAt), 'MMM dd, yyyy')}
                    </span>
                  </td>
                  <td className="ui-td text-ink-faint">{format(new Date(item.updatedAt), 'MMM dd, yyyy p')}</td>
                  <td className="ui-td text-right">
                    <div className="inline-flex items-center gap-2">
                      {isTempId(item.id) ? (
                        <span className="ui-chip">
                          Saving...
                        </span>
                      ) : null}
                      {canEdit ? (
                        <button
                          disabled={isTempId(item.id)}
                          onClick={() => onEdit(item)}
                          className="ui-icon-btn"
                          aria-label={`Edit ${item.name}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      ) : null}
                      {canEdit ? (
                        <button
                          disabled={isTempId(item.id)}
                          onClick={() => onToggleStatus(item.id)}
                          className="ui-btn ui-btn-secondary"
                          aria-label={`${item.status === 'ACTIVE' ? 'Deactivate' : 'Activate'} ${item.name}`}
                        >
                          {item.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        </button>
                      ) : null}
                      {canDelete ? (
                        <button
                          disabled={isTempId(item.id)}
                          onClick={() => onDelete(item)}
                          className="ui-icon-btn hover:bg-red-50 hover:text-red-700"
                          aria-label={`Delete ${item.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : null}
                      {!canEdit && !canDelete ? (
                        <span className="text-xs font-medium text-ink-faint">View only</span>
                      ) : null}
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
          Array.from({ length: 3 }).map((_, index) => (
            <div key={`mobile-skeleton-${index}`} className="p-5 space-y-3">
              <div className="h-4 w-2/3 rounded shimmer-bg" />
              <div className="h-3 w-1/3 rounded shimmer-bg" />
              <div className="h-9 w-full rounded-control shimmer-bg" />
            </div>
          ))
        ) : items.length === 0 ? (
          <div className="py-16 text-center px-6">
            <p className="text-ink-soft font-medium text-sm">No lead sources available</p>
            <p className="text-ink-faint text-xs mt-1">Create your first lead source</p>
          </div>
        ) : (
          items.map((item) => (
            <div key={item.id} className="p-5 space-y-3 hover:bg-accent-faint transition-colors">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="text-sm font-semibold text-ink">{item.name}</h4>
                  <p className="text-xs text-ink-faint font-medium mt-1">{item.createdBy || 'System'}</p>
                </div>
                <span
                  className={`ui-chip border-transparent ${
                    item.status === 'ACTIVE' ? 'bg-accent-soft text-emerald-800' : 'bg-gray-100 text-ink-soft'
                  }`}
                >
                  {item.status === 'ACTIVE' ? 'Active' : 'Inactive'}
                </span>
              </div>
              {canEdit || canDelete ? (
                <div className={`grid gap-2 ${canEdit && canDelete ? 'grid-cols-3' : 'grid-cols-2'}`}>
                  {canEdit ? (
                    <button
                      disabled={isTempId(item.id)}
                      onClick={() => onEdit(item)}
                      className="ui-btn ui-btn-secondary"
                      aria-label={`Edit ${item.name}`}
                    >
                      Edit
                    </button>
                  ) : null}
                  {canEdit ? (
                    <button
                      disabled={isTempId(item.id)}
                      onClick={() => onToggleStatus(item.id)}
                      className="ui-btn ui-btn-secondary"
                      aria-label={`${item.status === 'ACTIVE' ? 'Deactivate' : 'Activate'} ${item.name}`}
                    >
                      {item.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                    </button>
                  ) : null}
                  {canDelete ? (
                    <button
                      disabled={isTempId(item.id)}
                      onClick={() => onDelete(item)}
                      className="ui-btn ui-btn-secondary text-red-700 hover:bg-red-50 hover:text-red-800"
                      aria-label={`Delete ${item.name}`}
                    >
                      Delete
                    </button>
                  ) : null}
                </div>
              ) : (
                <div className="rounded-control bg-canvas px-3 py-2 text-center text-xs font-medium text-ink-faint">
                  View only
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <div className="flex flex-col items-center justify-between gap-3 px-1 sm:flex-row">
        <span className="text-sm text-ink-soft">
          Displaying <span className="text-ink font-semibold">{safeFrom}-{safeTo}</span> of{' '}
          <span className="text-ink font-semibold">{total}</span> Lead Sources
        </span>
        <div className="flex items-center gap-1">
          {pageButtons.map((value) => (
            <button
              key={value}
              onClick={() => onPageChange(value)}
              className="ui-page-btn"
              aria-current={value === page ? 'page' : undefined}
              aria-label={`Page ${value}`}
            >
              {value}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default React.memo(LeadSourceTable);
