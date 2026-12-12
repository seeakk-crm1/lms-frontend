import type { LeadFilters } from '../types/lead.types';
import type { ColumnDefinition } from '../types/leadColumns.types';
import { isCallActivityActive } from './leadCallActivityFilter';

/** Lead filters that live in a table column header (filter key = existing store field / API param). */
export const HEADER_FILTERS = [
  { filterKey: 'stage', columnKey: 'lead_stage', label: 'Stage' },
  { filterKey: 'assignedTo', columnKey: 'assigned_to', label: 'Assigned To' },
  { filterKey: 'source', columnKey: 'source', label: 'Source' },
] as const;

export type HeaderFilterKey = (typeof HEADER_FILTERS)[number]['filterKey'];

/** Header filters whose column is hidden; the Filters panel shows these so they stay reachable. */
export const getPanelFallbackFilters = (visibleColumns: ColumnDefinition[]): HeaderFilterKey[] =>
  HEADER_FILTERS.filter(({ columnKey }) => !visibleColumns.some((column) => column.key === columnKey)).map(
    ({ filterKey }) => filterKey,
  );

/** Active filters inside the panel (the created date range counts as one, like its chip). */
export const countActivePanelFilters = (filters: LeadFilters, fallbackFilters: HeaderFilterKey[]): number =>
  [
    ...fallbackFilters.map((key) => filters[key]),
    filters.createdFrom || filters.createdTo,
    filters.officeId,
    filters.status,
    filters.starred && filters.starred !== 'ALL',
    isCallActivityActive(filters.callActivity),
  ].filter(Boolean).length;
