import React, { useMemo } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Loader2, X, ShieldAlert } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import FollowUpContextCard from './FollowUpContextCard';
import type { FollowUp } from '../../types/followup.types';
import { useActiveExtensionReasonsQuery } from '../../modules/followup-extension-reasons/hooks/useFollowUpExtensionReasons';
import { useLifecycleExtensionLimit } from '../../hooks/useLifecycleExtensionLimit';
import {
  lifecycleExtensionHint,
  maxDateTimeLocalFromLifecycleLimit,
} from '../../modules/followups/followupLifecycleUi';

import WhatsAppTemplateSelector from '../common/WhatsAppTemplateSelector';
import DialogFrame from '../common/DialogFrame';
import { OVERLAY_Z_INDEX } from '../../constants/overlayZIndex';

interface Props {
  isOpen: boolean;
  followUp: FollowUp | null;
  value: string;
  onChange: (value: string) => void;
  recentDescription: string;
  onRecentDescriptionChange: (value: string) => void;
  selectedReasonId: string;
  onSelectedReasonIdChange: (value: string) => void;
  reminderActionType: 'SNOOZE' | 'REMIND_LATER';
  onReminderActionTypeChange: (value: 'SNOOZE' | 'REMIND_LATER') => void;
  whatsappTemplateId?: string | null;
  onWhatsappTemplateIdChange?: (id: string | null) => void;
  whatsappReminderEnabled?: boolean;
  onWhatsappReminderEnabledChange?: (enabled: boolean) => void;
  onClose: () => void;
  onSubmit: () => void;
  isSubmitting?: boolean;
  /** Renders above mandatory overdue gate (z-index 9998). */
  stackAboveMandatoryGate?: boolean;
  /** When true, modal cannot be dismissed via X, Cancel, backdrop, or Escape */
  isMandatory?: boolean;
}

