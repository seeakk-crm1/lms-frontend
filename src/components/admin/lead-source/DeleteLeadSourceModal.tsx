import React from 'react';
import { AnimatePresence } from 'framer-motion';
import { AlertTriangle, Radio, Trash2, X } from 'lucide-react';
import DialogFrame from '../../common/DialogFrame';

interface DeleteLeadSourceModalProps {
  isOpen: boolean;
  sourceName: string;
  isDeleting?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

const DeleteLeadSourceModal: React.FC<DeleteLeadSourceModalProps> = ({
  isOpen,
  sourceName,
  isDeleting = false,
  onClose,
  onConfirm,
}) => {
  return (
    <AnimatePresence>
      {isOpen ? (
        <DialogFrame
          labelledBy="lead-source-delete-title"
          className="max-w-md"
        >

          <div className="p-6 sm:p-8">
            <div className="mb-6 flex items-center justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-surface bg-red-50 text-red-700">
                <Radio className="h-6 w-6" />
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={isDeleting}
                className="ui-icon-btn"
                aria-label="Close delete lead source modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <h2 id="lead-source-delete-title" className="ui-section-title">
                Delete Lead Source?
              </h2>
              <p className="text-sm font-medium leading-relaxed text-ink-faint">
                This will permanently remove the lead source{' '}
                <span className="font-medium text-red-700">"{sourceName}"</span> from master configuration.
              </p>
            </div>

            <div className="mt-8 flex gap-3 rounded-surface border border-amber-100 bg-amber-50 p-4">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" />
              <p className="text-xs font-medium leading-normal text-amber-800">
                Used lead sources cannot be deleted. If this source is already linked to any lead, the system will block deletion to protect historical data.
              </p>
            </div>

            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onClose}
                disabled={isDeleting}
                className="ui-btn ui-btn-secondary flex-1"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={isDeleting}
                className="ui-btn ui-btn-danger flex-[2]"
              >
                <Trash2 className="h-4 w-4" />
                {isDeleting ? 'Deleting...' : 'Confirm Deletion'}
              </button>
            </div>
          </div>
        </DialogFrame>
      ) : null}
    </AnimatePresence>
  );
};

export default DeleteLeadSourceModal;
