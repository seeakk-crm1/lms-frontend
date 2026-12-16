import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Shield, ShieldCheck, ShieldAlert, Plus } from 'lucide-react';
import DashboardLayout from '../components/dashboard/DashboardLayout';
import KpiTile from '../components/common/KpiTile';
import useRoleStore from '../store/useRoleStore';
import RolesTable from '../components/admin/roles/RolesTable';
import RoleModal from '../components/admin/roles/RoleModal';
import DeleteConfirmModal from '../components/admin/roles/DeleteConfirmModal';
import { Role } from '../types/role.types';
import { useRolesQuery } from '../hooks/useRolesQuery';
import { useRoleMutations } from '../hooks/useRoleMutations';

const AdminRolesPage: React.FC = () => {
    
    // Modal states
    const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
    const [selectedRole, setSelectedRole] = useState<Role | null>(null);

    const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; id: string; name: string }>({
        isOpen: false,
        id: '',
        name: ''
    });

    const { data: rolesResponse, isFetching } = useRolesQuery();
    const filters = useRoleStore((state) => state.filters);
    const statsKey = rolesResponse && !isFetching ? JSON.stringify(filters) : null;
    const { deleteRole } = useRoleMutations();
    const totalRoles = rolesResponse?.pagination?.total || 0;
    const activeRoles = rolesResponse?.data?.filter((r: any) => r.status === 'ACTIVE').length || 0;

    const stats = [
        { label: 'Defined Roles', value: totalRoles, icon: Shield },
        { label: 'Active Matrix', value: activeRoles, icon: ShieldCheck },
        { label: 'Inactive Roles', value: totalRoles - activeRoles, icon: ShieldAlert },
    ];

    const handleCreateRole = () => {
        setSelectedRole(null);
        setIsRoleModalOpen(true);
    };

    const handleEditRole = (role: Role) => {
        setSelectedRole(role);
        setIsRoleModalOpen(true);
    };

    const handleManagePermissions = (role: Role) => {
        setSelectedRole(role);
        setIsRoleModalOpen(true);
    };

    const handleDeleteRequest = (id: string, name: string) => {
        setDeleteModal({ isOpen: true, id, name });
    };

    const handleConfirmDelete = () => {
        deleteRole.mutate(deleteModal.id);
        setDeleteModal({ ...deleteModal, isOpen: false });
    };

    return (
    <DashboardLayout>
        <div className="flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar relative p-3.5 sm:p-5 lg:p-6">
            {/* Background Decorator */}

            <div className="max-w-[1560px] mx-auto space-y-3.5 sm:space-y-4">
                {/* Header Section */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <motion.div
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                    >
                        <h1 className="ui-page-title">Security & RBAC Roles</h1>
                        <p className="text-xs text-ink-faint max-w-lg mt-0.5">Configure granular access control matrices and define operational roles for your organization.</p>
                    </motion.div>

                    <motion.button
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        onClick={handleCreateRole}
                        className="ui-btn ui-btn-primary gap-1.5 shrink-0"
                    >
                        <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
                        <span>Create New Role</span>
                    </motion.button>
                </div>

                {/* Stats Row */}
                <dl className="ui-stats sm:grid-cols-3">
                    {stats.map((stat) => (
                        <KpiTile key={stat.label} icon={<stat.icon size={20} />} label={stat.label} value={stat.value} runKey={statsKey} />
                    ))}
                </dl>

                {/* Table Section */}
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                >
                    <RolesTable 
                        onEdit={handleEditRole} 
                        onManagePermissions={handleManagePermissions} 
                        onDelete={handleDeleteRequest}
                    />
                </motion.div>
            </div>
        </div>

        <RoleModal 
            isOpen={isRoleModalOpen} 
            onClose={() => setIsRoleModalOpen(false)} 
            role={selectedRole} 
            onDelete={handleDeleteRequest}
        />

        <DeleteConfirmModal 
            isOpen={deleteModal.isOpen}
            onClose={() => setDeleteModal({ ...deleteModal, isOpen: false })}
            onConfirm={handleConfirmDelete}
            roleName={deleteModal.name}
        />
    </DashboardLayout>
    );
};

export default AdminRolesPage;
