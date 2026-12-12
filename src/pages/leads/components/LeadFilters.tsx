import React, { memo, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, Search, X } from 'lucide-react';
import AnchoredMenu, { type AnchoredMenuOption } from '../../../components/common/AnchoredMenu';
import { formatOfficeOptionLabel } from '../../../components/OfficeFilterSelect';
import { getOffices } from '../../../services/users.api';
import type { Office } from '../../../types/admin/office/office.types';
import type { LeadFilters as LeadFiltersState } from '../../../types/lead.types';
import {
  CALL_ACTIVITY_CHIP_LABELS,
  CALL_ACTIVITY_OPTIONS,
  isCallActivityActive,
} from '../../../utils/leadCallActivityFilter';
import { HEADER_FILTERS, type HeaderFilterKey } from '../../../utils/leadFilterPlacement';

interface LeadFiltersProps {
  search: string;
  filters: LeadFiltersState;
  headerFilterOptions: Record<HeaderFilterKey, AnchoredMenuOption[]>;
  /** Header filters whose table column is hidden. */
  fallbackFilters: HeaderFilterKey[];
  isPanelOpen: boolean;
  panelId: string;
  onSearchChange: (value: string) => void;
  onFilterChange: (filters: Partial<LeadFiltersState>) => void;
  onReset: () => void;
  showOfficeFilter?: boolean;
}

const statusOptions: AnchoredMenuOption[] = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'OPEN', label: 'Open' },
  { value: 'CLOSED', label: 'Closed' },
  { value: 'LOB', label: 'LOB' },
  { value: 'ARCHIVED', label: 'Archived' },
];

const starredOptions: AnchoredMenuOption[] = [
  { value: 'ALL', label: 'All Leads' },
  { value: 'STARRED', label: 'Starred Leads' },
  { value: 'DUPLICATES', label: 'Duplicate Leads' },
];

/** Same query key and data as OfficeFilterSelect, so both share one cache entry. */
const useOfficeOptions = (enabled: boolean): AnchoredMenuOption[] => {
  const { data } = useQuery({
    queryKey: ['office-filter-options'],
    queryFn: getOffices,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    enabled,
  });

  return useMemo(
    () =>
      ((data?.offices || []) as Office[])
        .filter((office) => office.id && office.isActive !== false)
        .map((office) => ({ value: office.id, label: formatOfficeOptionLabel(office) })),
    [data],
  );
};

interface PanelSelectProps {
  label: string;
  value: string;
  placeholder: string;
  options: AnchoredMenuOption[];
  title?: string;
  onSelect: (value: string) => void;
  onClear?: () => void;
}

const PanelSelect: React.FC<PanelSelectProps> = ({ label, value, placeholder, options, title, onSelect, onClear }) => {
  const selected = options.find((option) => option.value === value);
  const displayValue = selected?.label || value || placeholder;

  return (
    <div className="min-w-0" title={title}>
      <span className="mb-1 block text-xs font-semibold text-gray-600">{label}</span>
      <AnchoredMenu label={label} options={options} value={value} onSelect={onSelect} onClear={onClear}>
        {(trigger, isOpen) => (
          <button
            {...trigger}
            aria-label={`${label}: ${displayValue}`}
            className={`flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border bg-white px-3 text-left text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 ${
              isOpen ? 'border-emerald-500' : 'border-gray-200 hover:border-gray-300'
            } ${value ? 'text-gray-900' : 'text-gray-500'}`}
          >
            <span className="truncate">{displayValue}</span>
            <ChevronDown className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
          </button>
        )}
      </AnchoredMenu>
    </div>
  );
};

interface FilterChip {
  key: string;
  text: string;
  onRemove: () => void;
}

const dateInputClass =
  'h-9 w-full min-w-0 rounded-lg border border-gray-200 bg-white px-2.5 text-sm font-medium text-gray-900 outline-none transition-colors hover:border-gray-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20';

