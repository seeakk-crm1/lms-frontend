import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Activity, CheckCircle, ListFilter, Plus } from 'lucide-react';
import DashboardLayout from '../components/dashboard/DashboardLayout';
import StageRulesTable from '../components/admin/stage-rules/StageRulesTable';
import CreateStageRuleModal from '../components/admin/stage-rules/CreateStageRuleModal';
import EditStageRuleModal from '../components/admin/stage-rules/EditStageRuleModal';
import DeleteStageRuleModal from '../components/admin/stage-rules/DeleteStageRuleModal';
import useStageRuleStore from '../store/stageRuleStore';
import { useStageRulesQuery } from '../hooks/useStageRulesQuery';
import { useDeleteStageRuleMutation } from '../hooks/useStageRuleMutations';
import { StageRule } from '../types/stageRule.types';

const StageRulesListPage: React.FC = () => {

  const {
    search,
    filters,
    pagination,
    selectedRule,
    uiState,
    setSearch,
    setFilters,
    setPagination,
    setSelectedRule,
    setRules,
    setUIState,
  } = useStageRuleStore();

  const [searchDraft, setSearchDraft] = useState(search);
  const { data, isLoading, isFetching } = useStageRulesQuery();
  const deleteStageRuleMutation = useDeleteStageRuleMutation();

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchDraft.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchDraft, setSearch]);

  useEffect(() => {
    if (!data) return;
    setRules(data.data || []);
    setPagination({
      total: data.pagination?.total || 0,
      totalPages: data.pagination?.totalPages || 1,
    });
  }, [data, setPagination, setRules]);

  const records = data?.data || [];
  const total = data?.pagination?.total || 0;
  const activeCount = useMemo(() => records.filter((item) => item.status === 'ACTIVE').length, [records]);

  const stats = useMemo(
    () => [
      { label: 'Total Stage Rules', value: total, icon: ListFilter },
      { label: 'Active Rules', value: activeCount, icon: CheckCircle },
      { label: 'Inactive Rules', value: Math.max(0, total - activeCount), icon: Activity },
    ],
    [activeCount, total],
  );

  const openCreateModal = useCallback(() => setUIState({ isCreateModalOpen: true }), [setUIState]);
  const closeCreateModal = useCallback(() => setUIState({ isCreateModalOpen: false }), [setUIState]);
  const closeEditModal = useCallback(() => setUIState({ isEditModalOpen: false }), [setUIState]);
  const closeDeleteModal = useCallback(() => setUIState({ isDeleteModalOpen: false }), [setUIState]);

  const handleEdit = useCallback(
    (rule: StageRule) => {
      setSelectedRule(rule);
      setUIState({ isEditModalOpen: true });
    },
    [setSelectedRule, setUIState],
  );

  const handleDeleteIntent = useCallback(
    (rule: StageRule) => {
      setSelectedRule(rule);
      setUIState({ isDeleteModalOpen: true });
    },
    [setSelectedRule, setUIState],
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!selectedRule) return;
    try {
      await deleteStageRuleMutation.mutateAsync(selectedRule.id);
      closeDeleteModal();
      setSelectedRule(null);
    } catch {
      // Mutation hook handles toast
    }
  }, [closeDeleteModal, deleteStageRuleMutation, selectedRule, setSelectedRule]);

  const tableLoading = isLoading || isFetching;

  return (
    <DashboardLayout>
      <div className="flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar relative p-3.5 sm:p-5 lg:p-6">
        <div className="max-w-[1560px] mx-auto space-y-3.5 sm:space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}>
              <h1 className="ui-page-title">Stage Rules</h1>
              <p className="text-xs text-ink-faint max-w-lg mt-0.5">
                Configure dynamic form inputs shown during lead stage transitions.
              </p>
            </motion.div>

            <motion.button
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              onClick={openCreateModal}
              className="ui-btn ui-btn-primary shrink-0"
              aria-label="Create stage rule"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Stage Rules</span>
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

          <StageRulesTable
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
              onDelete={handleDeleteIntent}
            />
          </div>
        </div>

      <CreateStageRuleModal isOpen={uiState.isCreateModalOpen} onClose={closeCreateModal} />
      <EditStageRuleModal isOpen={uiState.isEditModalOpen} onClose={closeEditModal} stageRule={selectedRule} />
      <DeleteStageRuleModal
        isOpen={uiState.isDeleteModalOpen}
        ruleName={selectedRule?.name || 'this rule'}
        isDeleting={deleteStageRuleMutation.isPending}
        onClose={closeDeleteModal}
        onConfirm={handleConfirmDelete}
      />
    </DashboardLayout>
  );
};

export default StageRulesListPage;
