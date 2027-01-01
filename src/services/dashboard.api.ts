import api from './api';

export type DashboardPeriodPreset = 'today' | 'this_week' | 'this_month' | 'last_month' | 'this_quarter';

export type DashboardStatusFilter = 'ACTIVE' | 'OPEN' | 'CLOSED' | 'LOB' | 'ARCHIVED';

export interface DashboardPeriod {
  from: string | null;
  to: string;
  isDefault: boolean;
  label: string;
}

export interface DashboardSummaryFilters {
  /** Without a period and dates: this month */
  period?: DashboardPeriodPreset;
  officeId?: string;
  userId?: string;
  stageId?: string;
  sourceId?: string;
  status?: DashboardStatusFilter;
  dateFrom?: string;
  dateTo?: string;
}

export interface DashboardSummaryResponse {
  success: boolean;
  data: {
    kpis: Array<{
      key: string;
      /** The card's former name, kept for other clients; show `label` */
      title: string;
      label: string;
      /** What its date means, e.g. "Won in period" */
      basis: string;
      failed?: boolean;
      value: number;
      growth: string;
      trend: 'up' | 'down';
      iconName: string;
      format?: 'number' | 'currency';
    }>;
    leadGrowth: Array<{
      name: string;
      leads: number;
    }>;
    leadGrowthUnit: 'day' | 'week' | 'month';
    pipeline: Array<{
      name: string;
      count: number;
      percent: number;
      color: string;
    }>;
    activities: Array<{
      id: string;
      user: string;
      action: string;
      target: string;
      time: string;
      avatar: string | null;
      status: 'assigned' | 'pending' | 'closed';
    }>;
    lob: Array<{
      name: string;
      lost: number;
    }>;
    meetings: Array<{
      id: string;
      title: string;
      time: string;
      type: string;
    }>;
    /** All of today's follow-ups; `meetings` has the first ones */
    meetingsTotal: number;
    scheduleDateLabel: string;
    period: DashboardPeriod;
    /** Parts that could not be loaded; their 0 or empty list means nothing */
    failed: string[];
    pendingApprovals: number;
    expectedRevenue: number;
  };
}

const buildRequestKey = (filters: Record<string, any>): string =>
  JSON.stringify(
    Object.entries(filters)
      .filter(([, value]) => value !== undefined && value !== null && value !== '')
      .sort(([a], [b]) => a.localeCompare(b)),
  );

const inFlightSummaryRequests = new Map<string, Promise<DashboardSummaryResponse>>();
const inFlightRevenueRequests = new Map<string, Promise<RevenueAnalyticsResponse>>();

export const getDashboardSummary = async (filters: DashboardSummaryFilters): Promise<DashboardSummaryResponse> => {
  const key = buildRequestKey(filters);
  const existing = inFlightSummaryRequests.get(key);
  if (existing) return existing;

  const request = api
    .get('/dashboard/summary', {
      params: filters,
    })
    .then((response) => response.data);

  inFlightSummaryRequests.set(key, request);
  try {
    return await request;
  } finally {
    inFlightSummaryRequests.delete(key);
  }
};

export interface RevenueAnalyticsFilters {
  dateFrom?: string;
  dateTo?: string;
  userId?: string;
  stageId?: string;
  sourceId?: string;
  status?: DashboardStatusFilter;
  supervisorId?: string;
  officeId?: string;
}

export interface RevenueAnalyticsResponse {
  success: boolean;
  data: {
    kpis: {
      totalRevenue: number;
      todayRevenue: number;
      thisMonthRevenue: number;
      thisYearRevenue: number;
    };
    graphs: {
      dailyRevenue: Array<{ name: string; revenue: number }>;
      monthlyRevenue: Array<{ name: string; revenue: number }>;
      yearlyRevenue: Array<{ name: string; revenue: number }>;
    };
    metrics: {
      revenueByUser: Array<{ id: string; name: string; email: string; amount: number }>;
      revenueByStage: Array<{ id: string; name: string; color: string; amount: number }>;
      revenueConversionTrends: Array<{ month: string; revenue: number; count: number }>;
      topPerformers: Array<{ id: string; name: string; email: string; amount: number }>;
    };
  };
}

export const getRevenueAnalytics = async (filters: RevenueAnalyticsFilters): Promise<RevenueAnalyticsResponse> => {
  const key = buildRequestKey(filters);
  const existing = inFlightRevenueRequests.get(key);
  if (existing) return existing;

  const request = api
    .get('/dashboard/revenue', {
      params: filters,
    })
    .then((response) => response.data);

  inFlightRevenueRequests.set(key, request);
  try {
    return await request;
  } finally {
    inFlightRevenueRequests.delete(key);
  }
};

