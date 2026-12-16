import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { 
  Search, 
  ChevronLeft, 
  ChevronRight,
  Building2,
  Pencil,
  Trash2,
  CheckCircle2,
  XCircle,
  Calendar,
  Users
} from 'lucide-react';
import useDepartmentStore from '../../../store/useDepartmentStore';
import { useDepartmentsQuery } from '../../../hooks/useDepartmentsQuery';
import { useDepartmentMutations } from '../../../hooks/useDepartmentMutations';
import { Department } from '../../../types/department.types';
import { format } from 'date-fns';

interface DepartmentsTableProps {
  onEdit: (dept: Department) => void;
  onDelete: (id: string, name: string) => void;
}

const DepartmentsTable: React.FC<DepartmentsTableProps> = ({ onEdit, onDelete }) => {
  const { filters, setFilters, pagination, setPagination } = useDepartmentStore();
  const { data: deptResponse, isLoading } = useDepartmentsQuery();
  const { updateDepartment } = useDepartmentMutations();
  const [searchTerm, setSearchTerm] = useState(filters.search);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters({ search: searchTerm });
    }, 500);
    return () => clearTimeout(timer);
  }, [searchTerm, setFilters]);

  const departments = deptResponse?.data || [];
  const total = deptResponse?.pagination?.total || 0;
  const totalPages = deptResponse?.pagination?.totalPages || 1;

  const handleStatusToggle = (dept: Department) => {
    updateDepartment.mutate({
      id: dept.id,
      data: { status: dept.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' }
    });
  };

  return (
    <div className="ui-surface ui-solid overflow-hidden flex flex-col">
      {/* Search and Filters Header */}
      <div className="p-4 border-b border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative group flex-1 max-w-full sm:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-faint group-focus-within:text-emerald-700 transition-colors" />
          <input
            type="text"
            placeholder="Search departments..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="ui-input pl-10"
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="ui-segment h-9">
            <button
              onClick={() => setFilters({ status: undefined })}
              className={`ui-segment-btn ${filters.status === undefined ? 'bg-white text-emerald-800 shadow-sm' : ''}`}
            >
              All
            </button>
            <button
              onClick={() => setFilters({ status: 'ACTIVE' })}
              className={`ui-segment-btn ${filters.status === 'ACTIVE' ? 'bg-white text-emerald-800 shadow-sm' : ''}`}
            >
              Active
            </button>
            <button
              onClick={() => setFilters({ status: 'INACTIVE' })}
              className={`ui-segment-btn ${filters.status === 'INACTIVE' ? 'bg-white text-amber-800 shadow-sm' : ''}`}
            >
              Inactive
            </button>
          </div>
        </div>
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[800px]">
          <thead>
            <tr className="bg-gray-50/50">
              <th className="ui-th">Department</th>
              <th className="ui-th">Members</th>
              <th className="ui-th">Status</th>
              <th className="ui-th">Created</th>
              <th className="ui-th text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {isLoading ? (
              [...Array(5)].map((_, i) => (
                <tr key={i} className="animate-pulse">
                  <td className="px-3 py-3"><div className="h-4 w-32 bg-gray-100 rounded-control"></div></td>
                  <td className="px-3 py-3"><div className="h-4 w-12 bg-gray-100 rounded-control"></div></td>
                  <td className="px-3 py-3"><div className="h-6 w-16 bg-gray-100 rounded-full"></div></td>
                  <td className="px-3 py-3"><div className="h-4 w-24 bg-gray-100 rounded-control"></div></td>
                  <td className="px-3 py-3"><div className="h-8 w-16 ml-auto bg-gray-100 rounded-control"></div></td>
                </tr>
              ))
            ) : departments.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-20 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center">
                      <Building2 className="w-8 h-8 text-gray-300" />
                    </div>
                    <p className="text-ink-faint font-medium text-sm">No departments found</p>
                  </div>
                </td>
              </tr>
            ) : (
              departments.map((dept: Department) => (
                <motion.tr
                  key={dept.id}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="hover:bg-gray-50/50 transition-colors group"
                >
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-3">
                      <div className="ui-icon-tile-soft">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-ink leading-tight mb-0.5">{dept.name}</div>
                        <div className="text-xs text-ink-faint font-medium truncate max-w-[200px]" title={dept.description || ''}>
                          {dept.description || 'Org Structure Group'}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-ink-faint" />
                        <span className="text-xs font-semibold text-gray-700">
                          {dept._count?.users || 0}
                        </span>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <button 
                        onClick={() => handleStatusToggle(dept)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition-all ${dept.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100' : 'bg-gray-100 text-ink-faint hover:bg-gray-200'}`}
                    >
                      {dept.status === 'ACTIVE' ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                      <span className="ui-code">{dept.status}</span>
                    </button>
                  </td>
                  <td className="px-3 py-3">
                    <div className="text-xs text-ink-faint font-medium flex items-center gap-1.5">
                      <Calendar className="w-3 h-3 opacity-50" /> {format(new Date(dept.createdAt), 'MMM dd, yyyy')}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right">
                    <div className="flex items-center justify-end gap-1.5 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                      <button
                        onClick={() => onEdit(dept)}
                        className="ui-icon-btn"
                        title="Edit Department"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onDelete(dept.id, dept.name)}
                        className="ui-icon-btn text-red-700 hover:bg-red-50 hover:text-red-700"
                        title="Delete Department"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </motion.tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Card View */}
      <div className="md:hidden divide-y divide-line">
        {isLoading ? (
          [...Array(3)].map((_, i) => (
            <div key={i} className="p-5 animate-pulse space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gray-100 rounded-surface" />
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-3/4 bg-gray-100 rounded-control" />
                  <div className="h-3 w-1/2 bg-gray-100 rounded-control" />
                </div>
              </div>
            </div>
          ))
        ) : departments.length === 0 ? (
          <div className="py-20 text-center px-6">
            <Building2 className="w-12 h-12 text-gray-200 mx-auto mb-3" />
            <p className="text-ink-faint text-sm">No departments found</p>
          </div>
        ) : (
          departments.map((dept: Department) => (
            <div key={dept.id} className="p-5 space-y-4 hover:bg-gray-50/50 transition-colors">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="ui-icon-tile-soft h-11 w-11">
                    <Building2 className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-ink truncate">{dept.name}</h4>
                    <div className="flex items-center gap-2 mt-1">
                        <span className={`px-2 py-0.5 rounded-control text-xs font-semibold ${dept.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-ink-faint'}`}>
                            <span className="ui-code">{dept.status}</span>
                        </span>
                        <span className="text-xs text-ink-faint font-medium flex items-center gap-1">
                            <Users className="w-2.5 h-2.5" /> {dept._count?.users || 0}
                        </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                    <button 
                        onClick={() => onEdit(dept)}
                        className="ui-icon-btn"
                    >
                        <Pencil className="w-4 h-4" />
                    </button>
                    <button 
                        onClick={() => onDelete(dept.id, dept.name)}
                        className="ui-icon-btn text-red-700 hover:bg-red-50 hover:text-red-700"
                    >
                        <Trash2 className="w-4 h-4" />
                    </button>
                </div>
              </div>
              
              <div className="flex items-center justify-between pt-2 border-t border-line">
                 <button 
                    onClick={() => handleStatusToggle(dept)}
                    className={`flex items-center gap-1.5 text-xs font-semibold ${dept.status === 'ACTIVE' ? 'text-amber-700' : 'text-emerald-700'}`}
                 >
                    {dept.status === 'ACTIVE' ? <XCircle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                    Mark {dept.status === 'ACTIVE' ? 'Inactive' : 'Active'}
                 </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Pagination */}
      <div className="p-4 bg-gray-50/30 border-t border-line flex flex-col sm:flex-row items-center justify-between gap-4 mt-auto">
        <span className="text-xs sm:text-xs text-ink-faint font-medium">
          Displaying <span className="text-ink font-semibold">{(pagination.page - 1) * pagination.limit + 1}-{Math.min(pagination.page * pagination.limit, total)}</span> of <span className="text-ink font-semibold">{total}</span> Departments
        </span>
        <div className="flex items-center gap-2">
          <button
            disabled={pagination.page === 1}
            onClick={() => setPagination({ ...pagination, page: pagination.page - 1 })}
            className="ui-icon-btn"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          
          <div className="flex items-center gap-1">
            {[...Array(totalPages)].map((_, i) => (
              <button
                key={i}
                onClick={() => setPagination({ ...pagination, page: i + 1 })}
                className={`w-9 h-9 rounded-control text-xs font-semibold transition-all ${pagination.page === i + 1 ? 'bg-emerald-700 text-white shadow-card' : 'bg-white border border-line text-ink-faint hover:text-ink'}`}
              >
                {i + 1}
              </button>
            ))}
          </div>

          <button
            disabled={pagination.page === totalPages}
            onClick={() => setPagination({ ...pagination, page: pagination.page + 1 })}
            className="ui-icon-btn"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default DepartmentsTable;
