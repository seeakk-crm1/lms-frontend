import { useCallback, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { getLeadPipeline, getLeadPipelineColumn } from '../services/leads.api';
import { useLeadStore } from '../store/leadStore';
import type { LeadListItem, LeadPipelineStage, ListLeadsResponse } from '../types/lead.types';
import { getLeadRequestErrorMessage } from '../utils/leadInlineEdit';
import { leadPipelineQueryKey } from '../utils/leadPipelineCache';
import { toLeadFilterParams } from './useLeads';

const CARDS_PER_PAGE = 20;
/** Server limit for one column request. */
const MAX_CARDS_PER_REQUEST = 50;

/** Cards are one flat list, as in the Leads list response, so the same cache patches work on both. */
export interface LeadPipelineData extends ListLeadsResponse {
  stages: Array<Omit<LeadPipelineStage, 'leads'>>;
  /** Cards requested per column, once "Load more" was used. */
  loaded: Record<string, number>;
}

const uniqueById = (leads: LeadListItem[]) => [...new Map(leads.map((lead) => [lead.id, lead])).values()];

const fetchColumnCards = async (
  params: Record<string, unknown>,
  columnStageId: string,
  count: number,
  signal: AbortSignal,
): Promise<LeadListItem[]> => {
  const pages = await Promise.all(
    Array.from({ length: Math.ceil(count / MAX_CARDS_PER_REQUEST) }, (_, index) =>
      getLeadPipelineColumn({ ...params, columnStageId, page: index + 1, perStage: MAX_CARDS_PER_REQUEST }, signal),
    ),
  );
  return pages.flatMap((page) => page.leads).slice(0, count);
};

export const useLeadPipeline = (enabled: boolean) => {
  const queryClient = useQueryClient();
  const { filters, search } = useLeadStore();
  const [loadingColumns, setLoadingColumns] = useState<ReadonlySet<string>>(new Set());

  const query = useQuery<LeadPipelineData, Error>({
    queryKey: leadPipelineQueryKey(search, filters),
    queryFn: async ({ signal, queryKey }) => {
      const params = toLeadFilterParams(search, filters);
      const board = await getLeadPipeline({ ...params, perStage: CARDS_PER_PAGE }, signal);
      // Columns extended with "Load more" keep their cards when the board refreshes.
      const loaded = queryClient.getQueryData<LeadPipelineData>(queryKey)?.loaded ?? {};
      const columnCards = await Promise.all(
        board.stages.map(({ id, count, leads }) =>
          loaded[id] > CARDS_PER_PAGE && count > CARDS_PER_PAGE
            ? fetchColumnCards(params, id, Math.min(loaded[id], count), signal)
            : leads,
        ),
      );
      return {
        success: true,
        message: board.message,
        stages: board.stages.map(({ leads, ...stage }) => stage),
        leads: uniqueById(columnCards.flat()),
        loaded,
        pagination: { page: 1, limit: board.perStage, total: board.total, totalPages: 1, hasNext: false, hasPrev: false },
      };
    },
    enabled,
    staleTime: 0,
    // Boards no longer on screen are dropped, so realtime events never refresh them.
    gcTime: 0,
    refetchOnWindowFocus: true,
    retry: (failureCount, error: any) => {
      const status = error?.response?.status;
      if (status === 401 || status === 403 || status === 429) return false;
      return failureCount < 2;
    },
  });

  const loadMore = useCallback(
    async (stageId: string) => {
      const queryKey = leadPipelineQueryKey(search, filters);
      const isRefreshing = () => queryClient.isFetching({ queryKey, exact: true }) > 0;
      const loaded = queryClient.getQueryData<LeadPipelineData>(queryKey)?.loaded[stageId] ?? CARDS_PER_PAGE;

      setLoadingColumns((current) => new Set(current).add(stageId));
      try {
        const next = await getLeadPipelineColumn({
          ...toLeadFilterParams(search, filters),
          columnStageId: stageId,
          page: loaded / CARDS_PER_PAGE + 1,
          perStage: CARDS_PER_PAGE,
        });
        const wasRefreshing = isRefreshing();
        queryClient.setQueryData<LeadPipelineData>(queryKey, (current) =>
          current && {
            ...current,
            leads: uniqueById([...current.leads, ...next.leads]),
            loaded: { ...current.loaded, [stageId]: loaded + CARDS_PER_PAGE },
            stages: current.stages.map((stage) =>
              stage.id === stageId ? { ...stage, count: next.pagination.total } : stage,
            ),
          },
        );
        // A refresh already under way does not know about the new cards and would drop them.
        if (wasRefreshing) void queryClient.invalidateQueries({ queryKey, exact: true });
      } catch (error) {
        toast.error(getLeadRequestErrorMessage(error, 'Could not load more leads. Please try again.'), {
          id: 'lead-pipeline-load-more',
        });
      } finally {
        setLoadingColumns((current) => {
          const remaining = new Set(current);
          remaining.delete(stageId);
          return remaining;
        });
      }
    },
    [filters, queryClient, search],
  );

  return { ...query, loadMore, loadingColumns, cardsPerPage: CARDS_PER_PAGE };
};
