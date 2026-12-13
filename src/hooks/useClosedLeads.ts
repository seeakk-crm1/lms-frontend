import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import useClosedLeadsStore from '../store/closedLeadsStore';
import { exportClosedLeads, getClosedLeads, reopenLead, updateClosedLead } from '../services/leads.api';
import type { ClosedLeadListResponse, ReopenLeadPayload, UpdateClosedLeadPayload } from '../types/lead.types';
import { getApiErrorMessage } from '../utils/apiValidation';
import useDashboardStore from '../store/useDashboardStore';
import { MANDATORY_FOLLOWUP_QUERY_KEY } from '../constants/mandatoryFollowup.constants';
import { getLeadRequestErrorMessage } from '../utils/leadInlineEdit';
import { OVERDUE_MANDATORY_QUERY_KEY } from './useOverdueMandatoryFollowUps';

const invalidateRevenueConsumers = (queryClient: QueryClient) => {
  void queryClient.invalidateQueries({ queryKey: ['closed-leads'] });
  void queryClient.invalidateQueries({ queryKey: ['leads'] });
  void queryClient.invalidateQueries({ queryKey: ['lead-approvals'] });
  void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  void queryClient.invalidateQueries({ queryKey: ['dashboard', 'revenue-analytics'] });
  void queryClient.invalidateQueries({ queryKey: ['target-analytics'] });
  void queryClient.invalidateQueries({ queryKey: ['saved-reports'] });
  void queryClient.invalidateQueries({ queryKey: ['report-types'] });

  const dashboardState = useDashboardStore.getState();
  if (dashboardState.kpiData.length > 0 || dashboardState.pipelineData.length > 0) {
    void dashboardState.fetchDashboardData();
  }
};

export const useClosedLeadsQuery = () => {
  const { filters, search, pagination } = useClosedLeadsStore();

  return useQuery<ClosedLeadListResponse, Error>({
    queryKey: ['closed-leads', search, filters, pagination.page, pagination.limit],
    queryFn: () =>
      getClosedLeads({
        page: pagination.page,
        limit: pagination.limit,
        search: search || undefined,
        assignedTo: filters.assignedTo || undefined,
        source: filters.source || undefined,
        officeId: filters.officeId || undefined,
        closureType: filters.closureType || undefined,
        dateFrom: filters.dateFrom || undefined,
        dateTo: filters.dateTo || undefined,
        minRevenue: filters.minRevenue ? Number(filters.minRevenue) : undefined,
        maxRevenue: filters.maxRevenue ? Number(filters.maxRevenue) : undefined,
      }),
    staleTime: 60_000,
    gcTime: 300_000,
    refetchOnWindowFocus: false,
    placeholderData: (previousData) => previousData,
    retry: (failureCount, error: any) => {
      const status = error?.response?.status;
      if (status === 401 || status === 403 || status === 429) return false;
      return failureCount < 2;
    },
  });
};

export const useUpdateRevenueMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateClosedLeadPayload }) => updateClosedLead(id, payload),
    onSuccess: (response, variables) => {
      invalidateRevenueConsumers(queryClient);
      queryClient.invalidateQueries({ queryKey: ['lead', variables.id] });
      toast.success(response?.message || 'Closed lead revenue saved successfully');
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, 'Revenue save failed. Please try again.'));
    },
  });
};

export const useReopenLeadMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ReopenLeadPayload }) => reopenLead(id, payload),
    onSuccess: (_data, { id }) => {
      invalidateRevenueConsumers(queryClient);
      [['lead', id], ['followups'], ['custom-pipelines'], OVERDUE_MANDATORY_QUERY_KEY, MANDATORY_FOLLOWUP_QUERY_KEY].forEach(
        (queryKey) => void queryClient.invalidateQueries({ queryKey }),
      );
      toast.success('Lead reopened successfully');
    },
    onError: (error: any) => {
      toast.error(getLeadRequestErrorMessage(error, 'Failed to reopen lead'), { id: 'lead-save-error' });
      // The row may be out of date (already reopened, or no longer visible to this user).
      if ([404, 409].includes(error?.response?.status)) invalidateRevenueConsumers(queryClient);
    },
  });
};

export const useExportClosedLeads = () =>
  useMutation({
    mutationFn: async (params: Record<string, unknown>) => {
      const response = await exportClosedLeads({ ...params, format: 'csv' });
      const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.setAttribute('download', `seeakk-closed-leads-${stamp}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      return true;
    },
    onSuccess: () => {
      toast.success('Closed leads export downloaded');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to export closed leads');
    },
  });
