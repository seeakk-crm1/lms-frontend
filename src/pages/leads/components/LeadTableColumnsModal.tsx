import React, { useState, useEffect, useMemo } from 'react';
import { AnimatePresence } from 'framer-motion';
import { X, Search, SlidersHorizontal, RotateCcw, Check, Sparkles, Lock } from 'lucide-react';
import { ColumnDefinition, DEFAULT_VISIBLE_COLUMN_KEYS } from '../../../types/leadColumns.types';
import DialogFrame from '../../../components/common/DialogFrame';

interface LeadTableColumnsModalProps {
  isOpen: boolean;
  onClose: () => void;
  allColumns: ColumnDefinition[];
  selectedKeys: Set<string>;
  onSave: (keys: string[]) => void;
  onReset: () => void;
}

export const LeadTableColumnsModal: React.FC<LeadTableColumnsModalProps> = ({
  isOpen,
  onClose,
  allColumns,
  selectedKeys,
  onSave,
  onReset,
}) => {
  const [draftKeys, setDraftKeys] = useState<Set<string>>(new Set(selectedKeys));
  const [searchTerm, setSearchTerm] = useState('');

  // Re-sync draft state when modal opens or selectedKeys change
  useEffect(() => {
    if (isOpen) {
      setDraftKeys(new Set(selectedKeys));
      setSearchTerm('');
    }
  }, [isOpen, selectedKeys]);

  const filteredColumns = useMemo(() => {
    if (!searchTerm.trim()) return allColumns;
    const q = searchTerm.toLowerCase();
    return allColumns.filter((col) => col.label.toLowerCase().includes(q));
  }, [allColumns, searchTerm]);

  const standardCols = useMemo(
    () => filteredColumns.filter((col) => col.category === 'STANDARD'),
    [filteredColumns],
  );

  const customCols = useMemo(
    () => filteredColumns.filter((col) => col.category === 'CUSTOM'),
    [filteredColumns],
  );

  const handleToggle = (key: string, isRequired?: boolean) => {
    if (isRequired) return; // Cannot toggle required column
    setDraftKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const handleApply = () => {
    onSave(Array.from(draftKeys));
    onClose();
  };

  const handleResetClick = () => {
    onReset();
    setDraftKeys(new Set(DEFAULT_VISIBLE_COLUMN_KEYS));
  };

  if (!isOpen) return null;

  const modalNode = (
    <AnimatePresence>
      <DialogFrame
        labelledBy="lead-table-columns-modal-title"
        onDismiss={onClose}
        isolatePointer
        className="flex max-w-xl flex-col overflow-hidden sm:max-h-[85vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-6 py-4 bg-white sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <div className="ui-kpi-icon">
              <SlidersHorizontal className="h-5 w-5" />
            </div>
            <div>
              <h3 id="lead-table-columns-modal-title" className="text-base font-semibold text-ink">Lead Table Columns</h3>
              <p className="text-xs text-ink-faint">
                Choose which fields appear in the All Leads table.
              </p>
            </div>
          </div>
          <button aria-label="Close"
            type="button"
            onClick={onClose}
            className="ui-icon-btn h-8 w-8"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Controls Bar */}
        <div className="p-6 pb-0 space-y-3">
          {/* Search Input */}
          <div className="relative w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-faint" />
            <input
              type="text"
              placeholder="Search columns..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="ui-input pl-10 pr-4"
            />
          </div>

          {/* Tip Banner */}
          <div className="flex items-center gap-2 rounded-surface border border-accent/30 bg-accent-faint px-3.5 py-2 text-xs font-semibold text-emerald-800">
            <Sparkles className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
            <span>Tip: Hide unused columns for better table readability.</span>
          </div>
        </div>

        {/* Scrollable Columns Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* STANDARD FIELDS */}
          <div>
            <div className="flex items-center justify-between border-b border-line pb-2 mb-3">
              <h4 className="text-xs text-ink-faint">
                Standard Fields ({standardCols.length})
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {standardCols.map((col) => {
                const isChecked = col.isRequired || draftKeys.has(col.key);
                return (
                  <label
                    key={col.key}
                    className={`flex items-center justify-between gap-3 p-3 rounded-surface border transition-colors cursor-pointer select-none ${
                      isChecked
                        ? 'border-accent/30 bg-accent-faint text-ink '
                        : 'border-line bg-white text-ink-soft hover:border-gray-300'
                    } ${col.isRequired ? 'opacity-90 cursor-not-allowed' : ''}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        disabled={col.isRequired}
                        onChange={() => handleToggle(col.key, col.isRequired)}
                        className="h-4 w-4 rounded border-gray-300 text-emerald-700 focus:ring-emerald-500 cursor-pointer disabled:cursor-not-allowed"
                      />
                      <span className="text-xs font-medium truncate">{col.label}</span>
                    </div>

                    {col.isRequired ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-ink-soft shrink-0">
                        <Lock className="h-2.5 w-2.5" /> Required
                      </span>
                    ) : (
                      col.isSortable && (
                        <span className="text-xs text-ink-soft shrink-0">Sortable</span>
                      )
                    )}
                  </label>
                );
              })}
            </div>
          </div>

          {/* CUSTOM FIELDS */}
          <div>
            <div className="flex items-center justify-between border-b border-line pb-2 mb-3">
              <h4 className="text-xs text-ink-faint">
                Custom Fields ({customCols.length})
              </h4>
            </div>

            {customCols.length === 0 ? (
              <div className="rounded-surface border border-dashed border-line bg-canvas p-5 text-center">
                <p className="text-xs text-ink-faint">
                  {searchTerm ? 'No custom fields match your search' : 'No custom lead fields configured'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {customCols.map((col) => {
                  const isChecked = draftKeys.has(col.key);
                  return (
                    <label
                      key={col.key}
                      className={`flex items-center justify-between gap-3 p-3 rounded-surface border transition-colors cursor-pointer select-none ${
                        isChecked
                          ? 'border-accent/30 bg-accent-faint text-ink '
                          : 'border-line bg-white text-ink-soft hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggle(col.key)}
                          className="h-4 w-4 rounded border-gray-300 text-emerald-700 focus:ring-emerald-500 cursor-pointer"
                        />
                        <span className="text-xs font-medium truncate">{col.label}</span>
                      </div>
                      {col.inputType && (
                        <span className="inline-flex rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-ink-soft border border-line shrink-0">
                          {col.inputType}
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-4 sm:px-6 bg-white">
          <button
            type="button"
            onClick={handleResetClick}
            className="ui-btn ui-btn-secondary"
          >
            <RotateCcw className="h-3.5 w-3.5 text-ink-faint" />
            Reset to Default
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="ui-btn ui-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="ui-btn ui-btn-primary"
            >
              <Check className="h-4 w-4" />
              Apply Columns
            </button>
          </div>
        </div>
      </DialogFrame>
    </AnimatePresence>
  );

  return modalNode;
};

export default LeadTableColumnsModal;
