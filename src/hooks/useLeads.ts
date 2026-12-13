import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { useLeadStore } from '../store/leadStore';
import useAuthStore from '../store/useAuthStore';
import {
  changeLeadStage,
  createLead,
  deleteLead,
  extendLeadSla,
  exportLeads,
  exportLeadsXlsx,
  getActiveLeadDynamicFields,
  getLeadById,
  getLeadRemarks,
  getLeadMeta,
  getLeads,
  permanentlyDeleteLead,
  bulkDeleteLeads,
  toggleLeadStar,
  updateLead,
  bulkUpdateLeads,
  assignLead,
} from '../services/leads.api';
import type {
  LeadCreatePayload,
  LeadFilters,
  LeadMutationResponse,
  LeadUpdatePayload,
  ListLeadsResponse,
} from '../types/lead.types';
import { toCallActivityParam } from '../utils/leadCallActivityFilter';

type LeadMutationInput = {
  id?: string;
  payload: LeadCreatePayload | LeadUpdatePayload;
};

const patchLeadInListResponse = (
  previous: ListLeadsResponse | undefined,
  nextLead: LeadMutationResponse['data'],
): ListLeadsResponse | undefined => {
  if (!previous) return previous;

  const leadExists = previous.leads.some((lead) => lead.id === nextLead.id);
  if (!leadExists) return previous;

  return {
    ...previous,
    leads: previous.leads.map((lead) => (lead.id === nextLead.id ? nextLead : lead)),
  };
};

const insertLeadIntoListResponse = (
  previous: ListLeadsResponse | undefined,
  nextLead: LeadMutationResponse['data'],
): ListLeadsResponse | undefined => {
  if (!previous) return previous;
  if (previous.leads.some((lead) => lead.id === nextLead.id)) {
    return patchLeadInListResponse(previous, nextLead);
  }

  const nextLeads = [nextLead, ...previous.leads];
  const trimmedLeads = nextLeads.slice(0, previous.pagination.limit);

  return {
    ...previous,
    leads: trimmedLeads,
    pagination: {
      ...previous.pagination,
      total: previous.pagination.total + 1,
      totalPages: Math.max(1, Math.ceil((previous.pagination.total + 1) / previous.pagination.limit)),
      hasNext: previous.pagination.total + 1 > previous.pagination.limit ? true : previous.pagination.hasNext,
    },
  };
};

const queryLooksUnfiltered = (queryKey: readonly unknown[]) => {
  const [, search, filters, page] = queryKey;

  if (search) return false;
  if (page !== 1) return false;
  if (!filters || typeof filters !== 'object' || Array.isArray(filters)) return true;

  return Object.values(filters).every((value) => value === undefined || value === '' || value === 'ALL');
};

const removeLeadFromListResponse = (
  previous: ListLeadsResponse | undefined,
  leadId: string,
): ListLeadsResponse | undefined => {
  if (!previous) return previous;

  const nextLeads = previous.leads.filter((lead) => lead.id !== leadId);
  if (nextLeads.length === previous.leads.length) return previous;

  return {
    ...previous,
    leads: nextLeads,
    pagination: {
      ...previous.pagination,
      total: Math.max(0, previous.pagination.total - 1),
    },
  };
};

/** Takes a lead the user can no longer see out of every loaded list. */
export const removeLeadFromLists = (queryClient: QueryClient, leadId: string) => {
  queryClient.setQueriesData<ListLeadsResponse>({ queryKey: ['leads'] }, (previous) =>
    removeLeadFromListResponse(previous, leadId),
  );
  queryClient.removeQueries({ queryKey: ['lead', leadId] });
  void queryClient.invalidateQueries({ queryKey: ['leads'] });
};

const patchLeadStarInListResponse = (
  previous: ListLeadsResponse | undefined,
  leadId: string,
  isStarred: boolean,
  starredOnly: boolean,
): ListLeadsResponse | undefined => {
  if (!previous) return previous;
  if (starredOnly && !isStarred) {
    return removeLeadFromListResponse(previous, leadId);
  }

  return {
    ...previous,
    leads: previous.leads.map((lead) => (lead.id === leadId ? { ...lead, isStarred } : lead)),
  };
};

