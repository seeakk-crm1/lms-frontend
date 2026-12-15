import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Filter, Plus, Search, Tags } from 'lucide-react';
import DashboardLayout from '../../../components/dashboard/DashboardLayout';
import SearchableSelect from '../../../components/SearchableSelect';
import useAuthStore from '../../../store/useAuthStore';
import { useCreateLOBReason } from '../hooks/useCreateLOBReason';
import { useLOBReasonsQuery } from '../hooks/useLOBReasonsQuery';
import { useDeleteLOBReason, useToggleLOBReason } from '../hooks/useToggleLOBReason';
import { useUpdateLOBReason } from '../hooks/useUpdateLOBReason';
import useLOBStore from '../store/lobReasonStore';
import LOBReasonTable from '../components/LOBReasonTable';
import type { LOBReason, LOBReasonPayload, LOBReasonStatus } from '../types/lobReason.types';
import { lazyWithChunkRecovery } from '../../../utils/chunkLoadRecovery';

const LOBReasonModal = lazyWithChunkRecovery(() => import('../components/LOBReasonModal'));
const DeleteLOBReasonModal = lazyWithChunkRecovery(() => import('../components/DeleteLOBReasonModal'));

const roleKey = (role: unknown) =>
  String(typeof role === 'object' && role !== null ? (role as { name?: string }).name || '' : role || '')
    .toLowerCase()
    .trim()
    .replace(/[\s_-]+/g, '');

