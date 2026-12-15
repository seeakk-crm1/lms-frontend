import React from 'react';
import { AnimatePresence } from 'framer-motion';
import { AlertTriangle, X } from 'lucide-react';
import type { LOBReason } from '../types/lobReason.types';
import DialogFrame from '../../../components/common/DialogFrame';

interface DeleteLOBReasonModalProps {
  open: boolean;
  reason: LOBReason | null;
  isDeleting?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

const DeleteLOBReasonModal: React.FC<DeleteLOBReasonModalProps> = ({ open, reason, isDeleting, onClose, onConfirm }) => (
  <AnimatePresence>
    {open && reason ? (
      <DialogFrame
        labelledBy="lob-reason-delete-title"
        onDismiss={onClose}
        className="max-w-lg p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="rounded-surface bg-red-50 p-3 text-red-700">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2 id="lob-reason-delete-title" className="ui-section-title">Delete LOB Reason?</h2>
              <p className="mt-1 text-sm font-medium text-ink-faint">
                Are you sure you want to delete <span className="font-medium text-gray-700">“{reason.name}”</span>? This action cannot be undone.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="ui-icon-btn"
            aria-label="Close delete dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="ui-btn ui-btn-secondary"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="ui-btn ui-btn-danger"
          >
            {isDeleting ? 'Deleting...' : 'Delete Reason'}
          </button>
        </div>
      </DialogFrame>
    ) : null}
  </AnimatePresence>
);

export default DeleteLOBReasonModal;
