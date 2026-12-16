import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Building2, CheckCircle2, Loader2, Plus } from 'lucide-react';
import DashboardLayout from '../../../components/dashboard/DashboardLayout';
import KpiTile from '../../../components/common/KpiTile';
import OfficeFormModal from '../../../components/admin/office/OfficeFormModal';
import OfficeTable from '../../../components/admin/office/OfficeTable';
import {
  useCreateOfficeMutation,
  useDeleteOfficeMutation,
  useOfficesQuery,
  useToggleOfficeStatusMutation,
  useUpdateOfficeMutation,
} from '../../../hooks/admin/office/useOfficeQuery';
import { useOfficeStore } from '../../../store/admin/office/officeStore';
import type { Office, OfficeFormValues } from '../../../types/admin/office/office.types';

const OfficePage: React.FC = () => {
  const [searchDraft, setSearchDraft] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteCandidate, setDeleteCandidate] = useState<Office | null>(null);

  const {
    offices,
    filters,
    search,
    pagination,
    selectedOffice,
    setOffices,
    setFilters,
    setSearch,
    setPagination,
    setSelectedOffice,
    resetForm,
  } = useOfficeStore();

  const officesQuery = useOfficesQuery();
  const createMutation = useCreateOfficeMutation();
  const updateMutation = useUpdateOfficeMutation();
  const deleteMutation = useDeleteOfficeMutation();
  const toggleStatusMutation = useToggleOfficeStatusMutation();

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchDraft.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchDraft, setSearch]);

  useEffect(() => {
    setSearchDraft(search);
  }, [search]);

  useEffect(() => {
    if (!officesQuery.data) return;
    setOffices(officesQuery.data.data.offices || []);
    setPagination({
      total: officesQuery.data.data.pagination?.total || 0,
      totalPages: officesQuery.data.data.pagination?.totalPages || 1,
    });
  }, [officesQuery.data, setOffices, setPagination]);

  const openCreate = useCallback(() => {
    setSelectedOffice(null);
    setIsModalOpen(true);
  }, [setSelectedOffice]);

  const openEdit = useCallback(
    (office: Office) => {
      setSelectedOffice(office);
      setIsModalOpen(true);
    },
    [setSelectedOffice],
  );

  const closeModal = useCallback(() => {
    setIsModalOpen(false);
    resetForm();
  }, [resetForm]);

  const handleSubmit = useCallback(
    async (payload: OfficeFormValues) => {
      try {
        if (selectedOffice) {
          await updateMutation.mutateAsync({ id: selectedOffice.id, payload });
        } else {
          await createMutation.mutateAsync(payload);
        }
        closeModal();
      } catch {
        // handled by mutation toasts
      }
    },
    [closeModal, createMutation, selectedOffice, updateMutation],
  );

  const handleDelete = useCallback(async () => {
    if (!deleteCandidate) return;
    try {
      await deleteMutation.mutateAsync(deleteCandidate.id);
      setDeleteCandidate(null);
    } catch {
      // handled by mutation toasts
    }
  }, [deleteCandidate, deleteMutation]);

  const handleToggleStatus = useCallback(
    async (office: Office) => {
      try {
        await toggleStatusMutation.mutateAsync({
          id: office.id,
          isActive: !office.isActive,
        });
      } catch {
        // handled by mutation toasts
      }
    },
    [toggleStatusMutation],
  );

  const total = officesQuery.data?.data.pagination?.total || 0;
  const activeCount = useMemo(() => offices.filter((office) => office.isActive).length, [offices]);
  const stats = useMemo(
    () => [
      { label: 'Total Offices', value: total, icon: Building2 },
      { label: 'Active Offices', value: activeCount, icon: CheckCircle2 },
      { label: 'Inactive Offices', value: Math.max(0, total - activeCount), icon: Building2 },
    ],
    [activeCount, total],
  );

  const statsKey = officesQuery.data && !officesQuery.isFetching ? JSON.stringify(filters) : null;
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  return (
    <DashboardLayout>
        <div className="flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar relative p-4 md:p-8">

          <div className="max-w-[1400px] mx-auto space-y-6 md:space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
                <h1 className="ui-page-title">Office Locations</h1>
                <p className="text-sm text-ink-faint max-w-lg mt-1">
                  Manage office branches for user mapping, lead assignment and reporting.
                </p>
              </motion.div>

              <motion.button
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                whileHover={{ y: -1, scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                onClick={openCreate}
                className="ui-btn ui-btn-primary w-full md:w-auto gap-2"
              >
                + Add Office Location
              </motion.button>
            </div>

            <dl className="ui-stats sm:grid-cols-3">
              {stats.map((stat) => (
                <KpiTile key={stat.label} icon={<stat.icon size={20} />} label={stat.label} value={stat.value} runKey={statsKey} />
              ))}
            </dl>

            <OfficeTable
              offices={offices}
              isLoading={officesQuery.isLoading || officesQuery.isFetching}
              search={search}
              status={filters.status}
              country={filters.country}
              state={filters.state}
              district={filters.district}
              city={filters.city}
              page={pagination.page}
              limit={pagination.limit}
              total={total}
              totalPages={officesQuery.data?.data.pagination?.totalPages || 1}
              onSearchChange={setSearch}
              onStatusChange={(status) => setFilters({ status })}
              onCountryChange={(country) => setFilters({ country, state: undefined, district: undefined, city: undefined })}
              onStateChange={(state) => setFilters({ state, district: undefined, city: undefined })}
              onDistrictChange={(district) => setFilters({ district, city: undefined })}
              onCityChange={(city) => setFilters({ city })}
              onPageChange={(page) => setPagination({ page })}
              onEdit={openEdit}
              onToggleStatus={handleToggleStatus}
              onDelete={setDeleteCandidate}
              onCreate={openCreate}
            />
          </div>
        </div>

          <OfficeFormModal
            isOpen={isModalOpen}
            office={selectedOffice}
            isSubmitting={createMutation.isPending || updateMutation.isPending}
            onClose={closeModal}
            onSubmit={handleSubmit}
          />

      <AnimatePresence>
        {deleteCandidate ? (
          <div className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-3 sm:p-4">
            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeleteCandidate(null)}
              className="absolute inset-0 bg-emerald-950/50"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="border border-white/80 bg-white/97 shadow-float rounded-surface relative w-full max-w-md p-4 sm:p-5"
            >
              <h3 className="text-base font-semibold text-ink">Delete office location?</h3>
              <p className="text-sm text-ink-faint mt-1">
                This will deactivate/delete <span className="font-semibold text-gray-700">{deleteCandidate.name}</span>.
              </p>
              <div className="mt-5 flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => setDeleteCandidate(null)}
                  className="ui-btn ui-btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  disabled={deleteMutation.isPending}
                  className="ui-btn ui-btn-danger flex-1 gap-2"
                >
                  {deleteMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </DashboardLayout>
  );
};

export default OfficePage;
