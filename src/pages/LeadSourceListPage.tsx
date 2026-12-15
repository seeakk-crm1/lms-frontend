import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Activity, CheckCircle, Plus, Settings2 } from 'lucide-react';
import DashboardLayout from '../components/dashboard/DashboardLayout';
import CreateLeadSourceModal from '../components/admin/lead-source/CreateLeadSourceModal';
import DeleteLeadSourceModal from '../components/admin/lead-source/DeleteLeadSourceModal';
import EditLeadSourceModal from '../components/admin/lead-source/EditLeadSourceModal';
import LeadSourceTable from '../components/admin/lead-source/LeadSourceTable';
import useLeadSourceStore from '../store/leadSourceStore';
import useAuthStore from '../store/useAuthStore';
import { useLeadSourcesQuery } from '../hooks/useLeadSourcesQuery';
import { useDeleteLeadSourceMutation, useToggleLeadSourceStatus } from '../hooks/useLeadSourceMutations';
import { LeadSource } from '../types/leadSource.types';

const roleKey = (role: unknown) =>
  String(typeof role === 'object' && role !== null ? (role as { name?: string }).name || '' : role || '')
    .toLowerCase()
    .trim()
    .replace(/[\s_-]+/g, '');

const permissionSet = (permissions: unknown): Set<string> => {
  if (!Array.isArray(permissions)) return new Set();
  return new Set(permissions.map((permission) => String(permission)));
};

