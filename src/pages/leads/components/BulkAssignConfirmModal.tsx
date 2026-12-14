import React, { useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import { AlertTriangle, SendToBack, Shuffle, UserRoundPlus, X } from 'lucide-react';
import type { BulkAssignAssignmentType } from '../../../types/lead.types';
import DialogFrame from '../../../components/common/DialogFrame';
import { OVERLAY_Z_INDEX } from '../../../constants/overlayZIndex';

interface BulkAssignConfirmModalProps {
  isOpen: boolean;
  previewCount: number;
  assignmentType: BulkAssignAssignmentType;
  assigneeLabels: string[];
  filtersSummary: string[];
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

const BulkAssignConfirmModal: React.FC<BulkAssignConfirmModalProps> = ({
  isOpen,
  previewCount,
  assignmentType,
  assigneeLabels,
  filtersSummary,
  isSubmitting,
  onClose,
  onConfirm,
}) => {
  useEffect(() => {
    if (isOpen) {
      console.log('[Diagnostic] Portal Mounted');
      console.log('[Diagnostic] Popup Opened', { popup: 'BulkAssignConfirmModal' });
      return () => {
        console.log('[Diagnostic] Popup Closed', { popup: 'BulkAssignConfirmModal' });
        console.log('[Diagnostic] Portal Unmounted');
      };
    }
  }, [isOpen]);

  const modalNode = (
    <AnimatePresence>
      {isOpen ? (
        <DialogFrame
          labelledBy="bulk-assign-confirm-title"
          zIndex={OVERLAY_Z_INDEX.SETUP_MODAL}
          className="max-w-2xl overflow-hidden"
        >

          <div className="p-8">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="ui-kpi-icon">
                  {assignmentType === 'ROUND_ROBIN' ? <Shuffle className="h-5 w-5" /> : <UserRoundPlus className="h-5 w-5" />}
                </div>
                <div>
                  <p className="text-xs text-ink-faint">Confirm Bulk Assignment</p>
                  <h2 id="bulk-assign-confirm-title" className="text-2xl font-semibold text-ink">
                    Review ownership update
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="ui-icon-btn h-8 w-8"
                aria-label="Close confirmation modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-surface border border-line bg-canvas p-4">
                <div className="text-xs text-ink-faint">Matching Leads</div>
                <div className="mt-2 text-3xl font-semibold text-ink">{previewCount}</div>
              </div>
              <div className="rounded-surface border border-line bg-canvas p-4">
                <div className="text-xs text-ink-faint">Assignment Type</div>
                <div className="mt-2 text-base font-semibold text-ink">
                  {assignmentType === 'ROUND_ROBIN' ? 'Round Robin' : 'Single User'}
                </div>
              </div>
              <div className="rounded-surface border border-line bg-canvas p-4">
                <div className="text-xs text-ink-faint">Selected Assignees</div>
                <div className="mt-2 text-base font-semibold text-ink">{assigneeLabels.length}</div>
              </div>
            </div>

            <div className="mt-6 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="rounded-surface border border-line bg-canvas p-4">
                <div className="text-xs text-ink-faint">Filters Applied</div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {filtersSummary.length ? (
                    filtersSummary.map((item) => (
                      <span key={item} className="rounded-full border border-accent/30 bg-white px-3 py-1 text-xs font-medium text-gray-700">
                        {item}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-ink-faint">No filters applied. All eligible active leads in scope will be assigned.</span>
                  )}
                </div>
              </div>

              <div className="rounded-surface border border-line bg-canvas p-4">
                <div className="text-xs text-ink-faint">Assignees</div>
                <div className="mt-3 space-y-2">
                  {assigneeLabels.map((label) => (
                    <div key={label} className="rounded-control bg-white px-3 py-2 text-sm font-medium text-gray-700">
                      {label}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6 flex gap-3 rounded-surface border border-amber-100 bg-amber-50 p-4">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <p className="text-xs font-medium leading-normal text-amber-700">
                This action updates lead ownership in bulk and records both audit logs and per-lead activity history. Eligible closed, LOB, and archived leads remain excluded automatically.
              </p>
            </div>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="flex-1 py-3 text-sm text-ink-faint transition-colors hover:text-gray-900 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={isSubmitting}
                className="ui-btn ui-btn-primary"
              >
                <SendToBack className="h-4 w-4" />
                <span>{isSubmitting ? 'Assigning…' : 'Confirm Assignment'}</span>
              </button>
            </div>
          </div>
        </DialogFrame>
      ) : null}
    </AnimatePresence>
  );

  return modalNode;
};

export default BulkAssignConfirmModal;
