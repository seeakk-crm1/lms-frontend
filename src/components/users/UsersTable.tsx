import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-hot-toast';
import { 
  Search, 
  ChevronLeft, 
  ChevronRight,
  ShieldCheck,
  UserCheck,
  UserX,
  Lock,
  Unlock,
  Target,
  Mail,
  UserPlus,
  Pencil,
  Trash2,
  Key,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { useUsersStore } from '../../store/useUsersStore';
import { useUsersQuery } from '../../hooks/useUsersQuery';
import {
  useUpdateStatusMutation,
  useDeleteUserMutation,
  useUnlockUserMutation,
  useResetPasswordMutation,
  useSendInviteMutation,
  useResendInviteMutation,
} from '../../hooks/useUserMutations';
import { User } from '../../types/user.types';
import { getInviteActionState, getUserActivationStatus } from '../../utils/inviteEligibility';
import DeleteUserModal from './DeleteUserModal';
import WhatsAppActionButton from '../common/WhatsAppActionButton';
import { USER_WHATSAPP_PERMISSIONS } from '../../constants/whatsappPermissions';
import OfficeFilterSelect from '../OfficeFilterSelect';
import useAuthStore from '../../store/useAuthStore';
import { hasAnyPermission } from '../../utils/permissions';
import { canUseOfficeFilter } from '../../utils/officeFilterAccess';
import { getImageUrl } from '../../utils/getImageUrl';

const UsersTable: React.FC = () => {
  const { search, setSearch, filters, setFilters, page, setPage, openCreateModal } = useUsersStore();
  const { data: usersData, isLoading } = useUsersQuery();
  const currentUser = useAuthStore((state) => state.user);
  const showOfficeFilter = canUseOfficeFilter(currentUser);
  const canCreate = hasAnyPermission(currentUser, ['USERS_CREATE']);
  const canEdit = hasAnyPermission(currentUser, ['USERS_EDIT', 'ASSIGNED_USERS_EDIT']);
  const canDelete = hasAnyPermission(currentUser, ['USERS_DELETE', 'ASSIGNED_USERS_DELETE']);
  
  const updateStatus = useUpdateStatusMutation();
  const unlockUser = useUnlockUserMutation();
  const deleteUser = useDeleteUserMutation();
  const resetPassword = useResetPasswordMutation();
  const sendInvite = useSendInviteMutation();
  const resendInvite = useResendInviteMutation();
  const pendingInviteActionKeysRef = useRef(new Set<string>());
  const [pendingInviteActionKeys, setPendingInviteActionKeys] = useState<Record<string, boolean>>({});

  const [deleteModal, setDeleteModal] = useState<{ open: boolean; userId: string; userName: string }>({
    open: false,
    userId: '',
    userName: ''
  });

  const users = usersData?.users || [];
  const totalPages = usersData?.pagination?.totalPages || 1;
  const totalUsers = usersData?.pagination?.total || 0;

  const getRoleLabel = (user: User): string => {
    if (typeof user.role === 'string') return user.role || 'Unassigned Role';
    if (user.role && typeof user.role === 'object' && 'name' in user.role) {
      return (user.role as any).name || 'Unassigned Role';
    }
    return 'Unassigned Role';
  };

  const getDepartmentLabel = (user: User): string => {
    if (typeof user.department === 'string') return user.department || 'Unassigned';
    if (user.department && typeof user.department === 'object' && 'name' in (user.department as any)) {
      return (user.department as any).name || 'Unassigned';
    }
    return 'Unassigned';
  };

  const handleStatusToggle = (id: string, currentStatus: boolean) => {
    updateStatus.mutate({ id, isActive: !currentStatus });
  };

  const handleUnlock = (id: string) => {
    unlockUser.mutate(id);
  };

  const handleResetPassword = async (userId: string, email: string) => {
    try {
      const res: any = await resetPassword.mutateAsync({ id: userId, payload: {} });
      const generatedPassword = res?.data?.generatedPassword;
      if (generatedPassword) {
        toast.success(`Password reset for ${email}. New password: ${generatedPassword}`, { duration: 7000 });
        return;
      }
      toast.success(res?.message || `Password reset successfully for ${email}`);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to reset password');
    }
  };

  const handleDelete = (id: string, name: string) => {
    setDeleteModal({ open: true, userId: id, userName: name });
  };

  const getSortedInvites = (user: User) =>
    [...(user.receivedInvites || [])].sort(
      (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
    );

  const getLatestValidPendingInvite = (user: User) =>
    getSortedInvites(user).find((invite) => {
      if (invite.usedAt) return false;
      const expiresAtMs = new Date(invite.expiresAt).getTime();
      return Number.isFinite(expiresAtMs) && expiresAtMs > Date.now();
    }) || null;

  const hasPendingInvite = (user: User): boolean => Boolean(getLatestValidPendingInvite(user));

  const renderActivationStatusBadge = (user: User, compact = false) => {
    if (user.isLocked) {
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full bg-red-50 text-red-700 font-semibold tracking-tight w-fit ${
            compact ? 'px-2 py-0.5 text-xs' : 'px-2 py-0.5 text-xs'
          }`}
        >
          <Lock className={compact ? 'w-2.5 h-2.5' : 'w-2.5 h-2.5'} />
          Locked
        </span>
      );
    }

    const status = getUserActivationStatus(user);
    const toneClass =
      status.tone === 'pending'
        ? 'bg-amber-50 text-amber-700'
        : status.tone === 'active'
          ? 'bg-emerald-50 text-emerald-700'
          : 'bg-gray-100 text-ink-faint';

    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full font-semibold tracking-tight w-fit ${toneClass} ${
          compact ? 'px-2 py-0.5 text-xs' : 'px-2 py-0.5 text-xs'
        }`}
      >
        {status.tone === 'inactive' ? (
          <UserX className="w-2.5 h-2.5" />
        ) : (
          <UserCheck className="w-2.5 h-2.5" />
        )}
        {status.label}
      </span>
    );
  };

  const resolveInviteActionState = (user: User) => {
    const latestInvite = getLatestValidPendingInvite(user);
    return getInviteActionState(user, {
      hasPendingInvite: hasPendingInvite(user),
      pendingInviteId: latestInvite?.id,
    });
  };

  const getInviteActionKey = (user: User, action: ReturnType<typeof resolveInviteActionState>): string =>
    action.kind === 'RESEND' ? `invite:${action.inviteId}` : `user:${user.id}`;

  const isInviteActionPending = (
    user: User,
    action: ReturnType<typeof resolveInviteActionState>,
  ): boolean => {
    const key = getInviteActionKey(user, action);
    return Boolean(key && pendingInviteActionKeys[key]);
  };

  const runInviteAction = async (actionKey: string, action: () => Promise<void>) => {
    if (pendingInviteActionKeysRef.current.has(actionKey)) return;

    pendingInviteActionKeysRef.current.add(actionKey);
    setPendingInviteActionKeys((current) => ({ ...current, [actionKey]: true }));
    try {
      await action();
    } finally {
      pendingInviteActionKeysRef.current.delete(actionKey);
      setPendingInviteActionKeys((current) => {
        const next = { ...current };
        delete next[actionKey];
        return next;
      });
    }
  };

  const handleSendInvite = async (userId: string) => {
    await runInviteAction(`user:${userId}`, async () => {
      try {
        await sendInvite.mutateAsync(userId);
      } catch {
        // Error toast is handled in mutation hook.
      }
    });
  };

  const handleResendInvite = async (inviteId: string) => {
    await runInviteAction(`invite:${inviteId}`, async () => {
      try {
        await resendInvite.mutateAsync(inviteId);
      } catch {
        // Error toast is handled in mutation hook.
      }
    });
  };

  const handleInviteAction = (user: User, action: ReturnType<typeof resolveInviteActionState>) => {
    if (action.kind === 'SEND') {
      handleSendInvite(user.id);
      return;
    }
    handleResendInvite(action.inviteId);
  };

  const renderAccessLinkButton = (
    user: User,
    options: { size?: 'sm' | 'md'; stopRowClick?: boolean } = {},
  ) => {
    const inviteAction = resolveInviteActionState(user);
    const busy = isInviteActionPending(user, inviteAction);
    const sizeClass = options.size === 'sm' ? 'p-1.5' : 'p-2';
    const iconClass = options.size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';

    return (
      <button
        type="button"
        onClick={(e) => {
          if (options.stopRowClick) e.stopPropagation();
          handleInviteAction(user, inviteAction);
        }}
        disabled={busy}
        className={`${sizeClass} shrink-0 rounded-control border border-emerald-200 bg-emerald-50 text-emerald-700 transition-colors hover:bg-emerald-100 disabled:cursor-wait disabled:opacity-70`}
        title={inviteAction.title}
        aria-label={inviteAction.label}
      >
        {busy ? <Loader2 className={`${iconClass} animate-spin`} /> : <Mail className={iconClass} />}
      </button>
    );
  };

  const confirmDelete = () => {
    if (deleteModal.userId) {
      deleteUser.mutate(deleteModal.userId);
    }
  };

  return (
    <div className="ui-surface ui-solid overflow-hidden flex flex-col">
      {/* Search and Filters Header */}
      <div className="p-3 sm:p-3.5 border-b border-line flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative group flex-1 max-w-full sm:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-faint group-focus-within:text-emerald-700 transition-colors" />
          <input
            type="text"
            placeholder="Search users..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ui-input py-1.5 pl-8 h-9"
          />
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {showOfficeFilter ? (
            <div className="w-full sm:w-64">
              <OfficeFilterSelect
                value={filters.officeId || ''}
                size="sm"
                onChange={(officeId) => setFilters({ ...filters, officeId })}
              />
            </div>
          ) : null}

          <div className="ui-segment h-9 flex-1 sm:flex-none">
            <button
              onClick={() => setFilters({ ...filters, isActive: undefined })}
              className={`flex-1 sm:flex-none ui-segment-btn justify-center ${filters.isActive === undefined ? 'bg-white text-emerald-800 shadow-sm' : ''}`}
            >
              All
            </button>
            <button
              onClick={() => setFilters({ ...filters, isActive: false })}
              className={`flex-1 sm:flex-none ui-segment-btn justify-center ${filters.isActive === false ? 'bg-white text-amber-800 shadow-sm' : ''}`}
            >
              Inactive
            </button>
          </div>

          {canCreate && (
            <button
              onClick={() => openCreateModal()}
              className="ui-btn ui-btn-primary gap-1.5 shrink-0"
              title="Add New User"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span className="text-xs font-semibold">Add User</span>
            </button>
          )}
        </div>
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[850px]">
          <thead>
            <tr className="bg-gray-50/80 border-b border-line">
              <th className="ui-th">User</th>
              <th className="ui-th">Role / Dept</th>
              <th className="ui-th">Status</th>
              <th className="ui-th min-w-[240px] text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {isLoading ? (
              [...Array(5)].map((_, i) => (
                <tr key={i} className="animate-pulse">
                  <td className="px-3 py-2.5"><div className="h-8 w-36 bg-gray-100 rounded-control"></div></td>
                  <td className="px-3 py-2.5"><div className="h-8 w-28 bg-gray-100 rounded-control"></div></td>
                  <td className="px-3 py-2.5"><div className="h-5 w-16 bg-gray-100 rounded-full"></div></td>
                  <td className="px-3 py-2.5"><div className="h-7 w-7 ml-auto bg-gray-100 rounded-control"></div></td>
                </tr>
              ))
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-3 py-16 text-center">
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center">
                      <Search className="w-6 h-6 text-gray-300" />
                    </div>
                    <p className="text-xs text-ink-faint font-medium">No users found match your criteria</p>
                  </div>
                </td>
              </tr>
            ) : (
              users.map((user: User) => (
                <motion.tr
                  key={user.id}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  onClick={(e) => {
                    if (!canEdit) return;
                    const target = e.target as HTMLElement;
                    if (target.tagName === 'TD' || target.classList.contains('group')) {
                      openCreateModal(user.id);
                    }
                  }}
                  className={`hover:bg-emerald-50/20 transition-colors group ${canEdit ? 'cursor-pointer' : ''}`}
                >
                  <td className="px-3 py-2.5 sm:py-3">
                    <div className="flex items-center gap-2.5">
                      <div 
                        onClick={(e) => e.stopPropagation()}
                        className="ui-icon-tile-soft w-8 h-8 shrink-0"
                      >
                        {user.profileImageUrl ? (
                          <img src={getImageUrl(user.profileImageUrl)} alt={user.name || 'User'} className="w-full h-full object-cover" />
                        ) : (
                          user.name?.charAt(0) || user.email.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <div 
                          onClick={(e) => e.stopPropagation()}
                          className="text-xs sm:text-sm font-semibold text-ink truncate flex items-center gap-1.5 flex-wrap"
                        >
                          <span>{user.name || 'Invited User'}</span>
                          {(!user.monthlySalary || user.monthlySalary <= 0) && (
                            <span 
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold tracking-tight border border-amber-200/80" 
                              title="Monthly salary not configured. Employee will be skipped during salary generation."
                            >
                              <AlertCircle className="w-3 h-3 shrink-0" />
                              Missing Monthly Salary
                            </span>
                          )}
                        </div>
                        <div className="flex flex-col">
                            <span className="text-xs text-ink-faint font-medium truncate">{user.email}</span>
                            {user.username && <span className="text-xs text-emerald-700 font-semibold">@{user.username}</span>}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-col gap-1">
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-control bg-purple-50 text-purple-600 text-xs font-semibold tracking-tight w-fit">
                        <ShieldCheck className="w-3 h-3" />
                        {getRoleLabel(user)}
                      </span>
                      <span className="text-xs text-ink-faint truncate max-w-[150px]">{getDepartmentLabel(user)}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-col gap-1.5">
                      {renderActivationStatusBadge(user)}
                    </div>
                  </td>
                  <td className="min-w-[280px] px-3 py-3 text-right">
                    <motion.div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                      {user.isLocked && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleUnlock(user.id); }}
                          className="ui-icon-btn shrink-0"
                          title="Unlock Account"
                        >
                          <Unlock className="w-4 h-4" />
                        </button>
                      )}
                      <WhatsAppActionButton
                        phone={user.phone}
                        variant="table"
                        className="shrink-0 !rounded-lg !p-1.5"
                        stopPropagation
                        requiredPermissions={USER_WHATSAPP_PERMISSIONS}
                        audit={{
                          entityType: 'User',
                          entityId: user.id,
                          entityName: user.name || user.email,
                        }}
                      />
                      {canEdit && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleResetPassword(user.id, user.email); }}
                            className="ui-icon-btn shrink-0"
                            title="Send Reset Password Link"
                          >
                            <Key className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); openCreateModal(user.id); }}
                            className="ui-icon-btn shrink-0"
                            title="Edit User"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleDelete(user.id, user.name || user.email); }}
                          className="ui-icon-btn text-red-700 hover:bg-red-50 hover:text-red-700 shrink-0"
                          title="Delete User"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                      {canEdit && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleStatusToggle(user.id, !!user.isActive); }}
                          className={`shrink-0 p-1.5 rounded-control transition-colors ${user.isActive ? 'text-orange-700 hover:bg-orange-50' : 'text-emerald-700 hover:bg-emerald-50'}`}
                          title={user.isActive ? 'Deactivate' : 'Activate'}
                        >
                          {user.isActive ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                        </button>
                      )}
                      {renderAccessLinkButton(user, { stopRowClick: true })}
                    </motion.div>
                  </td>
                </motion.tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Card View */}
      <div className="md:hidden divide-y divide-line bg-white">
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
              <div className="h-10 w-full bg-gray-50 rounded-control" />
            </div>
          ))
        ) : users.length === 0 ? (
          <div className="p-12 text-center">
             <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
                <Search className="w-8 h-8 text-gray-300" />
             </div>
             <p className="text-ink-faint text-sm">No results found</p>
             <p className="text-ink-faint text-xs mt-1">Try adjusting your filters</p>
          </div>
        ) : (
          users.map((user: User) => (
            <motion.div 
                key={user.id} 
                onClick={(e) => {
                  const target = e.target as HTMLElement;
                  // Stop modal if clicking specific action buttons (handled by their own stopPropagation, but this is a safety net)
                  if (target.closest('button')) return;
                  openCreateModal(user.id);
                }}
                className="p-5 space-y-4 hover:bg-gray-50/50 transition-colors cursor-pointer"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="ui-avatar h-11 w-11 text-lg">
                    {user.name?.charAt(0) || user.email.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-ink truncate">
                      {user.name || 'Invited User'}
                    </div>
                    <div className="text-xs text-ink-faint font-medium truncate mb-1">{user.email}</div>
                    <div className="flex items-center gap-1.5">
                        {renderActivationStatusBadge(user, true)}
                    </div>
                  </div>
                </div>
                <div className="flex gap-1">
                  <button 
                    onClick={(e) => { e.stopPropagation(); openCreateModal(user.id); }}
                    className="ui-icon-btn"
                    title="Edit User"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={() => handleDelete(user.id, user.name || user.email)}
                    className="ui-icon-btn text-red-700 hover:bg-red-50 hover:text-red-700"
                    title="Delete User"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-surface border border-line">
                  <div className="flex flex-col gap-0.5">
                      <span className="text-xs text-ink-faint font-medium leading-none mb-1">Role / Dept</span>
                      <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-purple-600">{getRoleLabel(user)}</span>
                          <span className="text-gray-300">|</span>
                          <span className="text-xs text-gray-600 font-medium">{getDepartmentLabel(user)}</span>
                      </div>
                  </div>
                  <div className="flex items-center gap-2">
                      <WhatsAppActionButton
                        phone={user.phone}
                        variant="compact"
                        stopPropagation
                        requiredPermissions={USER_WHATSAPP_PERMISSIONS}
                        audit={{
                          entityType: 'User',
                          entityId: user.id,
                          entityName: user.name || user.email,
                        }}
                      />
                      {renderAccessLinkButton(user, { size: 'sm', stopRowClick: true })}
                      <button
                        onClick={(e) => { e.stopPropagation(); handleResetPassword(user.id, user.email); }}
                        className="ui-icon-btn"
                        title="Send Reset Password Link"
                      >
                        <Key className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleStatusToggle(user.id, !!user.isActive)}
                        className={`p-2 rounded-control border ${user.isActive ? 'bg-orange-50 text-orange-700 border-orange-100' : 'bg-emerald-50 text-emerald-700 border-emerald-100'}`}
                      >
                        {user.isActive ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                      </button>
                  </div>
              </div>
            </motion.div>
          ))
        )}
      </div>

      {/* Pagination Footer */}
      <div className="p-4 bg-gray-50/30 border-t border-line flex items-center justify-between">
        <span className="text-xs text-ink-faint">
          Showing <span className="font-semibold">{totalUsers === 0 ? 0 : (page - 1) * 10 + 1}</span> to <span className="font-semibold">{Math.min(page * 10, totalUsers)}</span> of <span className="font-semibold">{totalUsers}</span> users
        </span>
        <div className="flex items-center gap-2">
          <button
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
            className="ui-icon-btn"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-1">
            {[...Array(totalPages)].map((_, i) => (
              <button
                key={i}
                onClick={() => setPage(i + 1)}
                className={`w-8 h-8 rounded-control text-xs font-semibold transition-all ${page === i + 1 ? 'bg-emerald-700 text-white shadow-card' : 'bg-white border border-line text-ink-faint hover:bg-gray-50'}`}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <button
            disabled={page === totalPages}
            onClick={() => setPage(page + 1)}
            className="ui-icon-btn"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <DeleteUserModal
        isOpen={deleteModal.open}
        onClose={() => setDeleteModal({ ...deleteModal, open: false })}
        onConfirm={confirmDelete}
        userName={deleteModal.userName}
      />
    </div>
  );
};

export default React.memo(UsersTable);
