import api from './api';
import { getLifeCycles } from './admin/lead-life-cycle/leadLifeCycleService';
import { getActiveLOBReasons } from './lobReasons.api';
import { getActiveLeadSources } from './leadSource.api';
import { getLeadStages } from './leadStage.api';
import { getActiveProducts } from './products.api';
import type { FollowUpType } from '../types/followup.types';
import type {
  LeadApprovalActionPayload,
  LeadApprovalFilters,
  LeadApprovalListResponse,
  BulkAssignFilters,
  BulkAssignPayload,
  BulkAssignPreviewResponse,
  BulkAssignResponse,
  ClosedLeadListResponse,
  ExtendLeadSlaPayload,
  LeadCreatePayload,
  LeadDynamicValuePayload,
  LeadOption,
  LeadPipelineResponse,
  ReopenLeadPayload,
  ReopenPreview,
  UpdateClosedLeadPayload,
  LeadUpdatePayload,
  ListLeadsResponse,
} from '../types/lead.types';
import type { LeadDynamicField } from '../modules/admin/lead-dynamics/types';
import type { LeadLifeCycle } from '../types/admin/lead-life-cycle/leadLifeCycle.types';
import type { LeadSource } from '../types/leadSource.types';
import type { LeadStage } from '../types/leadStage.types';

const getSettledValue = <T>(result: PromiseSettledResult<T>, fallback: T): T =>
  result.status === 'fulfilled' ? result.value : fallback;

const mapBulkAssignFiltersToApi = (filters: BulkAssignFilters) => ({
  stage_id: filters.stageId || undefined,
  assigned_to: filters.assignedTo || undefined,
  lifecycle_id: filters.lifecycleId || undefined,
  source_id: filters.sourceId || undefined,
  followup_date_from: filters.followupDateFrom || undefined,
  followup_date_to: filters.followupDateTo || undefined,
  created_date_from: filters.createdDateFrom || undefined,
  created_date_to: filters.createdDateTo || undefined,
});

const mapAssignmentPayloadToApi = (payload: BulkAssignPayload) => ({
  filters: mapBulkAssignFiltersToApi(payload.filters),
  assignment_type: payload.assignmentType,
  assign_to: payload.assignTo || undefined,
  assign_to_ids: payload.assignToIds?.length ? payload.assignToIds : undefined,
  lead_ids: payload.leadIds?.length ? payload.leadIds : undefined,
});

export const getLeads = async (params: Record<string, unknown>, signal?: AbortSignal): Promise<ListLeadsResponse> => {
  const response = await api.get('/leads', { params, signal });
  return response.data;
};

export const getLeadPipeline = async (params: Record<string, unknown>, signal?: AbortSignal): Promise<LeadPipelineResponse> => {
  const response = await api.get('/leads/pipeline', { params, signal });
  return response.data;
};

