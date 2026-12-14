import React, { memo, useCallback, useEffect, useMemo, useRef, useState, useId, Suspense } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Download,
  Filter,
  Plus,
  TrendingUp,
  Upload,
  SlidersHorizontal,
  Users,
  Layers,
  CalendarClock,
  IndianRupee,
  DollarSign,
  Euro,
  PoundSterling,
  CircleDollarSign,
  Check,
  CheckSquare,
  Columns3,
  List,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useLocation, useNavigate } from 'react-router-dom';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import { useLeadStore } from '../../store/leadStore';
import DeleteLeadModal from './components/DeleteLeadModal';
import LeadFilters from './components/LeadFilters';
import LeadPipelineBoard from './components/LeadPipelineBoard';
import LeadSlaDecisionModal from './components/LeadSlaDecisionModal';
import LeadStageChangeFlow from './components/LeadStageChangeFlow';
import ReopenLeadModal from './components/ReopenLeadModal';
import LeadsTable, { type LeadColumnFilter } from './components/LeadsTable';
import { ExportLeadsModal } from './components/ExportLeadsModal';
import { LeadTableColumnsModal } from './components/LeadTableColumnsModal';
import { useLeadInlineEdit } from '../../hooks/useLeadInlineEdit';
import { useLeadsView, type LeadsView } from '../../hooks/useLeadsView';
import { useLeadTableColumns } from '../../hooks/useLeadTableColumns';
import { getLeadById } from '../../services/leads.api';
import { createSheetFromLeadExport } from '../../services/sheets.api';
import {
  useLeadsQuery,
  useLeadMetaQuery,
  useExportLeads,
  useExportLeadsXlsx,
  useDeleteLeadMutation,
  usePermanentDeleteLeadMutation,
  useBulkDeleteLeadsMutation,
  useChangeLeadStageMutation,
  useExtendLeadSlaMutation,
  useToggleLeadStarMutation,
} from '../../hooks/useLeads';
import { useMutation } from '@tanstack/react-query';
import { LeadListItem, type LeadFilters as LeadFiltersState } from '../../types/lead.types';
import { toCallActivityParam } from '../../utils/leadCallActivityFilter';
import {
  HEADER_FILTERS,
  countActivePanelFilters,
  getPanelFallbackFilters,
} from '../../utils/leadFilterPlacement';
import { lazyWithChunkRecovery } from '../../utils/chunkLoadRecovery';
import useAuthStore from '../../store/useAuthStore';
import { formatCurrency, getActiveCurrencyCode } from '../../utils/currency';
import { canUseOfficeFilter } from '../../utils/officeFilterAccess';

const VIEW_OPTIONS = [
  { value: 'list', label: 'List', icon: List },
  { value: 'pipeline', label: 'Pipeline', icon: Columns3 },
] as const;

const getValueFontSize = (val: string | number) => {
  const str = String(val ?? '');
  if (str.length >= 15) return 'text-base sm:text-lg xl:text-xl';
  if (str.length >= 11) return 'text-lg sm:text-xl xl:text-2xl';
  return 'text-xl sm:text-2xl';
};

const LeadFormDrawer = lazyWithChunkRecovery(() => import('./components/LeadFormDrawer'));
const LeadViewDrawer = lazyWithChunkRecovery(() => import('./components/LeadViewDrawer'));
const LeadHistoryDrawer = lazyWithChunkRecovery(() => import('./components/LeadHistoryDrawer'));

const LeadsPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [showFilters, setShowFilters] = useState(false);
  const filterPanelId = useId();
  const [view, setView] = useLeadsView();
  const isPipeline = view === 'pipeline';
  const [searchDraft, setSearchDraft] = useState('');
  const [exportIncludeArchived, setExportIncludeArchived] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [exportModalState, setExportModalState] = useState<{isOpen: boolean, format: 'csv'|'xlsx'}>({ isOpen: false, format: 'csv' });
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setIsExportOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);
  const [deleteModal, setDeleteModal] = useState<{ 
    isOpen: boolean; 
    lead: LeadListItem | null;
    isBulk?: boolean;
  }>({
    isOpen: false,
    lead: null,
    isBulk: false,
  });
  const [dismissedSlaLeadIds, setDismissedSlaLeadIds] = useState<string[]>([]);
  const [slaModalLead, setSlaModalLead] = useState<LeadListItem | null>(null);
  const [viewLead, setViewLead] = useState<LeadListItem | null>(null);
  const [historyLeadId, setHistoryLeadId] = useState<string | null>(null);
  const currentUser = useAuthStore((state) => state.user);
  const showOfficeFilter = canUseOfficeFilter(currentUser);

  const {
    leads,
    filters,
    search,
    pagination,
    selectedLead,
    drawerState,
    setLeads,
    setFilters,
    setSearch,
    setPagination,
    openCreateDrawer,
    openEditDrawer,
    closeDrawer,
  } = useLeadStore();

  const { data, isLoading, isFetching, isError } = useLeadsQuery();
  const { data: meta } = useLeadMetaQuery();
  const storeDynamicFields = useLeadStore((state: any) => state.dynamicFields);
  const activeDynamicFields = useMemo(() => meta?.dynamicFields || storeDynamicFields || [], [meta?.dynamicFields, storeDynamicFields]);

  const [isColumnsModalOpen, setIsColumnsModalOpen] = useState(false);
  const { allColumns, visibleColumns, selectedKeys, saveColumns, resetToDefault } = useLeadTableColumns(activeDynamicFields);

  const handleFilterChange = useCallback(
    (patch: Partial<LeadFiltersState>) => setFilters(showOfficeFilter ? patch : { ...patch, officeId: undefined }),
    [setFilters, showOfficeFilter],
  );
  const displayedFilters = useMemo(
    () => (showOfficeFilter ? filters : { ...filters, officeId: undefined }),
    [filters, showOfficeFilter],
  );
  const headerFilterOptions = useMemo(
    () => ({
      stage: (meta?.stages || []).map((item) => ({ value: item.id, label: item.label, color: item.color })),
      assignedTo: (meta?.users || []).map((item) => ({ value: item.id, label: item.label })),
      source: (meta?.sources || []).map((item) => ({ value: item.id, label: item.label })),
    }),
    [meta?.stages, meta?.users, meta?.sources],
  );
  const columnFilters = useMemo(
    () =>
      Object.fromEntries(
        HEADER_FILTERS.map(({ filterKey, columnKey }): [string, LeadColumnFilter] => [
          columnKey,
          {
            value: filters[filterKey],
            options: headerFilterOptions[filterKey],
            onChange: (value) => handleFilterChange({ [filterKey]: value }),
          },
        ]),
      ),
    [filters, handleFilterChange, headerFilterOptions],
  );
  // The pipeline has no column headers, so all header filters move to the panel.
  const fallbackFilters = useMemo(() => getPanelFallbackFilters(isPipeline ? [] : visibleColumns), [isPipeline, visibleColumns]);
  const panelFilterCount = countActivePanelFilters(displayedFilters, fallbackFilters);

  const listView = JSON.stringify([search, filters, pagination.page, pagination.limit]);
  const [inlineEditView, setInlineEditView] = useState<string | null>(null);
  const keepRowsVisible = useCallback(() => setInlineEditView(listView), [listView]);
  const { getCellEdit, stageMoves, stageChange, submitStageChange, cancelStageChange, reopenRequest, closeReopen } = useLeadInlineEdit({
    meta,
    openLeadForm: openEditDrawer,
    onSave: keepRowsVisible,
  });

  const exportMutation = useExportLeads();
  const exportXlsxMutation = useExportLeadsXlsx();
  const importToSheetsMutation = useMutation({
    mutationFn: (fields: string[]) =>
      createSheetFromLeadExport({
        fields,
        filters: {
          search: search || undefined,
          stage: filters.stage || undefined,
          assignedTo: filters.assignedTo || undefined,
          source: filters.source || undefined,
          officeId: showOfficeFilter ? filters.officeId || undefined : undefined,
          status: filters.status || undefined,
          starred: filters.starred && filters.starred !== 'ALL' ? filters.starred : undefined,
          callActivity: toCallActivityParam(filters.callActivity),
          includeArchived: exportIncludeArchived,
        },
      }),
    onSuccess: (sheet) => {
      toast.success('Lead export imported to Sheets');
      setExportModalState((prev) => ({ ...prev, isOpen: false }));
      navigate(`/sheets?sheetId=${sheet.id}`);
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Unable to import lead export to Sheets');
    },
  });
  const deleteMutation = useDeleteLeadMutation();
  const permanentDeleteMutation = usePermanentDeleteLeadMutation();
  const bulkDeleteMutation = useBulkDeleteLeadsMutation();
  const changeStageMutation = useChangeLeadStageMutation();
  const extendLeadSlaMutation = useExtendLeadSlaMutation();
  const { mutate: toggleLeadStar } = useToggleLeadStarMutation();

  useEffect(() => {
    setSearchDraft(search);
  }, [search]);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchDraft.trim()), 320);
    return () => window.clearTimeout(timer);
  }, [searchDraft, setSearch]);

  useEffect(() => {
    if (!data) return;
    setLeads(data.leads || []);
    setPagination(data.pagination || {});
  }, [data, setLeads, setPagination]);

  useEffect(() => {
    const candidate = leads.find(
      (lead) =>
        lead.slaAction === 'WARN_AND_CHOOSE' &&
        lead.slaState === 'WARNING' &&
        !dismissedSlaLeadIds.includes(lead.id),
    );

    setSlaModalLead(candidate || null);
  }, [dismissedSlaLeadIds, leads]);

  useEffect(() => {
    if (!location.state || !(location.state as { openCreateLead?: boolean }).openCreateLead) {
      return;
    }

    openCreateDrawer();
    navigate(location.pathname, { replace: true, state: {} });
  }, [location.pathname, location.state, navigate, openCreateDrawer]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const stageFromQuery = params.get('stageId') || params.get('stage');
    const locState = location.state as {
      stageId?: string;
      assignedToId?: string;
      sourceId?: string;
      officeId?: string;
    } | null;
    const stageFromState = locState?.stageId;
    const assignedToFromState = locState?.assignedToId;
    const sourceFromState = locState?.sourceId;
    const officeFromState = locState?.officeId;

    const nextFilters: any = {};
    if (stageFromQuery || stageFromState) nextFilters.stage = stageFromQuery || stageFromState;
    if (assignedToFromState) nextFilters.assignedTo = assignedToFromState;
    if (sourceFromState) nextFilters.source = sourceFromState;
    if (officeFromState) nextFilters.officeId = officeFromState;

    if (Object.keys(nextFilters).length > 0) {
      setFilters(nextFilters);
    }
  }, [location.search, location.state, setFilters]);

  useEffect(() => {
    const state = location.state as { fromQuickAdd?: boolean } | null;
    if (!state?.fromQuickAdd) return;

    // Quick Add should always land on an unfiltered list so newly created leads are visible,
    // even when they do not have a stage yet.
    setSearch('');
    setSearchDraft('');
    setFilters({
      stage: undefined,
      assignedTo: undefined,
      source: undefined,
      status: undefined,
      starred: 'ALL',
      callActivity: 'ALL',
      createdFrom: undefined,
      createdTo: undefined,
    });
  }, [location.state, setFilters, setSearch, setSearchDraft]);

  useEffect(() => {
    const openLeadId = (location.state as { openLeadId?: string } | null)?.openLeadId;
    if (!openLeadId) return;

    let cancelled = false;

    const openRequestedLead = async () => {
      const target = leads.find((lead) => lead.id === openLeadId);
      if (target) {
        openEditDrawer(target);
        navigate(location.pathname, { replace: true, state: {} });
        return;
      }

      try {
        const response = await getLeadById(openLeadId);
        if (cancelled) return;
        if (response?.data) {
          openEditDrawer(response.data);
        }
      } catch (error: any) {
        if (cancelled) return;
        const fromQuickAdd = (location.state as { fromQuickAdd?: boolean } | null)?.fromQuickAdd;
        if (!fromQuickAdd) {
          toast.error(error?.response?.data?.message || 'Requested lead is not available with your current access.');
        }
      } finally {
        if (!cancelled) {
          navigate(location.pathname, { replace: true, state: {} });
        }
      }
    };

    void openRequestedLead();

    return () => {
      cancelled = true;
    };
  }, [leads, location.pathname, location.state, navigate, openEditDrawer]);

  const totalLeads = data?.pagination?.total || 0;
  const expectedRevenue = data?.expectedRevenue || 0;
  const dueTodayCount = useMemo(
    () =>
      leads.filter((lead) => {
        if (!lead.nextFollowUpAt) return false;
        return new Date(lead.nextFollowUpAt).toDateString() === new Date().toDateString();
      }).length,
    [leads],
  );

  const openLeadCount = useMemo(() => leads.filter((lead) => !lead.isClosed && !lead.isLOB).length, [leads]);

  const handleExportCsv = useCallback((fields: string[]) => {
    exportMutation.mutate({
      search: search || undefined,
      stage: filters.stage || undefined,
      assignedTo: filters.assignedTo || undefined,
      source: filters.source || undefined,
      officeId: showOfficeFilter ? filters.officeId || undefined : undefined,
      status: filters.status || undefined,
      starred: filters.starred && filters.starred !== 'ALL' ? filters.starred : undefined,
      callActivity: toCallActivityParam(filters.callActivity),
      includeArchived: exportIncludeArchived,
      fields: fields.length > 0 ? fields.join(',') : undefined,
    }, {
      onSuccess: () => setExportModalState(prev => ({ ...prev, isOpen: false }))
    });
  }, [exportMutation, exportIncludeArchived, filters.assignedTo, filters.officeId, filters.source, filters.stage, filters.status, filters.starred, filters.callActivity, search, showOfficeFilter]);

  const handleExportXlsx = useCallback((fields: string[]) => {
    exportXlsxMutation.mutate({
      search: search || undefined,
      stage: filters.stage || undefined,
      assignedTo: filters.assignedTo || undefined,
      source: filters.source || undefined,
      officeId: showOfficeFilter ? filters.officeId || undefined : undefined,
      status: filters.status || undefined,
      starred: filters.starred && filters.starred !== 'ALL' ? filters.starred : undefined,
      callActivity: toCallActivityParam(filters.callActivity),
      includeArchived: exportIncludeArchived,
      fields: fields.length > 0 ? fields.join(',') : undefined,
    }, {
      onSuccess: () => setExportModalState(prev => ({ ...prev, isOpen: false }))
    });
  }, [exportXlsxMutation, exportIncludeArchived, filters.assignedTo, filters.officeId, filters.source, filters.stage, filters.status, filters.starred, filters.callActivity, search, showOfficeFilter]);

  const handleImportClick = useCallback(() => {
    navigate('/leads/import');
  }, [navigate]);

  const handleImportFileChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    // Unused now since Import redirects to its own page, but keeping to avoid TS errors if leftover
  }, []);

  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [isSelectionMode, setIsSelectionMode] = useState(false);

  // Selection should persist across pages, only reset manually or after a successful action
  useEffect(() => {
    if (leads.length === 0 && !isLoading) {
      setSelectedLeadIds([]);
      setIsSelectionMode(false);
    }
  }, [leads.length, isLoading]);

  const handleToggleSelectionMode = useCallback(() => {
    setIsSelectionMode((prev) => {
      if (prev) {
        setSelectedLeadIds([]);
      }
      return !prev;
    });
  }, []);

  const handleToggleSelection = useCallback((id: string) => {
    setSelectedLeadIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const handleViewChange = useCallback(
    (next: LeadsView) => {
      setView(next);
      // Selection exists only in the list.
      setSelectedLeadIds([]);
      setIsSelectionMode(false);
    },
    [setView],
  );

  const handleSelectAll = useCallback(() => {
    const pageIds = (leads || []).map((l) => l.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedLeadIds.includes(id));
    if (allSelected) {
      setSelectedLeadIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedLeadIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  }, [leads, selectedLeadIds]);

  const handleBulkDeleteOpen = useCallback(() => {
    if (selectedLeadIds.length === 0) return;
    setDeleteModal({
      isOpen: true,
      lead: null,
      isBulk: true,
    });
  }, [selectedLeadIds.length]);

  const handleViewLead = useCallback((lead: LeadListItem) => {
    setViewLead(lead);
  }, []);

  const handleToggleLeadStar = useCallback(
    (lead: LeadListItem) => {
      const previousStarred = Boolean(lead.isStarred);
      const nextStarred = !previousStarred;
      setViewLead((current) => (current?.id === lead.id ? { ...current, isStarred: nextStarred } : current));
      toggleLeadStar(
        { id: lead.id, starred: nextStarred },
        {
          onError: () => {
            setViewLead((current) => (current?.id === lead.id ? { ...current, isStarred: previousStarred } : current));
          },
        },
      );
    },
    [toggleLeadStar],
  );

  const handleOpenHistory = useCallback((lead: LeadListItem) => setHistoryLeadId(lead.id), []);

  const handleCloseViewLead = useCallback(() => {
    setViewLead(null);
  }, []);

  const handleEditFromView = useCallback(
    (lead: LeadListItem) => {
      setViewLead(null);
      openEditDrawer(lead);
    },
    [openEditDrawer],
  );

  const handleDelete = useCallback(
    (lead: LeadListItem) => {
      setDeleteModal({ isOpen: true, lead, isBulk: false });
    },
    [],
  );

  const closeDeleteModal = useCallback(() => {
    if (deleteMutation.isPending || permanentDeleteMutation.isPending || bulkDeleteMutation.isPending) return;
    setDeleteModal({ isOpen: false, lead: null, isBulk: false });
  }, [deleteMutation.isPending, permanentDeleteMutation.isPending, bulkDeleteMutation.isPending]);

  const confirmArchive = useCallback(async () => {
    if (deleteModal.isBulk) {
      if (selectedLeadIds.length === 0) return;
      await bulkDeleteMutation.mutateAsync({ ids: selectedLeadIds, permanent: false });
      setSelectedLeadIds([]);
      setIsSelectionMode(false);
      setDeleteModal({ isOpen: false, lead: null, isBulk: false });
    } else if (deleteModal.lead) {
      await deleteMutation.mutateAsync(deleteModal.lead.id);
      setDeleteModal({ isOpen: false, lead: null, isBulk: false });
    }
  }, [deleteModal, selectedLeadIds, bulkDeleteMutation, deleteMutation]);

  const confirmPermanentDelete = useCallback(async () => {
    if (deleteModal.isBulk) {
      if (selectedLeadIds.length === 0) return;
      await bulkDeleteMutation.mutateAsync({ ids: selectedLeadIds, permanent: true });
      setSelectedLeadIds([]);
      setIsSelectionMode(false);
      setDeleteModal({ isOpen: false, lead: null, isBulk: false });
    } else if (deleteModal.lead) {
      await permanentDeleteMutation.mutateAsync(deleteModal.lead.id);
      setDeleteModal({ isOpen: false, lead: null, isBulk: false });
    }
  }, [deleteModal, selectedLeadIds, bulkDeleteMutation, permanentDeleteMutation]);

  const RevenueIcon = useMemo(() => {
    const code = getActiveCurrencyCode();
    if (code === 'INR') return IndianRupee;
    if (code === 'USD' || code === 'CAD' || code === 'AUD' || code === 'SGD') return DollarSign;
    if (code === 'EUR') return Euro;
    if (code === 'GBP') return PoundSterling;
    return CircleDollarSign;
  }, []);

  const stats = useMemo(
    () => [
      {
        label: 'Total Leads',
        value: totalLeads,
        icon: Users,
      },
      {
        label: 'Open Pipeline',
        value: openLeadCount,
        icon: Layers,
      },
      {
        label: 'Due Today',
        value: dueTodayCount,
        icon: CalendarClock,
      },
      {
        label: 'Expected Revenue',
        value: formatCurrency(expectedRevenue),
        icon: RevenueIcon,
      },
    ],
    [RevenueIcon, dueTodayCount, expectedRevenue, openLeadCount, totalLeads],
  );

  // After an inline change the rows stay visible while this view refreshes; only the cell shows progress.
  const tableLoading = isLoading || (isFetching && inlineEditView !== listView);
  const lobStageId = useMemo(
    () => meta?.stages?.find((stage) => stage.isLOB)?.id || '',
    [meta?.stages],
  );
  const lobReasonOptions = useMemo(
    () => (meta?.lobReasons || []).map((reason) => ({ value: reason.id, label: reason.label })),
    [meta?.lobReasons],
  );

  const closeSlaModal = useCallback(() => {
    if (slaModalLead?.id) {
      setDismissedSlaLeadIds((current) => (current.includes(slaModalLead.id) ? current : [...current, slaModalLead.id]));
    }
    setSlaModalLead(null);
  }, [slaModalLead?.id]);

  const handleExtendLeadSla = useCallback(
    async (extraDays: number) => {
      if (!slaModalLead) return;
      await extendLeadSlaMutation.mutateAsync({
        id: slaModalLead.id,
        payload: { extraDays },
      });
      setDismissedSlaLeadIds((current) => (current.includes(slaModalLead.id) ? current : [...current, slaModalLead.id]));
      setSlaModalLead(null);
    },
    [extendLeadSlaMutation, slaModalLead],
  );

  const handleMoveLeadToLob = useCallback(
    async (payload: { reasonId: string; remarks: string }) => {
      if (!slaModalLead) return;
      if (!lobStageId) {
        toast.error('LOB stage is not configured for this workspace yet.');
        return;
      }
      await changeStageMutation.mutateAsync({
        id: slaModalLead.id,
        payload: {
          stageId: lobStageId,
          reasonId: payload.reasonId,
          remarks: payload.remarks,
        },
      });
      setDismissedSlaLeadIds((current) => (current.includes(slaModalLead.id) ? current : [...current, slaModalLead.id]));
      setSlaModalLead(null);
    },
    [changeStageMutation, lobStageId, slaModalLead],
  );

  return (
    <DashboardLayout>
      <div className="relative flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar p-3.5 sm:p-5 lg:p-6">
        <div className="mx-auto max-w-[1560px] space-y-4">
          {/* Page Header */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="ui-page-title">All Leads</h1>
                <span className="text-sm text-ink-faint">
                  {totalLeads} total leads
                </span>

                {selectedLeadIds.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="inline-flex items-center gap-2 rounded-control bg-brand-soft px-2.5 py-1 text-sm font-medium text-emerald-900"
                  >
                    <span>{selectedLeadIds.length} Selected</span>
                    <button
                      type="button"
                      onClick={() => useLeadStore.getState().openBulkEditDrawer()}
                      className="text-emerald-700 hover:text-emerald-900 font-semibold cursor-pointer"
                    >
                      Edit
                    </button>
                    <span className="text-emerald-300">|</span>
                    <button
                      type="button"
                      onClick={handleBulkDeleteOpen}
                      disabled={bulkDeleteMutation.isPending}
                      className="text-red-700 hover:text-red-800 font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {bulkDeleteMutation.isPending ? 'Processing...' : 'Delete'}
                    </button>
                  </motion.div>
                )}
              </div>
            </div>

            {/* Action Toolbar */}
            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label="View" className="inline-flex h-10 items-center gap-0.5 rounded-control border border-accent/25 bg-white p-0.5 sm:h-9">
                {VIEW_OPTIONS.map(({ value, label, icon: Icon }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => handleViewChange(value)}
                    aria-pressed={view === value}
                    className={`inline-flex h-full cursor-pointer items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                      view === value ? 'bg-accent-soft text-emerald-900' : 'text-ink-soft hover:text-ink'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {!isPipeline && (
                <button
                  type="button"
                  onClick={handleToggleSelectionMode}
                  className={`ui-btn ${isSelectionMode ? 'border-emerald-700 bg-brand-soft text-emerald-900' : 'ui-btn-secondary'}`}
                >
                  <span>{isSelectionMode ? 'Cancel Selection' : 'Select'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleImportClick}
                className="ui-btn ui-btn-secondary"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Import</span>
              </button>

              <div className="relative" ref={exportMenuRef}>
                <button
                  type="button"
                  onClick={() => setIsExportOpen(!isExportOpen)}
                  disabled={exportMutation.isPending || exportXlsxMutation.isPending}
                  className="ui-btn ui-btn-secondary"
                  title="Export leads to Excel or CSV"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {exportMutation.isPending || exportXlsxMutation.isPending
                      ? 'Exporting…'
                      : 'Export'}
                  </span>
                </button>

                <AnimatePresence>
                  {isExportOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.12 }}
                      className="ui-float absolute left-0 z-50 mt-1.5 w-60 p-1.5 focus:outline-none sm:left-auto sm:right-0"
                    >
                      <label className="flex items-center gap-2 px-2.5 py-2 text-sm text-ink-soft border-b border-line mb-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={exportIncludeArchived}
                          onChange={(event) => setExportIncludeArchived(event.target.checked)}
                          className="h-3.5 w-3.5 rounded border-gray-300 text-emerald-700 focus:ring-emerald-500"
                        />
                        <span>Include archived leads</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setIsExportOpen(false);
                          setExportModalState({ isOpen: true, format: 'xlsx' });
                        }}
                        disabled={exportMutation.isPending || exportXlsxMutation.isPending}
                        className="flex w-full items-center gap-2 rounded-control px-2.5 py-2 text-left text-sm text-gray-700 outline-none hover:bg-accent-faint hover:text-ink focus-visible:ring-2 focus-visible:ring-emerald-500 transition-colors cursor-pointer"
                      >
                        <span>Excel Workbook (.xlsx)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsExportOpen(false);
                          setExportModalState({ isOpen: true, format: 'csv' });
                        }}
                        disabled={exportMutation.isPending || exportXlsxMutation.isPending}
                        className="flex w-full items-center gap-2 rounded-control px-2.5 py-2 text-left text-sm text-gray-700 outline-none hover:bg-accent-faint hover:text-ink focus-visible:ring-2 focus-visible:ring-emerald-500 transition-colors cursor-pointer"
                      >
                        <span>CSV (.csv)</span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {!isPipeline && (
                <button
                  type="button"
                  onClick={() => setIsColumnsModalOpen(true)}
                  className="ui-btn ui-btn-secondary"
                >
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  <span>Columns</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowFilters((value) => !value)}
                aria-expanded={showFilters}
                aria-controls={showFilters ? filterPanelId : undefined}
                className={`ui-btn ${showFilters ? 'border-emerald-700 bg-brand-soft text-emerald-900' : 'ui-btn-secondary'}`}
              >
                <Filter className="h-4 w-4" aria-hidden="true" />
                <span>Filters</span>
                {panelFilterCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-xs font-bold text-white">
                    {panelFilterCount}
                    <span className="sr-only"> active</span>
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={openCreateDrawer}
                className="ui-btn ui-btn-primary"
              >
                <Plus className="h-4 w-4" />
                <span>New Lead</span>
              </button>
            </div>
          </div>

          {/* Statistics */}
          <dl className="ui-stats grid-cols-2 xl:grid-cols-4">
            {stats.map(({ label, value, icon: Icon }) => (
              <div key={label} className="ui-stat ui-lift">
                <span className="ui-kpi-icon">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="flex w-full min-w-0 flex-col-reverse">
                  <dt className="truncate text-xs text-ink-soft" title={label}>{label}</dt>
                  <dd
                    className={`truncate font-bold tracking-tight text-ink tabular-nums ${getValueFontSize(value)}`}
                    title={String(value)}
                  >
                    {value}
                  </dd>
                </div>
              </div>
            ))}
          </dl>

          {/* Filter Toolbar */}
          <LeadFilters
            search={searchDraft}
            filters={displayedFilters}
            headerFilterOptions={headerFilterOptions}
            fallbackFilters={fallbackFilters}
            isPanelOpen={showFilters}
            panelId={filterPanelId}
            onSearchChange={setSearchDraft}
            onFilterChange={handleFilterChange}
            showOfficeFilter={showOfficeFilter}
            onReset={() => {
              setSearchDraft('');
              setSearch('');
              setFilters({
                stage: undefined,
                assignedTo: undefined,
                source: undefined,
                officeId: undefined,
                status: undefined,
                starred: 'ALL',
                callActivity: 'ALL',
                createdFrom: undefined,
                createdTo: undefined,
              });
            }}
          />

            {isPipeline ? (
              <LeadPipelineBoard
                stageFilter={filters.stage}
                stageMoves={stageMoves}
                getCellEdit={getCellEdit}
                onView={handleViewLead}
                onToggleStar={handleToggleLeadStar}
                onEdit={openEditDrawer}
                onHistory={handleOpenHistory}
                onDelete={handleDelete}
              />
            ) : (
              <LeadsTable
                items={leads}
                isLoading={tableLoading}
                isError={isError}
                page={pagination.page}
                limit={pagination.limit}
                total={pagination.total}
                totalPages={pagination.totalPages}
                isSelectionMode={isSelectionMode}
                selectedIds={selectedLeadIds}
                visibleColumns={visibleColumns}
                columnFilters={columnFilters}
                getCellEdit={getCellEdit}
                onToggleSelection={handleToggleSelection}
                onSelectAll={handleSelectAll}
                onPageChange={(value: number) => setPagination({ page: value })}
                onLimitChange={(value: number) => setPagination({ limit: value, page: 1 })}
                onView={handleViewLead}
                onToggleStar={handleToggleLeadStar}
                onEdit={openEditDrawer}
                onHistory={handleOpenHistory}
                onDelete={handleDelete}
              />
            )}
          </div>
        </div>

        <LeadTableColumnsModal
          isOpen={isColumnsModalOpen}
          onClose={() => setIsColumnsModalOpen(false)}
          allColumns={allColumns}
          selectedKeys={selectedKeys}
          onSave={saveColumns}
          onReset={resetToDefault}
        />

        <Suspense fallback={null}>
          <LeadFormDrawer
            isOpen={drawerState.isOpen}
            mode={drawerState.mode}
            lead={selectedLead}
            selectedLeadIds={selectedLeadIds}
            onClose={closeDrawer}
            onSuccess={() => setSelectedLeadIds([])}
          />
          <LeadViewDrawer
            isOpen={Boolean(viewLead)}
            lead={viewLead}
            onClose={handleCloseViewLead}
            onEdit={handleEditFromView}
            onToggleStar={handleToggleLeadStar}
          />
          <LeadHistoryDrawer
            isOpen={!!historyLeadId}
            leadId={historyLeadId}
            onClose={() => setHistoryLeadId(null)}
          />
        </Suspense>

        <DeleteLeadModal
          isOpen={deleteModal.isOpen}
          leadName={deleteModal.isBulk ? `${selectedLeadIds.length} selected leads` : deleteModal.lead?.name || 'this lead'}
          isArchiving={!!(deleteMutation.isPending || (deleteModal.isBulk && bulkDeleteMutation.isPending))}
          isPermanentlyDeleting={!!(permanentDeleteMutation.isPending || (deleteModal.isBulk && bulkDeleteMutation.isPending))}
          onClose={closeDeleteModal}
          onArchive={confirmArchive}
          onPermanentDelete={confirmPermanentDelete}
        />

        {stageChange && meta && (
          <LeadStageChangeFlow
            key={`${stageChange.lead.id}:${stageChange.stageId}`}
            lead={stageChange.lead}
            targetStageId={stageChange.stageId}
            stageOptions={meta.stages}
            lobReasons={meta.lobReasons}
            onSubmit={submitStageChange}
            onCancel={cancelStageChange}
          />
        )}

        {reopenRequest && meta && (
          <ReopenLeadModal
            key={reopenRequest.lead.id}
            lead={reopenRequest.lead}
            stages={meta.stages}
            initialStageId={reopenRequest.stageId}
            onClose={closeReopen}
            onSubmit={keepRowsVisible}
          />
        )}

        <LeadSlaDecisionModal
          isOpen={Boolean(slaModalLead)}
          lead={slaModalLead}
          isSubmitting={changeStageMutation.isPending || extendLeadSlaMutation.isPending}
          lobReasonOptions={lobReasonOptions}
          onClose={closeSlaModal}
          onExtend={handleExtendLeadSla}
          onMoveToLob={handleMoveLeadToLob}
        />

        <ExportLeadsModal
          isOpen={exportModalState.isOpen}
          onClose={() => setExportModalState(prev => ({ ...prev, isOpen: false }))}
          isExporting={exportMutation.isPending || exportXlsxMutation.isPending}
          isImportingToSheets={importToSheetsMutation.isPending}
          exportFormatLabel={exportModalState.format === 'csv' ? 'CSV' : 'Excel'}
          onImportToSheets={(fields) => importToSheetsMutation.mutate(fields)}
          onExport={(fields) => {
            if (exportModalState.format === 'csv') handleExportCsv(fields);
            else handleExportXlsx(fields);
          }}
        />
      </DashboardLayout>
    );
};

export default LeadsPage;
