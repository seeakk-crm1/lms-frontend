import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import DialogFrame from '../../common/DialogFrame';

interface DeleteLeadStageModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  stageName: string;
  isDeleting: boolean;
}

const DeleteLeadStageModal: React.FC<DeleteLeadStageModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  stageName,
  isDeleting,
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <DialogFrame
          labelledBy="lead-stage-delete-title"
          onDismiss={onClose}
          className="max-w-md"
        >
          {/* Header */}
          <div className="px-6 pt-6 pb-4 flex items-center justify-between">
            <div className="w-12 h-12 rounded-surface bg-red-50 flex items-center justify-center text-red-700">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <button
              onClick={onClose}
              className="ui-icon-btn" aria-label="Close delete lead stage modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="px-8 pb-8 text-center sm:text-left">
            <h3 id="lead-stage-delete-title" className="ui-section-title">Delete lead stage?</h3>
            <p className="mt-3 text-sm font-medium text-ink-faint leading-relaxed">
              Are you sure you want to delete <span className="text-ink font-semibold">"{stageName}"</span>? 
              This action cannot be undone and may affect leads currently in this stage.
            </p>
          </div>

          {/* Footer */}
          <div className="px-6 py-5 flex flex-col sm:flex-row gap-3">
            <button
              onClick={onClose}
              disabled={isDeleting}
              className="ui-btn ui-btn-secondary flex-1"
            >
              Cancel
            </button>
            <button
              onClick={onConfirm}
              disabled={isDeleting}
              className="ui-btn ui-btn-danger flex-[1.5]"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Deleting...</span>
                </>
              ) : (
                <span>Delete Stage</span>
              )}
            </button>
          </div>
        </DialogFrame>
      )}
    </AnimatePresence>
  );
};

export default React.memo(DeleteLeadStageModal);