const LeadFilters: React.FC<LeadFiltersProps> = ({
  search,
  filters,
  headerFilterOptions,
  fallbackFilters,
  isPanelOpen,
  panelId,
  onSearchChange,
  onFilterChange,
  onReset,
  showOfficeFilter = false,
}) => {
  const officeOptions = useOfficeOptions(showOfficeFilter && (isPanelOpen || Boolean(filters.officeId)));

  const labelFor = (options: AnchoredMenuOption[], value: string) =>
    options.find((option) => option.value === value)?.label || value;

  const chips: FilterChip[] = [];
  if (search.trim()) {
    chips.push({ key: 'search', text: `Search: "${search}"`, onRemove: () => onSearchChange('') });
  }
  HEADER_FILTERS.forEach(({ filterKey, label }) => {
    const value = filters[filterKey];
    if (!value) return;
    chips.push({
      key: filterKey,
      text: `${label}: ${labelFor(headerFilterOptions[filterKey], value)}`,
      onRemove: () => onFilterChange({ [filterKey]: undefined }),
    });
  });
  if (filters.officeId) {
    chips.push({
      key: 'officeId',
      text: `Office: ${labelFor(officeOptions, filters.officeId)}`,
      onRemove: () => onFilterChange({ officeId: undefined }),
    });
  }
  if (filters.status) {
    chips.push({
      key: 'status',
      text: `Status: ${labelFor(statusOptions, filters.status)}`,
      onRemove: () => onFilterChange({ status: undefined }),
    });
  }
  if (filters.starred && filters.starred !== 'ALL') {
    chips.push({
      key: 'starred',
      text: `Type: ${filters.starred === 'STARRED' ? 'Starred' : 'Duplicates'}`,
      onRemove: () => onFilterChange({ starred: 'ALL' }),
    });
  }
  if (isCallActivityActive(filters.callActivity)) {
    chips.push({
      key: 'callActivity',
      text: `Calls: ${CALL_ACTIVITY_CHIP_LABELS[filters.callActivity]}`,
      onRemove: () => onFilterChange({ callActivity: 'ALL' }),
    });
  }
  if (filters.createdFrom || filters.createdTo) {
    chips.push({
      key: 'created',
      text: `Created: ${filters.createdFrom || 'Any'} to ${filters.createdTo || 'Any'}`,
      onRemove: () => onFilterChange({ createdFrom: undefined, createdTo: undefined }),
    });
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-gray-200/80 bg-white p-3 shadow-xs">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search leads..."
            className="h-9 w-full rounded-lg border border-gray-200/90 bg-gray-50/70 py-1.5 pl-8 pr-7 text-sm font-medium text-gray-900 outline-none transition-all placeholder:text-gray-400 hover:border-gray-300 focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 [&::-webkit-search-cancel-button]:appearance-none"
            aria-label="Search leads"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer p-0.5 text-gray-400 hover:text-gray-600"
              aria-label="Clear search"
            >
              <X size={12} />
            </button>
          )}
        </div>

        {chips.length > 0 && (
          <div className="flex min-w-0 flex-wrap items-center gap-1.5" role="group" aria-label="Active filters">
            {chips.map((chip) => (
              <span
                key={chip.key}
                className="inline-flex max-w-full items-center gap-1 rounded-md border border-emerald-200/60 bg-emerald-50 py-0.5 pl-2 pr-1 text-xs font-semibold text-emerald-700"
              >
                <span className="truncate">{chip.text}</span>
                <button
                  type="button"
                  onClick={chip.onRemove}
                  className="shrink-0 cursor-pointer rounded p-1 hover:bg-emerald-100 hover:text-emerald-900"
                  aria-label={`Remove filter ${chip.text}`}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={onReset}
              className="cursor-pointer rounded px-1.5 py-1 text-xs font-semibold text-gray-500 underline hover:text-gray-800"
            >
              Clear all
            </button>
          </div>
        )}
      </div>

      {isPanelOpen && (
        <div
          id={panelId}
          role="group"
          aria-label="More lead filters"
          className="grid grid-cols-1 gap-3 border-t border-gray-100 pt-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
        >
          {HEADER_FILTERS.filter(({ filterKey }) => fallbackFilters.includes(filterKey)).map(({ filterKey, label }) => (
            <PanelSelect
              key={filterKey}
              label={label}
              value={filters[filterKey] || ''}
              placeholder="All"
              options={headerFilterOptions[filterKey]}
              onSelect={(value) => onFilterChange({ [filterKey]: value || undefined })}
              onClear={() => onFilterChange({ [filterKey]: undefined })}
            />
          ))}

          <div className="min-w-0">
            <span className="mb-1 block text-xs font-semibold text-gray-600">Created date</span>
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={filters.createdFrom || ''}
                onChange={(event) => onFilterChange({ createdFrom: event.target.value || undefined })}
                className={dateInputClass}
                aria-label="Created from date"
                title="Created from date"
              />
              <span className="text-xs text-gray-400" aria-hidden="true">-</span>
              <input
                type="date"
                value={filters.createdTo || ''}
                onChange={(event) => onFilterChange({ createdTo: event.target.value || undefined })}
                className={dateInputClass}
                aria-label="Created to date"
                title="Created to date"
              />
            </div>
          </div>

          {showOfficeFilter && (
            <PanelSelect
              label="Office Location"
              value={filters.officeId || ''}
              placeholder="All Offices"
              options={officeOptions}
              onSelect={(officeId) => onFilterChange({ officeId: officeId || undefined })}
              onClear={() => onFilterChange({ officeId: undefined })}
            />
          )}

          <PanelSelect
            label="Status"
            value={filters.status || ''}
            placeholder="All Statuses"
            options={statusOptions}
            onSelect={(value) => onFilterChange({ status: (value || undefined) as LeadFiltersState['status'] })}
            onClear={() => onFilterChange({ status: undefined })}
          />

          <PanelSelect
            label="Lead Type"
            value={filters.starred || 'ALL'}
            placeholder="All Leads"
            options={starredOptions}
            onSelect={(value) => onFilterChange({ starred: (value || 'ALL') as LeadFiltersState['starred'] })}
          />

          {/* Server-side, shared with Seeakk Mobile */}
          <PanelSelect
            label="Call Activity"
            title="Leads with or without a recorded outgoing call attempt in Seeakk"
            value={filters.callActivity || 'ALL'}
            placeholder="All leads"
            options={CALL_ACTIVITY_OPTIONS}
            onSelect={(value) =>
              onFilterChange({ callActivity: (value || 'ALL') as LeadFiltersState['callActivity'] })
            }
          />
        </div>
      )}
    </div>
  );
};

export default memo(LeadFilters);
