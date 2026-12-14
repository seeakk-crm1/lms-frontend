import React, { useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import { AlertTriangle, X } from 'lucide-react';
import DialogFrame from '../common/DialogFrame';
import { OVERLAY_Z_INDEX } from '../../constants/overlayZIndex';

interface Props {
  isOpen: boolean;
  onContinue: () => void;
  onChangeDate: () => void;
}

const WeeklyOffScheduleConfirmModal: React.FC<Props> = ({ isOpen, onContinue, onChangeDate }) => {
  useEffect(() => {
    if (isOpen) {
      console.log('[Diagnostic] Portal Mounted');
      console.log('[Diagnostic] Popup Opened', { popup: 'WeeklyOffScheduleConfirmModal' });
      return () => {
        console.log('[Diagnostic] Popup Closed', { popup: 'WeeklyOffScheduleConfirmModal' });
        console.log('[Diagnostic] Portal Unmounted');
      };
    }
  }, [isOpen]);

  const modalNode = (
    <AnimatePresence>
      {isOpen ? (
        <DialogFrame
          labelledBy="weekly-off-schedule-title"
          zIndex={OVERLAY_Z_INDEX.FORM_DRAWER}
          className="max-w-md overflow-hidden"
        >
          <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-surface bg-amber-50 text-amber-700">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-ink-faint">Weekly-Off Reminder</p>
                <h3 id="weekly-off-schedule-title" className="text-base font-semibold text-ink">
                  Non-working day
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={onChangeDate}
              className="ui-icon-btn h-8 w-8"
              aria-label="Close weekly-off reminder"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-4 p-5">
            <div className="rounded-surface border border-amber-100 bg-amber-50 p-4">
              <p className="text-sm font-semibold leading-relaxed text-amber-900">
                This date is configured as a Weekly-Off. Are you sure you want to schedule the follow-up on a non-working
                day?
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onChangeDate}
                className="ui-btn ui-btn-secondary flex-1"
              >
                Change Date
              </button>
              <button
                type="button"
                onClick={onContinue}
                className="ui-btn ui-btn-primary flex-1"
              >
                Continue
              </button>
            </div>
          </div>
        </DialogFrame>
      ) : null}
    </AnimatePresence>
  );

  return modalNode;
};

export default React.memo(WeeklyOffScheduleConfirmModal);