/** Search and filters as API parameters, the same for the list and the pipeline. */
export const toLeadFilterParams = (search: string, filters: LeadFilters) => ({
  search: search || undefined,
  stage: filters.stage || undefined,
  assignedTo: filters.assignedTo || undefined,
  source: filters.source || undefined,
  officeId: filters.officeId || undefined,
  status: filters.status || undefined,
  starred: filters.starred && filters.starred !== 'ALL' ? filters.starred : undefined,
  callActivity: toCallActivityParam(filters.callActivity),
  createdFrom: filters.createdFrom || undefined,
  createdTo: filters.createdTo || undefined,
});

export const useLeadsQuery = () => {
  const { filters, search, pagination } = useLeadStore();

  return useQuery<ListLeadsResponse, Error>({
    queryKey: ['leads', search, filters, pagination.page, pagination.limit],
    queryFn: ({ signal }) =>
      getLeads({
        page: pagination.page,
        limit: pagination.limit,
        ...toLeadFilterParams(search, filters),
      }, signal),
    staleTime: 0,
    gcTime: 300_000,
    refetchOnWindowFocus: true,
    placeholderData: (previousData) => previousData,
    retry: (failureCount, error: any) => {
      const status = error?.response?.status;
      if (status === 401 || status === 403 || status === 429) return false;
      return failureCount < 2;
    },
  });
};

export const useToggleLeadStarMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, starred }: { id: string; starred: boolean }) => toggleLeadStar(id, starred),
    onMutate: async ({ id, starred }) => {
      await queryClient.cancelQueries({ queryKey: ['leads'] });
      queryClient
        .getQueriesData<ListLeadsResponse>({ queryKey: ['leads'] })
        .forEach(([queryKey]) => {
          const filters = Array.isArray(queryKey) ? queryKey[2] : null;
          const starredOnly =
            Boolean(filters && typeof filters === 'object' && !Array.isArray(filters) && (filters as any).starred === 'STARRED');
          queryClient.setQueryData<ListLeadsResponse>(queryKey, (previous) =>
            patchLeadStarInListResponse(previous, id, starred, starredOnly),
          );
        });
      queryClient.setQueryData<LeadMutationResponse['data']>(['lead', id], (previous) =>
        previous ? { ...previous, isStarred: starred } : previous,
      );
    },
    onSuccess: (response, variables) => {
      const isStarred = Boolean(response?.data?.isStarred ?? variables.starred);
      queryClient
        .getQueriesData<ListLeadsResponse>({ queryKey: ['leads'] })
        .forEach(([queryKey]) => {
          const filters = Array.isArray(queryKey) ? queryKey[2] : null;
          const starredOnly =
            Boolean(filters && typeof filters === 'object' && !Array.isArray(filters) && (filters as any).starred === 'STARRED');
          queryClient.setQueryData<ListLeadsResponse>(queryKey, (previous) =>
            patchLeadStarInListResponse(previous, variables.id, isStarred, starredOnly),
          );
        });
      queryClient.setQueryData<LeadMutationResponse['data']>(['lead', variables.id], (previous) =>
        previous ? { ...previous, isStarred } : previous,
      );
    },
    onError: (error: any) => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      toast.error(error?.response?.data?.message || 'Failed to update lead star');
    },
  });
};

export const useLeadDetailQuery = (leadId?: string, enabled = true) =>
  useQuery<LeadMutationResponse['data'], Error>({
    queryKey: ['lead', leadId],
    queryFn: async () => {
      const response = await getLeadById(leadId as string);
      return response.data;
    },
    enabled: Boolean(leadId && enabled),
    staleTime: 0,
    gcTime: 300_000,
    refetchOnWindowFocus: true,
    retry: (failureCount, error: any) => {
      const status = error?.response?.status;
      if (status === 401 || status === 403 || status === 404) return false;
      return failureCount < 2;
    },
  });

