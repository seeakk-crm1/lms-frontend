import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CalendarClock, Loader2, User, Phone, CheckCircle, Flame, MessageSquare, Clipboard, ArrowRight } from 'lucide-react';
import { useFollowupWorkflowStore } from '../../store/followupWorkflowStore';
import { formatFollowUpTypeLabel } from '../../modules/followups/followUpTypeUi';
import type { MandatoryFollowUpContinuationItem } from '../../types/mandatoryFollowup.types';
import type { FollowUpType } from '../../types/followup.types';
import FollowUpContextCard from './FollowUpContextCard';
import { OVERLAY_Z_INDEX } from '../../constants/overlayZIndex';

const FOLLOW_UP_TYPES: FollowUpType[] = ['CALL', 'VISIT', 'MEETING'];

const formatDisplayDate = (value: string | null): string => {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString();
};

const toDateInputValue = (iso: string | null): string => {
  if (!iso) return '';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}T${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
};

const toIsoFromLocalInput = (value: string): string => {
  const parsed = new Date(value);
  return parsed.toISOString();
};

interface Props {
  item: MandatoryFollowUpContinuationItem;
  queuePosition: number;
  queueTotal: number;
  isSubmitting: boolean;
  onSubmit: (payload: { scheduledAt: string; type: FollowUpType; description: string }) => Promise<void>;
}

