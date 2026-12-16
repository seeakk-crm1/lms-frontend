import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Building2, Plus, Users, CheckCircle, AlertCircle } from 'lucide-react';
import DashboardLayout from '../components/dashboard/DashboardLayout';
import KpiTile from '../components/common/KpiTile';
import useDepartmentStore from '../store/useDepartmentStore';
import DepartmentsTable from '../components/admin/departments/DepartmentsTable';
import DepartmentModal from '../components/admin/departments/DepartmentModal';
import DeleteDepartmentModal from '../components/admin/departments/DeleteDepartmentModal';
import { Department } from '../types/department.types';
import { useDepartmentsQuery } from '../hooks/useDepartmentsQuery';
import { useDepartmentMutations } from '../hooks/useDepartmentMutations';

const AdminDepartmentsPage: React.FC = () => {
    
    // Modal states
    const [isDeptModalOpen, setIsDeptModalOpen] = useState(false);
    const [selectedDept, setSelectedDept] = useState<Department | null>(null);

    const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; id: string; name: string }>({
        isOpen: false,
        id: '',
        name: ''
    });

    const { data: deptResponse, isFetching } = useDepartmentsQuery();
    const filters = useDepartmentStore((state) => state.filters);
    const statsKey = deptResponse && !isFetching ? JSON.stringify(filters) : null;
    const { deleteDepartment } = useDepartmentMutations();
    
    const totalDepts = deptResponse?.pagination?.total || 0;
    const departmentsList = deptResponse?.data || [];
    const activeDepts = departmentsList.filter((d: Department) => d.status === 'ACTIVE').length;

    const stats = [
        { label: 'Total Departments', value: totalDepts, icon: Building2 },
        { label: 'Active Groups', value: activeDepts, icon: CheckCircle },
        { label: 'Inactive Groups', value: Math.max(0, totalDepts - activeDepts), icon: AlertCircle },
    ];

    const handleCreateDept = () => {
        setSelectedDept(null);
        setIsDeptModalOpen(true);
    };

    const handleEditDept = (dept: Department) => {
        setSelectedDept(dept);
        setIsDeptModalOpen(true);
    };

    const handleDeleteRequest = (id: string, name: string) => {
        setDeleteModal({ isOpen: true, id, name });
    };

    const handleConfirmDelete = () => {
        deleteDepartment.mutate(deleteModal.id);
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
                        <h1 className="ui-page-title">Department Management</h1>
                        <p className="text-xs text-ink-faint max-w-lg mt-0.5">Organize your workforce into functional units. Departments help in structural reporting and data categorization.</p>
                    </motion.div>

                    <motion.button
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        onClick={handleCreateDept}
                        className="ui-btn ui-btn-primary gap-1.5 shrink-0"
                    >
                        <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
                        <span>Add Department</span>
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
                    <DepartmentsTable 
                        onEdit={handleEditDept} 
                        onDelete={handleDeleteRequest}
                    />
                </motion.div>
            </div>
        </div>

        <DepartmentModal 
            isOpen={isDeptModalOpen} 
            onClose={() => setIsDeptModalOpen(false)} 
            department={selectedDept} 
            onDelete={handleDeleteRequest}
        />

        <DeleteDepartmentModal 
            isOpen={deleteModal.isOpen}
            onClose={() => setDeleteModal({ ...deleteModal, isOpen: false })}
            onConfirm={handleConfirmDelete}
            departmentName={deleteModal.name}
        />
    </DashboardLayout>
    );
};

export default AdminDepartmentsPage;
