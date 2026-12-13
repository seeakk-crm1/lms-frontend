import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { OVERLAY_Z_INDEX } from '../../../constants/overlayZIndex';
import { useReopenLeadMutation } from '../../../hooks/useClosedLeads';
import { FOLLOW_UP_TYPE_OPTIONS } from '../../../modules/followups/followUpTypeUi';
import { getReopenPreview } from '../../../services/leads.api';
import type { LeadListItem, LeadMetaOptions, ReopenPreview } from '../../../types/lead.types';
import type { FollowUpType } from '../../../types/followup.types';
import type { StageRule } from '../../../types/stageRule.types';
import { formatCurrency } from '../../../utils/currency';
import { getLeadRequestErrorMessage, isFollowUpOverdue } from '../../../utils/leadInlineEdit';
import { isReopenTargetStage, loadStageTransitionRules } from '../../../utils/leadStageTransition';
import StageRulesTransitionModal, { type StageRuleValueEntry } from './StageRulesTransitionModal';

const toInputValue = (date: Date) => format(date, "yyyy-MM-dd'T'HH:mm");

const inputClass =
  'w-full rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm font-semibold text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10';
const labelClass = 'mb-2 block text-sm font-black text-gray-900';

const ReopenImpact: React.FC<{ preview: ReopenPreview }> = ({ preview }) => (
  <div className="flex gap-3 rounded-2xl border border-amber-100 bg-amber-50 p-4">
    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
    <div className="space-y-2 text-xs font-semibold leading-normal text-amber-800">
      <p>
        {preview.reversedAmount > 0
          ? `${formatCurrency(preview.reversedAmount)} of revenue credited to ${preview.creditedUsers.join(', ')} will be reversed.`
          : 'This lead has no recorded revenue to reverse.'}{' '}
        The total amount and payments stay on the lead.
      </p>
      {preview.finishedPeriods.length > 0 && (
        <>
          <p>This deal counted towards target periods that have already ended. Those results will drop:</p>
          <ul className="list-disc space-y-0.5 pl-4">
            {preview.finishedPeriods.map((period) => (
              <li key={`${period.userName}-${period.cycleName}-${period.periodLabel}`}>
                {period.userName}: {period.cycleName}, {period.periodLabel}
                {period.wasCompleted ? ' (already completed, so this will not lock the user)' : ''}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  </div>
);

interface ReopenLeadModalProps {
  lead: LeadListItem;
  stages: LeadMetaOptions['stages'];
  /** Stage selected when the dialog opens. */
  initialStageId?: string;
  onClose: () => void;
  /** Called just before the request is sent. */
  onSubmit?: () => void;
}

/** Moves a Closed Won lead back to an open stage. Mount it per lead. */
const ReopenLeadModal: React.FC<ReopenLeadModalProps> = ({ lead, stages, initialStageId = '', onClose, onSubmit }) => {
  const { mutateAsync: reopenLead, isPending } = useReopenLeadMutation();
  const previewQuery = useQuery({
    queryKey: ['lead-reopen-preview', lead.id],
    queryFn: () => getReopenPreview(lead.id),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const preview = previewQuery.data;

  const [stageId, setStageId] = useState(initialStageId);
  const [reason, setReason] = useState('');
  const [nextFollowUpAt, setNextFollowUpAt] = useState(() =>
    lead.nextFollowUpAt && !isFollowUpOverdue(lead.nextFollowUpAt) ? toInputValue(new Date(lead.nextFollowUpAt)) : '',
  );
  const [nextFollowUpType, setNextFollowUpType] = useState<FollowUpType>('CALL');
  const [followUpDescription, setFollowUpDescription] = useState('');
  const [stageRules, setStageRules] = useState<StageRule[]>([]);
  const [isCheckingRules, setIsCheckingRules] = useState(false);

  const openStages = useMemo(() => stages.filter(isReopenTargetStage), [stages]);
  const isBusy = isPending || isCheckingRules;
  const canSubmit = Boolean(
    preview && stageId && reason.trim() && (nextFollowUpAt || !preview.requiresNextFollowUp) && !isBusy,
  );

  const stageSelectRef = useRef<HTMLSelectElement>(null);
  useEffect(() => stageSelectRef.current?.focus(), []);

  const hasStageRules = stageRules.length > 0;
  useEffect(() => {
    // The stage questions dialog handles Escape itself.
    if (hasStageRules) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      if (!isBusy) onClose();
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [hasStageRules, isBusy, onClose]);

  const submit = async (stageRuleValues: StageRuleValueEntry[]) => {
    setStageRules([]);
    onSubmit?.();
    try {
      await reopenLead({
        id: lead.id,
        payload: {
          stageId,
          reason: reason.trim(),
          ...(nextFollowUpAt
            ? {
                nextFollowUpAt: new Date(nextFollowUpAt).toISOString(),
                nextFollowUpType,
                followUpDescription: followUpDescription.trim() || undefined,
              }
            : {}),
          stageRuleValues,
        },
      });
      onClose();
    } catch {
      // The mutation shows the message; what was entered stays in the form.
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    if (nextFollowUpAt && isFollowUpOverdue(nextFollowUpAt)) {
      toast.error('Choose a follow-up time in the future.');
      return;
    }
    setIsCheckingRules(true);
    let rules: StageRule[];
    try {
      rules = await loadStageTransitionRules(stageId, { suppressErrorToast: true });
    } catch {
      toast.error('Could not load stage rules for this transition.');
      return;
    } finally {
      setIsCheckingRules(false);
    }
    if (rules.length > 0) setStageRules(rules);
    else await submit([]);
  };

  return createPortal(
    <>
      <div
        style={{ zIndex: OVERLAY_Z_INDEX.CHILD_MODAL_OVERLAY }}
        className="fixed inset-0 flex items-end justify-center bg-gray-900/60 backdrop-blur-sm sm:items-center sm:p-4"
      >
        <motion.form
          initial={{ opacity: 0, scale: 0.96, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          onSubmit={handleSubmit}
          role="dialog"
          aria-modal="true"
          aria-labelledby="reopen-lead-title"
          className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl sm:rounded-[28px]"
        >
          <div className="flex items-center gap-3 border-b border-gray-100 p-5 sm:p-6">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <RotateCcw className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h2 id="reopen-lead-title" className="text-lg font-black text-gray-900 sm:text-xl">
                Reopen lead
              </h2>
              <p className="truncate text-sm font-semibold text-gray-500">{lead.name}</p>
            </div>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
            {preview ? (
              <ReopenImpact preview={preview} />
            ) : previewQuery.isError ? (
              <p role="alert" className="rounded-2xl border border-red-100 bg-red-50 p-4 text-sm font-semibold text-red-700">
                {getLeadRequestErrorMessage(previewQuery.error, 'Could not check what reopening would change. Close this and try again.')}
              </p>
            ) : (
              <div role="status" aria-label="Checking what reopening would change" className="h-16 animate-pulse rounded-2xl bg-gray-100" />
            )}

            <div>
              <label htmlFor="reopen-stage" className={labelClass}>
                Move to stage <span className="text-red-500">*</span>
              </label>
              <select
                id="reopen-stage"
                ref={stageSelectRef}
                required
                value={stageId}
                onChange={(event) => setStageId(event.target.value)}
                className={inputClass}
              >
                <option value="">Select a stage</option>
                {openStages.map((stage) => (
                  <option key={stage.id} value={stage.id}>
                    {stage.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="reopen-reason" className={labelClass}>
                Reason <span className="text-red-500">*</span>
              </label>
              <textarea
                id="reopen-reason"
                required
                rows={3}
                maxLength={1000}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className={`${inputClass} resize-none`}
                placeholder="e.g. Customer cancelled and wants a new quote."
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reopen-follow-up" className={labelClass}>
                  Next follow-up{' '}
                  {preview?.requiresNextFollowUp ? (
                    <span className="text-red-500">*</span>
                  ) : (
                    <span className="font-semibold text-gray-400">(optional)</span>
                  )}
                </label>
                <input
                  id="reopen-follow-up"
                  type="datetime-local"
                  required={preview?.requiresNextFollowUp}
                  min={toInputValue(new Date())}
                  value={nextFollowUpAt}
                  onChange={(event) => setNextFollowUpAt(event.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="reopen-follow-up-type" className={labelClass}>Follow-up type</label>
                <select
                  id="reopen-follow-up-type"
                  value={nextFollowUpType}
                  onChange={(event) => setNextFollowUpType(event.target.value as FollowUpType)}
                  className={inputClass}
                >
                  {FOLLOW_UP_TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {nextFollowUpAt && (
              <div>
                <label htmlFor="reopen-follow-up-note" className={labelClass}>
                  Follow-up note <span className="font-semibold text-gray-400">(optional)</span>
                </label>
                <input
                  id="reopen-follow-up-note"
                  type="text"
                  maxLength={1000}
                  value={followUpDescription}
                  onChange={(event) => setFollowUpDescription(event.target.value)}
                  className={inputClass}
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-gray-100 p-5 sm:p-6">
            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              className="rounded-2xl border border-gray-200 px-5 py-3 text-sm font-black text-gray-600 hover:bg-gray-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 py-3 text-sm font-black text-white shadow-lg shadow-amber-500/20 hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RotateCcw className="h-4 w-4" />
              {isPending ? 'Reopening…' : 'Reopen Lead'}
            </button>
          </div>
        </motion.form>
      </div>

      <StageRulesTransitionModal
        isOpen={hasStageRules}
        rules={stageRules}
        isSubmitting={isPending}
        onClose={() => setStageRules([])}
        onConfirm={submit}
      />
    </>,
    document.body,
  );
};

export default ReopenLeadModal;
