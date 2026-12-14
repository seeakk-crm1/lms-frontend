import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Settings,
  UserCheck,
  Calendar,
  FileText,
  History,
  RefreshCw,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle,
  Search,
  Download,
  Printer,
  ChevronRight,
  TrendingUp,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import { formatPhoneWithFlag } from '../../utils/phoneUtils';
import { toast } from 'react-hot-toast';
import { useLeadMetaQuery } from '../../hooks/useLeads';
import { useActiveExtensionReasonsQuery } from '../../modules/followup-extension-reasons/hooks/useFollowUpExtensionReasons';
import {
  getFollowUpSettings,
  updateFollowUpSettings,
  getTemporaryAccessList,
  grantTemporaryAccess,
  revokeTemporaryAccess,
  bulkExtendFollowUps,
  FollowUpSettings as SettingsType,
  TemporaryAccessEntry,
} from '../../services/followupSettings.api';
import { getFollowUpHistory } from '../../services/followupService';
import { useFollowUpUsersQuery } from '../../hooks/useFollowUps';
import api from '../../services/api';
import useAuthStore from '../../store/useAuthStore';
import {
  canGrantBulkExtensionAccess,
  canManageFollowUpSettings,
  canUseBulkFollowUpExtension,
} from '../../utils/permission.util';
import {
  type BulkExtendFollowUpRow,
  hasActiveBulkFollowUpFilters,
  mapFollowUpToBulkExtendRow,
  matchesBulkFollowUpFilter,
} from '../../utils/bulkFollowUpDisplay.util';
import type { FollowUp } from '../../types/followup.types';

const FollowUpSettingsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const updateUser = useAuthStore((state) => state.updateUser);
  const permissions = user?.permissions || [];

  const access = useMemo(
    () => ({
      canManageSettings: canManageFollowUpSettings(permissions),
      canGrantTemp: canGrantBulkExtensionAccess(permissions),
      canBulkExtend: canUseBulkFollowUpExtension(permissions),
      canViewReports:
        permissions.includes('SUPERADMIN') ||
        permissions.includes('view_followup_capacity') ||
        permissions.includes('manage_followup_settings'),
      canViewAudit: canManageFollowUpSettings(permissions),
    }),
    [permissions],
  );

  const [activeTab, setActiveTab] = useState<'settings' | 'temp-access' | 'bulk-extend' | 'reports' | 'audit'>('settings');

  // Common UI State
  const [loading, setLoading] = useState(false);
  const [usersList, setUsersList] = useState<Array<{ id: string; name: string | null; email: string }>>([]);

  // 1. Settings Tab State
  const [settings, setSettings] = useState<SettingsType | null>(null);

  // 2. Temporary Access Tab State
  const [tempAccesses, setTempAccesses] = useState<TemporaryAccessEntry[]>([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [grantDuration, setGrantDuration] = useState<'1 Day' | '3 Days' | '7 Days' | 'Custom'>('1 Day');
  const [customExpiry, setCustomExpiry] = useState('');

  // 3. Bulk Extend Tab State
  const [pendingFollowUps, setPendingFollowUps] = useState<BulkExtendFollowUpRow[]>([]);
  const [selectedFollowUps, setSelectedFollowUps] = useState<string[]>([]);
  const [bulkFollowUpSearch, setBulkFollowUpSearch] = useState('');
  const [bulkAssigneeFilter, setBulkAssigneeFilter] = useState('');
  const [bulkScheduledFrom, setBulkScheduledFrom] = useState('');
  const [bulkScheduledTo, setBulkScheduledTo] = useState('');
  const [bulkTargetDate, setBulkTargetDate] = useState('');
  const [bulkReasonId, setBulkReasonId] = useState('');
  const [bulkDescription, setBulkDescription] = useState('');
  const [bulkAutoDistribute, setBulkAutoDistribute] = useState(false);

  // 4. Reports Tab State
  const [reportType, setReportType] = useState<'bulk-extensions' | 'capacity' | 'utilization' | 'user-limits'>('bulk-extensions');
  const [reportStartDate, setReportStartDate] = useState('');
  const [reportEndDate, setReportEndDate] = useState('');
  const [reportUserId, setReportUserId] = useState('');
  const [reportData, setReportData] = useState<any[]>([]);

  // 5. Audit Logs Tab State
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotalPages, setAuditTotalPages] = useState(1);

  const refreshSessionPermissions = useCallback(async () => {
    try {
      const response = await api.get('/auth/me');
      if (response.data?.user) {
        updateUser(response.data.user);
      }
    } catch {
      // Ignore background refresh failures.
    }
  }, [updateUser]);

  useEffect(() => {
    void refreshSessionPermissions();
    const intervalId = window.setInterval(() => {
      void refreshSessionPermissions();
    }, 45_000);
    return () => window.clearInterval(intervalId);
  }, [refreshSessionPermissions]);

  useEffect(() => {
    if (access.canBulkExtend && !access.canManageSettings && activeTab === 'settings') {
      setActiveTab('bulk-extend');
    }
    if (!access.canBulkExtend && activeTab === 'bulk-extend') {
      setActiveTab(access.canManageSettings ? 'settings' : access.canGrantTemp ? 'temp-access' : 'settings');
    }
  }, [access.canBulkExtend, access.canManageSettings, access.canGrantTemp, activeTab]);

  // Queries
  const leadMeta = useLeadMetaQuery();
  const extensionReasons = useActiveExtensionReasonsQuery();
  const followUpUsersQuery = useFollowUpUsersQuery();

  // Load Users List from lead meta query
  useEffect(() => {
    if (leadMeta.data?.users) {
      setUsersList(
        leadMeta.data.users.map((u: any) => ({
          id: u.id,
          name: u.label.split(' (')[0],
          email: u.label.includes('(') ? u.label.split('(')[1].replace(')', '') : u.label,
        })),
      );
    }
  }, [leadMeta.data]);

  // Load initial settings
  const loadSettings = async () => {
    try {
      setLoading(true);
      const res = await getFollowUpSettings();
      if (res.success) {
        setSettings(res.data);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to load follow-up settings.');
    } finally {
      setLoading(false);
    }
  };

  // Load temporary access list
  const loadTempAccesses = async () => {
    try {
      setLoading(true);
      const res = await getTemporaryAccessList();
      if (res.success) {
        setTempAccesses(res.data);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to load temporary access list.');
    } finally {
      setLoading(false);
    }
  };

  // Load pending followups for bulk extend (optional scheduled date range via history API)
  const loadPendingFollowUps = async () => {
    try {
      setLoading(true);
      const res = await getFollowUpHistory({
        assignedToId: bulkAssigneeFilter || 'ALL',
        status: 'PENDING',
        page: 1,
        limit: 500,
        ...(bulkScheduledFrom ? { startDate: bulkScheduledFrom } : {}),
        ...(bulkScheduledTo ? { endDate: bulkScheduledTo } : {}),
      });
      const rows = (res.data || []).map((item: FollowUp) => mapFollowUpToBulkExtendRow(item));
      setPendingFollowUps(rows);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to load pending follow-ups.');
    } finally {
      setLoading(false);
    }
  };

  // Load Audit Logs
  const loadAuditLogs = async (page = 1) => {
    try {
      setLoading(true);
      const res = await api.get('/audit/logs', {
        params: {
          page,
          limit: 10,
        },
      });
      if (res.data?.success) {
        // Filter by settings and bulk extend action keys
        const relevantActions = [
          'SETTINGS_UPDATED',
          'TEMPORARY_ACCESS_GRANTED',
          'TEMPORARY_ACCESS_REVOKED',
          'BULK_FOLLOWUP_EXTENDED',
        ];
        const allLogs = res.data.data.logs || [];
        const filtered = allLogs.filter((log: any) => relevantActions.includes(log.action));
        setAuditLogs(filtered);
        setAuditTotalPages(res.data.data.pagination?.totalPages || 1);
        setAuditPage(page);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to load audit logs.');
    } finally {
      setLoading(false);
    }
  };

  // Fetch report data
  const loadReport = async () => {
    try {
      setLoading(true);
      let endpoint = '';
      if (reportType === 'bulk-extensions') {
        endpoint = '/followups/reports/bulk-extensions';
      } else if (reportType === 'capacity') {
        endpoint = '/followups/reports/capacity';
      } else if (reportType === 'utilization') {
        endpoint = '/followups/reports/utilization';
      } else if (reportType === 'user-limits') {
        endpoint = '/followups/reports/user-limits';
      }

      const res = await api.get(endpoint, {
        params: {
          startDate: reportStartDate || undefined,
          endDate: reportEndDate || undefined,
          userId: reportUserId || undefined,
        },
      });

      if (res.data?.success) {
        setReportData(res.data.data);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to load report data.');
    } finally {
      setLoading(false);
    }
  };

  // Run initial fetch on tab change
  useEffect(() => {
    if (activeTab === 'settings') {
      loadSettings();
    } else if (activeTab === 'temp-access') {
      loadTempAccesses();
    } else if (activeTab === 'bulk-extend') {
      if (!settings) {
        void loadSettings();
      }
    } else if (activeTab === 'reports') {
      loadReport();
    } else if (activeTab === 'audit') {
      loadAuditLogs(1);
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'bulk-extend') {
      return;
    }
    const timer = window.setTimeout(() => {
      void loadPendingFollowUps();
    }, 300);
    return () => window.clearTimeout(timer);
  }, [activeTab, bulkScheduledFrom, bulkScheduledTo, bulkAssigneeFilter]);

  // Handle settings update submit
  const handleUpdateSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    try {
      setLoading(true);
      const res = await updateFollowUpSettings({
        dailyLimitEnabled: settings.dailyLimitEnabled,
        dailyLimitCount: Number(settings.dailyLimitCount),
        isActive: settings.isActive,
        capacityValidationEnabled: settings.capacityValidationEnabled,
        bulkExtensionEnabled: settings.bulkExtensionEnabled,
        autoDistributionEnabled: settings.autoDistributionEnabled,
        defaultBulkExtensionDuration: settings.defaultBulkExtensionDuration,
        maxBulkExtensionCount: Number(settings.maxBulkExtensionCount),
      });
      if (res.success) {
        toast.success('Follow-up settings updated successfully.');
        setSettings(res.data);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update settings.');
    } finally {
      setLoading(false);
    }
  };

  // Handle temporary access grant submit
  const handleGrantAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) {
      toast.error('Please select a user.');
      return;
    }
    if (grantDuration === 'Custom' && !customExpiry) {
      toast.error('Please choose custom expiry date.');
      return;
    }

    try {
      setLoading(true);
      const res = await grantTemporaryAccess({
        userId: selectedUserId,
        duration: grantDuration,
        customExpiryDate: grantDuration === 'Custom' ? customExpiry : undefined,
      });
      if (res.success) {
        toast.success('Temporary bulk extension access granted successfully.');
        loadTempAccesses();
        setSelectedUserId('');
        setCustomExpiry('');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to grant access.');
    } finally {
      setLoading(false);
    }
  };

  // Handle revoke access
  const handleRevokeAccess = async (id: string) => {
    try {
      setLoading(true);
      const res = await revokeTemporaryAccess(id);
      if (res.success) {
        toast.success('Temporary access revoked successfully.');
        loadTempAccesses();
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to revoke access.');
    } finally {
      setLoading(false);
    }
  };

  // Select/Deselect follow-ups
  const toggleFollowUpSelect = (id: string) => {
    setSelectedFollowUps((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const bulkFollowUpFilterCriteria = useMemo(
    () => ({
      search: bulkFollowUpSearch,
      assigneeUserId: bulkAssigneeFilter,
      scheduledFrom: bulkScheduledFrom,
      scheduledTo: bulkScheduledTo,
    }),
    [bulkFollowUpSearch, bulkAssigneeFilter, bulkScheduledFrom, bulkScheduledTo],
  );

  const filteredPendingFollowUps = useMemo(
    () => pendingFollowUps.filter((item) => matchesBulkFollowUpFilter(item, bulkFollowUpFilterCriteria)),
    [pendingFollowUps, bulkFollowUpFilterCriteria],
  );

  const pendingOnlyList = useMemo(() => 
    filteredPendingFollowUps.filter(item => new Date(item.scheduledAt).getTime() > Date.now()),
  [filteredPendingFollowUps]);

  const overdueList = useMemo(() => 
    filteredPendingFollowUps.filter(item => new Date(item.scheduledAt).getTime() <= Date.now()),
  [filteredPendingFollowUps]);

  const clearBulkFollowUpFilters = () => {
    setBulkFollowUpSearch('');
    setBulkAssigneeFilter('');
    setBulkScheduledFrom('');
    setBulkScheduledTo('');
  };

  const getBulkFollowUpDaysOverdue = (scheduledAt: string) => {
    const scheduled = new Date(scheduledAt);
    const now = new Date();
    const scheduledDay = new Date(scheduled.getFullYear(), scheduled.getMonth(), scheduled.getDate());
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.max(0, Math.floor((today.getTime() - scheduledDay.getTime()) / (1000 * 60 * 60 * 24)));
  };

  const bulkAssigneeOptions = useMemo(() => {
    const scopedUsers = (followUpUsersQuery.data || []).map((user) => ({
      id: user.id,
      name: user.label,
    }));
    const workspaceUsers = (leadMeta.data?.users || []).map((user) => ({
      id: user.id,
      name: user.label,
    }));

    const useWorkspaceAssigneeList =
      permissions.includes('SUPERADMIN') ||
      access.canManageSettings ||
      access.canGrantTemp ||
      access.canViewReports ||
      Boolean(leadMeta.data?.canAssignOtherUsers);

    const source =
      useWorkspaceAssigneeList && workspaceUsers.length > 0 ? workspaceUsers : scopedUsers;

    return Array.from(new Map(source.map((option) => [option.id, option])).values());
  }, [
    access.canGrantTemp,
    access.canManageSettings,
    access.canViewReports,
    followUpUsersQuery.data,
    leadMeta.data?.canAssignOtherUsers,
    leadMeta.data?.users,
    permissions,
  ]);

  const allFilteredSelected =
    filteredPendingFollowUps.length > 0 &&
    filteredPendingFollowUps.every((row) => selectedFollowUps.includes(row.id));

  const selectAllFollowUps = () => {
    const visibleIds = filteredPendingFollowUps.map((row) => row.id);
    if (allFilteredSelected) {
      setSelectedFollowUps((prev) => prev.filter((id) => !visibleIds.includes(id)));
      return;
    }
    setSelectedFollowUps((prev) => Array.from(new Set([...prev, ...visibleIds])));
  };

  // Handle Bulk Reschedule execution
  const handleBulkExtendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFollowUps.length === 0) {
      toast.error('Please select at least one follow-up to reschedule.');
      return;
    }
    if (!bulkTargetDate) {
      toast.error('Please select a new follow-up date.');
      return;
    }
    if (!bulkReasonId && !bulkDescription.trim()) {
      toast.error('Either a Predefined Reason or a Custom Description is required.');
      return;
    }

    try {
      setLoading(true);
      const res = await bulkExtendFollowUps({
        followUpIds: selectedFollowUps,
        newFollowupDate: bulkTargetDate,
        extensionReasonId: bulkReasonId || null,
        recentDescription: bulkDescription.trim() || null,
        autoDistribute: bulkAutoDistribute,
      });

      if (res.success) {
        const movedCount = res.movedCount ?? res.successCount ?? 0;
        const movedIds = res.successIds ?? [];
        if (movedCount === 0) {
          toast.error(res.message);
        } else {
          toast.success(res.message);
        }
        setSelectedFollowUps((prev) => prev.filter((id) => !movedIds.includes(id)));
        if (movedCount > 0 && (res.remainingCount ?? res.blockedCount ?? 0) === 0) {
          setBulkTargetDate('');
          setBulkReasonId('');
          setBulkDescription('');
          setBulkAutoDistribute(false);
        }
        if (movedCount > 0) {
          queryClient.invalidateQueries({ queryKey: ['leads'] });
          queryClient.invalidateQueries({ queryKey: ['followups', 'calendar'] });
          queryClient.invalidateQueries({ queryKey: ['followups', 'today'] });
          queryClient.invalidateQueries({ queryKey: ['followups', 'history'] });
          queryClient.invalidateQueries({ queryKey: ['followups', 'advanced-calendar'] });
          queryClient.invalidateQueries({ queryKey: ['followups', 'advanced-calendar-details'] });
        }
        loadPendingFollowUps();
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to reschedule follow-ups.');
    } finally {
      setLoading(false);
    }
  };

  // Export report to CSV/Excel
  const handleExportExcel = () => {
    const params = new URLSearchParams({
      type: reportType,
      startDate: reportStartDate,
      endDate: reportEndDate,
      userId: reportUserId,
    });
    // Triggers download from backend
    window.open(`${api.defaults.baseURL || ''}/followups/reports/export?${params.toString()}`, '_blank');
  };

  // Print PDF
  const handlePrintPDF = () => {
    window.print();
  };

  return (
    <DashboardLayout>
      <div className="flex-1 overflow-y-auto custom-scrollbar p-3.5 sm:p-5 lg:p-6 print:p-0 print:bg-white print:text-black">
        <div className="mx-auto flex w-full max-w-[1560px] flex-col space-y-3.5 sm:space-y-4 print:max-w-full">
          {/* Header Card */}
          <section className="relative overflow-hidden ui-surface p-3.5 sm:p-5 print:hidden">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 max-w-3xl">
                <h1 className="ui-page-title">
                  Capacity &amp; Extensions
                </h1>
                <p className="mt-0.5 text-xs text-ink-faint">
                  Centrally control daily follow-up limits, manage temporary bulk extension access, execute bulk reassignments, and analyze capacities with reports.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (activeTab === 'settings') loadSettings();
                    if (activeTab === 'temp-access') loadTempAccesses();
                    if (activeTab === 'bulk-extend') loadPendingFollowUps();
                    if (activeTab === 'reports') loadReport();
                    if (activeTab === 'audit') loadAuditLogs(auditPage);
                  }}
                  className="ui-btn ui-btn-secondary"
                >
                  <RefreshCw size={14} className={`${loading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>
            </div>
          </section>

          {/* Navigation Tabs */}
          <div className="flex gap-1.5 overflow-x-auto rounded-control bg-gray-100/80 p-1 border border-line [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden print:hidden">
            {access.canManageSettings ? (
              <button
                onClick={() => setActiveTab('settings')}
                className={`flex shrink-0 items-center justify-center gap-1.5 rounded-control px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'settings' ? 'bg-white text-emerald-700 ' : 'text-ink-soft hover:text-gray-900'
                }`}
              >
                <Settings size={14} className="shrink-0" />
                <span className="whitespace-nowrap">Settings</span>
              </button>
            ) : null}
            {access.canGrantTemp ? (
              <button
                onClick={() => setActiveTab('temp-access')}
                className={`flex shrink-0 items-center justify-center gap-1.5 rounded-control px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'temp-access' ? 'bg-white text-emerald-700 ' : 'text-ink-soft hover:text-gray-900'
                }`}
              >
                <UserCheck size={14} className="shrink-0" />
                <span className="whitespace-nowrap">Temporary Access</span>
              </button>
            ) : null}
            {access.canBulkExtend ? (
              <button
                onClick={() => setActiveTab('bulk-extend')}
                className={`flex shrink-0 items-center justify-center gap-1.5 rounded-control px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'bulk-extend' ? 'bg-white text-emerald-700 ' : 'text-ink-soft hover:text-gray-900'
                }`}
              >
                <Calendar size={14} className="shrink-0" />
                <span className="whitespace-nowrap">Bulk Reschedule</span>
              </button>
            ) : null}
            {access.canViewReports ? (
              <button
                onClick={() => setActiveTab('reports')}
                className={`flex shrink-0 items-center justify-center gap-1.5 rounded-control px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'reports' ? 'bg-white text-emerald-700 ' : 'text-ink-soft hover:text-gray-900'
                }`}
              >
                <FileText size={14} className="shrink-0" />
                <span className="whitespace-nowrap">Capacity Reports</span>
              </button>
            ) : null}
            {access.canViewAudit ? (
              <button
                onClick={() => setActiveTab('audit')}
                className={`flex shrink-0 items-center justify-center gap-1.5 rounded-control px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'audit' ? 'bg-white text-emerald-700 ' : 'text-ink-soft hover:text-gray-900'
                }`}
              >
                <History size={16} className="shrink-0" />
                <span className="whitespace-nowrap">Audit Logs</span>
              </button>
            ) : null}
          </div>

          {/* TAB CONTENTS */}
          <div className="min-h-[500px]">
            <AnimatePresence mode="wait">
              {activeTab === 'settings' && settings && access.canManageSettings && (
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  className="rounded-surface border border-white/70 bg-white/95 p-4 sm:rounded-surface sm:p-6 print:hidden"
                >
                  <h2 className="mb-4 text-xl font-semibold text-ink sm:mb-6 sm:text-2xl">Global Policy Configuration</h2>
                  <form onSubmit={handleUpdateSettings} className="space-y-6">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
                      <div className="space-y-4 rounded-surface border border-line bg-canvas p-4 sm:p-5">
                        <h3 className="text-sm text-ink-faint">Daily Follow-Up Limit</h3>
                        <div className="flex items-center justify-between gap-3">
                          <label className="ui-label">Enable Daily Limit</label>
                          <input
                            type="checkbox"
                            checked={settings.dailyLimitEnabled}
                            onChange={(e) => setSettings({ ...settings, dailyLimitEnabled: e.target.checked })}
                            className="w-5 h-5 accent-emerald-500 rounded"
                          />
                        </div>
                        <div>
                          <label className="ui-label block mb-2">Daily Limit Count</label>
                          <input
                            type="number"
                            min="1"
                            disabled={!settings.dailyLimitEnabled}
                            value={settings.dailyLimitCount}
                            onChange={(e) => setSettings({ ...settings, dailyLimitCount: Number(e.target.value) })}
                            className="ui-input"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-3 pt-2">
                          <label className="ui-label">Settings Status (Active/Inactive)</label>
                          <input
                            type="checkbox"
                            checked={settings.isActive}
                            onChange={(e) => setSettings({ ...settings, isActive: e.target.checked })}
                            className="w-5 h-5 accent-emerald-500 rounded"
                          />
                        </div>
                      </div>

                      <div className="space-y-4 rounded-surface border border-line bg-canvas p-4 sm:p-5">
                        <h3 className="text-sm text-ink-faint">Validation &amp; Distribution</h3>
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <label className="ui-label block">Enforce Capacity Validation</label>
                            <span className="block text-xs text-ink-faint">Block follow-ups when daily limit is reached</span>
                          </div>
                          <input
                            type="checkbox"
                            checked={settings.capacityValidationEnabled}
                            onChange={(e) => setSettings({ ...settings, capacityValidationEnabled: e.target.checked })}
                            className="h-5 w-5 shrink-0 self-start rounded accent-emerald-500 sm:self-center"
                          />
                        </div>
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <label className="ui-label block">Enable Auto Distribution</label>
                            <span className="block text-xs text-ink-faint">Automatically place overflow on next available days</span>
                          </div>
                          <input
                            type="checkbox"
                            checked={settings.autoDistributionEnabled}
                            onChange={(e) => setSettings({ ...settings, autoDistributionEnabled: e.target.checked })}
                            className="h-5 w-5 shrink-0 self-start rounded accent-emerald-500 sm:self-center"
                          />
                        </div>
                      </div>

                      <div className="space-y-4 rounded-surface border border-line bg-canvas p-4 sm:p-5 md:col-span-2">
                        <h3 className="text-sm text-ink-faint">Bulk Extension Rules</h3>
                        <div className="flex items-center justify-between gap-3">
                          <label className="ui-label">Enable Bulk Extension</label>
                          <input
                            type="checkbox"
                            checked={settings.bulkExtensionEnabled}
                            onChange={(e) => setSettings({ ...settings, bulkExtensionEnabled: e.target.checked })}
                            className="w-5 h-5 accent-emerald-500 rounded"
                          />
                        </div>
                        <div>
                          <label className="ui-label block mb-2">Default Bulk Extension Duration</label>
                          <select
                            value={settings.defaultBulkExtensionDuration}
                            onChange={(e) => setSettings({ ...settings, defaultBulkExtensionDuration: e.target.value })}
                            className="ui-input"
                          >
                            <option value="1 Day">1 Day</option>
                            <option value="3 Days">3 Days</option>
                            <option value="7 Days">7 Days</option>
                            <option value="Custom">Custom</option>
                          </select>
                        </div>
                        <div>
                          <label className="ui-label block mb-2">Maximum Bulk Extension Count</label>
                          <input
                            type="number"
                            min="1"
                            value={settings.maxBulkExtensionCount}
                            onChange={(e) => setSettings({ ...settings, maxBulkExtensionCount: Number(e.target.value) })}
                            className="ui-input"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-stretch pt-4 sm:justify-end">
                      <button
                        type="submit"
                        disabled={loading}
                        className="ui-btn ui-btn-primary w-full sm:w-auto"
                      >
                        {loading ? 'Saving Settings...' : 'Save Settings Policy'}
                      </button>
                    </div>
                  </form>
                </motion.div>
              )}

              {activeTab === 'temp-access' && access.canGrantTemp && (
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  className="grid grid-cols-1 lg:grid-cols-3 gap-6 print:hidden"
                >
                  {/* Grant Access Form */}
                  <div className="rounded-surface border border-white/70 bg-white/95 p-4 sm:rounded-surface sm:p-6 lg:col-span-1">
                    <h3 className="mb-4 text-lg font-semibold text-ink sm:mb-6 sm:text-xl">Grant Bulk Extension</h3>
                    <form onSubmit={handleGrantAccess} className="space-y-4">
                      <div>
                        <label className="ui-label block mb-2">Select User</label>
                        <select
                          value={selectedUserId}
                          onChange={(e) => setSelectedUserId(e.target.value)}
                          className="ui-input"
                        >
                          <option value="">-- Choose User --</option>
                          {usersList.map((user) => (
                            <option key={user.id} value={user.id}>
                              {user.name || user.email}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="ui-label block mb-2">Access Duration</label>
                        <select
                          value={grantDuration}
                          onChange={(e) => setGrantDuration(e.target.value as any)}
                          className="ui-input"
                        >
                          <option value="1 Day">1 Day</option>
                          <option value="3 Days">3 Days</option>
                          <option value="7 Days">7 Days</option>
                          <option value="Custom">Custom Date</option>
                        </select>
                      </div>

                      {grantDuration === 'Custom' && (
                        <div>
                          <label className="ui-label block mb-2">Expiry Date &amp; Time</label>
                          <input
                            type="datetime-local"
                            value={customExpiry}
                            onChange={(e) => setCustomExpiry(e.target.value)}
                            className="ui-input"
                          />
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={loading}
                        className="ui-btn ui-btn-primary w-full"
                      >
                        <Plus size={16} />
                        {loading ? 'Granting...' : 'Grant Access'}
                      </button>
                    </form>
                  </div>

                  {/* Access Entries List */}
                  <div className="rounded-surface border border-white/70 bg-white/95 p-4 sm:rounded-surface sm:p-6 lg:col-span-2">
                    <h3 className="mb-4 text-lg font-semibold text-ink sm:mb-6 sm:text-xl">Temporary Access Control List</h3>
                    <div className="overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      <table className="min-w-[760px] w-full border-collapse text-left">
                        <thead>
                          <tr className="border-b border-line text-xs text-ink-faint">
                            <th className="py-3 px-4">User</th>
                            <th className="py-3 px-4">Granted By</th>
                            <th className="py-3 px-4">Permission Type</th>
                            <th className="py-3 px-4">Granted Date</th>
                            <th className="py-3 px-4">Expires At</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {tempAccesses.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="py-6 text-center text-sm text-ink-faint">
                                No active or past temporary access grants found.
                              </td>
                            </tr>
                          ) : (
                            tempAccesses.map((entry) => {
                              const isExpired = new Date(entry.expiresAt).getTime() < Date.now();
                              const isActiveEntry = entry.isActive && !isExpired;
                              return (
                                <tr key={entry.id} className="border-b border-gray-50 text-sm text-ink-soft hover:bg-accent-faint">
                                  <td className="py-3 px-4">
                                    <span className="font-medium text-ink block">{entry.user.name || entry.user.email}</span>
                                    <span className="text-xs text-ink-faint">{entry.user.email}</span>
                                  </td>
                                  <td className="py-3 px-4">
                                    <span className="block">{entry.grantedBy.name || entry.grantedBy.email}</span>
                                  </td>
                                  <td className="py-3 px-4 text-xs font-semibold text-gray-700">
                                    Bulk Follow-Up Extension
                                  </td>
                                  <td className="py-3 px-4 text-xs font-mono">
                                    {new Date(entry.createdAt).toLocaleString()}
                                  </td>
                                  <td className="py-3 px-4 text-xs font-mono">
                                    {new Date(entry.expiresAt).toLocaleString()}
                                  </td>
                                  <td className="py-3 px-4">
                                    <span
                                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                                        isActiveEntry
                                          ? 'bg-accent-faint text-emerald-700'
                                          : 'bg-gray-100 text-ink-faint'
                                      }`}
                                    >
                                      {isActiveEntry ? 'Active' : 'Expired'}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4 text-right">
                                    {isActiveEntry && (
                                      <button
                                        onClick={() => handleRevokeAccess(entry.id)}
                                        className="text-red-700 hover:text-red-700 font-medium text-xs"
                                        title="Revoke Permission"
                                      >
                                        Revoke
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === 'bulk-extend' && access.canBulkExtend && (
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  className="grid grid-cols-1 lg:grid-cols-3 gap-6 print:hidden"
                >
                  {settings && !settings.bulkExtensionEnabled ? (
                    <div className="lg:col-span-3 rounded-surface border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
                      Bulk extension is disabled in workspace settings. Contact an administrator to enable it.
                    </div>
                  ) : null}
                  {/* Select Follow-ups Panel */}
                  <div className="space-y-4 rounded-surface border border-white/70 bg-white/95 p-4 sm:rounded-surface sm:p-6 lg:col-span-2">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <h3 className="text-lg font-semibold text-ink sm:text-xl">Select Pending Follow-Ups</h3>
                      <button
                        type="button"
                        onClick={selectAllFollowUps}
                        disabled={filteredPendingFollowUps.length === 0}
                        className="text-xs font-medium text-emerald-700 hover:text-emerald-700 bg-accent-faint px-3 py-1.5 rounded-control disabled:opacity-50"
                      >
                        {allFilteredSelected ? 'Deselect All' : 'Select All'}
                      </button>
                    </div>

                    <div className="space-y-3 rounded-surface border border-line bg-canvas p-4">
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
                        <div className="flex-1 space-y-1.5">
                          <label className="ui-label block">
                            Search
                          </label>
                          <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                            <input
                              type="search"
                              value={bulkFollowUpSearch}
                              onChange={(e) => setBulkFollowUpSearch(e.target.value)}
                              placeholder="Lead name, contact, assignee, reason..."
                              className="ui-input pl-9 pr-3"
                            />
                          </div>
                        </div>
                        <div className="w-full space-y-1.5 lg:w-52">
                          <label className="ui-label block">
                            Assigned To
                          </label>
                          <select
                            value={bulkAssigneeFilter}
                            onChange={(e) => setBulkAssigneeFilter(e.target.value)}
                            className="ui-input"
                          >
                            <option value="">All assignees</option>
                            {bulkAssigneeOptions.map((option) => (
                              <option key={option.id} value={option.id}>
                                {option.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                        <div className="w-full space-y-1.5 sm:flex-1">
                          <label className="ui-label block">
                            Scheduled From
                          </label>
                          <input
                            type="date"
                            value={bulkScheduledFrom}
                            onChange={(e) => setBulkScheduledFrom(e.target.value)}
                            className="ui-input"
                          />
                        </div>
                        <div className="w-full space-y-1.5 sm:flex-1">
                          <label className="ui-label block">
                            Scheduled To
                          </label>
                          <input
                            type="date"
                            value={bulkScheduledTo}
                            onChange={(e) => setBulkScheduledTo(e.target.value)}
                            min={bulkScheduledFrom || undefined}
                            className="ui-input"
                          />
                        </div>
                        {hasActiveBulkFollowUpFilters(bulkFollowUpFilterCriteria) ? (
                          <button
                            type="button"
                            onClick={clearBulkFollowUpFilters}
                            className="ui-btn ui-btn-secondary w-full sm:w-auto"
                          >
                            Clear filters
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <p className="text-xs text-ink-faint">
                      Showing {filteredPendingFollowUps.length} of {pendingFollowUps.length} pending follow-up
                      {pendingFollowUps.length === 1 ? '' : 's'}
                    </p>

                    {pendingFollowUps.length === 0 ? (
                      <div className="rounded-surface border border-line p-8 text-center text-sm text-ink-faint sm:p-12">
                        No pending or missed follow-ups found for bulk rescheduling.
                      </div>
                    ) : filteredPendingFollowUps.length === 0 ? (
                      <div className="rounded-surface border border-line p-8 text-center text-sm text-ink-faint sm:p-12">
                        No follow-ups match your filters. Try adjusting search, assignee, or scheduled dates.
                      </div>
                    ) : (
                      <div className="space-y-6">
                        <div>
                          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <h3 className="text-lg font-semibold text-ink sm:text-xl">
                              Overdue Follow-Ups ({overdueList.length})
                            </h3>
                            {overdueList.length > 0 ? (
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-ink-faint">Select All</span>
                                <input
                                  type="checkbox"
                                  checked={overdueList.every((row) => selectedFollowUps.includes(row.id))}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    setSelectedFollowUps((prev) => {
                                      const newSelection = new Set(prev);
                                      overdueList.forEach((row) => {
                                        if (checked) newSelection.add(row.id);
                                        else newSelection.delete(row.id);
                                      });
                                      return Array.from(newSelection);
                                    });
                                  }}
                                  className="h-4 w-4 rounded accent-red-500"
                                />
                              </div>
                            ) : null}
                          </div>
                          <div className="overflow-x-auto overflow-y-auto max-h-[280px] rounded-surface border border-line sm:max-h-[300px]">
                            {overdueList.length === 0 ? (
                              <div className="p-8 text-center text-sm text-ink-faint">
                                No overdue follow-ups match your filters.
                              </div>
                            ) : (
                              <table className="min-w-[640px] w-full border-collapse text-left">
                                <thead>
                                  <tr className="border-b border-line bg-red-50/60 text-xs font-semibold text-red-700">
                                    <th className="w-12 px-4 py-2.5 text-center">Select</th>
                                    <th className="px-4 py-2.5">Lead &amp; Contact</th>
                                    <th className="px-4 py-2.5">Assigned To</th>
                                    <th className="px-4 py-2.5">Scheduled Date</th>
                                    <th className="px-4 py-2.5">Overdue</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {overdueList.map((item) => {
                                    const daysOverdue = getBulkFollowUpDaysOverdue(item.scheduledAt);
                                    return (
                                      <tr
                                        key={item.id}
                                        className={`border-b border-gray-50 text-sm text-ink-soft transition-colors ${
                                          selectedFollowUps.includes(item.id) ? 'bg-red-50/30' : 'hover:bg-accent-faint'
                                        }`}
                                      >
                                        <td className="px-4 py-2.5 text-center">
                                          <input
                                            type="checkbox"
                                            checked={selectedFollowUps.includes(item.id)}
                                            onChange={() => toggleFollowUpSelect(item.id)}
                                            className="h-4 w-4 rounded accent-red-500"
                                          />
                                        </td>
                                        <td className="px-4 py-2.5">
                                          <span className="block font-medium text-ink">{item.leadName}</span>
                                          <span className="text-xs text-ink-faint">
                                            {item.leadPhone && item.leadEmail
                                              ? `${formatPhoneWithFlag(item.leadPhone)} · ${item.leadEmail}`
                                              : item.leadPhone ? formatPhoneWithFlag(item.leadPhone) : item.leadEmail || 'No contact'}
                                          </span>
                                        </td>
                                        <td className="px-4 py-2.5 text-xs">{item.userName || 'Unassigned'}</td>
                                        <td className="px-4 py-2.5 font-mono text-xs">{new Date(item.scheduledAt).toLocaleString()}</td>
                                        <td className="px-4 py-2.5 text-xs font-medium text-red-700">
                                          {daysOverdue > 0 ? `${daysOverdue} days` : 'Today'}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            )}
                          </div>
                        </div>

                        <div>
                          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <h3 className="text-lg font-semibold text-ink sm:text-xl">
                              Pending Follow-Ups ({pendingOnlyList.length})
                            </h3>
                            {pendingOnlyList.length > 0 ? (
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-ink-faint">Select All</span>
                                <input
                                  type="checkbox"
                                  checked={pendingOnlyList.every((row) => selectedFollowUps.includes(row.id))}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    setSelectedFollowUps((prev) => {
                                      const newSelection = new Set(prev);
                                      pendingOnlyList.forEach((row) => {
                                        if (checked) newSelection.add(row.id);
                                        else newSelection.delete(row.id);
                                      });
                                      return Array.from(newSelection);
                                    });
                                  }}
                                  className="h-4 w-4 rounded accent-emerald-500"
                                />
                              </div>
                            ) : null}
                          </div>
                          <div className="overflow-x-auto overflow-y-auto max-h-[280px] rounded-surface border border-line sm:max-h-[300px]">
                            {pendingOnlyList.length === 0 ? (
                              <div className="p-8 text-center text-sm text-ink-faint">
                                No future pending follow-ups match your filters.
                              </div>
                            ) : (
                              <table className="min-w-[640px] w-full border-collapse text-left">
                                <thead>
                                  <tr className="border-b border-line bg-accent-faint text-xs font-semibold text-emerald-700">
                                    <th className="w-12 px-4 py-2.5 text-center">Select</th>
                                    <th className="px-4 py-2.5">Lead &amp; Contact</th>
                                    <th className="px-4 py-2.5">Assigned To</th>
                                    <th className="px-4 py-2.5">Scheduled Date</th>
                                    <th className="px-4 py-2.5">Reason</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {pendingOnlyList.map((item) => (
                                    <tr
                                      key={item.id}
                                      className={`border-b border-gray-50 text-sm text-ink-soft transition-colors ${
                                        selectedFollowUps.includes(item.id) ? 'bg-accent-faint' : 'hover:bg-accent-faint'
                                      }`}
                                    >
                                      <td className="px-4 py-2.5 text-center">
                                        <input
                                          type="checkbox"
                                          checked={selectedFollowUps.includes(item.id)}
                                          onChange={() => toggleFollowUpSelect(item.id)}
                                          className="h-4 w-4 rounded accent-emerald-500"
                                        />
                                      </td>
                                      <td className="px-4 py-2.5">
                                        <span className="block font-medium text-ink">{item.leadName}</span>
                                        <span className="text-xs text-ink-faint">
                                          {item.leadPhone && item.leadEmail
                                            ? `${formatPhoneWithFlag(item.leadPhone)} · ${item.leadEmail}`
                                            : item.leadPhone ? formatPhoneWithFlag(item.leadPhone) : item.leadEmail || 'No contact'}
                                        </span>
                                      </td>
                                      <td className="px-4 py-2.5 text-xs">{item.userName || 'Unassigned'}</td>
                                      <td className="px-4 py-2.5 font-mono text-xs">{new Date(item.scheduledAt).toLocaleString()}</td>
                                      <td className="px-4 py-2.5 text-xs">{item.extensionReasonName || item.description || 'N/A'}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Reschedule parameters */}
                  <div className="rounded-surface border border-white/70 bg-white/95 p-4 sm:rounded-surface sm:p-6 lg:col-span-1 lg:sticky lg:top-4 lg:self-start">
                    <h3 className="mb-4 text-lg font-semibold text-ink sm:mb-6 sm:text-xl">Reschedule Parameters</h3>
                    <form onSubmit={handleBulkExtendSubmit} className="space-y-4">
                      <div>
                        <label className="ui-label block mb-2">New Scheduled Date</label>
                        <input
                          type="date"
                          value={bulkTargetDate}
                          onChange={(e) => setBulkTargetDate(e.target.value)}
                          className="ui-input"
                        />
                      </div>

                      <div>
                        <label className="ui-label block mb-2">Predefined Reason</label>
                        <select
                          value={bulkReasonId}
                          onChange={(e) => setBulkReasonId(e.target.value)}
                          className="ui-input"
                        >
                          <option value="">-- Predefined Reason (Optional) --</option>
                          {(extensionReasons.data || []).map((reason: any) => (
                            <option key={reason.id} value={reason.id}>
                              {reason.reasonName}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="ui-label block mb-2">Custom Description</label>
                        <textarea
                          placeholder="Enter details about this extension..."
                          value={bulkDescription}
                          onChange={(e) => setBulkDescription(e.target.value)}
                          className="ui-input min-h-[80px]"
                        ></textarea>
                      </div>

                      <div className="flex items-start gap-2.5 pt-2">
                        <input
                          type="checkbox"
                          id="bulkAutoDistribute"
                          checked={bulkAutoDistribute}
                          onChange={(e) => setBulkAutoDistribute(e.target.checked)}
                          className="w-5 h-5 accent-emerald-500 rounded mt-0.5"
                        />
                        <label htmlFor="bulkAutoDistribute" className="ui-label block">
                          Automatically distribute remaining
                          <span className="text-xs text-ink-faint font-semibold block mt-0.5">
                            Place leftover follow-ups on subsequent available dates.
                          </span>
                        </label>
                      </div>

                      <button
                        type="submit"
                        disabled={loading || selectedFollowUps.length === 0}
                        className="ui-btn ui-btn-primary w-full"
                      >
                        Reschedule {selectedFollowUps.length} Follow-up(s)
                      </button>
                    </form>
                  </div>
                </motion.div>
              )}

              {activeTab === 'reports' && access.canViewReports && (
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  className="space-y-6"
                >
                  {/* Query / Filters block */}
                  <div className="flex flex-col gap-4 rounded-surface border border-white/70 bg-white/95 p-4 sm:rounded-surface sm:p-6 lg:flex-row lg:items-end lg:justify-between print:hidden">
                    <div className="grid w-full flex-1 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                      <div className="min-w-0">
                        <label className="ui-label mb-2 block">Report Type</label>
                        <select
                          value={reportType}
                          onChange={(e) => setReportType(e.target.value as any)}
                          className="ui-input"
                        >
                          <option value="bulk-extensions">Bulk Extension Report</option>
                          <option value="capacity">Follow-Up Capacity Report</option>
                          <option value="utilization">Daily Follow-Up Utilization</option>
                          <option value="user-limits">User Follow-Up Limit Report</option>
                        </select>
                      </div>

                      {reportType !== 'user-limits' && (
                        <>
                          <div className="min-w-0">
                            <label className="ui-label mb-2 block">Start Date</label>
                            <input
                              type="date"
                              value={reportStartDate}
                              onChange={(e) => setReportStartDate(e.target.value)}
                              className="ui-input"
                            />
                          </div>

                          <div className="min-w-0">
                            <label className="ui-label mb-2 block">End Date</label>
                            <input
                              type="date"
                              value={reportEndDate}
                              onChange={(e) => setReportEndDate(e.target.value)}
                              className="ui-input"
                            />
                          </div>
                        </>
                      )}

                      {(reportType === 'capacity' || reportType === 'utilization') && (
                        <div className="min-w-0">
                          <label className="ui-label mb-2 block">User</label>
                          <select
                            value={reportUserId}
                            onChange={(e) => setReportUserId(e.target.value)}
                            className="ui-input"
                          >
                            <option value="">-- All Users --</option>
                            {usersList.map((user) => (
                              <option key={user.id} value={user.id}>
                                {user.name || user.email}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                      <button
                        onClick={loadReport}
                        className="ui-btn ui-btn-primary w-full sm:w-auto"
                      >
                        Apply Filters
                      </button>
                      <button
                        onClick={handleExportExcel}
                        className="ui-btn ui-btn-secondary w-full sm:w-auto"
                      >
                        <Download size={15} />
                        Export Excel
                      </button>
                      <button
                        onClick={handlePrintPDF}
                        className="ui-btn ui-btn-secondary w-full sm:w-auto"
                      >
                        <Printer size={15} />
                        Print PDF
                      </button>
                    </div>
                  </div>

                  {/* Print Layout Header */}
                  <div className="hidden print:block mb-8 border-b border-gray-300 pb-4">
                    <h1 className="ui-page-title">SEEAKK FOLLOW-UP CAPACITY REPORT</h1>
                    <p className="text-sm text-ink-faint mt-2">
                      Report Type: {reportType === 'bulk-extensions' ? 'Bulk Extensions History' : reportType === 'capacity' ? 'Date Capacity Status' : reportType === 'utilization' ? 'Daily Utilization Matrix' : 'User Limits Settings'}
                    </p>
                    <p className="text-xs text-ink-faint font-semibold mt-1">Generated At: {new Date().toLocaleString()}</p>
                  </div>

                  {/* Report Display Table */}
                  <div className="rounded-surface border border-white/70 bg-white/95 p-4 sm:rounded-surface sm:p-6 print:border-none print:p-0 print:shadow-none">
                    <div className="overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {reportData.length === 0 ? (
                        <div className="py-12 text-center text-sm text-ink-faint">
                          No report records match the selected query filters.
                        </div>
                      ) : (
                        <table className="min-w-[720px] w-full border-collapse text-left print:min-w-0 print:table">
                          <thead>
                            {reportType === 'bulk-extensions' ? (
                              <tr className="border-b border-line text-xs text-ink-faint">
                                <th className="py-3 px-4">Date Logged</th>
                                <th className="py-3 px-4">Extended By</th>
                                <th className="py-3 px-4">Target Date</th>
                                <th className="py-3 px-4">Reason</th>
                                <th className="py-3 px-4">Count</th>
                                <th className="py-3 px-4">Auto-Distributed</th>
                              </tr>
                            ) : reportType === 'capacity' || reportType === 'utilization' ? (
                              <tr className="border-b border-line text-xs text-ink-faint">
                                <th className="py-3 px-4">Date</th>
                                <th className="py-3 px-4">User</th>
                                <th className="py-3 px-4">Follow-ups Count</th>
                                <th className="py-3 px-4">Daily Limit</th>
                                <th className="py-3 px-4">Remaining Capacity</th>
                                <th className="py-3 px-4">Utilization %</th>
                              </tr>
                            ) : (
                              <tr className="border-b border-line text-xs text-ink-faint">
                                <th className="py-3 px-4">User Name</th>
                                <th className="py-3 px-4">Email</th>
                                <th className="py-3 px-4">Role</th>
                                <th className="py-3 px-4">Limit Config</th>
                                <th className="py-3 px-4">Limit Enabled</th>
                                <th className="py-3 px-4">Avg Daily Count (7d)</th>
                                <th className="py-3 px-4">Avg Utilization %</th>
                              </tr>
                            )}
                          </thead>
                          <tbody>
                            {reportType === 'bulk-extensions' ? (
                              reportData.map((item) => (
                                <tr key={item.id} className="border-b border-gray-50 text-sm text-ink-soft hover:bg-accent-faint">
                                  <td className="py-3 px-4 text-xs font-mono">{new Date(item.createdAt).toLocaleString()}</td>
                                  <td className="py-3 px-4">{item.user?.name || item.user?.email || 'Unknown'}</td>
                                  <td className="py-3 px-4 text-xs font-mono">{new Date(item.targetDate).toLocaleDateString()}</td>
                                  <td className="py-3 px-4">{item.extensionReasonName || item.customReason || 'N/A'}</td>
                                  <td className="py-3 px-4">{item.followupCount}</td>
                                  <td className="py-3 px-4">{item.autoDistributed ? 'Yes' : 'No'}</td>
                                </tr>
                              ))
                            ) : reportType === 'capacity' || reportType === 'utilization' ? (
                              reportData.map((item, idx) => (
                                <tr key={idx} className="border-b border-gray-50 text-sm text-ink-soft hover:bg-accent-faint">
                                  <td className="py-3 px-4 text-xs font-mono">{item.date}</td>
                                  <td className="py-3 px-4">{item.userName}</td>
                                  <td className="py-3 px-4">{item.count}</td>
                                  <td className="py-3 px-4">{item.limit}</td>
                                  <td className="py-3 px-4">{item.remaining}</td>
                                  <td className="py-3 px-4">
                                    <span
                                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                        item.utilizationPercent >= 100
                                          ? 'bg-red-50 text-red-700'
                                          : item.utilizationPercent >= 80
                                          ? 'bg-amber-50 text-amber-700'
                                          : 'bg-accent-faint text-emerald-700'
                                      }`}
                                    >
                                      {item.utilizationPercent}%
                                    </span>
                                  </td>
                                </tr>
                              ))
                            ) : (
                              reportData.map((item) => (
                                <tr key={item.userId} className="border-b border-gray-50 text-sm text-ink-soft hover:bg-accent-faint">
                                  <td className="py-3 px-4 font-medium text-ink">{item.userName}</td>
                                  <td className="py-3 px-4">{item.userEmail}</td>
                                  <td className="py-3 px-4">{item.roleName}</td>
                                  <td className="py-3 px-4">{item.limit}</td>
                                  <td className="py-3 px-4">{item.limitEnabled ? 'Enabled' : 'Disabled'}</td>
                                  <td className="py-3 px-4">{item.avgDailyCount}</td>
                                  <td className="py-3 px-4">
                                    <span
                                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                        item.utilizationPercent >= 100
                                          ? 'bg-red-50 text-red-700'
                                          : item.utilizationPercent >= 80
                                          ? 'bg-amber-50 text-amber-700'
                                          : 'bg-accent-faint text-emerald-700'
                                      }`}
                                    >
                                      {item.utilizationPercent}%
                                    </span>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === 'audit' && access.canViewAudit && (
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  className="space-y-4 rounded-surface border border-white/70 bg-white/95 p-4 sm:rounded-surface sm:p-6 print:hidden"
                >
                  <h3 className="mb-4 text-lg font-semibold text-ink sm:mb-6 sm:text-xl">Settings Audit Log Trail</h3>
                  <div className="overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <table className="min-w-[680px] w-full border-collapse text-left">
                      <thead>
                        <tr className="border-b border-line text-xs text-ink-faint">
                          <th className="py-3 px-4">Date</th>
                          <th className="py-3 px-4">Actor</th>
                          <th className="py-3 px-4">Action Event</th>
                          <th className="py-3 px-4">Entity Details</th>
                        </tr>
                      </thead>
                      <tbody>
                        {auditLogs.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-12 text-center text-sm text-ink-faint">
                              No policy audit logs found.
                            </td>
                          </tr>
                        ) : (
                          auditLogs.map((log) => (
                            <tr key={log.id} className="border-b border-gray-50 text-sm text-ink-soft hover:bg-accent-faint">
                              <td className="py-3 px-4 text-xs font-mono">{new Date(log.createdAt).toLocaleString()}</td>
                              <td className="py-3 px-4">
                                <span className="font-medium text-ink">{log.user?.name || log.user?.email || 'System'}</span>
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                                    log.action === 'SETTINGS_UPDATED'
                                      ? 'bg-accent-faint text-emerald-800'
                                      : log.action === 'BULK_FOLLOWUP_EXTENDED'
                                      ? 'bg-gray-100 text-ink-soft'
                                      : 'bg-amber-50 text-amber-700'
                                  }`}
                                >
                                  {log.action}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-xs font-mono max-w-sm overflow-hidden truncate">
                                {JSON.stringify(log.details)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {auditTotalPages > 1 && (
                    <div className="flex flex-col gap-3 border-t border-gray-50 pt-4 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-xs text-ink-faint">
                        Page {auditPage} of {auditTotalPages}
                      </p>
                      <div className="flex w-full gap-2 sm:w-auto">
                        <button
                          onClick={() => loadAuditLogs(Math.max(1, auditPage - 1))}
                          disabled={auditPage <= 1}
                          className="ui-btn ui-btn-secondary"
                        >
                          Previous
                        </button>
                        <button
                          onClick={() => loadAuditLogs(Math.min(auditTotalPages, auditPage + 1))}
                          disabled={auditPage >= auditTotalPages}
                          className="ui-btn ui-btn-secondary"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default FollowUpSettingsPage;
