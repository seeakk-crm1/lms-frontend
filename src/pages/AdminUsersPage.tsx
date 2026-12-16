import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Users, UserCheck, Lock, LucideIcon } from 'lucide-react';
import DashboardLayout from '../components/dashboard/DashboardLayout';
import KpiTile from '../components/common/KpiTile';
import UsersTable from '../components/users/UsersTable';
import CreateUserModal from '../components/users/CreateUserModal';
import { useUsersQuery } from '../hooks/useUsersQuery';
import { useUsersStore } from '../store/useUsersStore';
import useAuthStore from '../store/useAuthStore';
import { hasAnyPermission } from '../utils/permissions';

interface StatItem {
  label: string;
  value: number;
  icon: LucideIcon;
}

const AdminUsersPage: React.FC = () => {
  const { openCreateModal, search, filters } = useUsersStore();
  
  const { data: usersData, isFetching } = useUsersQuery();
  const statsKey = usersData && !isFetching ? JSON.stringify([search, filters]) : null;
  const totalUsers = usersData?.pagination?.total || 0;
  
  // Calculate stats dynamically
  const activeUsers = usersData?.users?.filter((u: any) => u.isActive).length || 0;
  const lockedUsers = usersData?.users?.filter((u: any) => u.isLocked).length || 0;
  
  const stats: StatItem[] = [
    { label: 'Total Users', value: totalUsers, icon: Users },
    { label: 'Compliance Locks', value: lockedUsers, icon: Lock },
    { label: 'Active Agents', value: activeUsers, icon: UserCheck },
  ];

  const currentUser = useAuthStore((state) => state.user);
  const canCreate = hasAnyPermission(currentUser, ['USERS_CREATE']);

  return (
    <DashboardLayout>
      <div className="relative flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar p-3.5 sm:p-5 lg:p-6">
         {/* Background Decorator */}

         <div className="max-w-[1560px] mx-auto space-y-3.5 sm:space-y-4">
           {/* Header Section */}
           <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
             <motion.div
               initial={{ opacity: 0, x: -16 }}
               animate={{ opacity: 1, x: 0 }}
             >
               <h1 className="ui-page-title">Users Management</h1>
               <p className="text-xs text-ink-faint max-w-lg mt-0.5">Manage your team members, roles, and performance target compliance.</p>
             </motion.div>

             {canCreate && (
               <motion.button
                 initial={{ opacity: 0, scale: 0.95 }}
                 animate={{ opacity: 1, scale: 1 }}
                 onClick={() => openCreateModal()}
                 className="ui-btn ui-btn-primary md:hidden gap-1.5"
               >
                 <Users className="w-3.5 h-3.5" />
                 <span>Onboard New User</span>
               </motion.button>
             )}
           </div>

           {/* Stats Row */}
           <dl className="ui-stats sm:grid-cols-3">
              {stats.map((stat) => (
                <KpiTile key={stat.label} icon={<stat.icon size={20} />} label={stat.label} value={stat.value} runKey={statsKey} />
              ))}
           </dl>

           {/* Table Section */}
           <motion.div
             initial={{ opacity: 0, y: 20 }}
             animate={{ opacity: 1, y: 0 }}
             transition={{ delay: 0.3 }}
           >
             <UsersTable />
           </motion.div>
         </div>
      </div>

      <CreateUserModal />
    </DashboardLayout>
  );
};

export default AdminUsersPage;
