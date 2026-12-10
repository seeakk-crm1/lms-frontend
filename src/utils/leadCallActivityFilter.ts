import type { LeadCallActivityFilter } from '../types/lead.types';

/**
 * Call Activity filter — same API contract as Seeakk Mobile
 * (`seeakk-mobile/src/features/leads/utils/call-activity-filter.ts`):
 * query param `callActivity=NEVER_ATTEMPTED|ATTEMPTED`, omitted for "All leads".
 * Filtering is done by the backend before pagination; the web never filters rows locally.
 */
export const CALL_ACTIVITY_OPTIONS: { value: LeadCallActivityFilter; label: string }[] = [
  { value: 'ALL', label: 'All leads' },
  { value: 'NEVER_ATTEMPTED', label: 'Never attempted a call' },
  { value: 'ATTEMPTED', label: 'Attempted at least once' },
];

export const CALL_ACTIVITY_CHIP_LABELS: Record<Exclude<LeadCallActivityFilter, 'ALL'>, string> = {
  NEVER_ATTEMPTED: 'Never attempted a call',
  ATTEMPTED: 'Attempted at least once',
};

export const isCallActivityActive = (
  value?: LeadCallActivityFilter | null,
): value is Exclude<LeadCallActivityFilter, 'ALL'> => value === 'NEVER_ATTEMPTED' || value === 'ATTEMPTED';

/** Maps the UI value to the API param (undefined for "All leads"). */
export const toCallActivityParam = (
  value?: LeadCallActivityFilter | null,
): Exclude<LeadCallActivityFilter, 'ALL'> | undefined => (isCallActivityActive(value) ? value : undefined);
