import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { GitPullRequestCreate, Loader2, Plus, ShieldCheck } from 'lucide-react';
import DashboardLayout from '../../../components/dashboard/DashboardLayout';
import LeadLifeCycleTable from '../../../components/admin/lead-life-cycle/LeadLifeCycleTable';
import LeadLifeCycleFormModal from '../../../components/admin/lead-life-cycle/LeadLifeCycleFormModal';
import {
  useCreateLifeCycleMutation,
  useDeleteLifeCycleMutation,
  useUpdateLifeCycleMutation,
} from '../../../hooks/admin/lead-life-cycle/useLifeCycleMutations';
import {
  useLeadStageOptionsQuery,
  useLifeCyclesQuery,
} from '../../../hooks/admin/lead-life-cycle/useLifeCyclesQuery';
import { useLeadLifeCycleStore } from '../../../store/admin/lead-life-cycle/leadLifeCycleStore';
import type {
  LeadLifeCycle,
  LeadLifeCycleFormValues,
} from '../../../types/admin/lead-life-cycle/leadLifeCycle.types';
import DialogFrame from '../../../components/common/DialogFrame';

const LeadLifeCyclePage: React.FC = () => {
  const [searchDraft, setSearchDraft] = useState('');

  const {
    lifeCycles,
    selectedLifeCycle,
    pagination,
    search,
    formState,
    deleteCandidate,
    setLifeCycles,
    setSelected,
    setSearch,
    setPagination,
    setFormState,
    setDeleteCandidate,
    resetForm,
  } = useLeadLifeCycleStore();

  const lifeCyclesQuery = useLifeCyclesQuery();
  const stageOptionsQuery = useLeadStageOptionsQuery();
  const createMutation = useCreateLifeCycleMutation();
  const updateMutation = useUpdateLifeCycleMutation();
  const deleteMutation = useDeleteLifeCycleMutation();

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchDraft.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchDraft, setSearch]);

  useEffect(() => {
    setSearchDraft(search);
  }, [search]);

  useEffect(() => {
    if (!lifeCyclesQuery.data) return;
    setLifeCycles(lifeCyclesQuery.data.data.lifeCycles || []);
    setPagination({
      total: lifeCyclesQuery.data.pagination?.total || 0,
      totalPages: lifeCyclesQuery.data.pagination?.totalPages || 1,
    });
  }, [lifeCyclesQuery.data, setLifeCycles, setPagination]);

  const openCreate = useCallback(() => {
    setSelected(null);
    setFormState({ mode: 'create', isModalOpen: true });
  }, [setFormState, setSelected]);

  const openEdit = useCallback(
    (lifeCycle: LeadLifeCycle) => {
      setSelected(lifeCycle);
      setFormState({ mode: 'edit', isModalOpen: true });
    },
    [setFormState, setSelected],
  );

  const closeModal = useCallback(() => {
    resetForm();
  }, [resetForm]);

  const handleSubmit = useCallback(
    async (payload: LeadLifeCycleFormValues) => {
      if (formState.mode === 'edit' && selectedLifeCycle) {
        await updateMutation.mutateAsync({ id: selectedLifeCycle.id, payload });
      } else {
        await createMutation.mutateAsync(payload);
      }
      resetForm();
    },
    [createMutation, formState.mode, resetForm, selectedLifeCycle, updateMutation],
  );

  const handleDeleteConfirm = useCallback(async () => {
    if (!deleteCandidate) return;
    await deleteMutation.mutateAsync(deleteCandidate.id);
    setDeleteCandidate(null);
  }, [deleteCandidate, deleteMutation, setDeleteCandidate]);

  const total = lifeCyclesQuery.data?.pagination?.total || 0;
  const defaultCount = useMemo(() => lifeCycles.filter((item) => item.isDefault).length, [lifeCycles]);

  const stats = useMemo(
    () => [
      { label: 'Total Life Cycles', value: total, icon: GitPullRequestCreate },
      { label: 'Default Configured', value: defaultCount, icon: ShieldCheck },
      { label: 'Custom Workflows', value: Math.max(0, total - defaultCount), icon: GitPullRequestCreate },
    ],
    [defaultCount, total],
  );

  const existingNames = useMemo(() => lifeCycles.map((item) => item.name), [lifeCycles]);
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  return (
    <DashboardLayout>
        <div className="custom-scrollbar relative flex-1 overflow-x-hidden overflow-y-auto p-4 md:p-8">
          <div className="mx-auto max-w-[1420px] space-y-6 md:space-y-8">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
                <h1 className="ui-page-title">Lead Life Cycle</h1>
                <p className="mt-1 text-sm text-ink-faint">Configure lead movement paths and expected SLA timeline.</p>
              </motion.div>

              <motion.button
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                onClick={openCreate}
                className="ui-btn ui-btn-primary w-full md:w-auto"
              >
                <Plus className="h-4 w-4" />
                Create Life Cycle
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

            <LeadLifeCycleTable
              items={lifeCycles}
              isLoading={lifeCyclesQuery.isLoading || lifeCyclesQuery.isFetching}
              search={searchDraft}
              page={pagination.page}
              limit={pagination.limit}
              total={total}
              totalPages={lifeCyclesQuery.data?.pagination?.totalPages || 1}
              onSearchChange={setSearchDraft}
              onPageChange={(value) => setPagination({ page: value })}
              onEdit={openEdit}
              onDelete={(item) => setDeleteCandidate(item)}
              onCreate={openCreate}
            />
          </div>
        </div>

      <LeadLifeCycleFormModal
        isOpen={formState.isModalOpen}
        mode={formState.mode}
        selectedLifeCycle={selectedLifeCycle}
        stageOptions={stageOptionsQuery.data || []}
        existingNames={existingNames}
        isSubmitting={isSubmitting}
        isLoadingStages={stageOptionsQuery.isLoading || stageOptionsQuery.isFetching}
        onClose={closeModal}
        onSubmit={handleSubmit}
      />

      <AnimatePresence>
        {deleteCandidate ? (
          <DialogFrame
            labelledBy="life-cycle-delete-title"
            onDismiss={() => setDeleteCandidate(null)}
            className="max-w-md p-5"
          >
            <h3 id="life-cycle-delete-title" className="ui-section-title">Delete lead life cycle?</h3>
            <p className="mt-1 text-sm text-ink-faint">
              This will delete <span className="font-medium text-gray-700">{deleteCandidate.name}</span> if not used in leads.
            </p>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <button
                onClick={() => setDeleteCandidate(null)}
                className="ui-btn ui-btn-secondary flex-1"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteConfirm}
                disabled={deleteMutation.isPending}
                className="ui-btn ui-btn-danger flex-1"
              >
                {deleteMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Delete
              </button>
            </div>
          </DialogFrame>
        ) : null}
      </AnimatePresence>
    </DashboardLayout>
  );
};

export default LeadLifeCyclePage;