export interface ProductPerformanceItem {
  id: string;
  name: string;
  code: string | null;
  category: string | null;
  unitPrice: number;
  leadCount: number;
  quantitySold: number;
  closedRevenue: number;
  expectedRevenue: number;
  totalRevenue: number;
  closedLeadCount: number;
  openLeadCount: number;
  conversionRate: number;
  averageDealSize: number;
  topAssignedUsers: Array<{
    id: string;
    name: string;
    email: string;
    productRevenue: number;
    closedRevenue: number;
    leadCount: number;
  }>;
  pipelineDistribution: Array<{
    id: string;
    name: string;
    color: string;
    count: number;
    revenue: number;
  }>;
  recentLeads: Array<{
    id: string;
    name: string;
    companyName: string | null;
    assignedUser: string;
    stageName: string;
    stageColor: string;
    amount: number;
    status: string;
    createdAt: string;
  }>;
}

export interface ProductPerformanceResponse {
  success: boolean;
  data: {
    hasProducts: boolean;
    hasProductActivity: boolean;
    products: ProductPerformanceItem[];
    stats: {
      totalProducts: number;
      bestSellerName: string;
      bestSellerLeadCount: number;
      highestRevenueName: string;
      highestRevenueAmount: number;
      lowestPerformerName: string;
      lowestPerformerRevenue: number;
      avgProductRevenue: number;
    } | null;
  };
}

const inFlightProductAnalyticsRequests = new Map<string, Promise<ProductPerformanceResponse>>();

export const getProductAnalytics = async (filters: DashboardSummaryFilters): Promise<ProductPerformanceResponse> => {
  const key = buildRequestKey(filters);
  const existing = inFlightProductAnalyticsRequests.get(key);
  if (existing) return existing;

  const request = api
    .get('/dashboard/product-analytics', {
      params: filters,
    })
    .then((response) => response.data);

  inFlightProductAnalyticsRequests.set(key, request);
  try {
    return await request;
  } finally {
    inFlightProductAnalyticsRequests.delete(key);
  }
};

export type TeamPerformanceView = 'revenue' | 'target';

/** The dashboard's filters and its default period (this month) */
export type TeamPerformanceFilters = DashboardSummaryFilters;

export interface TeamPerformanceMember {
  id: string;
  name: string;
  photoUrl: string | null;
  role: string | null;
  office: string | null;
}

export interface TeamPerformanceSummary {
  view: TeamPerformanceView;
  canSeeRevenue: boolean;
  period: DashboardPeriod;
  /** Best first. `value`: an amount or a percentage; null = no target */
  users: Array<TeamPerformanceMember & { value: number | null; count: number }>;
}

export interface TeamMemberTarget {
  category: 'LEADS' | 'REVENUE' | 'FOLLOW_UP' | 'PRODUCTS';
  label: string;
  /** Null for a revenue target when the viewer may not see revenue */
  assigned: number | null;
  achieved: number | null;
  percent: number;
}

export interface TeamMemberPerformance {
  user: TeamPerformanceMember;
  canSeeRevenue: boolean;
  period: DashboardPeriod;
  targets: {
    overall: number | null;
    groups: Array<{
      cycleName: string;
      periodLabel: string;
      startDay: string;
      endDay: string;
      days: number;
      rows: TeamMemberTarget[];
    }>;
  };
  revenue: {
    total: number;
    count: number;
    deals: Array<{ lead: { id: string; name: string } | null; closedOn: string; amount: number }>;
  } | null;
}

export const getTeamPerformance = async (
  view: TeamPerformanceView,
  filters: TeamPerformanceFilters,
): Promise<TeamPerformanceSummary> =>
  (await api.get('/dashboard/team-performance', { params: { ...filters, view } })).data.data;

export const getTeamMemberPerformance = async (
  userId: string,
  filters: TeamPerformanceFilters,
): Promise<TeamMemberPerformance> =>
  (await api.get(`/dashboard/team-performance/users/${userId}`, { params: filters })).data.data;

/** The people the viewer can filter by: their own scope, in the chosen office */
export const getDashboardFilterUsers = async (officeId?: string): Promise<Array<{ id: string; name: string }>> =>
  (await api.get('/dashboard/filter-users', { params: { officeId } })).data.data;