export const useLeadRemarksQuery = (leadId?: string, enabled = true) =>
  useQuery<{ data: Array<{ id: string, text: string, createdAt: string, createdBy: { name: string, profilePicture: string | null } }> }, Error>({
    queryKey: ['lead-remarks', leadId],
    queryFn: async () => {
      const response = await getLeadRemarks(leadId as string);
      return response;
    },
    enabled: Boolean(leadId && enabled),
    staleTime: 0,
    gcTime: 300_000,
    refetchOnWindowFocus: false,
    retry: (failureCount, error: any) => {
      const status = error?.response?.status;
      if (status === 401 || status === 403 || status === 404) return false;
      return failureCount < 2;
    },
  });

export const useLeadMetaQuery = (enabled = true) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  return useQuery({
    queryKey: ['lead-meta'],
    queryFn: getLeadMeta,
    enabled: enabled && isAuthenticated,
    staleTime: 5 * 60_000,
    gcTime: 10 * 60_000,
    refetchOnWindowFocus: false,
    retry: (failureCount, error: any) => {
      const status = error?.response?.status;
      if (status === 401 || status === 403) return false;
      return failureCount < 2;
    },
  });
};

export const useDynamicFieldsQuery = (enabled = true) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  return useQuery({
    queryKey: ['lead-dynamics', 'active'],
    queryFn: getActiveLeadDynamicFields,
    enabled: enabled && isAuthenticated,
    staleTime: 5 * 60_000,
    gcTime: 10 * 60_000,
    refetchOnWindowFocus: false,
    retry: (failureCount, error: any) => {
      const status = error?.response?.status;
      if (status === 401 || status === 403) return false;
      return failureCount < 2;
    },
  });
};

let notifyTimeout: any = null;
const notifyLeadMutated = () => {
  if (typeof window !== 'undefined') {
    if (notifyTimeout) clearTimeout(notifyTimeout);
    notifyTimeout = setTimeout(() => {
      window.dispatchEvent(new CustomEvent('seeakk:leads-updated'));
    }, 300);
  }
};

export const useCreateLeadMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ payload }: LeadMutationInput) => createLead(payload as LeadCreatePayload),
    onSuccess: (response) => {
      queryClient
        .getQueriesData<ListLeadsResponse>({ queryKey: ['leads'] })
        .forEach(([queryKey]) => {
          if (!Array.isArray(queryKey) || !queryLooksUnfiltered(queryKey)) return;
          queryClient.setQueryData<ListLeadsResponse>(queryKey, (previous) =>
            insertLeadIntoListResponse(previous, response.data),
          );
        });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['followups'] });
      queryClient.invalidateQueries({ queryKey: ['custom-pipelines'] });
      notifyLeadMutated();
      toast.success('Lead created successfully');
    },
    onError: (error: any) => {
      const status = error?.response?.status;
      const message = error?.response?.data?.message;
      if (status === 422) return;
      if (status === 409) {
        toast.error(message || 'A lead with the same contact details already exists.', { id: 'lead-save-error' });
        return;
      }
      toast.error(message && message !== 'Internal Server Error' ? message : 'Failed to create lead', {
        id: 'lead-save-error',
      });
    },
  });
};

/** `callerShowsErrors`: the caller reports failures itself, so the hook stays silent on errors. */
type LeadMutationOptions = { callerShowsErrors?: boolean };

