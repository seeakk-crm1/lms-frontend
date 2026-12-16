import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-hot-toast';
import {
  Layers,
  Plus,
  Trash2,
  CheckCircle2,
  Calendar,
  User,
  Shield,
  Save,
  ArrowUp,
  ArrowDown,
  Clock,
  Sparkles,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import { salaryApi } from '../../services/salary.api';
import { SalaryApprovalStage } from '../../types/salary.types';
import { useActiveUsersQuery } from '../../hooks/useUsersQuery';
import { SearchableCombobox, ComboboxItem } from '../../components/common/SearchableCombobox';
import useAuthStore from '../../store/useAuthStore';
import { hasAnyPermission } from '../../utils/permissions';

const SalaryStagesPage: React.FC = () => {
  const currentUser = useAuthStore((state) => state.user);
  const canCreate = hasAnyPermission(currentUser, ['SALARY_STAGES_CREATE']);
  const canEdit = hasAnyPermission(currentUser, ['SALARY_STAGES_EDIT']);
  const canDelete = hasAnyPermission(currentUser, ['SALARY_STAGES_DELETE']);

  const { data: usersData } = useActiveUsersQuery();

  const userList = Array.isArray((usersData as any)?.users)
    ? (usersData as any).users
    : Array.isArray((usersData as any)?.data)
    ? (usersData as any).data
    : Array.isArray(usersData)
    ? usersData
    : [];

  const activeUsers = userList.filter((u: any) => u.isActive !== false);

  const userComboboxItems: ComboboxItem[] = activeUsers.map((u: any) => ({
    id: u.id,
    name: u.name || u.username || u.email,
    subtext: [u.department?.name, u.office?.name].filter(Boolean).join(' • ') || undefined,
    avatarUrl: u.profileImageUrl,
    searchString: `${u.name || ''} ${u.username || ''} ${u.email || ''} ${u.employeeCode || ''}`,
  }));

  const [stages, setStages] = useState<SalaryApprovalStage[]>([]);
  const [salaryReleaseDay, setSalaryReleaseDay] = useState<number>(25);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Modal State for New Stage
  const [showModal, setShowModal] = useState<boolean>(false);
  const [editStageId, setEditStageId] = useState<string | null>(null);
  const [stageName, setStageName] = useState<string>('');
  const [sortOrderInput, setSortOrderInput] = useState<string>('');
  const [approverUserId, setApproverUserId] = useState<string>('');
  const [designation, setDesignation] = useState<string>('');
  const [isMandatory, setIsMandatory] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isSavingReleaseDay, setIsSavingReleaseDay] = useState<boolean>(false);

  const fetchStages = async () => {
    setIsLoading(true);
    try {
      const res = await salaryApi.getStages();
      setStages(res.data?.stages || []);
      setSalaryReleaseDay(res.data?.salaryReleaseDay ?? 25);
    } catch (err: any) {
      toast.error('Failed to load salary approval stages.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStages();
  }, []);

  const handleSaveReleaseSetting = async () => {
    setIsSavingReleaseDay(true);
    try {
      await salaryApi.updateReleaseSetting(salaryReleaseDay);
      toast.success('Salary release date saved.');
    } catch (err: any) {
      toast.error('Failed to update salary release date.');
    } finally {
      setIsSavingReleaseDay(false);
    }
  };

  const handleOpenCreateModal = () => {
    setEditStageId(null);
    setStageName(`Approval Level ${stages.length + 1}`);
    setSortOrderInput('');
    setApproverUserId('');
    setDesignation('');
    setIsMandatory(true);
    setShowModal(true);
  };

  const handleOpenEditModal = (st: SalaryApprovalStage) => {
    setEditStageId(st.id);
    setStageName(st.name);
    setSortOrderInput(String(st.order));
    setApproverUserId(st.approverUserId);
    setDesignation(st.designation || '');
    setIsMandatory(st.isMandatory);
    setShowModal(true);
  };

  const handleSaveStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approverUserId) {
      toast.error('Please select an approver user.');
      return;
    }
    setIsSubmitting(true);
    try {
      const orderPayload = sortOrderInput ? Number(sortOrderInput) : undefined;
      if (editStageId) {
        await salaryApi.updateStage(editStageId, {
          name: stageName,
          order: orderPayload,
          approverUserId,
          designation,
          isMandatory,
        });
        toast.success('Approval stage updated.');
      } else {
        await salaryApi.createStage({
          name: stageName,
          order: orderPayload,
          approverUserId,
          designation,
          isMandatory,
        });
        toast.success('Approval stage created.');
      }
      setShowModal(false);
      fetchStages();
    } catch (err: any) {
      const errorMsg = err?.response?.data?.message || err?.message;
      if (errorMsg && errorMsg.includes('Sort Order already exists')) {
        toast.error('Sort Order already exists.');
      } else {
        toast.error(errorMsg || 'Failed to save approval stage.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteStage = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this approval level?')) return;
    try {
      await salaryApi.deleteStage(id);
      toast.success('Approval stage deleted.');
      fetchStages();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to delete approval stage.');
    }
  };

  const handleMoveOrder = async (index: number, direction: 'UP' | 'DOWN') => {
    if ((direction === 'UP' && index === 0) || (direction === 'DOWN' && index === stages.length - 1)) return;
    const newStages = [...stages];
    const targetIndex = direction === 'UP' ? index - 1 : index + 1;
    const temp = newStages[index];
    newStages[index] = newStages[targetIndex];
    newStages[targetIndex] = temp;

    const reorderedPayload = newStages.map((st, idx) => ({
      id: st.id,
      order: idx + 1,
    }));

    try {
      await salaryApi.reorderStages(reorderedPayload);
      toast.success('Approval order updated.');
      fetchStages();
    } catch (err: any) {
      toast.error('Failed to reorder approval stages.');
    }
  };

  return (
    <DashboardLayout>
      <div className="flex-1 overflow-x-hidden overflow-y-auto p-4 md:p-8 custom-scrollbar relative">
        <div className="max-w-[1200px] mx-auto space-y-6">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="ui-page-title">Approval Stages</h1>
              <p className="text-xs md:text-sm text-ink-faint font-medium">Configure dynamic multi-level approval hierarchy for salary distribution.</p>
            </div>

            {canCreate && (
              <button
                onClick={handleOpenCreateModal}
                className="ui-btn ui-btn-primary gap-2 self-start md:self-auto"
              >
                <span>+ Add Approval Level</span>
              </button>
            )}
          </div>

          {/* Salary Release Date Setting Card */}
          <div className="ui-surface p-5 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="ui-icon-tile h-12 w-12 shrink-0">
                <Calendar className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-semibold">Monthly Salary Release Date</h3>
                <p className="text-sm text-ink-faint">Select the target day of the month when employee payroll is processed and released.</p>
              </div>
            </div>

            <div className="ui-tile flex items-center gap-3 p-2 shrink-0">
              <span className="text-xs font-semibold px-2">Every Month</span>
              <input
                type="number"
                min="1"
                max="31"
                value={salaryReleaseDay}
                onChange={(e) => setSalaryReleaseDay(Number(e.target.value))}
                className="ui-input w-16 text-center font-semibold"
              />
              <button
                onClick={handleSaveReleaseSetting}
                disabled={isSavingReleaseDay}
                className="ui-btn ui-btn-secondary h-8 min-h-8 px-3"
              >
                {isSavingReleaseDay ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>

          {/* Approval Stages List */}
          <div className="space-y-4">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-base font-semibold text-ink flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-700" />
                Active Approval Workflow ({stages.length} Levels Configured)
              </h3>
            </div>

            {isLoading ? (
              <div className="p-8 text-center text-ink-faint font-medium">Loading approval stages...</div>
            ) : stages.length === 0 ? (
              <div className="ui-surface p-12 text-center text-ink-faint">
                <Sparkles className="w-12 h-12 mx-auto mb-2 text-emerald-300" />
                <h4 className="text-base font-semibold text-gray-800 mb-1">No Approval Levels Configured</h4>
                <p className="text-xs text-ink-faint max-w-sm mx-auto mb-4">Click "+ Add Approval Level" to create your multi-level HR, Finance, or Executive approval flow.</p>
                {canCreate && (
                  <button
                    onClick={handleOpenCreateModal}
                    className="ui-btn ui-btn-primary"
                  >
                    + Add Approval Level
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {stages.map((st, idx) => (
                  <motion.div
                    key={st.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="ui-surface p-4 md:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 transition-all"
                  >
                    <div className="flex items-center gap-4">
                      <div className="ui-icon-tile-soft w-10 h-10 shrink-0">
                        L{st.order}
                      </div>

                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-base font-semibold text-ink">{st.name}</h4>
                          {st.isMandatory && (
                            <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 text-xs font-semibold">Mandatory</span>
                          )}
                        </div>
                        <p className="text-xs text-ink-faint mt-0.5 flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-ink-faint" />
                          <span className="text-ink font-semibold">{st.approverUser?.name || 'Unassigned'}</span>
                          {st.designation && <span className="text-ink-faint">({st.designation})</span>}
                          <span className="text-ink-faint">• {st.approverUser?.role?.name || 'Role'}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end md:self-auto">
                      {canEdit && (
                        <div className="ui-segment mr-2">
                          <button
                            onClick={() => handleMoveOrder(idx, 'UP')}
                            disabled={idx === 0}
                            className="ui-icon-btn"
                            title="Move Up"
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleMoveOrder(idx, 'DOWN')}
                            disabled={idx === stages.length - 1}
                            className="ui-icon-btn"
                            title="Move Down"
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      {canEdit && (
                        <button
                          onClick={() => handleOpenEditModal(st)}
                          className="ui-btn ui-btn-secondary h-9 min-h-9 px-4"
                        >
                          Edit
                        </button>
                      )}

                      {canDelete && (
                        <button
                          onClick={() => handleDeleteStage(st.id)}
                          className="ui-icon-btn text-red-700 hover:bg-red-50 hover:text-red-700"
                          title="Delete Stage"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add / Edit Stage Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/45 lg:backdrop-blur-[3px]">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="border border-white/80 bg-white/97 shadow-float rounded-surface p-6 max-w-md w-full"
            >
              <h3 className="text-xl font-semibold text-ink mb-1">
                {editStageId ? 'Edit Approval Stage' : 'Add New Approval Stage'}
              </h3>
              <p className="text-xs text-ink-faint font-medium mb-4">Define approval stage name and select authorized approver user.</p>

              <form onSubmit={handleSaveStage} className="space-y-4">
                <div>
                  <label className="ui-label mb-1 block">Stage Name</label>
                  <input
                    type="text"
                    value={stageName}
                    onChange={(e) => setStageName(e.target.value)}
                    placeholder="e.g. HR Executive, Finance Manager, Managing Director"
                    required
                    className="ui-input"
                  />
                </div>

                <div>
                  <label className="ui-label mb-1 block">Sort Order (Optional)</label>
                  <input
                    type="number"
                    min="1"
                    value={sortOrderInput}
                    onChange={(e) => setSortOrderInput(e.target.value)}
                    placeholder="e.g. 1, 2, 3 (Auto-appended if blank)"
                    className="ui-input"
                  />
                  <p className="text-xs font-medium text-ink-faint mt-1">If left blank, automatically placed after highest existing sort order.</p>
                </div>

                <div>
                  <label className="ui-label mb-1 block">Approver User</label>
                  <SearchableCombobox
                    items={userComboboxItems}
                    value={approverUserId}
                    onChange={(id) => setApproverUserId(id)}
                    placeholder="Select Approver User..."
                    searchPlaceholder="Search by name, username, email, employee code..."
                    emptyText="No active users found"
                    icon={<User className="w-4 h-4 text-emerald-700" />}
                  />
                </div>

                <div>
                  <label className="ui-label mb-1 block">Designation (Optional)</label>
                  <input
                    type="text"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="e.g. Senior HR Manager"
                    className="ui-input"
                  />
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="checkbox"
                    id="isMandatory"
                    checked={isMandatory}
                    onChange={(e) => setIsMandatory(e.target.checked)}
                    className="h-4 w-4 cursor-pointer accent-emerald-700"
                  />
                  <label htmlFor="isMandatory" className="ui-label">
                    Is Mandatory Approval Stage
                  </label>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-control"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="ui-btn ui-btn-primary"
                  >
                    {isSubmitting ? 'Saving...' : 'Save Stage'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </DashboardLayout>
  );
};

export default SalaryStagesPage;