const LeadSourceListPage: React.FC = () => {
  const [deleteCandidate, setDeleteCandidate] = useState<LeadSource | null>(null);
  const { user } = useAuthStore();

  const {
    search,
    filters,
    pagination,
    selectedLeadSource,
    uiState,
    setSearch,
    setFilters,
    setPagination,
    setSelectedLeadSource,
    setUIState,
    setLeadSources,
  } = useLeadSourceStore();

  const [searchDraft, setSearchDraft] = useState(search);
  const { data, isLoading, isFetching } = useLeadSourcesQuery();
  const toggleStatusMutation = useToggleLeadSourceStatus();
  const deleteLeadSourceMutation = useDeleteLeadSourceMutation();
  const normalizedRole = roleKey(user?.role);
  const permissions = useMemo(() => permissionSet(user?.permissions), [user?.permissions]);
  const isAdminRole = ['admin', 'administrator', 'superadmin'].includes(normalizedRole);
  const canView = isAdminRole || permissions.has('LEAD_SOURCES_VIEW') || permissions.has('SYSTEM_CONFIG');
  const canCreate = isAdminRole || permissions.has('LEAD_SOURCES_CREATE') || permissions.has('SYSTEM_CONFIG');
  const canEdit = isAdminRole || permissions.has('LEAD_SOURCES_EDIT') || permissions.has('SYSTEM_CONFIG');
  const canDelete = isAdminRole || permissions.has('LEAD_SOURCES_DELETE') || permissions.has('SYSTEM_CONFIG');

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchDraft.trim());
    }, 300);

    return () => clearTimeout(timer);
  }, [searchDraft, setSearch]);

  useEffect(() => {
    setSearchDraft(search);
  }, [search]);

  useEffect(() => {
    if (!data) return;
    setLeadSources(data.data || []);
    setPagination({
      total: data.pagination?.total || 0,
      totalPages: data.pagination?.totalPages || 1,
    });
  }, [data, setLeadSources, setPagination]);

  const records = data?.data || [];
  const total = data?.pagination?.total || 0;
  const activeCount = useMemo(() => records.filter((item) => item.status === 'ACTIVE').length, [records]);

  const stats = useMemo(
    () => [
      { label: 'Total Lead Sources', value: total, icon: Settings2 },
      { label: 'Active Sources', value: activeCount, icon: CheckCircle },
      { label: 'Inactive Sources', value: Math.max(0, total - activeCount), icon: Activity },
    ],
    [activeCount, total],
  );

  const openCreateModal = useCallback(() => {
    if (!canCreate) return;
    setUIState({ isCreateModalOpen: true });
  }, [canCreate, setUIState]);
  const closeCreateModal = useCallback(() => setUIState({ isCreateModalOpen: false }), [setUIState]);
  const closeEditModal = useCallback(() => setUIState({ isEditModalOpen: false }), [setUIState]);

  const handleEdit = useCallback(
    (item: LeadSource) => {
      if (!canEdit) return;
      setSelectedLeadSource(item);
      setUIState({ isEditModalOpen: true });
    },
    [canEdit, setSelectedLeadSource, setUIState],
  );

  const handleToggleStatus = useCallback(
    (id: string) => {
      if (!canEdit) return;
      toggleStatusMutation.mutate(id);
    },
    [canEdit, toggleStatusMutation],
  );

  const handleDeleteIntent = useCallback((item: LeadSource) => {
    if (!canDelete) return;
    setDeleteCandidate(item);
  }, [canDelete]);

  const handleDeleteConfirm = useCallback(async () => {
    if (!deleteCandidate) return;
    await deleteLeadSourceMutation.mutateAsync(deleteCandidate.id);
    setDeleteCandidate(null);
  }, [deleteCandidate, deleteLeadSourceMutation]);

  const handleStatusFilter = useCallback(
    (status?: 'ACTIVE' | 'INACTIVE') => {
      setFilters({ status });
    },
    [setFilters],
  );

  const tableLoading = isLoading || isFetching;

  return (
    <DashboardLayout>
      <div className="flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar relative p-4 md:p-8">
        <div className="max-w-[1400px] mx-auto space-y-6 md:space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
              <h1 className="ui-page-title">Lead Sources</h1>
              <p className="text-sm text-ink-faint max-w-lg mt-1">
                Manage acquisition channels used across lead creation, analytics, and ROI reporting.
              </p>
            </motion.div>

            {canCreate ? (
              <motion.button
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                onClick={openCreateModal}
                className="ui-btn ui-btn-primary"
                aria-label="Create lead source"
              >
                <Plus className="w-4 h-4" />
                <span>Create Lead Source</span>
              </motion.button>
            ) : null}
          </div>

          {!canView ? (
            <div className="rounded-surface border border-red-100 bg-red-50 px-6 py-8 text-sm font-medium text-red-700">
              Access denied. You do not have permission to view lead sources.
            </div>
          ) : null}

          <dl className="ui-stats sm:grid-cols-3">
            {stats.map((stat) => (
              <div key={stat.label} className="ui-stat max-sm:flex-row max-sm:items-center">
                <span className="ui-kpi-icon">
                  <stat.icon size={20} aria-hidden="true" />
                </span>
                <div className="flex min-w-0 flex-col-reverse">
                  <dt className="text-xs text-ink-soft">{stat.label}</dt>
                  <dd className="truncate text-2xl font-bold text-ink tabular-nums">{stat.value}</dd>
                </div>
              </div>
            ))}
          </dl>

          <LeadSourceTable
            items={records}
            isLoading={tableLoading}
            canEdit={canEdit}
            canDelete={canDelete}
            search={searchDraft}
            status={filters.status}
            page={pagination.page}
            limit={pagination.limit}
            total={total}
            totalPages={data?.pagination?.totalPages || 1}
            onSearchChange={setSearchDraft}
            onStatusChange={handleStatusFilter}
            onPageChange={(value) => setPagination({ page: value })}
            onEdit={handleEdit}
            onToggleStatus={handleToggleStatus}
            onDelete={handleDeleteIntent}
          />
        </div>
      </div>

      {canCreate ? <CreateLeadSourceModal isOpen={uiState.isCreateModalOpen} onClose={closeCreateModal} /> : null}

      {canEdit ? (
        <EditLeadSourceModal
          isOpen={uiState.isEditModalOpen}
          onClose={closeEditModal}
          leadSource={selectedLeadSource}
        />
      ) : null}

      {canDelete ? (
        <DeleteLeadSourceModal
          isOpen={Boolean(deleteCandidate)}
          sourceName={deleteCandidate?.name || 'this lead source'}
          isDeleting={deleteLeadSourceMutation.isPending}
          onClose={() => {
            if (!deleteLeadSourceMutation.isPending) {
              setDeleteCandidate(null);
            }
          }}
          onConfirm={handleDeleteConfirm}
        />
      ) : null}
    </DashboardLayout>
  );
};

export default LeadSourceListPage;
