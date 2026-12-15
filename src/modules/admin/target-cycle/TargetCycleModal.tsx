import React, { useMemo } from 'react';
import { AnimatePresence } from 'framer-motion';
import PerformanceTargetCycleForm, { type PerformanceTargetCyclePayload } from './PerformanceTargetCycleForm';
import { mapTargetCycleToFormInitial } from './targetCycleFormMapper';
import { useTargetCycleDetailQuery } from './useTargetCycleQuery';
import type { TargetCycle } from './types';
import DialogFrame from '../../../components/common/DialogFrame';

interface Props {
  isOpen: boolean;
  mode: 'create' | 'edit';
  selectedCycle: TargetCycle | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: PerformanceTargetCyclePayload) => Promise<void> | void;
}

const TargetCycleModal: React.FC<Props> = ({
  isOpen,
  mode,
  selectedCycle,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const cycleId = mode === 'edit' ? selectedCycle?.id : null;
  const { data: detailResponse, isLoading: isDetailLoading } = useTargetCycleDetailQuery(
    cycleId,
    isOpen && mode === 'edit',
  );

  const initialData = useMemo(() => {
    if (mode === 'edit' && detailResponse?.data) {
      return mapTargetCycleToFormInitial(detailResponse.data);
    }
    return undefined;
  }, [detailResponse?.data, mode]);

  const formKey = mode === 'edit' ? detailResponse?.data?.id || 'loading' : 'create';

  return (
    <AnimatePresence>
      {isOpen ? (
        <DialogFrame
          labelledBy="target-cycle-modal-title"
          onDismiss={onClose}
          className="flex max-w-4xl flex-col overflow-hidden"
        >
          <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-line flex items-center justify-between gap-3">
            <div>
              <h2 id="target-cycle-modal-title" className="ui-section-title">
                {mode === 'create' ? 'Add Target Cycle' : 'Edit Target Cycle'}
              </h2>
              <p className="text-xs text-ink-faint font-medium mt-1">
                Configure automated lead/revenue targets with weekly, monthly, or custom locking periods.
              </p>
            </div>

            <button
              onClick={onClose}
              className="ui-btn ui-btn-secondary shrink-0"
            >
              Close
            </button>
          </div>

          <div className="p-4 sm:p-6 overflow-y-auto custom-scrollbar">
            {mode === 'edit' && (isDetailLoading || !initialData) ? (
              <div className="space-y-4 animate-pulse">
                <div className="h-11 rounded-control shimmer-bg" />
                <div className="h-11 rounded-control shimmer-bg" />
                <div className="h-36 rounded-surface shimmer-bg" />
                <div className="h-11 rounded-control shimmer-bg" />
              </div>
            ) : (
              <PerformanceTargetCycleForm
                key={formKey}
                initialData={initialData}
                isSubmitting={isSubmitting}
                onCancel={onClose}
                onSubmit={onSubmit}
              />
            )}
          </div>
        </DialogFrame>
      ) : null}
    </AnimatePresence>
  );
};

export default React.memo(TargetCycleModal);
