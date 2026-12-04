import api from './api';
import type {
  FollowupLatestNoteItem,
  FollowupPerformanceItem,
} from '../modules/reports/shared/followupReport.types';

export interface SummaryFilters {
  startDate?: string;
  endDate?: string;
  userId?: string | string[];
  role?: string;
  leadSource?: string;
  leadStage?: string;
  substageIds?: string[];
  branchId?: string;
  officeId?: string;
  departmentId?: string;
  page?: number;
  limit?: number;
}

const buildQuery = (filters: SummaryFilters) => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) {
      if (Array.isArray(value)) {
        value.forEach(v => params.append(key, v));
      } else {
        params.append(key, value.toString());
      }
    }
  });
  return params.toString();
};

export const fetchOverviewCard = async (filters: SummaryFilters) => {
  const { data } = await api.get(`/reports/summary/overview-card?${buildQuery(filters)}`);
  return data.data;
};

export const fetchTimeline = async (filters: SummaryFilters) => {
  const { data } = await api.get(`/reports/summary/timeline?${buildQuery(filters)}`);
  return data;
};

export const fetchLeadsSummary = async (filters: SummaryFilters) => {
  const { data } = await api.get(`/reports/summary/leads?${buildQuery(filters)}`);
  return data;
};

export const fetchFollowupsSummary = async (filters: SummaryFilters) => {
  const { data } = await api.get(`/reports/summary/followups?${buildQuery(filters)}`);
  return data;
};

export const fetchFollowupsDetailReport = async (filters: SummaryFilters) => {
  const { data } = await api.get(`/reports/summary/followups/detail?${buildQuery(filters)}`);
  return data;
};

export const fetchFollowupsPerformanceReport = async (filters: SummaryFilters): Promise<FollowupPerformanceItem[]> => {
  const { data } = await api.get(`/reports/summary/followups/performance?${buildQuery(filters)}`);
  return data.data;
};

export const fetchFollowupsLatestNotesReport = async (filters: SummaryFilters): Promise<FollowupLatestNoteItem[]> => {
  const { data } = await api.get(`/reports/summary/followups/latest-notes?${buildQuery(filters)}`);
  return data.data;
};

export const fetchExtensionsSummary = async (filters: SummaryFilters) => {
  const { data } = await api.get(`/reports/summary/extensions?${buildQuery(filters)}`);
  return data;
};

export const fetchStageMovementsSummary = async (filters: SummaryFilters) => {
  const { data } = await api.get(`/reports/summary/stage-movements?${buildQuery(filters)}`);
  return data;
};

export const fetchRevenueSummary = async (filters: SummaryFilters) => {
  const { data } = await api.get(`/reports/summary/revenue?${buildQuery(filters)}`);
  return data;
};

export const fetchAttendanceSummary = async (filters: SummaryFilters) => {
  const { data } = await api.get(`/reports/summary/attendance?${buildQuery(filters)}`);
  return data;
};

export const fetchTargetsSummary = async (filters: SummaryFilters) => {
  const { data } = await api.get(`/reports/summary/targets?${buildQuery(filters)}`);
  return data;
};

export const fetchAuditSummary = async (filters: SummaryFilters) => {
  const { data } = await api.get(`/reports/summary/audit?${buildQuery(filters)}`);
  return data;
};

export const fetchLeadUpdates = async (filters: SummaryFilters) => {
  const { data } = await api.get(`/reports/summary/lead-updates?${buildQuery(filters)}`);
  return data;
};

export const fetchApprovalsSummary = async (filters: SummaryFilters) => {
  const { data } = await api.get(`/reports/summary/approvals?${buildQuery(filters)}`);
  return data;
};

export type ActivityTimelineCategory =
  | 'LEAD_CREATED'
  | 'STAGE_CHANGED'
  | 'CONVERSION'
  | 'LOB_MOVED'
  | 'LEAD_UPDATED'
  | 'REMARK_ADDED'
  | 'FOLLOWUP_COMPLETED'
  | 'FOLLOWUP_EXTENDED'
  | 'CALL_RECORDED'
  | 'ASSIGNMENT_CHANGED'
  | 'APPROVAL_EVENT'
  | 'ATTENDANCE';

export interface FieldChangeEntry {
  fieldKey: string;
  fieldLabel: string;
  oldValue: string | null;
  newValue: string | null;
}

export interface ActivityTimelineItem {
  id: string;
  sourceEventIds: string[];
  timestamp: string;
  formattedTime: string;
  formattedDate: string;
  localDateKey: string;
  actorId: string;
  actorName: string;
  category: ActivityTimelineCategory;
  title: string;
  leadId: string | null;
  leadName: string | null;
  canOpenLead: boolean;
  fromValue?: string | null;
  toValue?: string | null;
  changes?: FieldChangeEntry[];
  remarkOrNote?: string | null;
  metadata?: Record<string, any>;
}

export interface WorkingHoursDayRecord {
  id: string;
  date: string;
  formattedDate: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  workingHours: number | null;
  workingHoursFormatted: string;
  attendanceType: string;
  status: string;
  approvalStatus: string;
  lateMinutes: number;
  isHoliday: boolean;
  holidayName: string | null;
  isInProgress: boolean;
}

