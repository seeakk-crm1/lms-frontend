import React, { memo, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Loader2, SendToBack, Shuffle, UserRoundPlus, X } from 'lucide-react';
import SearchableSelect from '../../../components/SearchableSelect';
import type {
  BulkAssignAssignmentType,
  BulkAssignProgress,
  BulkAssignResultSummary,
  LeadMetaOptions,
} from '../../../types/lead.types';

interface BulkAssignActionsProps {
  assignmentType: BulkAssignAssignmentType;
  selectedAssignee: string;
  selectedAssigneeIds: string[];
  previewCount: number | null;
  hasApplied: boolean;
  meta?: LeadMetaOptions;
  isSubmitting?: boolean;
  progress: BulkAssignProgress;
  lastResult: BulkAssignResultSummary | null;
  onAssignmentTypeChange: (value: BulkAssignAssignmentType) => void;
  onAssigneeChange: (value: string) => void;
  onRoundRobinAdd: (value: string) => void;
  onRoundRobinRemove: (value: string) => void;
  onAssign: () => void;
}

const BulkAssignActions: React.FC<BulkAssignActionsProps> = ({
  assignmentType,
  selectedAssignee,
  selectedAssigneeIds,
  previewCount,
  hasApplied,
  meta,
  isSubmitting = false,
  progress,
  lastResult,
  onAssignmentTypeChange,
  onAssigneeChange,
  onRoundRobinAdd,
  onRoundRobinRemove,
  onAssign,
}) => {
  const [roundRobinCandidate, setRoundRobinCandidate] = useState('');

  const isRoundRobin = assignmentType === 'ROUND_ROBIN';
  const selectedUsers = useMemo(
    () => (meta?.users || []).filter((user) => selectedAssigneeIds.includes(user.id)),
    [meta?.users, selectedAssigneeIds],
  );
  const availableRoundRobinOptions = useMemo(
    () =>
      (meta?.users || [])
        .filter((user) => !selectedAssigneeIds.includes(user.id))
        .map((item) => ({ value: item.id, label: item.label })),
    [meta?.users, selectedAssigneeIds],
  );
  const isSelectionReady = isRoundRobin ? selectedAssigneeIds.length >= 2 : Boolean(selectedAssignee);
  const canAssign = hasApplied && Boolean(previewCount) && isSelectionReady && !isSubmitting;

  return (
  <div className="ui-surface p-6">
    <div className="flex items-center gap-3">
      <div className="ui-kpi-icon">
        <UserRoundPlus className="h-5 w-5" />
      </div>
      <div>
        <p className="text-xs text-ink-faint">Assign Leads</p>
        <h3 className="text-base font-semibold text-ink">Choose the new owner</h3>
      </div>
    </div>

    <div className="mt-5 grid gap-3 sm:grid-cols-2">
      <button
        type="button"
        onClick={() => onAssignmentTypeChange('SINGLE')}
        className={`flex min-h-[112px] flex-col justify-between rounded-surface border px-4 py-3 text-left transition-colors ${
          assignmentType === 'SINGLE'
            ? 'border-accent bg-accent-faint text-emerald-800'
            : 'border-line bg-white text-ink-soft hover:border-gray-300'
        }`}
      >
        <div className="text-sm font-semibold">Assign to single user</div>
        <div className="mt-1 text-xs font-semibold">Every matching lead moves to one owner.</div>
      </button>

      <button
        type="button"
        onClick={() => onAssignmentTypeChange('ROUND_ROBIN')}
        className={`flex min-h-[112px] flex-col justify-between rounded-surface border px-4 py-3 text-left transition-colors ${
          assignmentType === 'ROUND_ROBIN'
            ? 'border-accent bg-accent-faint text-emerald-800'
            : 'border-line bg-white text-ink-soft hover:border-gray-300'
        }`}
      >
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Shuffle className="h-4 w-4" />
          Round robin distribution
        </div>
        <div className="mt-1 text-xs font-semibold">Spread leads evenly across multiple active users.</div>
      </button>
    </div>

    <div className="mt-5 grid gap-4">
      <div>
        <label className="ui-label mb-2 block">
          {isRoundRobin ? 'Round Robin Assignees' : 'Assign Leads To'}
        </label>

        {isRoundRobin ? (
          <div className="space-y-3">
            <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_120px]">
              <SearchableSelect
                name="bulkAssignRoundRobinUser"
                value={roundRobinCandidate}
                options={availableRoundRobinOptions}
                placeholder="Add assignee"
                onChange={(event) => setRoundRobinCandidate(event.target.value)}
              />
              <button
                type="button"
                onClick={() => {
                  if (!roundRobinCandidate) return;
                  onRoundRobinAdd(roundRobinCandidate);
                  setRoundRobinCandidate('');
                }}
                disabled={!roundRobinCandidate}
                className="ui-btn ui-btn-secondary"
              >
                Add User
              </button>
            </div>

            {selectedUsers.length ? (
              <div className="flex flex-wrap gap-2">
                {selectedUsers.map((user) => (
                  <span
                    key={user.id}
                    className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent-faint px-3 py-1.5 text-xs font-semibold text-emerald-800"
                  >
                    {user.label}
                    <button
                      type="button"
                      onClick={() => onRoundRobinRemove(user.id)}
                      className="ui-icon-btn h-8 w-8"
                      aria-label={`Remove ${user.label}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-ink-faint">
                Add at least two active users to distribute matching leads evenly.
              </p>
            )}
          </div>
        ) : (
          <SearchableSelect
            name="bulkAssignUser"
            value={selectedAssignee}
            options={(meta?.users || []).map((item) => ({ value: item.id, label: item.label }))}
            placeholder="Select assignee"
            onChange={(event) => onAssigneeChange(event.target.value)}
          />
        )}
      </div>

      <div className="space-y-4">
        <div className="rounded-surface border border-line bg-canvas p-4">
          <div className="text-xs text-ink-faint">Progress</div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-200">
            <div
              className={`h-full rounded-full transition-colors duration-300 ${
                progress.status === 'FAILED' ? 'bg-red-600' : 'bg-brand'
              }`}
              style={{
                width:
                  progress.total > 0
                    ? `${Math.min(100, Math.max(6, (progress.current / progress.total) * 100))}%`
                    : progress.status === 'IN_PROGRESS'
                      ? '20%'
                      : '0%',
              }}
            />
          </div>
          <p className="mt-3 text-sm text-ink-soft">
            {isSubmitting
              ? `Assigning ${progress.current} / ${progress.total || previewCount || 0} leads…`
              : progress.status === 'COMPLETED' || progress.status === 'PARTIAL'
                ? `${progress.current} / ${progress.total} processed`
                : 'Preview matching leads, then confirm the ownership change.'}
          </p>
        </div>

        <motion.button
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.99 }}
          type="button"
          onClick={onAssign}
          disabled={!canAssign}
          className="inline-flex w-full items-center justify-center gap-2 rounded-surface bg-brand px-5 py-3.5 text-sm font-semibold text-white shadow-float transition-colors hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <SendToBack className="h-4 w-4" />}
          {isSubmitting ? 'Assigning…' : 'Review Assignment'}
        </motion.button>
      </div>

      {lastResult ? (
        <div className={`rounded-surface border p-4 ${lastResult.failedCount ? 'border-amber-200 bg-amber-50/70' : 'border-accent/30 bg-accent-faint'}`}>
          <div className="text-sm font-semibold text-ink">
            {lastResult.updatedCount} lead{lastResult.updatedCount === 1 ? '' : 's'} assigned successfully
            {lastResult.failedCount ? `, ${lastResult.failedCount} skipped` : ''}
          </div>
          <p className="mt-1 text-sm text-ink-soft">
            {lastResult.assignmentType === 'ROUND_ROBIN'
              ? 'Round-robin distribution completed across the selected users.'
              : 'All matching leads were sent to the selected assignee.'}
          </p>
          {lastResult.failedLeadIds.length ? (
            <details className="mt-3 rounded-control border border-amber-200 bg-white p-3">
              <summary className="cursor-pointer text-xs font-semibold text-amber-700">
                View failed records
              </summary>
              <div className="mt-2 flex flex-wrap gap-2">
                {lastResult.failedLeadIds.map((leadId) => (
                  <span key={leadId} className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
                    {leadId}
                  </span>
                ))}
              </div>
            </details>
          ) : null}
        </div>
      ) : null}

      <p className="text-sm text-ink-faint">
        {previewCount
          ? `${previewCount} eligible lead${previewCount === 1 ? '' : 's'} are ready for ${isRoundRobin ? 'round-robin distribution' : 'single-owner reassignment'}.`
          : 'Apply filters first, then choose assignee settings and continue to confirmation.'}
      </p>
    </div>
  </div>
  );
};

export default memo(BulkAssignActions);
