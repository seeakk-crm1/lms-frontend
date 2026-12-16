import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Building2, Save, Loader2, Trash2 } from 'lucide-react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Department, CreateDepartmentInput } from '../../../types/department.types';
import { useDepartmentMutations } from '../../../hooks/useDepartmentMutations';
import { toast } from 'react-hot-toast';

const departmentSchema = z.object({
  name: z.string().min(2, 'Department name must be at least 2 characters').trim(),
  status: z.enum(['ACTIVE', 'INACTIVE']),
  description: z.string().optional(),
});

interface DepartmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  department: Department | null;
  onDelete?: (id: string, name: string) => void;
}

const DepartmentModal: React.FC<DepartmentModalProps> = ({ isOpen, onClose, department, onDelete }) => {
  const { createDepartment, updateDepartment } = useDepartmentMutations();

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<CreateDepartmentInput>({
    resolver: zodResolver(departmentSchema),
    defaultValues: {
      name: '',
      status: 'ACTIVE',
      description: '',
    },
  });

  useEffect(() => {
    if (isOpen) {
      if (department) {
        reset({
          name: department.name,
          status: department.status,
          description: department.description || '',
        });
      } else {
        reset({
          name: '',
          status: 'ACTIVE',
          description: '',
        });
      }
    }
  }, [department, reset, isOpen]);

  const onSubmit = async (data: CreateDepartmentInput) => {
    try {
      if (department) {
        await updateDepartment.mutateAsync({ id: department.id, data });
      } else {
        await createDepartment.mutateAsync(data);
      }
      onClose();
    } catch (error) {
      // Errors are handled in the mutation hook
    }
  };

  const isMutating = createDepartment.isPending || updateDepartment.isPending;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-emerald-950/45 lg:backdrop-blur-[3px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="border border-white/80 bg-white/97 shadow-float rounded-surface relative w-full max-w-lg overflow-hidden"
          >
            {/* Header */}
            <div className="p-6 border-b border-line flex items-center justify-between bg-white sticky top-0 z-10">
              <div className="flex items-center gap-3">
                <div className="ui-icon-tile-soft w-12 h-12">
                  <Building2 className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-ink">
                    {department ? 'Edit Department' : 'New Department'}
                  </h2>
                  <p className="text-xs text-ink-faint">
                    Organization Structure
                  </p>
                </div>
              </div>
              <button 
                onClick={onClose} 
                className="ui-icon-btn"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-6">
              <div className="space-y-1.5">
                <label className="ui-label ml-1">
                  Department Name
                </label>
                <input
                  {...register('name')}
                  placeholder="e.g., Marketing, Engineering"
                  className={`ui-input ${
                    errors.name ? 'border-red-300 focus:border-red-500' : 'border-line focus:border-emerald-500'
                  }`}
                />
                {errors.name && (
                  <p className="text-xs text-red-700 font-semibold ml-1">{errors.name.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="ui-label ml-1">
                  Description
                </label>
                <textarea
                  {...register('description')}
                  rows={3}
                  placeholder="Briefly describe the purpose of this group..."
                  className="ui-input"
                />
              </div>

              <div className="flex items-center gap-4 p-4 bg-emerald-50/20 rounded-surface border border-emerald-50/50">
                <Controller
                  name="status"
                  control={control}
                  render={({ field }) => (
                    <button
                      type="button"
                      onClick={() => field.onChange(field.value === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE')}
                      className={`w-14 h-7 rounded-full transition-all relative flex items-center px-1 shrink-0 ${
                        field.value === 'ACTIVE' ? 'bg-emerald-600' : 'bg-gray-300'
                      }`}
                    >
                      <motion.div
                        animate={{ x: field.value === 'ACTIVE' ? 28 : 0 }}
                        className="w-5 h-5 bg-white rounded-full shadow-card shrink-0"
                      />
                    </button>
                  )}
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink leading-none">Access Status</p>
                  <p className="text-xs text-ink-faint mt-1">Determine if active in organization</p>
                </div>
              </div>

              {/* Actions */}
              <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
                <button
                  type="submit"
                  disabled={isMutating}
                  className="ui-btn ui-btn-primary w-full sm:flex-1 gap-2"
                >
                  {isMutating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  {department ? 'Update Department' : 'Create Department'}
                </button>
                
                {department && onDelete && (
                    <button
                        type="button"
                        onClick={() => onDelete(department.id, department.name)}
                        className="ui-icon-btn text-red-700 hover:bg-red-50 hover:text-red-700 sm:w-auto gap-2"
                    >
                        <Trash2 className="w-4 h-4" />
                    </button>
                )}
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default DepartmentModal;
