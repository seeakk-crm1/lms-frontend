import { create } from 'zustand';
import axios from 'axios';
import { getDashboardSummary, type DashboardPeriod, type DashboardSummaryFilters, type DashboardSummaryResponse } from '../services/dashboard.api';
import { formatCurrency } from '../utils/currency';

export interface KPIData {
    key: string;
    title: string;
    label: string;
    basis: string;
    failed?: boolean;
    value: string;
    growth: string;
    trend: 'up' | 'down';
    iconName: string;
    format?: 'number' | 'currency';
}

export interface LeadGrowthData {
    name: string;
    leads: number;
}

export interface PipelineData {
    id?: string;
    stageId?: string;
    name: string;
    count: number;
    percent: number;
    color: string;
}

export interface Activity {
    id: string;
    user: string;
    action: string;
    target: string;
    time: string;
    avatar: string | null;
    status: string;
}

export interface LOBData {
    name: string;
    lost: number;
}

export interface Meeting {
    id: string;
    title: string;
    time: string;
    type: string;
    scheduledAt?: string;
}

interface DashboardState {
    isLoading: boolean;
    isRefreshing: boolean;
    /** What the figures on the screen were counted for */
    period: DashboardPeriod | null;
    /** Parts of the summary that could not be loaded */
    failedWidgets: string[];
    filters: DashboardSummaryFilters;
    selectedOfficeId?: string;
    scheduleDateLabel: string;
    kpiData: KPIData[];
    leadGrowthData: LeadGrowthData[];
    leadGrowthUnit: DashboardSummaryResponse['data']['leadGrowthUnit'];
    pipelineData: PipelineData[];
    activities: Activity[];
    lobData: LOBData[];
    meetings: Meeting[];
    meetingsTotal: number;
    error: string | null;
    reset: () => void;
    clearFilters: () => void;
    setSelectedOfficeId: (officeId?: string) => void;
    setFilters: (filters: Partial<DashboardSummaryFilters>) => void;
    fetchDashboardData: (filters?: Partial<DashboardSummaryFilters>) => Promise<void>;
}

/** No choice: this month */
const initialFilters: DashboardSummaryFilters = {};

const createInitialDashboardSlice = (): Omit<DashboardState, 'reset' | 'clearFilters' | 'setSelectedOfficeId' | 'setFilters' | 'fetchDashboardData'> => ({
    isLoading: true,
    isRefreshing: false,
    period: null,
    failedWidgets: [],
    filters: initialFilters,
    selectedOfficeId: undefined,
    scheduleDateLabel: '',
    kpiData: [],
    leadGrowthData: [],
    leadGrowthUnit: 'day',
    pipelineData: [],
    activities: [],
    lobData: [],
    meetings: [],
    meetingsTotal: 0,
    error: null,
});

let isFetchingAPI = false;
let dashboardRequestSequence = 0;
let inFlightDashboardRequestKey: string | null = null;

const buildDashboardRequestKey = (filters: DashboardSummaryFilters): string =>
    JSON.stringify(
        Object.entries(filters)
            .filter(([, value]) => value !== undefined && value !== null && value !== '')
            .sort(([a], [b]) => a.localeCompare(b)),
    );

const useDashboardStore = create<DashboardState>((set) => ({
    ...createInitialDashboardSlice(),

    reset: () => set(() => ({ ...createInitialDashboardSlice(), error: null })),
    clearFilters: () => {
        set({
            selectedOfficeId: undefined,
            filters: initialFilters,
        });
        void useDashboardStore.getState().fetchDashboardData();
    },
    setSelectedOfficeId: (officeId) => set((state) => ({
        selectedOfficeId: officeId,
        filters: { ...state.filters, officeId },
    })),
    setFilters: (patch) => set((state) => {
        const nextFilters = { ...state.filters, ...patch };
        return {
            filters: nextFilters,
            selectedOfficeId: nextFilters.officeId,
        };
    }),

    fetchDashboardData: async (patch) => {
        const state = useDashboardStore.getState();
        const requestedFilters = {
            ...state.filters,
            ...(patch || {}),
        };
        const requestedOfficeId = requestedFilters.officeId;
        const hasExistingData = state.kpiData.length > 0;
        const requestKey = buildDashboardRequestKey(requestedFilters);

        if (isFetchingAPI && requestKey === inFlightDashboardRequestKey) {
            return;
        }

        // Only for a request that is sent: otherwise the answer under way would count as outdated and loading never end
        const requestId = dashboardRequestSequence + 1;
        dashboardRequestSequence = requestId;
        isFetchingAPI = true;
        inFlightDashboardRequestKey = requestKey;

        set({
            isLoading: true,
            isRefreshing: hasExistingData,
            error: null,
            selectedOfficeId: requestedOfficeId,
            filters: requestedFilters,
            ...(hasExistingData ? {} : { kpiData: [] }),
        });

        try {
            const response = await getDashboardSummary(requestedFilters);
            if (requestId !== dashboardRequestSequence) return;
            const dashboard = response.data;

            set({
                isLoading: false,
                isRefreshing: false,
                period: dashboard.period,
                failedWidgets: dashboard.failed,
                scheduleDateLabel: dashboard.scheduleDateLabel,
                kpiData: dashboard.kpis.map((kpi) => ({
                    ...kpi,
                    value: kpi.format === 'currency'
                        ? formatCurrency(kpi.value)
                        : new Intl.NumberFormat('en-US').format(kpi.value),
                })),
                leadGrowthData: dashboard.leadGrowth,
                leadGrowthUnit: dashboard.leadGrowthUnit,
                pipelineData: dashboard.pipeline,
                activities: dashboard.activities,
                lobData: dashboard.lob,
                meetings: dashboard.meetings,
                meetingsTotal: dashboard.meetingsTotal,
            });
        } catch (error) {
            if (requestId !== dashboardRequestSequence) return;
            const message = axios.isAxiosError(error)
                ? (error.response?.data?.message || error.response?.data?.error || error.message)
                : "Failed to load dashboard data";
            set({
                error: String(message || "Failed to load dashboard data"),
                isLoading: false,
                isRefreshing: false,
            });
        } finally {
            if (requestId === dashboardRequestSequence) {
                isFetchingAPI = false;
                inFlightDashboardRequestKey = null;
            }
        }
    }
}));

export default useDashboardStore;