const MandatoryFollowUpContinuationModal: React.FC<Props> = ({
  item,
  queuePosition,
  queueTotal,
  isSubmitting,
  onSubmit,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);

  const minDateTime = useMemo(() => {
    const next = new Date();
    next.setMinutes(next.getMinutes() + 5);
    return toDateInputValue(next.toISOString());
  }, [item.leadId]);

  const lifecycleExhausted = item.lifecycleRemainingDays === 0;

  const maxDateTime = useMemo(() => {
    if (!item.maxFollowUpDate || lifecycleExhausted) return undefined;
    const end = new Date(`${item.maxFollowUpDate}T23:59:59`);
    return toDateInputValue(end.toISOString());
  }, [item.maxFollowUpDate, lifecycleExhausted]);

  const [scheduledAt, setScheduledAt] = useState(minDateTime);
  const [type, setType] = useState<FollowUpType>(item.previousFollowUpType || 'CALL');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    console.log('Popup Displayed');
    setScheduledAt(minDateTime);
    setType(item.previousFollowUpType || 'CALL');
    setNotes('');
  }, [item.leadId, item.previousFollowUpType, minDateTime]);

  useEffect(() => {
    panelRef.current?.focus();
  }, [item.leadId]);

  return (
    <div
      style={{ zIndex: OVERLAY_Z_INDEX.MANDATORY_GATE + 2 }}
      className="fixed inset-0 overflow-y-auto flex items-start justify-center p-4 md:p-6 bg-emerald-950/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mandatory-followup-title"
      onMouseDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <div
        className="fixed inset-0 bg-transparent"
        aria-hidden
        onMouseDown={(event) => event.preventDefault()}
      />

      <motion.div
        initial={{ opacity: 0, y: 15, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        ref={panelRef}
        tabIndex={-1}
        className="relative w-full max-w-xl my-auto bg-white rounded-surface shadow-float outline-none overflow-hidden"
      >
        <div className="border-b border-line px-6 py-5">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700">
              <CalendarClock size={12} />
              Mandatory Follow-Up
            </span>
            {queueTotal > 1 && (
              <span className="text-xs text-ink-soft">
                Queue: {queuePosition} of {queueTotal}
              </span>
            )}
          </div>
          
          <h2 id="mandatory-followup-title" className="mt-3 ui-page-title">
            Schedule Next Follow-up
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            This follow-up must be completed or extended before continuing.
          </p>
        </div>

        {/* Lead Context Cards Grid */}
        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-canvas border border-line rounded-surface p-3.5 flex items-start gap-2.5">
              <div className="ui-kpi-icon h-8 w-8 sm:h-8 sm:w-8">
                <User size={14} />
              </div>
              <div>
                <p className="text-xs text-ink-faint">Lead Name</p>
                <p className="text-sm font-medium text-ink mt-0.5 truncate max-w-[150px]">{item.leadName}</p>
              </div>
            </div>

            <div className="bg-canvas border border-line rounded-surface p-3.5 flex items-start gap-2.5">
              <div className="ui-kpi-icon h-8 w-8 sm:h-8 sm:w-8">
                <Phone size={14} />
              </div>
              <div>
                <p className="text-xs text-ink-faint">Customer</p>
                <p className="text-sm font-medium text-ink mt-0.5 truncate max-w-[150px]">{item.customerName}</p>
              </div>
            </div>

            <div className="bg-canvas border border-line rounded-surface p-3.5 flex items-start gap-2.5">
              <div className="ui-kpi-icon h-8 w-8 sm:h-8 sm:w-8">
                <CheckCircle size={14} />
              </div>
              <div>
                <p className="text-xs text-ink-faint">Current Stage</p>
                <p className="text-sm font-medium text-ink mt-0.5">{item.stageName}</p>
              </div>
            </div>

            <div className="bg-canvas border border-line rounded-surface p-3.5 flex items-start gap-2.5">
              <div className="ui-kpi-icon h-8 w-8 sm:h-8 sm:w-8">
                <Flame size={14} />
              </div>
              <div>
                <p className="text-xs text-ink-faint">Remaining Time</p>
                <p className="text-sm font-medium text-ink mt-0.5">
                  {item.lifecycleRemainingDays !== null ? `${item.lifecycleRemainingDays} day(s)` : '—'}
                </p>
              </div>
            </div>
          </div>

          {/* Previous Follow-up details */}
          <div className="bg-canvas border border-line rounded-surface p-4 space-y-2">
            <p className="text-xs text-ink-faint flex items-center gap-1.5">
              <Clipboard size={12} />
              Previous Follow-up context
            </p>
            <p className="text-xs font-medium text-gray-700">
              {item.previousFollowUpType
                ? `${formatFollowUpTypeLabel(item.previousFollowUpType)} · ${formatDisplayDate(item.previousFollowUpDate)}`
                : 'No prior follow-up recorded'}
            </p>
            {item.previousFollowUpNotes && (
              <p className="text-xs text-ink-faint italic bg-white border border-line rounded-control p-2.5 mt-1 font-medium">
                "{item.previousFollowUpNotes}"
              </p>
            )}
            {item.overdueDays > 0 && (
              <div className="inline-block mt-2 px-2 py-0.5 bg-red-50 text-red-700 text-xs font-medium rounded-control border border-red-100">
                Overdue by {item.overdueDays} day(s)
              </div>
            )}
          </div>

          <div>
            <FollowUpContextCard leadId={item.leadId} />
          </div>

          {/* Interactive Form */}
          <form
            className="space-y-4 pt-4 border-t border-line"
            onSubmit={async (event) => {
              event.preventDefault();
              if (!scheduledAt.trim() || isSubmitting) return;
              await onSubmit({
                scheduledAt: toIsoFromLocalInput(scheduledAt),
                type,
                description: notes.trim(),
              });
            }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="ui-label block">
                  Next Follow-up Date <span className="text-red-700">*</span>
                </label>
                <input
                  type="datetime-local"
                  required
                  min={minDateTime}
                  max={maxDateTime}
                  value={scheduledAt}
                  onChange={(event) => setScheduledAt(event.target.value)}
                  disabled={lifecycleExhausted}
                  className="ui-input"
                />
                {lifecycleExhausted ? (
                  <span className="text-xs text-red-700 block mt-1 font-semibold leading-relaxed">
                    This lead has reached its maximum lifecycle period in the current stage. Please move the lead to
                    the next stage.
                  </span>
                ) : item.maxFollowUpDate ? (
                  <span className="text-xs text-ink-faint block mt-1 font-medium">
                    Latest Allowed: {item.maxFollowUpDate}
                  </span>
                ) : null}
              </div>

              <div className="space-y-1">
                <label className="ui-label block">Follow-up Type</label>
                <select
                  value={type}
                  onChange={(event) => setType(event.target.value as FollowUpType)}
                  className="ui-input"
                >
                  {FOLLOW_UP_TYPES.map((option) => (
                    <option key={option} value={option}>
                      {formatFollowUpTypeLabel(option)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="ui-label block">Notes</label>
              <textarea
                rows={3}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Enter context/agenda for this client contact..."
                className="ui-input resize-none"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  useFollowupWorkflowStore.getState().openLeadFromFollowup({ leadId: item.leadId, leadName: item.leadName }, 'MANDATORY');
                }}
                className="ui-btn ui-btn-secondary flex-1"
              >
                <ArrowRight className="h-4 w-4" />
                Open Lead
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !scheduledAt || lifecycleExhausted}
                className="ui-btn ui-btn-primary flex-1"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Saving details...</span>
                  </>
                ) : (
                  <span>Schedule &amp; Continue</span>
                )}
              </button>
            </div>
          </form>
        </div>
      </motion.div>
    </div>
  );
};

export default MandatoryFollowUpContinuationModal;
