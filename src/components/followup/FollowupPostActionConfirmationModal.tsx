import React from 'react';
import { AnimatePresence } from 'framer-motion';
import { CheckCircle2, ArrowRight, X } from 'lucide-react';
import { useFollowupWorkflowStore } from '../../store/followupWorkflowStore';
import DialogFrame from '../common/DialogFrame';
import { OVERLAY_Z_INDEX } from '../../constants/overlayZIndex';

export default function FollowupPostActionConfirmationModal() {
  const confirmationModal = useFollowupWorkflowStore((state) => state.confirmationModal);
  const closeConfirmationModal = useFollowupWorkflowStore((state) => state.closeConfirmationModal);

  if (!confirmationModal || !confirmationModal.isOpen) return null;

  const { type, leadName } = confirmationModal;
  const isCompleted = type === 'COMPLETED';

  const titleText = isCompleted ? 'Follow-up completed successfully.' : 'Follow-up extended successfully.';
  const subtitleText = 'Would you like to open this lead?';

  return (
    <AnimatePresence>
      <DialogFrame
        labelledBy="followup-post-action-confirmation-modal-title"
        zIndex={OVERLAY_Z_INDEX.FOLLOWUP_PROMPT}
        onDismiss={() => closeConfirmationModal(false)}
        className="max-w-md p-6 overflow-hidden"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`h-12 w-12 rounded-surface flex items-center justify-center font-medium ${
              isCompleted ? 'bg-accent-faint text-emerald-700' : 'bg-accent-faint text-emerald-700'
            }`}>
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h4 id="followup-post-action-confirmation-modal-title" className="text-lg font-semibold text-ink leading-snug">{titleText}</h4>
              {leadName && (
                <p className="text-xs text-ink-faint mt-0.5">
                  Lead: <span className="text-ink font-semibold">{leadName}</span>
                </p>
              )}
            </div>
          </div>

          <button aria-label="Close"
            onClick={() => closeConfirmationModal(false)}
            className="ui-icon-btn h-8 w-8"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-4 text-sm text-ink-soft border-t border-line pt-4">
          {subtitleText}
        </p>

        <div className="mt-6 flex flex-col sm:flex-row items-center gap-3">
          <button
            type="button"
            onClick={() => closeConfirmationModal(true)}
            className="ui-btn ui-btn-primary w-full sm:flex-1"
          >
            <ArrowRight className="w-4 h-4" />
            Open Lead
          </button>
          <button
            type="button"
            onClick={() => closeConfirmationModal(false)}
            className="ui-btn ui-btn-secondary w-full sm:flex-1"
          >
            Close
          </button>
        </div>
      </DialogFrame>
    </AnimatePresence>
  );
}
