import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Activity, CheckCircle, Plus, Workflow } from 'lucide-react';
import DashboardLayout from '../components/dashboard/DashboardLayout';
import LeadStagesTable from '../components/admin/lead-stages/LeadStagesTable';
import CreateLeadStageModal from '../components/admin/lead-stages/CreateLeadStageModal';
import EditLeadStageModal from '../components/admin/lead-stages/EditLeadStageModal';
import DeleteLeadStageModal from '../components/admin/lead-stages/DeleteLeadStageModal';
import useLeadStageStore from '../store/leadStageStore';
import { useLeadStagesQuery } from '../hooks/useLeadStagesQuery';
import { useDeleteLeadStageMutation, useUpdateLeadStageMutation } from '../hooks/useLeadStageMutations';
import { LeadStage } from '../types/leadStage.types';

const LeadStagesListPage: React.FC = () => {
  const {
    search,
    filters,
    pagination,
    selectedStage,
    uiState,
    setSearch,
    setFilters,
    setPagination,
    setSelectedStage,
    setLeadStages,
    setUIState,
  } = useLeadStageStore();
  const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; stage: LeadStage | null }>({
    isOpen: false,
    stage: null,
  });

  const [searchDraft, setSearchDraft] = useState(search);
  const { data, isLoading, isFetching } = useLeadStagesQuery();
  const updateStage = useUpdateLeadStageMutation();
  const deleteStage = useDeleteLeadStageMutation();

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchDraft.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchDraft, setSearch]);

  useEffect(() => {
    if (!data) return;
    setLeadStages(data.data || []);
    setPagination({
      total: data.pagination?.total || 0,
      totalPages: data.pagination?.totalPages || 1,
    });
  }, [data, setLeadStages, setPagination]);

  const records = data?.data || [];
  const total = data?.pagination?.total || 0;
  const activeCount = useMemo(() => records.filter((item) => item.status === 'ACTIVE').length, [records]);

  const stats = useMemo(
    () => [
      { label: 'Total Stages', value: total, icon: Workflow },
      { label: 'Active Stages', value: activeCount, icon: CheckCircle },
      { label: 'Inactive Stages', value: Math.max(0, total - activeCount), icon: Activity },
    ],
    [activeCount, total],
  );

  const openCreateModal = useCallback(() => setUIState({ isCreateModalOpen: true }), [setUIState]);
  const closeCreateModal = useCallback(() => setUIState({ isCreateModalOpen: false }), [setUIState]);
  const closeEditModal = useCallback(() => setUIState({ isEditModalOpen: false }), [setUIState]);

  const handleEdit = useCallback(
    (stage: LeadStage) => {
      setSelectedStage(stage);
      setUIState({ isEditModalOpen: true });
    },
    [setSelectedStage, setUIState],
  );

  const handleDelete = useCallback(
    (stage: LeadStage) => {
      setDeleteModal({ isOpen: true, stage });
    },
    [],
  );

  const confirmDelete = useCallback(async () => {
    if (!deleteModal.stage) return;
    try {
      await deleteStage.mutateAsync(deleteModal.stage.id);
      setDeleteModal({ isOpen: false, stage: null });
    } catch {
      // Error handles by mutation
    }
  }, [deleteModal.stage, deleteStage]);

  const handleToggleStatus = useCallback(
    (stage: LeadStage) => {
      updateStage.mutate({
        id: stage.id,
        data: {
          status: stage.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
        },
      });
    },
    [updateStage],
  );

  const tableLoading = isLoading || isFetching;

  return (
    <DashboardLayout>
      <div className="flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar relative p-3.5 sm:p-5 lg:p-6">
        <div className="max-w-[1560px] mx-auto space-y-3.5 sm:space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}>
              <h1 className="ui-page-title">Lead Stages</h1>
              <p className="text-xs text-ink-faint max-w-lg mt-0.5">Configure pipeline stages that drive sales progression and reporting flow.</p>
            </motion.div>

            <motion.button
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              onClick={openCreateModal}
              className="ui-btn ui-btn-primary shrink-0"
              aria-label="Create lead stage"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Lead Stage</span>
            </motion.button>
          </div>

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

          <LeadStagesTable
            items={records}
            isLoading={tableLoading}
            search={searchDraft}
            status={filters.status}
            page={pagination.page}
            limit={pagination.limit}
            total={total}
            totalPages={data?.pagination?.totalPages || 1}
            onSearchChange={setSearchDraft}
            onStatusChange={(value) => setFilters({ status: value })}
            onPageChange={(value) => setPagination({ page: value })}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onToggleStatus={handleToggleStatus}
          />
        </div>
      </div>
      <CreateLeadStageModal isOpen={uiState.isCreateModalOpen} onClose={closeCreateModal} />
      <EditLeadStageModal isOpen={uiState.isEditModalOpen} onClose={closeEditModal} leadStage={selectedStage} />
      <DeleteLeadStageModal
        isOpen={deleteModal.isOpen}
        stageName={deleteModal.stage?.name || ''}
        isDeleting={deleteStage.isPending}
        onClose={() => setDeleteModal({ isOpen: false, stage: null })}
        onConfirm={confirmDelete}
      />
    </DashboardLayout>
  );
};

export default LeadStagesListPage;
