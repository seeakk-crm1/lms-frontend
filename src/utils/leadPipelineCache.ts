import type { LeadFilters } from '../types/lead.types';

const PIPELINE = 'pipeline';

/** Under ['leads'], so every existing list patch and invalidation also reaches the board. */
export const leadPipelineQueryKey = (search: string, filters: LeadFilters) => ['leads', search, filters, PIPELINE] as const;

export const isLeadPipelineQuery = ({ queryKey }: { queryKey: readonly unknown[] }) =>
  queryKey[0] === 'leads' && queryKey[3] === PIPELINE;
