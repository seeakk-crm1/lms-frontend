import React, { memo, useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { AlertTriangle } from 'lucide-react';
import { toast } from 'react-hot-toast';
import SearchableSelect from '../../../components/SearchableSelect';
import { useActiveLOBReasonOptions } from '../../../hooks/useActiveLOBReasonOptions';
import DialogFrame from '../../../components/common/DialogFrame';

interface LOBModalProps {
  isOpen: boolean;
  isSubmitting?: boolean;
  initialReasonId?: string;
  initialRemarks?: string;
  lobReasonOptions?: Array<{ value: string; label: string }>;
  onClose: () => void;
  onConfirm: (payload: { reasonId: string; remarks: string }) => void;
}

const inputClassName = 'ui-input';

const LOBModal: React.FC<LOBModalProps> = ({
  isOpen,
  isSubmitting = false,
  initialReasonId = '',
  initialRemarks = '',
  lobReasonOptions = [],
  onClose,
  onConfirm,
}) => {
  const [reasonId, setReasonId] = useState(initialReasonId);
  const [remarks, setRemarks] = useState(initialRemarks);
  const [error, setError] = useState('');

  const { options: resolvedOptions, isLoading: reasonsLoading, isError, error: fetchError } =
    useActiveLOBReasonOptions(isOpen, lobReasonOptions.map((item) => ({ id: item.value, label: item.label })));

  useEffect(() => {
    if (isOpen) {
      console.log('[Diagnostic] Portal Mounted');
      console.log('[Diagnostic] Popup Opened', { popup: 'LOBModal' });

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          e.stopImmediatePropagation();
          onClose();
        }
      };

      window.addEventListener('keydown', handleKeyDown, true);

      return () => {
        console.log('[Diagnostic] Popup Closed', { popup: 'LOBModal' });
        console.log('[Diagnostic] Portal Unmounted');
        window.removeEventListener('keydown', handleKeyDown, true);
      };
    }
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    setReasonId(initialReasonId);
    setRemarks(initialRemarks);
    setError('');
  }, [initialReasonId, initialRemarks, isOpen]);

  useEffect(() => {
    if (!isOpen || !isError) return;
    const message =
      (fetchError as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Could not load LOB reasons. Check your permissions or add reasons under Master Configuration → LOB Reasons.';
    toast.error(message);
  }, [fetchError, isError, isOpen]);

  const handleConfirm = () => {
    if (!reasonId.trim()) {
      setError(
        resolvedOptions.length
          ? 'LOB reason is required.'
          : 'No active LOB reasons are configured. Ask an admin to add them under Master Configuration → LOB Reasons.',
      );
      return;
    }

    onConfirm({ reasonId: reasonId.trim(), remarks: remarks.trim() });
  };

  const selectPlaceholder = reasonsLoading
    ? 'Loading LOB reasons…'
    : resolvedOptions.length
      ? 'Select LOB reason'
      : 'No active LOB reasons';

  const modalNode = (
    <AnimatePresence>
      {isOpen ? (
        <DialogFrame
          labelledBy="lobmodal-title"
          onDismiss={onClose}
          dismissOnEscape={false}
          className="max-w-xl"
        >
          <div className="border-b border-line px-5 py-4 sm:px-6">
            <div className="mb-2 flex items-center gap-2 text-red-700">
              <AlertTriangle className="h-5 w-5" />
              <span className="text-xs font-semibold">Loss Of Business</span>
            </div>
            <h3 id="lobmodal-title" className="text-base font-semibold text-ink">Capture the LOB context before moving ahead</h3>
            <p className="mt-1 text-sm text-ink-faint">
              This stage change is treated as a final pipeline event, so we need a reason for the audit trail. Remarks are optional but recommended.
            </p>
          </div>

          <div className="space-y-4 px-5 py-5 sm:px-6">
            <div>
              <label className="ui-label mb-2 block">LOB Reason</label>
              <SearchableSelect
                options={resolvedOptions}
                value={reasonId}
                onChange={(event) => setReasonId(event.target.value)}
                placeholder={selectPlaceholder}
                name="reasonId"
              />
              {!reasonsLoading && !resolvedOptions.length ? (
                <p className="mt-2 text-xs font-semibold text-amber-700">
                  Add at least one active LOB reason in Master Configuration → LOB Reasons, then reopen this dialog.
                </p>
              ) : null}
            </div>

            <div>
              <label className="ui-label mb-2 block">Remarks <span className="text-xs text-ink-faint">(Optional)</span></label>
              <textarea
                rows={4}
                value={remarks}
                onChange={(event) => setRemarks(event.target.value)}
                className={`${inputClassName} resize-none`}
                placeholder="Explain why the opportunity was lost"
              />
            </div>

            {error ? <p className="text-sm font-medium text-red-700">{error}</p> : null}
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-line px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
            <button
              type="button"
              onClick={onClose}
              className="ui-btn ui-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={isSubmitting}
              className="ui-btn ui-btn-danger"
            >
              {isSubmitting ? 'Saving…' : 'Confirm LOB'}
            </button>
          </div>
        </DialogFrame>
      ) : null}
    </AnimatePresence>
  );

  return modalNode;
};

export default memo(LOBModal);