export const useUpdateLeadMutation = ({ callerShowsErrors = false }: LeadMutationOptions = {}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, payload }: LeadMutationInput) => updateLead(id as string, payload as LeadUpdatePayload),
    onSuccess: (response, variables) => {
      const nextLead = response?.approvalRequired ? response?.data?.lead : response?.data;
      if (nextLead?.id) {
        queryClient.setQueriesData<ListLeadsResponse>({ queryKey: ['leads'] }, (previous) =>
          patchLeadInListResponse(previous, nextLead),
        );
        queryClient.setQueryData(['lead', variables.id], nextLead);
      }
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['lead', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['lead-approvals'] });
      queryClient.invalidateQueries({ queryKey: ['followups'] });
      queryClient.invalidateQueries({ queryKey: ['lead-remarks', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['custom-pipelines'] });
      notifyLeadMutated();
      if (response?.approvalRequired) {
        toast.success(response.message || 'Approval request created successfully. Other fields updated.');
        return;
      }
      toast.success('Lead updated successfully');
    },
    onError: (error: any) => {
      if (callerShowsErrors) return;
      const status = error?.response?.status;
      const message = error?.response?.data?.message;
      if (status === 422) return;
      if (status === 409) {
        toast.error(message || 'Request could not be completed due to a conflicting lead update.', {
          id: 'lead-save-error',
        });
        return;
      }
      toast.error(message && message !== 'Internal Server Error' ? message : 'Failed to update lead', {
        id: 'lead-save-error',
      });
    },
  });
};

export const useAssignLeadMutation = ({ callerShowsErrors = false }: LeadMutationOptions = {}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, assignedToId }: { id: string; assignedToId: string | null }) =>
      assignLead(id, { assignedToId }, { suppressErrorToast: callerShowsErrors }),
    onSuccess: (response, variables) => {
      const nextLead = response?.data;
      queryClient
        .getQueriesData<ListLeadsResponse>({ queryKey: ['leads'] })
        .forEach(([queryKey]) => {
          queryClient.setQueryData<ListLeadsResponse>(queryKey, (previous) => {
            if (!previous) return previous;
            return {
              ...previous,
              leads: previous.leads.map((lead) =>
                lead.id === variables.id
                  ? { ...lead, ...(nextLead?.id ? nextLead : {}), assignedToId: variables.assignedToId }
                  : lead,
              ),
            };
          });
        });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['lead', variables.id] });
      notifyLeadMutated();
      toast.success('Lead assigned successfully');
    },
    onError: (error: any) => {
      if (callerShowsErrors) return;
      const message = error?.response?.data?.message || 'Failed to assign lead';
      toast.error(message);
    },
  });
};

export const useChangeLeadStageMutation = ({ callerShowsErrors = false }: LeadMutationOptions = {}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof changeLeadStage>[1];
    }) => changeLeadStage(id, payload, { suppressErrorToast: callerShowsErrors }),
    onSuccess: (_data, variables) => {
      const nextLead = _data?.approvalRequired ? _data?.data?.lead : _data?.data;

      if (nextLead?.id) {
        // With a pending approval the lead itself has not changed, and the response carries only part of it.
        if (!_data?.approvalRequired) {
          queryClient.setQueriesData<ListLeadsResponse>({ queryKey: ['leads'] }, (previous) =>
            patchLeadInListResponse(previous, nextLead),
          );
        }
        queryClient.setQueryData(['lead', variables.id], nextLead);
      }
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['lead', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['followups'] });
      queryClient.invalidateQueries({ queryKey: ['lead-approvals'] });
      queryClient.invalidateQueries({ queryKey: ['closed-leads'] });
      queryClient.invalidateQueries({ queryKey: ['custom-pipelines'] });
      notifyLeadMutated();

      if (_data?.approvalRequired) {
        toast.success(_data?.message || 'Approval request created successfully');
        return;
      }

      toast.success(_data?.message || 'Lead stage updated');
    },
    onError: (error: any) => {
      if (error?.response?.status === 409) {
        queryClient.invalidateQueries({ queryKey: ['lead-approvals'] });
      }
      if (callerShowsErrors) return;
      toast.error(error?.response?.data?.message || 'Failed to update lead stage');
    },
  });
};

export const useDeleteLeadMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteLead(id),
    onSuccess: (_response, leadId) => {
      queryClient.setQueriesData<ListLeadsResponse>({ queryKey: ['leads'] }, (previous) =>
        removeLeadFromListResponse(previous, leadId),
      );
      queryClient.removeQueries({ queryKey: ['lead', leadId] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['custom-pipelines'] });
      notifyLeadMutated();
      toast.success('Lead archived successfully');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to archive lead');
    },
  });
};

export const usePermanentDeleteLeadMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => permanentlyDeleteLead(id),
    onSuccess: (_response, leadId) => {
      queryClient.setQueriesData<ListLeadsResponse>({ queryKey: ['leads'] }, (previous) =>
        removeLeadFromListResponse(previous, leadId),
      );
      queryClient.removeQueries({ queryKey: ['lead', leadId] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['followups'] });
      toast.success('Lead permanently deleted successfully');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to permanently delete lead');
    },
  });
};

export const useBulkDeleteLeadsMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ ids, permanent }: { ids: string[]; permanent?: boolean }) =>
      bulkDeleteLeads(ids, permanent),
    onSuccess: (_, variables) => {
      // Manually filter out the deleted IDs from the cache to ensure UI is correct
      // even if the server's Redis cache for the list hasn't fully propagated yet.
      queryClient.setQueriesData<ListLeadsResponse>({ queryKey: ['leads'] }, (previous) => {
        if (!previous) return previous;
        const nextLeads = previous.leads.filter((lead) => !variables.ids.includes(lead.id));
        if (nextLeads.length === previous.leads.length) return previous;

        return {
          ...previous,
          leads: nextLeads,
          pagination: {
            ...previous.pagination,
            total: Math.max(0, previous.pagination.total - (previous.leads.length - nextLeads.length)),
          },
        };
      });

      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['followups'] });
      
      const count = variables.ids.length;
      const action = variables.permanent ? 'permanently deleted' : 'archived';
      toast.success(`${count} leads ${action} successfully`);
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to perform bulk operation');
    },
  });
};

export const useExtendLeadSlaMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof extendLeadSla>[1];
    }) => extendLeadSla(id, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['lead', variables.id] });
      toast.success('Lead lifecycle timer extended');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to extend lead lifecycle timer');
    },
  });
};

export const useExportLeads = () =>
  useMutation({
    mutationFn: async (params: Record<string, unknown>) => {
      const response = await exportLeads({ ...params, format: 'csv' });
      const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.setAttribute('download', `seeakk-leads-${stamp}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      return true;
    },
    onSuccess: () => {
      toast.success('Lead export downloaded (all rows matching your filters, every page)');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to export leads');
    },
  });

export const useExportLeadsXlsx = () =>
  useMutation({
    mutationFn: async (params: Record<string, unknown>) => {
      const response = await exportLeadsXlsx(params);
      
      let filename = '';
      const disposition = response.headers['content-disposition'];
      if (disposition && disposition.indexOf('attachment') !== -1) {
        const filenameRegex = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/;
        const matches = filenameRegex.exec(disposition);
        if (matches != null && matches[1]) {
          filename = matches[1].replace(/['"]/g, '');
        }
      }
      
      if (!filename) {
        const isFiltered = Object.keys(params).some(k => k !== 'includeArchived' && params[k] !== undefined);
        const prefix = isFiltered ? 'Leads_Filtered_' : 'Leads_';
        filename = `${prefix}${new Date().toISOString().slice(0, 10)}.xlsx`;
      }

      const blob = new Blob([response.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      return true;
    },
    onSuccess: () => {
      toast.success('Lead export generated successfully.');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Unable to generate the XLSX export. Please try again.');
    },
  });

export const useBulkUpdateLeadsMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { leadIds: string[]; updates: LeadUpdatePayload }) =>
      bulkUpdateLeads(data.leadIds, data.updates),
    onSuccess: (data) => {
      // Data might contain partial success results, but we invalidate all leads to refresh the list
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['leads-dashboard'] });
      
      const successCount = data.data?.successCount || 0;
      const failedCount = data.data?.failedCount || 0;

      if (failedCount > 0) {
        toast.success(`Successfully updated ${successCount} leads. Failed: ${failedCount} leads.`, { duration: 5000 });
      } else {
        toast.success(`Successfully updated ${successCount} leads.`);
      }
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to perform bulk update.');
    },
  });
};