export interface EmployeeAttendanceSummary {
  totalWorkingHours: number;
  approvedHours: number;
  pendingHours: number;
  totalWorkingHoursFormatted: string;
  approvedHoursFormatted: string;
  pendingHoursFormatted: string;
  daysAttended: number;
  inProgressCount: number;
  rejectedCount: number;
  primaryStatus: string;
  primaryApprovalStatus: string;
  firstCheckIn: string | null;
  lastCheckOut: string | null;
  hasMissingCheckOut: boolean;
  dayRecords: WorkingHoursDayRecord[];
}

export interface EmployeeFollowupSummary {
  dueInPeriod: number;
  createdInPeriod: number;
  completed: number;
  extended: number;
  missed: number;
  overdueBacklog: number;
  completionRate: number;
  completedItems: Array<{
    id: string;
    leadId: string;
    leadName: string;
    followupType: string;
    scheduledAt: string;
    completedAt: string;
    completionNote: string | null;
    completedById: string;
    completedByName: string;
  }>;
  extendedItems: Array<{
    id: string;
    followUpId: string;
    leadId: string;
    leadName: string;
    followupType: string;
    previousDueAt: string;
    newDueAt: string;
    extendedAt: string;
    reason: string | null;
    note: string | null;
    extendedById: string;
    extendedByName: string;
  }>;
  notesInPeriod: Array<{
    id: string;
    leadId: string;
    leadName: string;
    note: string;
    createdAt: string;
    addedById: string;
    addedByName: string;
  }>;
}

export interface EmployeeLeadActivitySummary {
  leadsCreated: number;
  leadsEdited: number;
  fieldChangesCount: number;
  stageChangesCount: number;
  conversionsCount: number;
  lobMovementsCount: number;
  assignmentActionsCount: number;
  remarksAddedCount: number;
  approvalsRequestedCount: number;
  approvalsDecidedCount: number;
  revenueGenerated: number | null;
}

export interface EmployeeCallPerformanceSummary {
  totalAttempts: number;
  uniqueLeadsContacted: number;
  attendedCalls: number;
  notAttendedCalls: number;
  connectionRate: number;
  recentCalls: Array<{
    id: string;
    leadId: string;
    leadName: string;
    connectionStatus: string;
    durationSeconds: number | null;
    substageName: string | null;
    targetStageName: string | null;
    outcomeNotes: string | null;
    submittedAt: string;
    actorId: string;
    actorName: string;
  }>;
}

export interface EmployeeProfileSummary {
  userId: string;
  name: string;
  email: string | null;
  roleName: string;
  departmentName: string;
  officeName: string;
  attendance: EmployeeAttendanceSummary;
  followups: EmployeeFollowupSummary;
  leadActivity: EmployeeLeadActivitySummary;
  calls: EmployeeCallPerformanceSummary;
  timelineCount: number;
}

export interface EmployeeActivitySummaryResponse {
  period: {
    startDate: string;
    endDate: string;
    timeZone: string;
    isMultiDay: boolean;
    totalDays: number;
  };
  scope: {
    userMode: 'single' | 'multiple' | 'all';
    selectedUserCount: number;
    canViewRevenue: boolean;
  };
  combined: {
    attendance: EmployeeAttendanceSummary;
    followups: EmployeeFollowupSummary;
    leadActivity: EmployeeLeadActivitySummary;
    calls: EmployeeCallPerformanceSummary;
  };
  employees: EmployeeProfileSummary[];
  timeline: {
    items: ActivityTimelineItem[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface EmployeeSummaryQueryFilters extends SummaryFilters {
  timelinePage?: number;
  timelineLimit?: number;
}

export const fetchCompanySummary = async (filters: SummaryFilters) => {
  const { data } = await api.get(`/reports/summary/company-summary?${buildQuery(filters)}`);
  return data;
};

export const fetchEmployeeActivitySummary = async (
  filters: EmployeeSummaryQueryFilters,
  signal?: AbortSignal,
): Promise<EmployeeActivitySummaryResponse> => {
  const query = buildQuery(filters);
  const { data } = await api.post(`/reports/summary/employee-activity?${query}`, filters, {
    signal,
  });
  return data?.data ?? data;
};

export const exportSummaryReport = async (
  payload:
    | SummaryFilters
    | {
      filters: SummaryFilters;
      format?: 'html' | 'pdf';
      filterSummary?: Record<string, string>;
    },
) => {
  const normalized = 'filters' in payload ? payload : { filters: payload, format: 'html' as const };
  const query = buildQuery(normalized.filters);
  const response = await api.post(`/reports/summary/export?${query}`, normalized, {
    responseType: 'blob',
  });
  return response.data;
};

export interface AttendanceReportExportPayload {
  format: 'csv' | 'xlsx' | 'pdf' | 'html';
  filters: SummaryFilters & {
    supervisorId?: string;
    userMode?: string;
    filterSummary?: {
      usersLabel?: string;
      officeLabel?: string;
      departmentLabel?: string;
      roleLabel?: string;
      supervisorLabel?: string;
    };
  };
}

export const exportAttendanceReport = async (payload: AttendanceReportExportPayload): Promise<Blob> => {
  const response = await api.post('/reports/summary/attendance/export', payload, {
    responseType: 'blob',
  });
  return response.data;
};
