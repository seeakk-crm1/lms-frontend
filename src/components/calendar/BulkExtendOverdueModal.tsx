import React, { useMemo } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Loader2, X } from 'lucide-react';
import { useActiveExtensionReasonsQuery } from '../../modules/followup-extension-reasons/hooks/useFollowUpExtensionReasons';
import DialogFrame from '../common/DialogFrame';
import { OVERLAY_Z_INDEX } from '../../constants/overlayZIndex';

interface Props {
  isOpen: boolean;
  selectedCount: number;
  value: string;
  onChange: (value: string) => void;
  recentDescription: string;
  onRecentDescriptionChange: (value: string) => void;
  selectedReasonId: string;
  onSelectedReasonIdChange: (value: string) => void;
  autoDistribute: boolean;
  onAutoDistributeChange: (value: boolean) => void;
  onClose: () => void;
  onSubmit: () => void;
  isSubmitting?: boolean;
  stackAboveMandatoryGate?: boolean;
}

const BulkExtendOverdueModal: React.FC<Props> = ({
  isOpen,
  selectedCount,
  value,
  onChange,
  recentDescription,
  onRecentDescriptionChange,
  selectedReasonId,
  onSelectedReasonIdChange,
  autoDistribute,
  onAutoDistributeChange,
  onClose,
  onSubmit,
  isSubmitting = false,
  stackAboveMandatoryGate = false,
}) => {
  const { data: activeReasons = [] } = useActiveExtensionReasonsQuery(isOpen);

  const minDate = useMemo(() => {
    const next = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}`;
  }, [isOpen]);

  const hasAnyInput = value && (selectedReasonId || recentDescription.trim());

  return (
    <AnimatePresence>
      {isOpen ? (
        <DialogFrame
          labelledBy="bulk-extend-overdue-modal-title"
          zIndex={stackAboveMandatoryGate ? OVERLAY_Z_INDEX.FORM_DRAWER : OVERLAY_Z_INDEX.PAGE_MODAL + 30}
          onDismiss={onClose}
          dismissOnEscape={!stackAboveMandatoryGate}
          className="max-w-md"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <h3 id="bulk-extend-overdue-modal-title" className="text-base font-semibold text-ink">Bulk Extend ({selectedCount})</h3>
            <button aria-label="Close" onClick={onClose} className="ui-icon-btn h-8 w-8">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-4 p-5">
            <div>
              <label className="ui-label block">
                New Target Date
              </label>
              <input
                type="date"
                value={value}
                min={minDate}
                onChange={(event) => onChange(event.target.value)}
                className="ui-input mt-1.5"
              />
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
                <option value="">-- Select Predefined Reason (Optional) --</option>
                {activeReasons.map((reason) => (
                  <option key={reason.id} value={reason.id}>
                    {reason.reasonName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="ui-label block">
                Custom Description
              </label>
              <textarea
                value={recentDescription}
                onChange={(event) => onRecentDescriptionChange(event.target.value)}
                rows={4}
                placeholder="Record outcome before extending..."
                className="ui-input mt-1.5 resize-y"
              />
            </div>

            <div className="flex items-center gap-2 mt-4">
              <input
                type="checkbox"
                id="autoDistribute"
                checked={autoDistribute}
                onChange={(e) => onAutoDistributeChange(e.target.checked)}
                className="w-4 h-4 accent-amber-500 rounded"
              />
              <label htmlFor="autoDistribute" className="text-sm font-semibold text-gray-700 cursor-pointer">
                Auto-distribute selected follow-ups evenly across time
              </label>
            </div>

            <div className="flex gap-3 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="ui-btn ui-btn-secondary flex-1"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onSubmit}
                disabled={isSubmitting || !hasAnyInput}
                className="ui-btn ui-btn-primary flex-1"
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Confirm Extension
              </button>
            </div>
          </div>
        </DialogFrame>
      ) : null}
    </AnimatePresence>
  );
};

export default React.memo(BulkExtendOverdueModal);
