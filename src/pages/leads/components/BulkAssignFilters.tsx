import React, { memo, useState } from 'react';
import { CalendarRange, RotateCcw, SlidersHorizontal, ChevronDown, ChevronUp } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import SearchableSelect from '../../../components/SearchableSelect';
import type { BulkAssignFilters as BulkAssignFiltersState, LeadMetaOptions } from '../../../types/lead.types';

interface BulkAssignFiltersProps {
  filters: BulkAssignFiltersState;
  meta?: LeadMetaOptions;
  isApplying?: boolean;
  onFilterChange: (filters: Partial<BulkAssignFiltersState>) => void;
  onApply: () => void;
  onReset: () => void;
}

const inputClassName = 'ui-input';

const BulkAssignFilters: React.FC<BulkAssignFiltersProps> = ({
  filters,
  meta,
  isApplying = false,
  onFilterChange,
  onApply,
  onReset,
}) => {
  const [showDates, setShowDates] = useState(false);

  // Check if any date filters are currently active to auto-expand or show indicator
  const hasActiveDates = Boolean(
    filters.followupDateFrom ||
      filters.followupDateTo ||
      filters.createdDateFrom ||
      filters.createdDateTo
  );

  return (
    <div className="ui-surface p-5">
      <div className="mb-5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-emerald-700" />
          <h3 className="text-sm font-semibold text-ink">Filter Leads</h3>
        </div>
        {hasActiveDates && (
          <span className="inline-flex items-center rounded-full bg-accent-faint px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
            Date filters active
          </span>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <SearchableSelect
          name="stageId"
          value={filters.stageId || ''}
          options={(meta?.stages || []).map((item) => ({ value: item.id, label: item.label }))}
          placeholder="Stage"
          allowClear
          clearLabel="All stages"
          onChange={(event) => onFilterChange({ stageId: event.target.value || undefined })}
        />

        <SearchableSelect
          name="assignedTo"
          value={filters.assignedTo || ''}
          options={(meta?.users || []).map((item) => ({ value: item.id, label: item.label }))}
          placeholder="Assigned User"
          allowClear
          clearLabel="All owners / Unassigned"
          onChange={(event) => onFilterChange({ assignedTo: event.target.value || undefined })}
        />

        <SearchableSelect
          name="sourceId"
          value={filters.sourceId || ''}
          options={(meta?.sources || []).map((item) => ({ value: item.id, label: item.label }))}
          placeholder="Source"
          allowClear
          clearLabel="All sources"
          onChange={(event) => onFilterChange({ sourceId: event.target.value || undefined })}
        />

        <SearchableSelect
          name="lifecycleId"
          value={filters.lifecycleId || ''}
          options={(meta?.lifeCycles || []).map((item) => ({ value: item.id, label: item.label }))}
          placeholder="Lifecycle"
          allowClear
          clearLabel="All life cycles"
          onChange={(event) => onFilterChange({ lifecycleId: event.target.value || undefined })}
        />
      </div>

      <AnimatePresence>
        {showDates && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-4 pt-4 border-t border-line">
              <div className="space-y-1">
                <label className="ui-label pl-1">Follow-up From</label>
                <div className="relative">
                  <CalendarRange className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                  <input
                    type="date"
                    value={filters.followupDateFrom || ''}
                    onChange={(event) => onFilterChange({ followupDateFrom: event.target.value || undefined })}
                    className={inputClassName}
                    aria-label="Follow-up from date"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="ui-label pl-1">Follow-up To</label>
                <div className="relative">
                  <CalendarRange className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                  <input
                    type="date"
                    value={filters.followupDateTo || ''}
                    onChange={(event) => onFilterChange({ followupDateTo: event.target.value || undefined })}
                    className={inputClassName}
                    aria-label="Follow-up to date"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="ui-label pl-1">Created From</label>
                <div className="relative">
                  <CalendarRange className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                  <input
                    type="date"
                    value={filters.createdDateFrom || ''}
                    onChange={(event) => onFilterChange({ createdDateFrom: event.target.value || undefined })}
                    className={inputClassName}
                    aria-label="Created from date"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="ui-label pl-1">Created To</label>
                <div className="relative">
                  <CalendarRange className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                  <input
                    type="date"
                    value={filters.createdDateTo || ''}
                    onChange={(event) => onFilterChange({ createdDateTo: event.target.value || undefined })}
                    className={inputClassName}
                    aria-label="Created to date"
                  />
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="max-w-2xl text-xs font-semibold leading-5 text-ink-faint">
          Use these filters to preview the exact active leads that will be reassigned without changing the assignment layout.
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowDates(!showDates)}
            className={`inline-flex items-center gap-2 rounded-surface border px-4 py-2.5 text-xs font-semibold transition-colors ${
              showDates
                ? 'bg-gray-100 text-ink border-line'
                : 'bg-white text-ink-faint border-line hover:bg-accent-faint'
            }`}
          >
            <CalendarRange className="h-3.5 w-3.5" />
            <span>Date Ranges</span>
            {showDates ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>

          <button
            type="button"
            onClick={onReset}
            className="ui-btn ui-btn-secondary"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>

          <button
            type="button"
            onClick={onApply}
            disabled={isApplying}
            className="ui-btn ui-btn-primary"
          >
            {isApplying ? 'Applying…' : 'Apply'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default memo(BulkAssignFilters);
