import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarClock, CheckCircle2, Loader2, Plus } from 'lucide-react';
import DashboardLayout from '../../../components/dashboard/DashboardLayout';
import TargetCycleModal from './TargetCycleModal';
import TargetCycleTable from './TargetCycleTable';
import { useTargetCycleStore } from './targetCycle.store';
import {
  useCreateTargetCycleMutation,
  useDeleteTargetCycleMutation,
  useUpdateTargetCycleMutation,
} from './useTargetCycleMutation';
import { useTargetCyclesQuery } from './useTargetCycleQuery';
import type { PerformanceTargetCyclePayload } from './PerformanceTargetCycleForm';
import type { TargetCycle, TargetCycleStatus } from './types';
import DialogFrame from '../../../components/common/DialogFrame';

const TargetCyclePage: React.FC = () => {
  const [searchDraft, setSearchDraft] = useState('');

  const {
    targetCycles,
    filters,
    search,
    pagination,
    formState,
    deleteCandidate,
    setTargetCycles,
    setSearch,
    setFilters,
    setPagination,
    setFormState,
    setDeleteCandidate,
    resetForm,
  } = useTargetCycleStore();

  const { data, isLoading, isFetching } = useTargetCyclesQuery();
  const createMutation = useCreateTargetCycleMutation();
  const updateMutation = useUpdateTargetCycleMutation();
  const deleteMutation = useDeleteTargetCycleMutation();

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchDraft.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchDraft, setSearch]);

  useEffect(() => {
    setSearchDraft(search);
  }, [search]);

  useEffect(() => {
    if (!data) return;
    setTargetCycles(data.data || []);
    setPagination({
      total: data.pagination?.total || 0,
      totalPages: data.pagination?.totalPages || 1,
    });
  }, [data, setPagination, setTargetCycles]);

  const total = data?.pagination?.total || 0;
  const activeCount = useMemo(() => targetCycles.filter((item) => item.status === 'ACTIVE').length, [targetCycles]);
  const stats = useMemo(
    () => [
      { label: 'Total Cycles', value: total, icon: CalendarClock },
      { label: 'Active Cycles', value: activeCount, icon: CheckCircle2 },
      { label: 'Inactive Cycles', value: Math.max(0, total - activeCount), icon: CalendarClock },
    ],
    [activeCount, total],
  );

  const openCreateModal = useCallback(() => {
    setFormState({ mode: 'create', selectedCycle: null, isModalOpen: true });
  }, [setFormState]);

  const openEditModal = useCallback(
    (cycle: TargetCycle) => {
      setFormState({ mode: 'edit', selectedCycle: cycle, isModalOpen: true });
    },
    [setFormState],
  );

  const closeModal = useCallback(() => {
    resetForm();
  }, [resetForm]);

  const handleSubmit = useCallback(
    async (payload: PerformanceTargetCyclePayload) => {
      try {
        if (formState.mode === 'edit' && formState.selectedCycle) {
          await updateMutation.mutateAsync({
            id: formState.selectedCycle.id,
            payload,
          });
        } else {
          await createMutation.mutateAsync(payload);
        }
        resetForm();
      } catch (error) {
        // Promise rejection handled to prevent console error; interceptor toasts it
      }
    },
    [createMutation, formState.mode, formState.selectedCycle, resetForm, updateMutation],
  );

  const handleDeleteConfirm = useCallback(async () => {
    if (!deleteCandidate) return;
    await deleteMutation.mutateAsync(deleteCandidate.id);
    setDeleteCandidate(null);
  }, [deleteCandidate, deleteMutation, setDeleteCandidate]);

  return (
    <DashboardLayout>
        <div className="flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar relative p-4 md:p-8">
          <div className="max-w-[1420px] mx-auto space-y-6 md:space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
                <h1 className="ui-page-title">Target Cycle</h1>
                <p className="text-sm text-ink-faint mt-1">Configure monthly working cycles</p>
              </motion.div>

              <motion.button
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                onClick={openCreateModal}
                className="ui-btn ui-btn-primary w-full md:w-auto"
              >
                <Plus className="w-4 h-4" />
                Create Target Cycle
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

            <TargetCycleTable
              items={targetCycles}
              isLoading={isLoading || isFetching}
              search={searchDraft}
              status={filters.status}
              page={pagination.page}
              limit={pagination.limit}
              total={total}
              totalPages={data?.pagination?.totalPages || 1}
              onSearchChange={setSearchDraft}
              onStatusChange={(value?: TargetCycleStatus) => setFilters({ status: value })}
              onPageChange={(value) => setPagination({ page: value })}
              onEdit={openEditModal}
              onDelete={(cycle) => setDeleteCandidate(cycle)}
            />
          </div>
        </div>

      <TargetCycleModal
        isOpen={formState.isModalOpen}
        mode={formState.mode}
        selectedCycle={formState.selectedCycle}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onClose={closeModal}
        onSubmit={handleSubmit}
      />

      <AnimatePresence>
        {deleteCandidate ? (
          <DialogFrame
            labelledBy="target-cycle-delete-title"
            onDismiss={() => setDeleteCandidate(null)}
            className="max-w-md p-5"
          >
            <h3 id="target-cycle-delete-title" className="ui-section-title">Delete target cycle?</h3>
            <p className="text-sm text-ink-faint mt-1">
              This will soft-delete <span className="font-medium text-gray-700">{deleteCandidate.name}</span>.
            </p>
            <div className="mt-5 flex flex-col sm:flex-row gap-3">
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
                {deleteMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                Delete
              </button>
            </div>
          </DialogFrame>
        ) : null}
      </AnimatePresence>
    </DashboardLayout>
  );
};

export default TargetCyclePage;
