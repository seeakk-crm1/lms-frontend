import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Braces, CheckCircle2, Loader2, Plus } from 'lucide-react';
import DashboardLayout from '../../../components/dashboard/DashboardLayout';
import LeadDynamicsModal from './LeadDynamicsModal';
import LeadDynamicsTable from './LeadDynamicsTable';
import { useLeadDynamicsStore } from './leadDynamics.store';
import {
  useCreateFieldMutation,
  useDeleteFieldMutation,
  useUpdateFieldMutation,
} from './useLeadDynamicsMutation';
import { useLeadDynamicsQuery } from './useLeadDynamicsQuery';
import type { LeadDynamicField, LeadDynamicsFormValues } from './types';
import FieldHighlightConfigTab from './FieldHighlightConfigTab';
import DialogFrame from '../../../components/common/DialogFrame';

const LeadDynamicsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'fields' | 'highlights'>('fields');
  const [searchDraft, setSearchDraft] = useState('');

  const {
    fields,
    selectedField,
    modalState,
    deleteCandidate,
    filters,
    pagination,
    setFields,
    openModal,
    closeModal,
    resetForm,
    setDeleteCandidate,
    setFilters,
    setPagination,
  } = useLeadDynamicsStore();

  const { data, isLoading, isFetching } = useLeadDynamicsQuery();
  const createMutation = useCreateFieldMutation();
  const updateMutation = useUpdateFieldMutation();
  const deleteMutation = useDeleteFieldMutation();

  useEffect(() => {
    const timer = setTimeout(() => setFilters({ search: searchDraft.trim() }), 300);
    return () => clearTimeout(timer);
  }, [searchDraft, setFilters]);

  useEffect(() => {
    setSearchDraft(filters.search);
  }, [filters.search]);

  useEffect(() => {
    if (!data) return;
    setFields(data.data || []);
    setPagination({
      total: data.pagination?.total || 0,
      totalPages: data.pagination?.totalPages || 1,
    });
  }, [data, setFields, setPagination]);

  const total = data?.pagination?.total || 0;
  const activeCount = useMemo(() => fields.filter((item) => item.isActive).length, [fields]);
  const selectableCount = useMemo(
    () => fields.filter((item) => ['SELECT', 'RADIO', 'CHECKBOX'].includes(item.inputType)).length,
    [fields],
  );

  const stats = useMemo(
    () => [
      { label: 'Total Fields', value: total, icon: Braces },
      { label: 'Active Fields', value: activeCount, icon: CheckCircle2 },
      { label: 'Selectable Fields', value: selectableCount, icon: Braces },
    ],
    [activeCount, selectableCount, total],
  );

  const existingNames = useMemo(() => fields.map((item) => item.name), [fields]);
  const suggestedSortOrder = useMemo(
    () => (fields.length ? Math.max(...fields.map((item) => item.sortOrder)) + 1 : 1),
    [fields],
  );

  const openCreateModal = useCallback(() => openModal('create', null), [openModal]);
  const openEditModal = useCallback((field: LeadDynamicField) => openModal('edit', field), [openModal]);

  const handleSubmit = useCallback(
    async (payload: LeadDynamicsFormValues) => {
      try {
        if (modalState.mode === 'edit' && selectedField) {
          await updateMutation.mutateAsync({ id: selectedField.id, payload });
        } else {
          await createMutation.mutateAsync(payload);
        }
        resetForm();
      } catch {
        // Error toast is handled in mutation onError.
      }
    },
    [createMutation, modalState.mode, resetForm, selectedField, updateMutation],
  );

  const handleDeleteConfirm = useCallback(async () => {
    if (!deleteCandidate) return;
    try {
      await deleteMutation.mutateAsync(deleteCandidate.id);
      setDeleteCandidate(null);
    } catch {
      // Error toast is handled in mutation onError.
    }
  }, [deleteCandidate, deleteMutation, setDeleteCandidate]);

  return (
    <DashboardLayout>
        <div className="flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar relative p-4 md:p-8">
          <div className="max-w-[1420px] mx-auto space-y-6 md:space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
                <h1 className="ui-page-title">Lead Dynamics Fields</h1>
                <p className="text-sm text-ink-faint mt-1">Configure custom fields for lead forms</p>
              </motion.div>

              <motion.button
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                onClick={openCreateModal}
                className="ui-btn ui-btn-primary w-full md:w-auto"
              >
                <Plus className="w-4 h-4" />
                Add Field
              </motion.button>
            </div>

            <div className="flex border-b border-line mb-6">
              <button
                onClick={() => setActiveTab('fields')}
                className={`py-3 px-6 font-medium text-sm border-b-2 transition-colors ${
                  activeTab === 'fields'
                    ? 'border-emerald-600 text-emerald-800'
                    : 'border-transparent text-ink-faint hover:text-gray-700'
                }`}
              >
                Form Fields
              </button>
              <button
                onClick={() => setActiveTab('highlights')}
                className={`py-3 px-6 font-medium text-sm border-b-2 transition-colors ${
                  activeTab === 'highlights'
                    ? 'border-emerald-600 text-emerald-800'
                    : 'border-transparent text-ink-faint hover:text-gray-700'
                }`}
              >
                Re-Edit Highlights
              </button>
            </div>

            {activeTab === 'fields' ? (
              <>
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

            <LeadDynamicsTable
              items={fields}
              isLoading={isLoading || isFetching}
              search={searchDraft}
              status={filters.status}
              page={pagination.page}
              limit={pagination.limit}
              total={total}
              totalPages={data?.pagination?.totalPages || 1}
              onSearchChange={setSearchDraft}
              onStatusChange={(value) => setFilters({ status: value })}
              onPageChange={(value) => setPagination({ page: value })}
              onEdit={openEditModal}
              onDelete={(item) => setDeleteCandidate(item)}
            />
            </>
          ) : (
            <FieldHighlightConfigTab />
          )}
          </div>
        </div>

      <LeadDynamicsModal
        isOpen={modalState.isOpen}
        mode={modalState.mode}
        selectedField={selectedField}
        existingNames={existingNames}
        suggestedSortOrder={suggestedSortOrder}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onClose={closeModal}
        onSubmit={handleSubmit}
      />

      <AnimatePresence>
        {deleteCandidate ? (
          <DialogFrame
            labelledBy="lead-dynamics-delete-title"
            onDismiss={() => setDeleteCandidate(null)}
            className="max-w-md p-5"
          >
            <h3 id="lead-dynamics-delete-title" className="ui-section-title">Delete field?</h3>
            <p className="text-sm text-ink-faint mt-1">
              This will remove <span className="font-medium text-gray-700">{deleteCandidate.name}</span>.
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

export default LeadDynamicsPage;
