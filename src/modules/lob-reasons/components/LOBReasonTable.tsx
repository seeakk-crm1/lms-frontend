import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MoreHorizontal, PencilLine, Power, Trash2 } from 'lucide-react';
import StatusBadge from './StatusBadge';
import type { LOBReason } from '../types/lobReason.types';

interface LOBReasonTableProps {
  rows: LOBReason[];
  loading?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canManage?: boolean;
  onEdit: (item: LOBReason) => void;
  onToggleStatus: (item: LOBReason) => void;
  onDelete?: (item: LOBReason) => void;
}

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

const resolveActorLabel = (user?: LOBReason['createdBy']) => user?.displayName || user?.name || user?.username || user?.email || 'System';

const RowActions: React.FC<{
  row: LOBReason;
  canEdit: boolean;
  canDelete: boolean;
  onEdit: (item: LOBReason) => void;
  onToggleStatus: (item: LOBReason) => void;
  onDelete?: (item: LOBReason) => void;
}> = ({ row, canEdit, canDelete, onEdit, onToggleStatus, onDelete }) => {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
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

  const handleToggleOpen = () => {
    if (!open && wrapperRef.current) {
      const rect = wrapperRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpward(spaceBelow < 170);
    }
    setOpen((prev) => !prev);
  };

  const items = useMemo(
    () => [
      { label: 'Edit', icon: PencilLine, onClick: () => onEdit(row), show: canEdit, destructive: false },
      { label: row.status === 'ACTIVE' ? 'Deactivate' : 'Activate', icon: Power, onClick: () => onToggleStatus(row), show: canEdit, destructive: row.status === 'ACTIVE' },
      { label: 'Delete', icon: Trash2, onClick: () => onDelete?.(row), show: canDelete && Boolean(onDelete), destructive: true },
    ].filter((item) => item.show),
    [canEdit, canDelete, onEdit, onToggleStatus, onDelete, row],
  );

  if (!items.length) return null;

  return (
    <div ref={wrapperRef} className="relative inline-flex items-center justify-center">
      <button
        type="button"
        onClick={handleToggleOpen}
        className="ui-icon-btn"
        aria-expanded={open}
        aria-label={`Open actions for ${row.name}`}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: openUpward ? -4 : 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: openUpward ? -4 : 4 }}
            transition={{ duration: 0.15 }}
            className={`absolute right-0 z-40 min-w-[180px] max-w-[calc(100vw-3rem)] overflow-hidden rounded-surface border border-line bg-white p-2 ${
              openUpward ? 'bottom-full mb-2' : 'top-full mt-2'
            }`}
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

const LOBReasonTable: React.FC<LOBReasonTableProps> = ({
  rows,
  loading,
  canEdit = true,
  canDelete = false,
  canManage = true,
  onEdit,
  onToggleStatus,
  onDelete,
}) => {
  const effectiveCanEdit = canEdit || canManage;
  const effectiveCanDelete = canDelete || canManage;

  if (loading) {
    return <TableSkeleton />;
  }

  if (!rows.length) {
    return (
      <div className="flex min-h-[280px] flex-col items-center justify-center rounded-surface border border-dashed border-line bg-canvas px-6 text-center">
        <div className="text-xl font-semibold text-ink">No LOB reasons found</div>
        <p className="mt-2 max-w-md text-sm font-medium text-ink-faint">
          Add a reason to standardize why opportunities move out of the active pipeline.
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
              <th className="ui-th">Status</th>
              <th className="ui-th">Created Date</th>
              <th className="ui-th">Created By</th>
              <th className="ui-th text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <motion.tr key={row.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
                <td className="ui-td rounded-l-3xl border-y border-l border-line bg-white transition-colors group-hover:bg-accent-faint">
                  <div className="font-semibold text-ink">{row.name}</div>
                </td>
                <td className="ui-td border-y border-line bg-white transition-colors group-hover:bg-accent-faint">
                  <StatusBadge status={row.status} />
                </td>
                <td className="ui-td border-y border-line bg-white text-ink-soft transition-colors group-hover:bg-accent-faint">
                  {formatDate(row.createdAt)}
                </td>
                <td className="ui-td border-y border-line bg-white text-ink-faint transition-colors group-hover:bg-accent-faint">
                  {resolveActorLabel(row.createdBy)}
                </td>
                <td className="ui-td rounded-r-3xl border-y border-r border-line bg-white text-center transition-colors group-hover:bg-accent-faint">
                  <RowActions
                    row={row}
                    canEdit={effectiveCanEdit}
                    canDelete={effectiveCanDelete}
                    onEdit={onEdit}
                    onToggleStatus={onToggleStatus}
                    onDelete={onDelete}
                  />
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
                <div className="text-lg font-semibold text-ink">{row.name}</div>
                <div className="mt-3">
                  <StatusBadge status={row.status} />
                </div>
              </div>
              <div className="self-end sm:self-start">
                <RowActions
                  row={row}
                  canEdit={effectiveCanEdit}
                  canDelete={effectiveCanDelete}
                  onEdit={onEdit}
                  onToggleStatus={onToggleStatus}
                  onDelete={onDelete}
                />
              </div>
            </div>
            <div className="mt-4 grid gap-3 text-sm font-medium text-ink-faint sm:grid-cols-2">
              <div>
                <div className="text-xs font-medium text-ink-faint">Created Date</div>
                <div className="mt-1 text-gray-700">{formatDate(row.createdAt)}</div>
              </div>
              <div>
                <div className="text-xs font-medium text-ink-faint">Created By</div>
                <div className="mt-1 text-gray-700">{resolveActorLabel(row.createdBy)}</div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default memo(LOBReasonTable);