/** One page of a pipeline column. The caller shows the error message. */
export const getLeadPipelineColumn = async (
  params: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<ListLeadsResponse> => {
  const response = await api.get('/leads/pipeline', { params, signal, ...toRequestConfig({ suppressErrorToast: true }) });
  return response.data;
};

export const createLead = async (payload: LeadCreatePayload) => {
  const response = await api.post('/leads', payload, {
    _suppressGlobalErrorToast: true,
  } as any);
  return response.data;
};

/** The caller shows the error itself, so the axios interceptor must not add its own toast. */
type LeadRequestOptions = { suppressErrorToast?: boolean };

const toRequestConfig = ({ suppressErrorToast }: LeadRequestOptions) =>
  (suppressErrorToast ? { _suppressGlobalErrorToast: true } : undefined) as any;

export const getLeadById = async (id: string, options: LeadRequestOptions = {}) => {
  const response = await api.get(`/leads/${id}`, toRequestConfig(options));
  return response.data;
};

export const getLeadRemarks = async (id: string) => {
  const response = await api.get(`/leads/${id}/remarks`);
  return response.data;
};

export const updateLead = async (id: string, payload: LeadUpdatePayload) => {
  const response = await api.put(`/leads/${id}`, payload, {
    _suppressGlobalErrorToast: true,
  } as any);
  return response.data;
};

export const bulkUpdateLeads = async (leadIds: string[], updates: LeadUpdatePayload) => {
  const response = await api.patch('/leads/bulk', { leadIds, updates });
  return response.data;
};

export const uploadLeadProfileImage = async (id: string, file: File) => {
  const formData = new FormData();
  formData.append('image', file);
  const response = await api.post(`/leads/${id}/profile-image`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export const removeLeadProfileImage = async (id: string) => {
  const response = await api.delete(`/leads/${id}/profile-image`);
  return response.data;
};

export const toggleLeadStar = async (id: string, starred: boolean) => {
  const response = await api.patch(`/leads/${id}/star`, { starred });
  return response.data;
};

export const deleteLead = async (id: string) => {
  const response = await api.delete(`/leads/${id}`);
  return response.data;
};

export const permanentlyDeleteLead = async (id: string) => {
  const response = await api.delete(`/leads/${id}/permanent`);
  return response.data;
};

export type ChangeLeadStagePayload = {
  stageId: string;
  reasonId?: string;
  remarks?: string;
  nextFollowUpAt?: string;
  nextFollowUpType?: FollowUpType;
  followUpDescription?: string;
  stageRuleValues?: Array<{ ruleId: string; value: string }>;
};

export const changeLeadStage = async (
  id: string,
  payload: ChangeLeadStagePayload,
  options: LeadRequestOptions = {},
) => {
  const response = await api.patch(`/leads/${id}/stage`, payload, toRequestConfig(options));
  return response.data;
};

export const extendLeadSla = async (id: string, payload: ExtendLeadSlaPayload) => {
  const response = await api.patch(`/leads/${id}/sla/extend`, payload);
  return response.data;
};

export const previewBulkAssign = async (filters: BulkAssignFilters): Promise<BulkAssignPreviewResponse> => {
  const response = await api.post('/leads/bulk-assign/preview', {
    ...mapBulkAssignFiltersToApi(filters),
    sample_limit: 5000,
  });
  return response.data;
};

export const bulkAssignLeads = async (payload: BulkAssignPayload): Promise<BulkAssignResponse> => {
  const response = await api.post('/leads/bulk-assign', mapAssignmentPayloadToApi(payload));
  return response.data;
};

export const getLeadApprovals = async (params: {
  page: number;
  limit: number;
  search?: string;
  status?: LeadApprovalFilters['status'];
  dateFrom?: string;
  dateTo?: string;
}): Promise<LeadApprovalListResponse> => {
  const response = await api.get('/approvals', {
    params: {
      page: params.page,
      limit: params.limit,
      search: params.search || undefined,
      status: params.status || undefined,
      dateFrom: params.dateFrom || undefined,
      dateTo: params.dateTo || undefined,
    },
  });
  return response.data;
};

export const updateLeadApproval = async (id: string, payload: LeadApprovalActionPayload) => {
  const response = await api.patch(`/approvals/${id}`, payload);
  return response.data;
};

export const assignLead = async (
  id: string,
  payload: { assignedToId: string | null },
  options: LeadRequestOptions = {},
) => {
  const response = await api.patch(`/leads/${id}/assign`, payload, toRequestConfig(options));
  return response.data;
};

export const exportLeads = async (params: Record<string, unknown>) => {
  const response = await api.get('/leads/export', {
    params,
    responseType: 'blob',
  });
  return response;
};

export const exportLeadsXlsx = async (params: Record<string, unknown>) => {
  const response = await api.get('/leads/export-xlsx', {
    params,
    responseType: 'blob',
  });
  return response;
};

export const bulkDeleteLeads = async (ids: string[], permanent: boolean = false) => {
  const response = await api.delete('/leads/bulk', {
    data: { ids, permanent },
  });
  return response.data;
};

export const getClosedLeads = async (params: Record<string, unknown>): Promise<ClosedLeadListResponse> => {
  const response = await api.get('/leads/closed', { params });
  return response.data;
};

export const updateClosedLead = async (id: string, payload: UpdateClosedLeadPayload) => {
  const response = await api.patch(`/leads/${id}/closure`, payload);
  return response.data;
};

/** The caller shows the error message. */
export const getReopenPreview = async (id: string): Promise<ReopenPreview> => {
  const response = await api.get(`/leads/${id}/reopen-preview`, toRequestConfig({ suppressErrorToast: true }));
  return response.data.data;
};

/** The caller shows the error message. */
export const reopenLead = async (id: string, payload: ReopenLeadPayload) => {
  const response = await api.patch(`/leads/${id}/reopen`, payload, toRequestConfig({ suppressErrorToast: true }));
  return response.data;
};

export const exportClosedLeads = async (params: Record<string, unknown>) => {
  const response = await api.get('/leads/closed/export', {
    params,
    responseType: 'blob',
  });
  return response;
};

export const getActiveLeadDynamicFields = async (): Promise<LeadDynamicField[]> => {
  const response = await api.get('/lead-dynamics/active');
  return response.data?.data || [];
};

export const saveLeadDynamicValues = async (leadId: string, values: LeadDynamicValuePayload[]) => {
  const response = await api.post(`/leads/${leadId}/dynamic-values`, { values });
  return response.data;
};

export const getLeadAssignees = async () => {
  const endpoints = ['/leads/meta/assignees', '/admin/users'];

  for (const endpoint of endpoints) {
    try {
      const response = await api.get(endpoint, {
        params: endpoint === '/admin/users' ? { page: 1, limit: 200, isActive: true } : undefined,
      });
      const payload = response.data;

      if (endpoint === '/leads/meta/assignees') {
        return payload;
      }

      const users = payload?.data?.users || payload?.data || [];
      return { success: payload?.success ?? true, data: users };
    } catch (error: any) {
      const status = error?.response?.status;
      if (status === 401) throw error;
      // Assignees blocked by mandatory follow-up / target lock or missing admin permission
      // should not trigger a noisy fallback to /admin/users.
      if (status === 423 || status === 403) throw error;
      if (endpoint === endpoints[endpoints.length - 1]) throw error;
    }
  }

  return { success: true, data: [] };
};

const mapUserOptions = (users: any[]): LeadOption[] =>
  users
    .filter((user) => user?.isActive !== false)
    .map((user) => ({
      id: user.id,
      label: user.name || user.username || user.email,
      subtitle: user.email,
    }));

const mapSourceOptions = (sources: LeadSource[]): LeadOption[] =>
  sources
    .filter((source) => !source.status || source.status === 'ACTIVE')
    .map((source) => ({
      id: source.id,
      label: source.name,
    }));

const mapStageOptions = (stages: LeadStage[]) =>
  stages
    .filter((stage) => stage.status === 'ACTIVE')
    .sort((left, right) => left.stageOrder - right.stageOrder)
    .map((stage) => ({
      id: stage.id,
      label: stage.name,
      color: stage.color,
      isApprovalRequired: stage.isApprovalRequired,
      isLOB: stage.isLOB,
      isClosed: stage.isClosed,
    }));

const mapLifeCycleOptions = (lifeCycles: LeadLifeCycle[]) =>
  lifeCycles.map((lifeCycle) => ({
    id: lifeCycle.id,
    label: lifeCycle.name,
    isDefault: lifeCycle.isDefault,
    transitions: lifeCycle.transitions,
  }));

const mapLOBReasonOptions = (reasons: Array<{ id: string; name: string; status: string }>) =>
  reasons
    .filter((reason) => reason.status === 'ACTIVE')
    .map((reason) => ({
      id: reason.id,
      label: reason.name,
    }));

export const getLeadMeta = async () => {
  const [usersResult, sourcesResult, stagesResult, lifeCyclesResult, dynamicFieldsResult, lobReasonsResult, productsResult] = await Promise.allSettled([
    getLeadAssignees(),
    getActiveLeadSources(),
    getLeadStages({ page: 1, limit: 100, search: '', status: 'ACTIVE' }),
    getLifeCycles({ page: 1, limit: 100 }),
    getActiveLeadDynamicFields(),
    getActiveLOBReasons(),
    getActiveProducts(),
  ]);

  const usersData = getSettledValue(usersResult, { data: [] } as any);
  const sourcesData = getSettledValue(sourcesResult, { data: [] } as any);
  const stagesData = getSettledValue(stagesResult, { data: [] } as any);
  const lifeCyclesData = getSettledValue(lifeCyclesResult, {
    data: { lifeCycles: [] },
  } as any);
  const dynamicFields = getSettledValue(dynamicFieldsResult, [] as any);
  const lobReasonsData = getSettledValue(lobReasonsResult, { data: [] } as any);
  const productsData = getSettledValue(productsResult, { data: [] } as any);

  if (lobReasonsResult.status === 'rejected') {
    const reason = lobReasonsResult.reason as { response?: { status?: number; data?: { message?: string } } };
    console.warn(
      '[lead-meta] Active LOB reasons could not be loaded.',
      reason?.response?.status,
      reason?.response?.data?.message || reason,
    );
  }

  return {
    users: mapUserOptions(usersData?.data || []),
    sources: mapSourceOptions(sourcesData?.data || []),
    stages: mapStageOptions(stagesData?.data || []),
    lifeCycles: mapLifeCycleOptions(lifeCyclesData?.data?.lifeCycles || []),
    lobReasons: mapLOBReasonOptions(lobReasonsData?.data || []),
    products: productsData?.data || [],
    dynamicFields,
    canAssignOtherUsers: Boolean(usersData?.meta?.canAssignOtherUsers),
  };
};

export const getLeadPayments = async (leadId: string) => {
  const response = await api.get(`/leads/${leadId}/payments`);
  return response.data;
};

export const updateLeadTotalAmount = async (leadId: string, payload: { totalAmount: number; reason: string }) => {
  const response = await api.put(`/leads/${leadId}/total-amount`, payload);
  return response.data;
};

export const requestAdvancePayment = async (leadId: string, payload: { amount: number; paymentDate: string; proofUrl?: string; remarks?: string }) => {
  const response = await api.post(`/leads/${leadId}/advances`, payload);
  return response.data;
};
