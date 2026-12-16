import React, { useCallback, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Calendar, CheckCircle2, Pencil, Search, Trash2, User, XCircle } from 'lucide-react';
import { format } from 'date-fns';
import { LeadStage } from '../../../types/leadStage.types';
import { stageTone } from '../../../utils/stageTone';

interface LeadStagesTableProps {
  items: LeadStage[];
  isLoading: boolean;
  search: string;
  status?: 'ACTIVE' | 'INACTIVE';
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  onSearchChange: (value: string) => void;
  onStatusChange: (value?: 'ACTIVE' | 'INACTIVE') => void;
  onPageChange: (page: number) => void;
  onEdit: (item: LeadStage) => void;
  onDelete: (item: LeadStage) => void;
  onToggleStatus: (item: LeadStage) => void;
}

const BoolBadge: React.FC<{ value: boolean; trueText: string; falseText: string }> = React.memo(({ value, trueText, falseText }) => (
  <span
    className={`ui-chip border-transparent ${
      value ? 'bg-accent-soft text-emerald-800' : 'bg-gray-100 text-ink-soft'
    }`}
  >
    {value ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
    {value ? trueText : falseText}
  </span>
));

const LeadStagesTable: React.FC<LeadStagesTableProps> = ({
  items,
  isLoading,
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
  onDelete,
  onToggleStatus,
}) => {
  const pageButtons = useMemo(() => Array.from({ length: totalPages }, (_, index) => index + 1), [totalPages]);
  const pipelineOrder = useMemo(
    () =>
      [...items]
        .sort((a, b) => a.stageOrder - b.stageOrder)
        .slice(0, 8)
        .map((item) => item.stageOrder)
        .join(' -> '),
    [items],
  );

  const safeFrom = total === 0 ? 0 : (page - 1) * limit + 1;
  const safeTo = Math.min(page * limit, total);

  const handleFilterAll = useCallback(() => onStatusChange(undefined), [onStatusChange]);
  const handleFilterActive = useCallback(() => onStatusChange('ACTIVE'), [onStatusChange]);
  const handleFilterInactive = useCallback(() => onStatusChange('INACTIVE'), [onStatusChange]);

  return (
    <div className="space-y-3">
      <div className="ui-surface p-3 sm:p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative group flex-1 max-w-full sm:max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-faint group-focus-within:text-emerald-700 transition-colors" />
            <input
              type="text"
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search lead stages..."
              aria-label="Search lead stages"
              className="ui-input pl-10"
            />
          </div>

          <div className="flex flex-wrap bg-white gap-1 p-1 rounded-control border border-line">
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

        <div className="px-3 py-2 rounded-control border border-accent/40 bg-canvas">
          <p className="text-xs font-medium text-emerald-800">Pipeline Order</p>
          <p className="text-sm font-medium text-emerald-900 mt-1 break-words">{pipelineOrder || 'No stages yet'}</p>
        </div>
      </div>

      <div className="hidden md:block overflow-x-auto">
        <table className="ui-table min-w-[1320px]">
          <thead>
            <tr>
              <th className="ui-th">Lead Stage Name</th>
              <th className="ui-th">Created By</th>
              <th className="ui-th">Is Closed</th>
              <th className="ui-th">Approval Required</th>
              <th className="ui-th">Is LOB</th>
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
                  {Array.from({ length: 9 }).map((_, col) => (
                    <td key={col} className="ui-td">
                      <div className="h-4 rounded shimmer-bg w-24" />
                    </td>
                  ))}
                </tr>
              ))
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={9} className="ui-td py-20 text-center">
                  <p className="text-ink-soft font-medium text-sm">No lead stages created yet</p>
                  <p className="text-ink-faint text-xs mt-1">Create your first stage</p>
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
                  <td className="ui-td">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: stageTone(item.color) }} />
                      <span className="text-sm font-semibold text-ink">{item.name}</span>
                      <span className="ui-chip">#{item.stageOrder}</span>
                    </div>
                  </td>
                  <td className="ui-td">
                    <span className="ui-chip">
                      <User className="w-3 h-3" />
                      {item.createdBy || 'System'}
                    </span>
                  </td>
                  <td className="ui-td"><BoolBadge value={item.isClosed} trueText="Closed" falseText="Open" /></td>
                  <td className="ui-td"><BoolBadge value={item.isApprovalRequired} trueText="Required" falseText="Not Required" /></td>
                  <td className="ui-td"><BoolBadge value={item.isLOB} trueText="LOB" falseText="Normal" /></td>
                  <td className="ui-td"><BoolBadge value={item.status === 'ACTIVE'} trueText="Active" falseText="Inactive" /></td>
                  <td className="ui-td text-ink-faint">{format(new Date(item.createdAt), 'MMM dd, yyyy')}</td>
                  <td className="ui-td text-ink-faint">{format(new Date(item.updatedAt), 'MMM dd, yyyy p')}</td>
                  <td className="ui-td text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        onClick={() => onEdit(item)}
                        className="ui-icon-btn"
                        aria-label={`Edit ${item.name}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onToggleStatus(item)}
                        className="ui-btn ui-btn-secondary"
                        aria-label={`${item.status === 'ACTIVE' ? 'Deactivate' : 'Activate'} ${item.name}`}
                      >
                        {item.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                      </button>
                      <button
                        onClick={() => onDelete(item)}
                        className="ui-icon-btn hover:bg-red-50 hover:text-red-700"
                        aria-label={`Delete ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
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
          Array.from({ length: 3 }).map((_, index) => (
            <div key={`mobile-skeleton-${index}`} className="p-5 space-y-3">
              <div className="h-4 w-2/3 rounded shimmer-bg" />
              <div className="h-3 w-1/3 rounded shimmer-bg" />
              <div className="h-9 w-full rounded-control shimmer-bg" />
            </div>
          ))
        ) : items.length === 0 ? (
          <div className="py-16 text-center px-6">
            <p className="text-ink-soft font-medium text-sm">No lead stages created yet</p>
            <p className="text-ink-faint text-xs mt-1">Create your first stage</p>
          </div>
        ) : (
          items.map((item) => (
            <div key={item.id} className="p-5 space-y-3 hover:bg-accent-faint transition-colors">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: stageTone(item.color) }} />
                    <h4 className="text-sm font-semibold text-ink">{item.name}</h4>
                  </div>
                  <p className="text-xs text-ink-faint font-medium mt-1">{item.createdBy || 'System'}</p>
                </div>
                <span className="ui-chip">#{item.stageOrder}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button onClick={() => onEdit(item)} className="ui-btn ui-btn-secondary">Edit</button>
                <button
                  onClick={() => onToggleStatus(item)}
                  className="ui-btn ui-btn-secondary"
                >
                  {item.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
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
          Displaying <span className="text-ink font-semibold">{safeFrom}-{safeTo}</span> of{' '}
          <span className="text-ink font-semibold">{total}</span> Stages
        </span>
        <div className="w-full sm:w-auto overflow-x-auto">
          <div className="flex items-center gap-1 min-w-max mx-auto">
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
    </div>
  );
};

export default React.memo(LeadStagesTable);
