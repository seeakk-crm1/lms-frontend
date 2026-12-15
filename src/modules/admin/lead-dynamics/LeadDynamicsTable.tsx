import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Edit3, Search, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import type { LeadDynamicField } from './types';
import { sentenceCase } from '../../../utils/sentenceCase';

interface Props {
  items: LeadDynamicField[];
  isLoading: boolean;
  search: string;
  status: 'ALL' | 'ACTIVE' | 'INACTIVE';
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  onSearchChange: (value: string) => void;
  onStatusChange: (value: 'ALL' | 'ACTIVE' | 'INACTIVE') => void;
  onPageChange: (value: number) => void;
  onEdit: (item: LeadDynamicField) => void;
  onDelete: (item: LeadDynamicField) => void;
}

const LeadDynamicsTable: React.FC<Props> = ({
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
}) => {
  const pages = useMemo(() => Array.from({ length: totalPages }, (_, idx) => idx + 1), [totalPages]);
  const safeFrom = total === 0 ? 0 : (page - 1) * limit + 1;
  const safeTo = Math.min(page * limit, total);

  return (
    <div className="space-y-3">
      <div className="ui-surface p-3 sm:p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="md:col-span-2 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-faint" />
            <input
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search by field name..."
              className="ui-input pl-9"
            />
          </div>
          <div>
            <select
              value={status}
              onChange={(event) => onStatusChange(event.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')}
              className="ui-input"
            >
              <option value="ALL">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        </div>
      </div>

      <div className="hidden md:block overflow-x-auto">
        <table className="ui-table min-w-[1080px]">
          <thead>
            <tr>
              <th className="ui-th">Field Name</th>
              <th className="ui-th">Input Type</th>
              <th className="ui-th">Required</th>
              <th className="ui-th">Status</th>
              <th className="ui-th">Sort Order</th>
              <th className="ui-th">Created Date</th>
              <th className="ui-th text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 6 }).map((_, index) => (
                <tr key={`skeleton-${index}`} className="animate-pulse">
                  {Array.from({ length: 7 }).map((__, col) => (
                    <td key={`col-${index}-${col}`} className="ui-td">
                      <div className="h-4 w-24 rounded shimmer-bg" />
                    </td>
                  ))}
                </tr>
              ))
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={7} className="ui-td py-16 text-center">
                  <Search className="w-8 h-8 text-gray-300 mx-auto mb-3" />
                  <p className="text-sm font-medium text-gray-700">No lead dynamic fields found</p>
                  <p className="text-xs text-ink-faint mt-1">Try changing search or filter criteria.</p>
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
                  <td className="ui-td text-ink-soft">{sentenceCase(item.inputType)}</td>
                  <td className="ui-td">
                    <span
                      className={`ui-chip border-transparent ${
                        item.isRequired ? 'bg-accent-soft text-emerald-800' : 'bg-gray-100 text-ink-soft'
                      }`}
                    >
                      {item.isRequired ? 'Mandatory' : 'Optional'}
                    </span>
                  </td>
                  <td className="ui-td">
                    <span
                      className={`ui-chip border-transparent ${
                        item.isActive ? 'bg-accent-soft text-emerald-800' : 'bg-gray-100 text-ink-soft'
                      }`}
                    >
                      {item.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="ui-td text-gray-700">{item.sortOrder}</td>
                  <td className="ui-td text-ink-faint">
                    {format(new Date(item.createdAt), 'dd MMM yyyy')}
                  </td>
                  <td className="ui-td text-right">
                    <div className="inline-flex gap-2">
                      <button
                        onClick={() => onEdit(item)}
                        className="ui-icon-btn"
                        title="Edit field"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onDelete(item)}
                        className="ui-icon-btn hover:bg-red-50 hover:text-red-700"
                        title="Delete field"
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
          Array.from({ length: 4 }).map((_, index) => (
            <div key={`mobile-skeleton-${index}`} className="p-4 animate-pulse space-y-3">
              <div className="h-4 w-1/2 rounded shimmer-bg" />
              <div className="h-3 w-1/3 rounded shimmer-bg" />
              <div className="h-9 w-full rounded shimmer-bg" />
            </div>
          ))
        ) : items.length === 0 ? (
          <div className="py-14 text-center px-6">
            <Search className="w-8 h-8 mx-auto text-gray-300" />
            <p className="text-sm font-medium text-gray-700 mt-2">No lead dynamic fields found</p>
          </div>
        ) : (
          items.map((item) => (
            <div key={item.id} className="p-4 space-y-3 hover:bg-accent-faint transition-colors">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-ink">{item.name}</p>
                  <p className="text-xs font-medium text-ink-faint mt-0.5">
                    {sentenceCase(item.inputType)} | Sort: {item.sortOrder}
                  </p>
                </div>
                <span
                  className={`ui-chip border-transparent ${
                    item.isActive ? 'bg-accent-soft text-emerald-800' : 'bg-gray-100 text-ink-soft'
                  }`}
                >
                  {item.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>

              <div className="text-xs font-medium text-ink-faint space-y-1">
                <p>Required: {item.isRequired ? 'Mandatory' : 'Optional'}</p>
                <p>Created: {format(new Date(item.createdAt), 'dd MMM yyyy')}</p>
              </div>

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
          Showing {safeFrom}-{safeTo} of {total} fields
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

export default React.memo(LeadDynamicsTable);
