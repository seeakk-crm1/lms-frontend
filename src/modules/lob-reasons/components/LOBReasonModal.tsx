import React from 'react';
import { AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import LOBReasonForm from './LOBReasonForm';
import type { LOBReason, LOBReasonPayload } from '../types/lobReason.types';
import DialogFrame from '../../../components/common/DialogFrame';

interface LOBReasonModalProps {
  open: boolean;
  onClose: () => void;
  initialValue?: LOBReason | null;
  onSubmit: (payload: LOBReasonPayload) => Promise<void>;
  isSubmitting?: boolean;
}

const LOBReasonModal: React.FC<LOBReasonModalProps> = ({ open, onClose, initialValue, onSubmit, isSubmitting }) => (
  <AnimatePresence>
    {open ? (
      <DialogFrame
        labelledBy="lob-reason-modal-title"
        onDismiss={onClose}
        className="flex max-w-2xl flex-col overflow-hidden"
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-4 py-4 sm:px-8 sm:py-5">
          <div className="min-w-0">
            <h2 id="lob-reason-modal-title" className="ui-section-title">
              {initialValue ? 'Update LOB reason' : 'Add LOB reason'}
            </h2>
            <p className="mt-1 text-sm font-medium text-ink-faint">
              Maintain structured loss-of-business reasons so lead exits stay consistent, auditable, and ready for analysis.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ui-icon-btn"
            aria-label="Close LOB reason modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-8">
          <LOBReasonForm
            initialValue={initialValue}
            onSubmit={onSubmit}
            onCancel={onClose}
            isSubmitting={isSubmitting}
          />
        </div>
      </DialogFrame>
    ) : null}
  </AnimatePresence>
);

export default LOBReasonModal;
