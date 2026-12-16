import React, { useCallback, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronDownSquare, ChevronUpSquare, GitBranch, Network, Search, Unlink, Users } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import DashboardLayout from '../../../components/dashboard/DashboardLayout';
import KpiTile from '../../../components/common/KpiTile';
import OrganisationTree from './OrganisationTree';
import { useOrganisationChartQuery } from './useOrganisationChartQuery';
import { useOrganisationChartStore } from './organisationChart.store';
import { OrganisationChartNode } from './types';
import UserSidePanel from './UserSidePanel';
import useAuthStore from '../../../store/useAuthStore';
import api from '../../../services/api';

const collectNodeIds = (roots: OrganisationChartNode[]): string[] => {
  const ids: string[] = [];
  const queue = [...roots];
  while (queue.length > 0) {
    const next = queue.shift();
    if (!next) break;
    ids.push(next.id);
    next.children.forEach((child) => queue.push(child));
  }
  return ids;
};

const TreeSkeleton: React.FC = () => (
  <div className="ui-surface p-6 md:p-8">
    <div className="animate-pulse space-y-6">
      <div className="h-6 w-64 rounded bg-gray-200" />
      <div className="flex flex-col md:flex-row gap-5">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="rounded-surface border border-line p-4 w-[240px] bg-gray-50">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-control bg-gray-200" />
              <div className="space-y-2 flex-1">
                <div className="h-3 rounded bg-gray-200 w-4/5" />
                <div className="h-2.5 rounded bg-gray-200 w-3/5" />
              </div>
            </div>
            <div className="mt-4 space-y-2">
              <div className="h-2.5 rounded bg-gray-200 w-full" />
              <div className="h-2.5 rounded bg-gray-200 w-5/6" />
              <div className="h-2.5 rounded bg-gray-200 w-4/6" />
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

const OrganisationChartPage: React.FC = () => {
  const { user } = useAuthStore();
  const canManage = useMemo(() => {
    return user?.permissions?.includes('ORGANISATION_CHART_MANAGE') || user?.permissions?.includes('SYSTEM_CONFIG');
  }, [user]);

  const [includeInactive, setIncludeInactive] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);

  const { searchQuery, setSearch, expandAll, collapseAll } = useOrganisationChartStore();
  const { data, isLoading, isFetching, isError, error, refetch } = useOrganisationChartQuery(includeInactive);

  const roots = data?.data || [];
  const meta = data?.meta;
  const statsKey = data && !isFetching ? String(includeInactive) : null;
  const allNodeIds = useMemo(() => collectNodeIds(roots), [roots]);

  const handleExpandAll = useCallback(() => {
    expandAll(allNodeIds);
  }, [allNodeIds, expandAll]);

  const handleCollapseAll = useCallback(() => {
    collapseAll();
  }, [collapseAll]);

  const queryClient = useQueryClient();
  const moveMutation = useMutation({
    mutationFn: async ({ userId, supervisorId }: { userId: string; supervisorId: string | null }) => {
      return api.patch('/admin/organisation-chart/move', { userId, supervisorId });
    },
    onSuccess: () => {
      toast.success('Organisation reporting structure updated.');
      queryClient.invalidateQueries({ queryKey: ['organisation-chart'] });
    },
    onError: (error: any) => {
      const msg = error?.response?.data?.message || 'Failed to update reporting structure.';
      toast.error(msg);
    },
  });

  const handleMoveNode = useCallback(async (userId: string, supervisorId: string | null) => {
    await moveMutation.mutateAsync({ userId, supervisorId });
  }, [moveMutation]);

  return (
    <DashboardLayout>
      <div className="flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar relative p-4 md:p-8">

        <div className="max-w-[1500px] mx-auto space-y-6 md:space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
            <motion.div initial={{ opacity: 0, x: -18 }} animate={{ opacity: 1, x: 0 }}>
              <h1 className="ui-page-title">Organisation Chart</h1>
              <p className="text-sm text-ink-faint mt-1">Visual hierarchy of users, roles, and departments.</p>
            </motion.div>

            <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
              <label className="relative">
                <Search className="w-4 h-4 text-ink-faint absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQuery}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search name, role, department"
                  className="ui-input pl-9 sm:w-72"
                  aria-label="Search organisation chart"
                />
              </label>

              <button
                onClick={handleExpandAll}
                className="ui-btn ui-btn-secondary gap-2"
                aria-label="Expand all nodes"
              >
                <ChevronDownSquare className="w-4 h-4 text-emerald-700" />
                Expand All
              </button>
              <button
                onClick={handleCollapseAll}
                className="ui-btn ui-btn-secondary gap-2"
                aria-label="Collapse all nodes"
              >
                <ChevronUpSquare className="w-4 h-4 text-emerald-700" />
                Collapse All
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:gap-4 lg:grid-cols-4">
            <dl className="ui-stats sm:grid-cols-3 lg:col-span-3">
              <KpiTile icon={<Users size={20} />} label="Total Users" value={meta?.totalUsers ?? 0} runKey={statsKey} />
              <KpiTile icon={<Network size={20} />} label="Root Nodes" value={meta?.rootCount ?? 0} runKey={statsKey} />
              <KpiTile icon={<Unlink size={20} />} label="Orphans" value={meta?.orphanCount ?? 0} runKey={statsKey} />
            </dl>
            <label className="ui-surface p-4 flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <p className="text-xs text-ink-faint">Include Inactive</p>
                <p className="text-sm font-semibold mt-1 text-gray-700">{includeInactive ? 'Enabled' : 'Disabled'}</p>
              </div>
              <button
                type="button"
                onClick={() => setIncludeInactive((value) => !value)}
                className={`w-12 h-7 rounded-full p-1 transition ${includeInactive ? 'bg-emerald-600' : 'bg-gray-300'}`}
                aria-label="Toggle inactive users"
              >
                <span className={`block h-5 w-5 rounded-full bg-white transition ${includeInactive ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-4 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="ui-btn ui-btn-secondary gap-2"
            >
              Print / PDF
            </button>
            {canManage && (
              <button
                type="button"
                onClick={() => setIsEditMode(!isEditMode)}
                className={`ui-btn gap-2 ${isEditMode ? 'ui-btn-primary' : 'ui-btn-secondary'}`}
              >
                {isEditMode ? 'Finish Editing' : 'Manage Hierarchy'}
              </button>
            )}
          </div>

          {isLoading || isFetching ? (
            <TreeSkeleton />
          ) : isError ? (
            <div className="rounded-surface border border-red-200 bg-red-50 p-8">
              <p className="text-lg font-semibold text-red-700">Failed to load organisation chart</p>
              <p className="text-sm text-red-700 mt-1">{(error as Error)?.message || 'Unknown error'}</p>
              <button
                onClick={() => refetch()}
                className="ui-btn ui-btn-danger mt-4 gap-2"
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="ui-surface p-4 md:p-6">
              <div className="flex items-center justify-between mb-4">
                <p className="text-xs text-ink-faint">Hierarchy Tree</p>
                <span className="text-xs font-medium text-ink-faint inline-flex items-center gap-1">
                  <GitBranch className="w-3.5 h-3.5" />
                  {isEditMode ? (
                    <span className="text-emerald-700 font-semibold animate-pulse">
                      Editing hierarchy (Drag users to change reporting structure)
                    </span>
                  ) : (
                    'Read only'
                  )}
                </span>
              </div>
              <OrganisationTree
                roots={roots}
                isEditMode={isEditMode}
                onMoveNode={handleMoveNode}
                includeInactive={includeInactive}
              />
            </div>
          )}

          {!isLoading && !isFetching && roots.length === 0 && (
            <div className="ui-surface p-8 text-center">
              <Users className="mx-auto w-8 h-8 text-ink-faint" />
              <p className="mt-2 text-base font-semibold">No organisation data available</p>
              <p className="text-sm text-ink-faint">Add users and reporting managers to render the hierarchy.</p>
            </div>
          )}
        </div>
      </div>

      <UserSidePanel />
    </DashboardLayout>
  );
};

export default OrganisationChartPage;
