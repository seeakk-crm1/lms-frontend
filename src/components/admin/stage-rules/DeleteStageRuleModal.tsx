import React from 'react';
import { AnimatePresence } from 'framer-motion';
import { AlertTriangle, Loader2, Trash2, X } from 'lucide-react';
import DialogFrame from '../../common/DialogFrame';

interface DeleteStageRuleModalProps {
  isOpen: boolean;
  ruleName: string;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

const DeleteStageRuleModal: React.FC<DeleteStageRuleModalProps> = ({
  isOpen,
  ruleName,
  isDeleting,
  onClose,
  onConfirm,
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <DialogFrame
          labelledBy="stage-rule-delete-title"
          className="max-w-md"
        >
          <div className="p-6 border-b border-line flex items-center justify-between">
            <h2 id="stage-rule-delete-title" className="ui-section-title">Delete Stage Rule</h2>
            <button onClick={onClose} className="ui-icon-btn" aria-label="Close delete modal">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 space-y-4">
            <div className="p-4 bg-red-50 border border-red-100 rounded-surface flex gap-3">
              <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
              <p className="text-sm text-red-700 font-medium">
                Are you sure you want to delete <span className="font-medium">"{ruleName}"</span>? This action cannot be undone.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="ui-btn ui-btn-secondary flex-1"
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={isDeleting}
                className="ui-btn ui-btn-danger flex-1"
              >
                {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                Delete
              </button>
            </div>
          </div>
        </DialogFrame>
      )}
    </AnimatePresence>
  );
};

export default React.memo(DeleteStageRuleModal);