const statusOptions: Array<{ value: LOBReasonStatus | ''; label: string }> = [
  { value: '', label: 'All Statuses' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
];

const LOBReasonsPage: React.FC = () => {
  const [searchDraft, setSearchDraft] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalReason, setModalReason] = useState<LOBReason | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<LOBReason | null>(null);

  const { user } = useAuthStore();
  const { search, status, page, setSearch, setStatus, resetFilters, setPage } = useLOBStore();
  const reasonsQuery = useLOBReasonsQuery();
  const createMutation = useCreateLOBReason();
  const updateMutation = useUpdateLOBReason();
  const toggleMutation = useToggleLOBReason();
  const deleteMutation = useDeleteLOBReason();

  const normalizedRole = roleKey(user?.role);
  const isAdminRole = ['admin', 'administrator', 'superadmin'].includes(normalizedRole);

  const permissions = useMemo(() => {
    if (!Array.isArray(user?.permissions)) return new Set<string>();
    return new Set(user.permissions.map((permission) => String(permission)));
  }, [user?.permissions]);

  const canCreate = useMemo(
    () =>
      isAdminRole ||
      permissions.has('LOB_REASONS_CREATE') ||
      permissions.has('Create LOB Reasons') ||
      permissions.has('create_lob_reasons') ||
      permissions.has('SYSTEM_CONFIG'),
    [isAdminRole, permissions],
  );

  const canEdit = useMemo(
    () =>
      isAdminRole ||
      permissions.has('LOB_REASONS_EDIT') ||
      permissions.has('Edit LOB Reasons') ||
      permissions.has('edit_lob_reasons') ||
      permissions.has('SYSTEM_CONFIG'),
    [isAdminRole, permissions],
  );

  const canDelete = useMemo(
    () =>
      isAdminRole ||
      permissions.has('LOB_REASONS_DELETE') ||
      permissions.has('Delete LOB Reasons') ||
      permissions.has('delete_lob_reasons') ||
      permissions.has('SYSTEM_CONFIG'),
    [isAdminRole, permissions],
  );

  const canManage = canCreate || canEdit || canDelete;

  useEffect(() => {
    setSearchDraft(search);
  }, [search]);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchDraft), 300);
    return () => window.clearTimeout(timer);
  }, [searchDraft, setSearch]);

  const rows = reasonsQuery.data?.data || [];
  const pagination = reasonsQuery.data?.pagination;

  const appliedFilterChips = useMemo(
    () => [search ? `Search: ${search}` : null, status !== 'ALL' && status ? `Status: ${status}` : null].filter(Boolean) as string[],
    [search, status],
  );

  const handleSave = async (payload: LOBReasonPayload) => {
    try {
      if (modalReason?.id) {
        await updateMutation.mutateAsync({ id: modalReason.id, payload });
      } else {
        await createMutation.mutateAsync(payload);
      }
      setIsModalOpen(false);
      setModalReason(null);
    } catch {
      // Keep modal open for correction.
    }
  };

  return (
    <DashboardLayout>
        <div className="relative flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar p-4 md:p-8">
          <div className="mx-auto max-w-[1480px] space-y-6 md:space-y-8">
            <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
              <motion.div initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }}>
                <h1 className="ui-page-title">LOB Reasons</h1>
                <p className="mt-1 max-w-3xl text-sm text-ink-soft">
                  Configure standardized loss-of-business reasons used during lead stage exits and downstream analysis.
                </p>
              </motion.div>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(260px,1fr)_220px_auto]">
                <label className="relative">
                  <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                  <input
                    value={searchDraft}
                    onChange={(event) => setSearchDraft(event.target.value)}
                    placeholder="Search reasons"
                    className="ui-input pl-11"
                  />
                </label>

                <SearchableSelect
                  options={statusOptions.map((option) => ({ value: option.value, label: option.label }))}
                  value={status === 'ALL' ? '' : status || ''}
                  onChange={(event) => setStatus((event.target.value as LOBReasonStatus | '') || 'ALL')}
                  placeholder="Filter status"
                  name="status"
                />

                {canCreate ? (
                  <button
                    type="button"
                    onClick={() => {
                      setModalReason(null);
                      setIsModalOpen(true);
                    }}
                    className="ui-btn ui-btn-primary w-full sm:col-span-2 xl:col-span-1"
                  >
                    <Plus className="h-4 w-4" />
                    Create Reason
                  </button>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="ui-surface inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-ink-soft">
                <Filter className="h-4 w-4 text-ink-faint" />
                <span>{appliedFilterChips.length ? 'Filters applied' : 'No filters applied'}</span>
              </div>

              {appliedFilterChips.map((chip) => (
                <span key={chip} className="ui-chip border-transparent bg-accent-soft text-emerald-800">
                  {chip}
                </span>
              ))}

              {appliedFilterChips.length ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchDraft('');
                    resetFilters();
                  }}
                  className="ui-btn ui-btn-secondary"
                >
                  Reset
                </button>
              ) : null}
            </div>

            <section className="ui-surface p-4 sm:p-6">
              <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="ui-section-title">LOB Reason Registry</h2>
                  <p className="mt-1 text-sm font-medium text-ink-faint">
                    Keep exit reasons clean for lead workflows, audit trails, and LOB analytics.
                  </p>
                </div>
                <div className="text-sm text-ink-soft">
                  {pagination?.total || rows.length} configured
                </div>
              </div>

                <LOBReasonTable
                  rows={rows}
                  loading={reasonsQuery.isLoading}
                  canEdit={canEdit}
                  canDelete={canDelete}
                  canManage={canManage}
                  onEdit={(item) => {
                    setModalReason(item);
                    setIsModalOpen(true);
                  }}
                  onToggleStatus={(item) =>
                    toggleMutation.mutate({
                      id: item.id,
                      status: item.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
                    })
                  }
                  onDelete={(item) => setDeleteCandidate(item)}
                />

                {pagination && pagination.totalPages > 1 ? (
                  <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="text-sm font-medium text-ink-faint">
                      Page {pagination.page} of {pagination.totalPages}
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                      <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => setPage(page - 1)}
                        className="ui-btn ui-btn-secondary"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        disabled={page >= pagination.totalPages}
                        onClick={() => setPage(page + 1)}
                        className="ui-btn ui-btn-secondary"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                ) : null}
            </section>
          </div>
        </div>

      <Suspense fallback={null}>
        <LOBReasonModal
          open={isModalOpen}
          initialValue={modalReason}
          onClose={() => {
            setIsModalOpen(false);
            setModalReason(null);
          }}
          onSubmit={handleSave}
          isSubmitting={createMutation.isPending || updateMutation.isPending}
        />
        <DeleteLOBReasonModal
          open={Boolean(deleteCandidate)}
          reason={deleteCandidate}
          isDeleting={deleteMutation.isPending}
          onClose={() => setDeleteCandidate(null)}
          onConfirm={async () => {
            if (!deleteCandidate) return;
            try {
              await deleteMutation.mutateAsync(deleteCandidate.id);
              setDeleteCandidate(null);
            } catch {
              // Mutation error handled by toast
            }
          }}
        />
      </Suspense>
    </DashboardLayout>
  );
};

export default LOBReasonsPage;
