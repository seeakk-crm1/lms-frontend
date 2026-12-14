import React, { memo, useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { AlarmClock, AlertTriangle, ArrowRightCircle } from 'lucide-react';
import SearchableSelect from '../../../components/SearchableSelect';
import type { LeadListItem } from '../../../types/lead.types';
import DialogFrame from '../../../components/common/DialogFrame';

interface LeadSlaDecisionModalProps {
  isOpen: boolean;
  lead: LeadListItem | null;
  isSubmitting?: boolean;
  lobReasonOptions: Array<{ value: string; label: string }>;
  onClose: () => void;
  onExtend: (extraDays: number) => void;
  onMoveToLob: (payload: { reasonId: string; remarks: string }) => void;
}

const inputClassName = 'ui-input';

const LeadSlaDecisionModal: React.FC<LeadSlaDecisionModalProps> = ({
  isOpen,
  lead,
  isSubmitting = false,
  lobReasonOptions,
  onClose,
  onExtend,
  onMoveToLob,
}) => {
  const [extraDays, setExtraDays] = useState('1');
  const [reasonId, setReasonId] = useState('');
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setExtraDays('1');
    setReasonId('');
    setRemarks('');
    setError('');
  }, [isOpen, lead?.id]);

  const expiryText = lead?.stageExpiresAt
    ? new Date(lead.stageExpiresAt).toLocaleString()
    : 'the configured deadline';

  const handleExtend = () => {
    const parsed = Number(extraDays);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError('Enter a valid number of days to extend this lead.');
      return;
    }

    setError('');
    onExtend(parsed);
  };

  const handleMoveToLob = () => {
    if (!reasonId.trim()) {
      setError('LOB reason is required before moving this lead to LOB.');
      return;
    }

    setError('');
    onMoveToLob({
      reasonId: reasonId.trim(),
      remarks: remarks.trim(),
    });
  };

  const modalNode = (
    <AnimatePresence>
      {isOpen && lead ? (
        <DialogFrame
          labelledBy="lead-sla-decision-modal-title"
          onDismiss={onClose}
          className="max-w-2xl"
        >
          <div className="border-b border-line px-5 py-4 sm:px-6">
            <div className="mb-2 flex items-center gap-2 text-amber-700">
              <AlarmClock className="h-5 w-5" />
              <span className="text-xs font-semibold">Lifecycle Warning</span>
            </div>
            <h3 id="lead-sla-decision-modal-title" className="text-base font-semibold text-ink">{lead.name} needs a lifecycle decision</h3>
            <p className="mt-1 text-sm text-ink-faint">
              This lead will hit its lifecycle deadline on {expiryText}. Extend the timer if work is still active, or move it to LOB now. If no action is taken before the deadline, the system will move it to LOB automatically.
            </p>
          </div>

          <div className="grid gap-5 px-5 py-5 sm:px-6 lg:grid-cols-2">
            <section className="rounded-surface border border-accent/30 bg-canvas p-4">
              <div className="mb-3 flex items-center gap-2 text-emerald-700">
                <AlarmClock className="h-4 w-4" />
                <h4 className="text-sm font-semibold">Extend Lead Timer</h4>
              </div>
              <p className="text-sm font-semibold text-emerald-800/80">
                Add extra days when the opportunity is still active and the team needs more time.
              </p>

              <div className="mt-4">
                <label className="ui-label mb-2 block">Extra Days</label>
                <input
                  type="number"
                  min={1}
                  value={extraDays}
                  onChange={(event) => setExtraDays(event.target.value)}
                  className={inputClassName}
                  placeholder="1"
                />
              </div>

              <button
                type="button"
                onClick={handleExtend}
                disabled={isSubmitting}
                className="ui-btn ui-btn-primary mt-4 w-full"
              >
                <ArrowRightCircle className="h-4 w-4" />
                {isSubmitting ? 'Updating…' : 'Extend Lead'}
              </button>
            </section>

            <section className="rounded-surface border border-red-100 bg-red-50/70 p-4">
              <div className="mb-3 flex items-center gap-2 text-red-700">
                <AlertTriangle className="h-4 w-4" />
                <h4 className="text-sm font-semibold">Move to LOB</h4>
              </div>
              <p className="text-sm font-semibold text-red-800/80">
                Use this when the opportunity should exit the active pipeline and be tracked as loss of business.
              </p>

              <div className="mt-4 space-y-4">
                <div>
                  <label className="ui-label mb-2 block">LOB Reason</label>
                  <SearchableSelect
                    options={lobReasonOptions}
                    value={reasonId}
                    onChange={(event) => setReasonId(event.target.value)}
                    placeholder={lobReasonOptions.length ? 'Select LOB reason' : 'No active LOB reasons'}
                    name="reasonId"
                  />
                </div>

                <div>
                  <label className="ui-label mb-2 block">Remarks <span className="text-xs text-ink-faint">(Optional)</span></label>
                  <textarea
                    rows={4}
                    value={remarks}
                    onChange={(event) => setRemarks(event.target.value)}
                    className={`${inputClassName} resize-none`}
                    placeholder="Explain why the lead should move to LOB"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleMoveToLob}
                disabled={isSubmitting}
                className="ui-btn ui-btn-danger mt-4 w-full"
              >
                <AlertTriangle className="h-4 w-4" />
                {isSubmitting ? 'Updating…' : 'Move to LOB'}
              </button>
            </section>
          </div>

          <div className="border-t border-line px-5 py-4 sm:px-6">
            {error ? <p className="mb-3 text-sm font-medium text-red-700">{error}</p> : null}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="ui-btn ui-btn-secondary"
              >
                Decide later
              </button>
            </div>
          </div>
        </DialogFrame>
      ) : null}
    </AnimatePresence>
  );

  return modalNode;
};

export default memo(LeadSlaDecisionModal);
