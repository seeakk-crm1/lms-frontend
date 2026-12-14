import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Download, Filter, WalletCards, CheckCircle2, XCircle, BriefcaseBusiness } from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import { useClosedLeadsQuery, useExportClosedLeads } from '../../hooks/useClosedLeads';
import { useLeadMetaQuery } from '../../hooks/useLeads';
import useClosedLeadsStore from '../../store/closedLeadsStore';
import useAuthStore from '../../store/useAuthStore';
import type { LeadListItem } from '../../types/lead.types';
import ClosedLeadFilters from './components/ClosedLeadFilters';
import ClosedLeadsTable from './components/ClosedLeadsTable';
import { ExportLeadsModal } from './components/ExportLeadsModal';
import ReopenLeadModal from './components/ReopenLeadModal';
import { lazyWithChunkRecovery } from '../../utils/chunkLoadRecovery';
import { canUseOfficeFilter } from '../../utils/officeFilterAccess';
import { hasPermission } from '../../utils/permissions';

const LeadViewDrawer = lazyWithChunkRecovery(() => import('./components/LeadViewDrawer'));

import { formatCurrency } from '../../utils/currency';

const ClosedLeadsPage: React.FC = () => {
  const [showFilters, setShowFilters] = useState(true);
  const [searchDraft, setSearchDraft] = useState('');
  const [reopenModalLead, setReopenModalLead] = useState<LeadListItem | null>(null);
  const [viewDrawer, setViewDrawer] = useState<{ lead: LeadListItem | null; tab: 'overview' | 'history' }>({
    lead: null,
    tab: 'overview',
  });

  const { user } = useAuthStore();
  const {
    leads,
    filters,
    search,
    pagination,
    setLeads,
    setFilters,
    setSearch,
    setPagination,
    setSelectedLead,
  } = useClosedLeadsStore();

  const { data, isLoading, isFetching } = useClosedLeadsQuery();
  const { data: meta } = useLeadMetaQuery();
  const exportMutation = useExportClosedLeads();
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  useEffect(() => {
    setSearchDraft(search);
  }, [search]);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchDraft.trim()), 320);
    return () => window.clearTimeout(timer);
  }, [searchDraft, setSearch]);

  useEffect(() => {
    if (!data) return;
    setLeads(data.data || []);
    setPagination(data.pagination || {});
  }, [data, setLeads, setPagination]);

  const canReopen = hasPermission(user, 'LEADS_REOPEN');
  const showOfficeFilter = canUseOfficeFilter(user);

  const totalClosed = data?.pagination?.total || 0;
  const wonRevenue = useMemo(
    () => leads.filter((lead) => lead.closureType === 'WON' || lead.isClosed).reduce((sum, lead) => sum + (lead.totalAmount || lead.generatedRevenue || 0), 0),
    [leads],
  );
  const lostCount = useMemo(() => leads.filter((lead) => lead.closureType === 'LOST').length, [leads]);

  const handleExport = useCallback((fields: string[]) => {
    exportMutation.mutate({
      search: search || undefined,
      assignedTo: filters.assignedTo || undefined,
      source: filters.source || undefined,
      officeId: showOfficeFilter ? filters.officeId || undefined : undefined,
      closureType: filters.closureType || undefined,
      dateFrom: filters.dateFrom || undefined,
      dateTo: filters.dateTo || undefined,
      minRevenue: filters.minRevenue ? Number(filters.minRevenue) : undefined,
      maxRevenue: filters.maxRevenue ? Number(filters.maxRevenue) : undefined,
      fields: fields.length > 0 ? fields.join(',') : undefined,
    }, {
      onSuccess: () => setIsExportModalOpen(false)
    });
  }, [exportMutation, filters, search, showOfficeFilter]);

  const handleView = useCallback(
    (lead: LeadListItem, tab: 'overview' | 'history' = 'overview') => {
      setSelectedLead(lead);
      setViewDrawer({ lead, tab });
    },
    [setSelectedLead],
  );

  const closeDrawer = useCallback(() => {
    setSelectedLead(null);
    setViewDrawer({ lead: null, tab: 'overview' });
  }, [setSelectedLead]);

  const closeReopenModal = useCallback(() => setReopenModalLead(null), []);

  const stats = useMemo(
    () => [
      {
        label: 'Closed Leads',
        value: totalClosed,
        icon: BriefcaseBusiness,
      },
      {
        label: 'Won Revenue',
        value: formatCurrency(wonRevenue),
        icon: CheckCircle2,
      },
      {
        label: 'Lost Deals',
        value: lostCount,
        icon: XCircle,
      },
    ],
    [lostCount, totalClosed, wonRevenue],
  );

  const tableLoading = isLoading || isFetching;

  return (
    <DashboardLayout>
      <div className="relative flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar p-3.5 sm:p-5 lg:p-6">

        <div className="mx-auto max-w-[1560px] space-y-3.5 sm:space-y-4">
          {/* Header */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h1 className="ui-page-title">Closed Leads</h1>
              <p className="mt-0.5 text-xs text-ink-faint">
                Revenue outcomes, closure decisions, and reopen controls in one audit-ready view.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsExportModalOpen(true)}
                disabled={exportMutation.isPending}
                className="ui-btn ui-btn-secondary"
              >
                <Download className="h-4 w-4" />
                <span>{exportMutation.isPending ? 'Exporting…' : 'Export'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowFilters((value) => !value)}
                className={`ui-btn ui-btn-secondary ${showFilters ? 'border-accent/60 bg-accent-soft text-emerald-900' : ''}`}
              >
                <Filter className="h-4 w-4" />
                <span>Filters</span>
              </button>
            </div>
          </div>

          {/* Stats Cards */}
          <dl className="ui-stats sm:grid-cols-3">
            {stats.map(({ label, value, icon: Icon }) => (
              <div key={label} className="ui-stat max-sm:flex-row max-sm:items-center">
                <span className="ui-kpi-icon">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <div className="flex min-w-0 flex-col-reverse">
                  <dt className="text-xs text-ink-soft">{label}</dt>
                  <dd className="truncate text-2xl font-bold text-ink tabular-nums" title={String(value)}>
                    {value}
                  </dd>
                </div>
              </div>
            ))}
          </dl>

            {showFilters ? (
              <ClosedLeadFilters
                search={searchDraft}
                filters={filters}
                meta={meta}
                onSearchChange={setSearchDraft}
                onFilterChange={(patch) => setFilters(showOfficeFilter ? patch : { ...patch, officeId: undefined })}
                showOfficeFilter={showOfficeFilter}
                onReset={() => {
                  setSearchDraft('');
                  setSearch('');
                  setFilters({
                    assignedTo: undefined,
                    source: undefined,
                    officeId: undefined,
                    closureType: undefined,
                    dateFrom: undefined,
                    dateTo: undefined,
                    minRevenue: undefined,
                    maxRevenue: undefined,
                  });
                }}
              />
            ) : null}

            <ClosedLeadsTable
              items={leads}
              isLoading={tableLoading}
              page={pagination.page}
              limit={pagination.limit}
              total={pagination.total}
              totalPages={pagination.totalPages}
              canReopen={canReopen}
              onPageChange={(value) => setPagination({ page: value })}
              onView={handleView}
              onReopen={setReopenModalLead}
            />
          </div>
        </div>

      {reopenModalLead && (
        <ReopenLeadModal
          key={reopenModalLead.id}
          lead={reopenModalLead}
          stages={meta?.stages || []}
          onClose={closeReopenModal}
        />
      )}

        <ExportLeadsModal
          isOpen={isExportModalOpen}
          onClose={() => setIsExportModalOpen(false)}
          isExporting={exportMutation.isPending}
          exportFormatLabel="CSV"
          onExport={handleExport}
        />

      <Suspense fallback={null}>
        <LeadViewDrawer
          isOpen={Boolean(viewDrawer.lead)}
          lead={viewDrawer.lead}
          initialTab={viewDrawer.tab}
          onClose={closeDrawer}
        />
      </Suspense>
    </DashboardLayout>
  );
};

export default ClosedLeadsPage;
