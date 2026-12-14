import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Layers3, SendToBack, UsersRound } from 'lucide-react';
import { toast } from 'react-hot-toast';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import { useBulkAssignMutation, useBulkPreviewQuery } from '../../hooks/useBulkAssign';
import { useLeadMetaQuery } from '../../hooks/useLeads';
import useBulkAssignStore from '../../store/bulkAssignStore';
import BulkAssignActions from './components/BulkAssignActions';
import BulkAssignConfirmModal from './components/BulkAssignConfirmModal';
import BulkAssignFilters from './components/BulkAssignFilters';
import BulkAssignPreview from './components/BulkAssignPreview';

const BulkAssignPage: React.FC = () => {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const isAssigningRef = useRef(false);

  const {
    filters,
    appliedFilters,
    hasApplied,
    assignmentType,
    selectedAssignee,
    selectedAssigneeIds,
    selectedLeadIds,
    previewCount,
    previewLeads,
    lastResult,
    progress,
    setFilters,
    applyFilters,
    resetFilters,
    setAssignmentType,
    setAssignee,
    addRoundRobinAssignee,
    removeRoundRobinAssignee,
    setLoading,
    setProgress,
  } = useBulkAssignStore();

  const { data: meta } = useLeadMetaQuery();
  const previewQuery = useBulkPreviewQuery();
  const bulkAssignMutation = useBulkAssignMutation();

  useEffect(() => {
    setLoading(previewQuery.isLoading || previewQuery.isFetching);
  }, [previewQuery.isFetching, previewQuery.isLoading, setLoading]);

  const stats = useMemo(
    () => [
      { label: 'Preview Ready', value: hasApplied ? 'Yes' : 'No', accent: 'from-emerald-500 to-emerald-600' },
      { label: 'Matching Leads', value: previewCount ?? 0, accent: 'from-blue-500 to-blue-600' },
      {
        label: 'Assignment Mode',
        value:
          assignmentType === 'ROUND_ROBIN'
            ? `${selectedAssigneeIds.length || 0} Users`
            : selectedAssignee
              ? 'Single User'
              : 'Pending',
        accent: 'from-amber-500 to-orange-500',
      },
    ],
    [assignmentType, hasApplied, previewCount, selectedAssignee, selectedAssigneeIds.length],
  );

  const assigneeLabels = useMemo(() => {
    const userMap = new Map((meta?.users || []).map((user) => [user.id, user.label]));
    return assignmentType === 'ROUND_ROBIN'
      ? selectedAssigneeIds.map((id) => userMap.get(id) || id)
      : selectedAssignee
        ? [userMap.get(selectedAssignee) || selectedAssignee]
        : [];
  }, [assignmentType, meta?.users, selectedAssignee, selectedAssigneeIds]);

  const filterSummary = useMemo(() => {
    const stage = meta?.stages.find((item) => item.id === appliedFilters.stageId)?.label;
    const owner = meta?.users.find((item) => item.id === appliedFilters.assignedTo)?.label;
    const lifecycle = meta?.lifeCycles.find((item) => item.id === appliedFilters.lifecycleId)?.label;
    const source = meta?.sources.find((item) => item.id === appliedFilters.sourceId)?.label;

    return [
      stage ? `Stage: ${stage}` : null,
      owner ? `Current owner: ${owner}` : null,
      lifecycle ? `Lifecycle: ${lifecycle}` : null,
      source ? `Source: ${source}` : null,
      appliedFilters.followupDateFrom || appliedFilters.followupDateTo
        ? `Follow-up: ${appliedFilters.followupDateFrom || 'Any'} to ${appliedFilters.followupDateTo || 'Any'}`
        : null,
      appliedFilters.createdDateFrom || appliedFilters.createdDateTo
        ? `Created: ${appliedFilters.createdDateFrom || 'Any'} to ${appliedFilters.createdDateTo || 'Any'}`
        : null,
    ].filter(Boolean) as string[];
  }, [appliedFilters, meta]);

  const handleApply = useCallback(() => {
    applyFilters();
  }, [applyFilters]);

  const handleReset = useCallback(() => {
    resetFilters();
  }, [resetFilters]);

  const handleAssign = useCallback(() => {
    const hasSelection = assignmentType === 'ROUND_ROBIN' ? selectedAssigneeIds.length >= 2 : Boolean(selectedAssignee);

    if (!hasApplied) {
      toast.error('Apply filters before starting a bulk assignment.');
      return;
    }

    if (!previewCount) {
      toast.error('No leads are available for assignment with the current filters.');
      return;
    }

    if (!hasSelection) {
      toast.error(
        assignmentType === 'ROUND_ROBIN'
          ? 'Select at least two active users for round robin distribution.'
          : 'Please select an assignee before bulk assigning leads.',
      );
      return;
    }

    setIsConfirmOpen(true);
  }, [assignmentType, hasApplied, previewCount, selectedAssignee, selectedAssigneeIds.length]);

  const handleConfirmAssign = useCallback(async () => {
    if (!previewCount) return;
    if (isAssigningRef.current) return;
    isAssigningRef.current = true;

    const assignCount = selectedLeadIds.length > 0 ? selectedLeadIds.length : previewCount;

    setProgress({
      current: 0,
      total: assignCount,
      status: 'IN_PROGRESS',
      transport: 'SYNC_READY_FOR_WEBSOCKET',
    });

    try {
      await bulkAssignMutation.mutateAsync({
        filters: appliedFilters,
        assignmentType,
        assignTo: assignmentType === 'SINGLE' ? selectedAssignee : undefined,
        assignToIds: assignmentType === 'ROUND_ROBIN' ? selectedAssigneeIds : undefined,
        leadIds: selectedLeadIds.length > 0 ? selectedLeadIds : undefined,
      });

      setIsConfirmOpen(false);
    } catch {
      // The mutation hook already surfaces the user-facing error state.
    } finally {
      isAssigningRef.current = false;
    }
  }, [appliedFilters, assignmentType, bulkAssignMutation, previewCount, selectedAssignee, selectedAssigneeIds, selectedLeadIds, setProgress]);

  return (
    <DashboardLayout>
      <div className="relative flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar p-3.5 sm:p-5 lg:p-6">

        <div className="mx-auto max-w-[1560px] space-y-3.5 sm:space-y-4">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
            <motion.div initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }}>
              <h1 className="ui-page-title">Bulk Assign Leads</h1>
              <p className="mt-0.5 max-w-2xl text-xs text-ink-faint">
                Keep the assignment workspace stable while filters update matching leads, preview counts, and reassignment actions in place.
              </p>
            </motion.div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-3.5">
            {stats.map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.04 }}
                className="h-[76px] sm:h-[80px] ui-surface p-3 sm:p-3.5 flex items-center justify-between hover:border-gray-300 transition-colors"
              >
                <div>
                  <div className="text-xs text-ink-faint">{stat.label}</div>
                  <div className="text-xl sm:text-2xl font-semibold text-ink leading-none mt-1">{stat.value}</div>
                </div>
              </motion.div>
            ))}
          </div>

          <BulkAssignFilters
            filters={filters}
            meta={meta}
            isApplying={previewQuery.isLoading || previewQuery.isFetching}
            onFilterChange={setFilters}
            onApply={handleApply}
            onReset={handleReset}
          />

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_360px]">
            <BulkAssignPreview
              previewCount={previewCount}
              previewLeads={previewLeads}
              isLoading={previewQuery.isLoading || previewQuery.isFetching}
              hasApplied={hasApplied}
              filters={appliedFilters}
              meta={meta}
            />

            <div className="xl:sticky xl:top-6 xl:self-start">
              <BulkAssignActions
                assignmentType={assignmentType}
                selectedAssignee={selectedAssignee}
                selectedAssigneeIds={selectedAssigneeIds}
                previewCount={previewCount}
                hasApplied={hasApplied}
                meta={meta}
                isSubmitting={bulkAssignMutation.isPending}
                progress={progress}
                lastResult={lastResult}
                onAssignmentTypeChange={setAssignmentType}
                onAssigneeChange={setAssignee}
                onRoundRobinAdd={addRoundRobinAssignee}
                onRoundRobinRemove={removeRoundRobinAssignee}
                onAssign={handleAssign}
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="ui-surface p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-surface bg-gray-100 text-gray-700">
                  <Layers3 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-ink">How it works</h3>
                  <p className="text-sm text-ink-faint">Apply filters, preview the count, then assign in one step.</p>
                </div>
              </div>
              <div className="mt-5 space-y-3 text-sm text-ink-soft">
                <p>1. Select any combination of stage, owner, lifecycle, source, and date ranges.</p>
                <p>2. Preview how many active leads match the criteria in your workspace.</p>
                <p>3. Select the assignee and run the bulk update.</p>
              </div>
            </div>

            <div className="ui-surface p-6">
              <div className="flex items-center gap-3">
                <div className="ui-kpi-icon">
                  <UsersRound className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-ink">Safety checks</h3>
                  <p className="text-sm text-ink-faint">Only active leads are eligible, and every bulk action is audited.</p>
                </div>
              </div>
              <div className="mt-5 space-y-3 text-sm text-ink-soft">
                <p>Closed, LOB, and archived leads are excluded automatically.</p>
                <p>Inactive assignees cannot be selected through the assignment dropdown.</p>
                <p>The backend records both bulk audit data and per-lead activity history.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <BulkAssignConfirmModal
        isOpen={isConfirmOpen}
        previewCount={previewCount ?? 0}
        assignmentType={assignmentType}
        assigneeLabels={assigneeLabels}
        filtersSummary={filterSummary}
        isSubmitting={bulkAssignMutation.isPending}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleConfirmAssign}
      />
    </DashboardLayout>
  );
};

export default BulkAssignPage;