const SnoozeFollowUpModal: React.FC<Props> = ({
  isOpen,
  followUp,
  value,
  onChange,
  recentDescription,
  onRecentDescriptionChange,
  selectedReasonId,
  onSelectedReasonIdChange,
  reminderActionType,
  onReminderActionTypeChange,
  whatsappTemplateId = null,
  onWhatsappTemplateIdChange,
  whatsappReminderEnabled = false,
  onWhatsappReminderEnabledChange,
  onClose,
  onSubmit,
  isSubmitting = false,
  stackAboveMandatoryGate = false,
  isMandatory = false,
}) => {
  const isLockedMandatory = isMandatory || stackAboveMandatoryGate;
  const { data: activeReasons = [] } = useActiveExtensionReasonsQuery(isOpen);
  const lifecycleQuery = useLifecycleExtensionLimit(followUp?.leadId, isOpen && Boolean(followUp?.leadId));
  const lifecycle = lifecycleQuery.data?.data;

  const minDateTime = useMemo(() => {
    const next = new Date();
    next.setMinutes(next.getMinutes() + 1);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}T${pad(next.getHours())}:${pad(next.getMinutes())}`;
  }, [followUp?.id, isOpen]);

  const maxDateTime = useMemo(
    () =>
      lifecycle?.applies && !lifecycle.canOverride
        ? maxDateTimeLocalFromLifecycleLimit(lifecycle.maxExtensionDate)
        : undefined,
    [lifecycle],
  );

  const lifecycleHint = useMemo(
    () =>
      lifecycle?.applies
        ? lifecycleExtensionHint({
            applies: true,
            remainingDays: lifecycle.remainingDays,
            maxFollowUpDate: lifecycle.maxExtensionDate?.slice(0, 10) ?? null,
            canOverride: lifecycle.canOverride,
          })
        : null,
    [lifecycle],
  );

  const lifecycleBlocked =
    Boolean(lifecycle?.applies && !lifecycle?.canOverride && lifecycle.remainingDays === 0);

  const formatDateTime = (dateStr?: string | null) => {
    if (!dateStr) return 'N/A';
    try {
      return format(parseISO(dateStr), 'PPp');
    } catch {
      return new Date(dateStr).toLocaleString();
    }
  };

  const hasAnyInput = selectedReasonId || recentDescription.trim();

  return (
    <AnimatePresence>
      {isOpen ? (
        <DialogFrame
          labelledBy="snooze-follow-up-modal-title"
          zIndex={stackAboveMandatoryGate ? OVERLAY_Z_INDEX.FORM_DRAWER : OVERLAY_Z_INDEX.PAGE_MODAL + 30}
          onDismiss={isLockedMandatory ? undefined : onClose}
          className="max-w-md flex flex-col overflow-hidden"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 shrink-0">
            <div>
              <div className="flex items-center gap-2">
                <h3 id="snooze-follow-up-modal-title" className="text-base font-semibold text-ink">Extend Follow-up</h3>
                {isLockedMandatory && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                    <ShieldAlert className="h-3 w-3" />
                    Mandatory Extension
                  </span>
                )}
              </div>
              {isLockedMandatory && (
                <p className="mt-1 text-xs font-medium text-amber-800">
                  This follow-up must be completed or extended before continuing.
                </p>
              )}
            </div>
            {!isLockedMandatory && (
              <button aria-label="Close" onClick={onClose} className="ui-icon-btn h-8 w-8">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="space-y-4 p-5 flex-1 overflow-y-auto min-h-0 scrollbar-thin">
            <FollowUpContextCard leadId={followUp?.leadId} />

            <div>
              <label className="ui-label block">
                Current Follow-Up Date
              </label>
              <div className="mt-1 text-sm font-semibold text-gray-700 bg-canvas px-4 py-2.5 rounded-control border border-line">
                {formatDateTime(followUp?.scheduledAt)}
              </div>
            </div>

            <div>
              <label className="ui-label block">
                Action Type
              </label>
              <div className="mt-1.5 flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer text-sm font-semibold text-gray-700">
                  <input
                    type="radio"
                    name="reminderActionType"
                    value="SNOOZE"
                    checked={reminderActionType === 'SNOOZE'}
                    onChange={() => onReminderActionTypeChange('SNOOZE')}
                    className="h-4 w-4 text-amber-700 border-gray-300 focus:ring-emerald-500/20"
                  />
                  Snooze
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-sm font-semibold text-gray-700">
                  <input
                    type="radio"
                    name="reminderActionType"
                    value="REMIND_LATER"
                    checked={reminderActionType === 'REMIND_LATER'}
                    onChange={() => onReminderActionTypeChange('REMIND_LATER')}
                    className="h-4 w-4 text-amber-700 border-gray-300 focus:ring-emerald-500/20"
                  />
                  Remind Later
                </label>
              </div>
            </div>

            <div>
              <label className="ui-label block">
                New Follow-Up Date
              </label>
              <input
                type="datetime-local"
                value={value}
                min={minDateTime}
                max={maxDateTime}
                onChange={(event) => onChange(event.target.value)}
                disabled={lifecycleBlocked}
                className="ui-input mt-1.5"
              />
              {lifecycleHint ? (
                <p
                  className={`mt-1.5 text-xs font-semibold leading-relaxed ${
                    lifecycleBlocked ? 'text-red-700' : 'text-amber-700'
                  }`}
                >
                  {lifecycleHint}
                </p>
              ) : null}
            </div>

            <div>
              <label className="ui-label block">
                Follow-Up Extension Reason
              </label>
              <select
                value={selectedReasonId}
                onChange={(event) => onSelectedReasonIdChange(event.target.value)}
                className="ui-input mt-1.5"
              >
                <option value="">-- Select Predefined Reason --</option>
                {activeReasons.map((reason) => (
                  <option key={reason.id} value={reason.id}>
                    {reason.reasonName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="ui-label block">
                Recent Follow-Up Description
              </label>
              <textarea
                value={recentDescription}
                onChange={(event) => onRecentDescriptionChange(event.target.value)}
                rows={4}
                placeholder="Record outcome before snoozing (e.g., 'Client asked to call next week')"
                className="ui-input mt-1.5 resize-y"
              />
            </div>

            {onWhatsappTemplateIdChange && onWhatsappReminderEnabledChange && (
              <WhatsAppTemplateSelector
                selectedTemplateId={whatsappTemplateId}
                onSelectTemplate={onWhatsappTemplateIdChange}
                reminderEnabled={whatsappReminderEnabled}
                onToggleReminder={onWhatsappReminderEnabledChange}
                leadName={followUp?.lead?.name || (followUp as any)?.leadName}
              />
            )}

            <div className="flex gap-3 pt-2">
              {!isLockedMandatory && (
                <button
                  type="button"
                  onClick={onClose}
                  className="ui-btn ui-btn-secondary flex-1"
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                onClick={onSubmit}
                disabled={isSubmitting || !value || !hasAnyInput || lifecycleBlocked}
                className={`ui-btn ui-btn-primary flex-1 ${
                  isLockedMandatory ? 'w-full' : ''
                }`}
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Extend Follow-up
              </button>
            </div>
          </div>
        </DialogFrame>
      ) : null}
    </AnimatePresence>
  );
};

export default React.memo(SnoozeFollowUpModal);
