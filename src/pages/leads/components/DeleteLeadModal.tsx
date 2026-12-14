import React, { useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import { AlertTriangle, Archive, Trash2, X } from 'lucide-react';
import DialogFrame from '../../../components/common/DialogFrame';
import { OVERLAY_Z_INDEX } from '../../../constants/overlayZIndex';

interface DeleteLeadModalProps {
  isOpen: boolean;
  leadName: string;
  isArchiving: boolean;
  isPermanentlyDeleting: boolean;
  onClose: () => void;
  onArchive: () => void;
  onPermanentDelete: () => void;
}

const DeleteLeadModal: React.FC<DeleteLeadModalProps> = ({
  isOpen,
  leadName,
  isArchiving,
  isPermanentlyDeleting,
  onClose,
  onArchive,
  onPermanentDelete,
}) => {
  const isBusy = isArchiving || isPermanentlyDeleting;

  useEffect(() => {
    if (isOpen) {
      console.log('[Diagnostic] Portal Mounted');
      console.log('[Diagnostic] Popup Opened', { popup: 'DeleteLeadModal' });
      return () => {
        console.log('[Diagnostic] Popup Closed', { popup: 'DeleteLeadModal' });
        console.log('[Diagnostic] Portal Unmounted');
      };
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || isBusy) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isBusy, isOpen, onClose]);

  const modalNode = (
    <AnimatePresence>
      {isOpen ? (
        <DialogFrame
          labelledBy="delete-lead-title"
          zIndex={OVERLAY_Z_INDEX.CRITICAL_MODAL}
          onDismiss={isBusy ? undefined : onClose}
          dismissOnEscape={false}
          className="flex max-w-lg flex-col overflow-hidden"
        >

          <div className="p-5 sm:p-6 md:p-8">
            <div className="mb-5 flex items-center justify-between sm:mb-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-surface bg-red-50 text-red-700">
                <Archive className="h-6 w-6" />
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={isBusy}
                className="ui-icon-btn h-8 w-8"
                aria-label="Close lead removal modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <h2 id="delete-lead-title" className="text-xl font-semibold text-ink sm:text-2xl">
                Archive Or Delete Lead?
              </h2>
              <p className="text-sm font-semibold leading-relaxed text-ink-faint">
                Choose how you want to remove <span className="font-semibold text-red-700">"{leadName}"</span>.
                Archive keeps history and audit visibility. Permanent delete removes the lead and related records for good.
              </p>
            </div>

            <div className="mt-6 space-y-3 sm:mt-8">
              <div className="flex gap-3 rounded-surface border border-accent/30 bg-canvas p-4">
                <Archive className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                <p className="text-xs font-medium leading-normal text-emerald-700">
                  Archive is the safer option. The lead disappears from active workflows, but history and audit trail stay preserved.
                </p>
              </div>
              <div className="flex gap-3 rounded-surface border border-amber-100 bg-amber-50 p-4">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                <p className="text-xs font-medium leading-normal text-amber-700">
                  Permanent delete is irreversible. This will remove the lead and associated records that should no longer be retained.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                disabled={isBusy}
                className="ui-btn ui-btn-secondary order-3 w-full sm:w-auto sm:order-1"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onArchive}
                disabled={isBusy}
                className="ui-btn ui-btn-primary order-1 w-full sm:w-auto sm:order-2"
              >
                <Archive className="h-4 w-4" />
                <span>{isArchiving ? 'Archiving…' : 'Archive Lead'}</span>
              </button>
              <button
                type="button"
                onClick={onPermanentDelete}
                disabled={isBusy}
                className="ui-btn ui-btn-danger order-2 w-full sm:w-auto sm:order-3"
              >
                <Trash2 className="h-4 w-4" />
                <span>{isPermanentlyDeleting ? 'Deleting…' : 'Permanent Delete'}</span>
              </button>
            </div>
          </div>
        </DialogFrame>
      ) : null}
    </AnimatePresence>
  );

  return modalNode;
};

export default DeleteLeadModal;
