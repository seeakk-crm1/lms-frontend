import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { CalendarClock, CalendarDays, Users } from 'lucide-react';
import DashboardLayout from '../../../components/dashboard/DashboardLayout';
import KpiTile from '../../../components/common/KpiTile';
import { useDepartmentsQuery, useSupervisorsQuery } from '../../../hooks/useUsersQuery';
import RosterFilters from './RosterFilters';
import RosterModal from './RosterModal';
import RosterTable from './RosterTable';
import { useRosterStore } from './roster.store';
import { useRosterEntriesQuery, useRosterUsersQuery } from './useRosterQuery';
import type { RosterUser } from './types';

const RosterPage: React.FC = () => {
  const [showFilters, setShowFilters] = useState(false);

  const {
    search,
    filters,
    pagination,
    selectedUser,
    editingEntry,
    modalState,
    setSearch,
    setFilters,
    setPagination,
    setUser,
    setEditingEntry,
    setRosterEntries,
    openModal,
    closeModal,
  } = useRosterStore();

  const [searchDraft, setSearchDraft] = useState(search);

  const {
    data: usersResp,
    isLoading: isUsersLoading,
    isFetching: isUsersFetching,
    isError: isUsersError,
    error: usersError,
    refetch: refetchUsers,
  } = useRosterUsersQuery();
  const { data: departmentsResp } = useDepartmentsQuery();
  const { data: supervisorsResp } = useSupervisorsQuery();
  const { data: entriesResp, isLoading: isEntriesLoading, isFetching: isEntriesFetching } = useRosterEntriesQuery(
    selectedUser?.id || null,
    modalState.isRosterModalOpen,
  );

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchDraft.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchDraft, setSearch]);

  useEffect(() => {
    if (!usersResp) return;
    setPagination({
      total: usersResp.pagination?.total || 0,
      totalPages: usersResp.pagination?.totalPages || 1,
    });
  }, [usersResp, setPagination]);

  useEffect(() => {
    setRosterEntries(entriesResp?.data || []);
  }, [entriesResp, setRosterEntries]);

  const users = usersResp?.data || [];
  const entries = entriesResp?.data || [];
  const totalUsers = usersResp?.pagination?.total || 0;

  const departmentOptions = useMemo(() => {
    let raw = Array.isArray(departmentsResp) ? departmentsResp : [];
    if (!Array.isArray(departmentsResp) && departmentsResp && Array.isArray((departmentsResp as any).departments)) {
      raw = (departmentsResp as any).departments;
    }
    return raw
      .filter((item: any) => item?.id && item?.name)
      .map((item: any) => ({ id: item.id as string, name: item.name as string }));
  }, [departmentsResp]);

  const supervisorOptions = useMemo(() => {
    let raw = Array.isArray(supervisorsResp) ? supervisorsResp : [];
    if (!Array.isArray(supervisorsResp) && supervisorsResp && Array.isArray((supervisorsResp as any).supervisors)) {
      raw = (supervisorsResp as any).supervisors;
    }
    return raw
      .filter((item: any) => item?.id && (item?.name || item?.email))
      .map((item: any) => ({ id: item.id as string, name: (item.name || item.email) as string }));
  }, [supervisorsResp]);

  const stats = useMemo(
    () => [
      { label: 'Total Users', value: totalUsers, icon: Users },
      { label: 'Filtered Users', value: users.length, icon: CalendarDays },
      { label: 'Selected User Entries', value: entries.length, icon: CalendarClock },
    ],
    [entries.length, totalUsers, users.length],
  );

  const statsKey = usersResp && !isUsersFetching ? JSON.stringify([search, filters]) : null;

  const handleOpenRoster = useCallback(
    (user: RosterUser) => {
      setUser(user);
      openModal('isRosterModalOpen');
      closeModal('isFormModalOpen');
    },
    [closeModal, openModal, setUser],
  );

  const handleCloseRoster = useCallback(() => {
    closeModal('isFormModalOpen');
    closeModal('isRosterModalOpen');
  }, [closeModal]);

  const handleOpenCreateForm = useCallback(() => {
    setEditingEntry(null);
    openModal('isFormModalOpen');
  }, [openModal, setEditingEntry]);

  const handleEditEntry = useCallback(
    (entry: any) => {
      setEditingEntry(entry);
      openModal('isFormModalOpen');
    },
    [openModal, setEditingEntry],
  );

  const handleCloseForm = useCallback(() => {
    closeModal('isFormModalOpen');
  }, [closeModal]);

  return (
    <DashboardLayout>
        <div className="flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar relative p-4 md:p-8">

          <div className="max-w-[1450px] mx-auto space-y-6">
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
              <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
                <h1 className="ui-page-title">Roster Sheet</h1>
                <p className="text-sm text-ink-faint mt-1">Manage user roster and scheduling.</p>
              </motion.div>
            </div>

            <dl className="ui-stats sm:grid-cols-3">
              {stats.map((item) => (
                <KpiTile key={item.label} icon={<item.icon size={20} />} label={item.label} value={item.value} runKey={statsKey} />
              ))}
            </dl>

            <RosterFilters
              search={searchDraft}
              showFilters={showFilters}
              departmentId={filters.departmentId}
              supervisorId={filters.supervisorId}
              status={filters.status}
              departments={departmentOptions}
              supervisors={supervisorOptions}
              onSearchChange={setSearchDraft}
              onToggleFilters={() => setShowFilters((value) => !value)}
              onDepartmentChange={(value) => setFilters({ departmentId: value })}
              onSupervisorChange={(value) => setFilters({ supervisorId: value })}
              onStatusChange={(value) => setFilters({ status: value })}
            />

            {isUsersError ? (
              <div className="rounded-surface border border-red-200 bg-red-50 p-6">
                <p className="text-sm font-semibold text-red-700">Failed to load roster users</p>
                <p className="text-xs text-red-700 mt-1">{(usersError as Error)?.message || 'Unknown error'}</p>
                <button
                  onClick={() => refetchUsers()}
                  className="ui-btn ui-btn-danger mt-3"
                >
                  Retry
                </button>
              </div>
            ) : (
              <RosterTable
                users={users}
                isLoading={isUsersLoading || isUsersFetching}
                page={pagination.page}
                limit={pagination.limit}
                total={totalUsers}
                totalPages={usersResp?.pagination?.totalPages || 1}
                onPageChange={(value) => setPagination({ page: value })}
                onOpenRoster={handleOpenRoster}
              />
            )}
          </div>
        </div>

      <RosterModal
        isOpen={modalState.isRosterModalOpen}
        isFormOpen={modalState.isFormModalOpen}
        user={selectedUser}
        entries={entries}
        isLoading={isEntriesLoading || isEntriesFetching}
        editingEntry={editingEntry}
        departmentId={filters.departmentId}
        onClose={handleCloseRoster}
        onOpenCreate={handleOpenCreateForm}
        onCloseForm={handleCloseForm}
        onEdit={handleEditEntry}
      />
    </DashboardLayout>
  );
};

export default RosterPage;
