import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MoreHorizontal, PencilLine, Power, Trash2 } from 'lucide-react';
import type { ExtensionReason } from '../types/followUpExtensionReason.types';

interface ExtensionReasonTableProps {
  rows: ExtensionReason[];
  loading?: boolean;
  canManage: boolean;
  onEdit: (item: ExtensionReason) => void;
  onToggleStatus: (item: ExtensionReason) => void;
  onDelete: (item: ExtensionReason) => void;
}

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

const StatusBadge: React.FC<{ isActive: boolean }> = ({ isActive }) => (
  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${isActive ? 'bg-accent-soft text-emerald-900' : 'bg-gray-100 text-ink-soft'}`}>
    {isActive ? 'Active' : 'Inactive'}
  </span>
);

const RowActions: React.FC<{
  row: ExtensionReason;
  canManage: boolean;
  onEdit: (item: ExtensionReason) => void;
  onToggleStatus: (item: ExtensionReason) => void;
  onDelete: (item: ExtensionReason) => void;
}> = ({ row, canManage, onEdit, onToggleStatus, onDelete }) => {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onMouseDown = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, []);

  const items = useMemo(
    () => [
      { label: 'Edit', icon: PencilLine, onClick: () => onEdit(row), show: canManage, destructive: false },
      { label: row.isActive ? 'Deactivate' : 'Activate', icon: Power, onClick: () => onToggleStatus(row), show: canManage, destructive: row.isActive },
      { label: 'Delete', icon: Trash2, onClick: () => onDelete(row), show: canManage, destructive: true },
    ].filter((item) => item.show),
    [canManage, onEdit, onToggleStatus, onDelete, row],
  );

  if (!items.length) return null;

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="ui-icon-btn h-8 w-8"
        aria-label={`Open actions for ${row.reasonName}`}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="absolute right-0 top-10 z-20 min-w-[180px] max-w-[calc(100vw-3rem)] ui-float p-1.5"
          >
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  setOpen(false);
                  item.onClick();
                }}
                className={`flex w-full items-center gap-2 rounded-control px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                  item.destructive ? 'text-red-700 hover:bg-red-50' : 'text-gray-700 hover:bg-accent-faint'
                }`}
              >
                <item.icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            ))}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
};

const TableSkeleton = () => (
  <div className="space-y-3 p-4">
    {Array.from({ length: 5 }).map((_, index) => (
      <div key={index} className="h-16 animate-pulse rounded-surface bg-gray-100" />
    ))}
  </div>
);

const ExtensionReasonTable: React.FC<ExtensionReasonTableProps> = ({ rows, loading, canManage, onEdit, onToggleStatus, onDelete }) => {
  if (loading) {
    return <TableSkeleton />;
  }

  if (!rows.length) {
    return (
      <div className="flex min-h-[280px] flex-col items-center justify-center rounded-surface border border-dashed border-line bg-canvas px-6 text-center">
        <div className="text-base font-semibold text-ink">No extension reasons found</div>
        <p className="mt-2 max-w-md text-sm text-ink-faint">
          Add follow-up snooze/remind-later reasons to standardize why follow-up activities are rescheduled.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="hidden overflow-x-auto lg:block">
        <table className="ui-table">
          <thead>
            <tr>
              <th className="ui-th">Reason Name</th>
              <th className="ui-th">Description</th>
              <th className="ui-th">Sort Order</th>
              <th className="ui-th">Status</th>
              <th className="ui-th">Created Date</th>
              <th className="ui-th">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <motion.tr key={row.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="group">
                <td className="ui-td">
                  <div className="font-semibold text-ink">{row.reasonName}</div>
                </td>
                <td className="ui-td">
                  {row.description || '—'}
                </td>
                <td className="ui-td">
                  {row.sortOrder}
                </td>
                <td className="ui-td">
                  <StatusBadge isActive={row.isActive} />
                </td>
                <td className="ui-td">
                  {formatDate(row.createdAt)}
                </td>
                <td className="ui-td">
                  <RowActions row={row} canManage={canManage} onEdit={onEdit} onToggleStatus={onToggleStatus} onDelete={onDelete} />
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-4 lg:hidden">
        {rows.map((row) => (
          <motion.div key={row.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="ui-surface p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="text-base font-semibold text-ink">{row.reasonName}</div>
                <div className="mt-1 text-sm text-ink-faint">{row.description || '—'}</div>
                <div className="mt-3 flex gap-2">
                  <StatusBadge isActive={row.isActive} />
                  <span className="rounded-full bg-gray-100 px-3 py-1 text-xs text-ink-soft">Sort: {row.sortOrder}</span>
                </div>
              </div>
              <div className="self-end sm:self-start">
                <RowActions row={row} canManage={canManage} onEdit={onEdit} onToggleStatus={onToggleStatus} onDelete={onDelete} />
              </div>
            </div>
            <div className="mt-4 grid gap-3 text-sm text-ink-faint sm:grid-cols-2">
              <div>
                <div className="text-xs text-ink-faint">Created Date</div>
                <div className="mt-1 text-gray-700">{formatDate(row.createdAt)}</div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default memo(ExtensionReasonTable);
