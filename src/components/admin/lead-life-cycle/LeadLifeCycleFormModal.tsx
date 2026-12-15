import React, { useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import type {
  LeadLifeCycle,
  LeadLifeCycleFormValues,
  LeadStageOption,
} from '../../../types/admin/lead-life-cycle/leadLifeCycle.types';
import LeadLifeCycleForm from './LeadLifeCycleForm';
import DialogFrame from '../../common/DialogFrame';

interface Props {
  isOpen: boolean;
  mode: 'create' | 'edit';
  selectedLifeCycle: LeadLifeCycle | null;
  stageOptions: LeadStageOption[];
  existingNames: string[];
  isSubmitting: boolean;
  isLoadingStages: boolean;
  onClose: () => void;
  onSubmit: (payload: LeadLifeCycleFormValues) => Promise<void> | void;
}

const LeadLifeCycleFormModal: React.FC<Props> = ({
  isOpen,
  mode,
  selectedLifeCycle,
  stageOptions,
  existingNames,
  isSubmitting,
  isLoadingStages,
  onClose,
  onSubmit,
}) => {
  const [isHydrating, setIsHydrating] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setIsHydrating(true);
    const timer = window.setTimeout(() => setIsHydrating(false), 220);
    return () => window.clearTimeout(timer);
  }, [isOpen, mode, selectedLifeCycle?.id]);

  return (
    <AnimatePresence>
      {isOpen ? (
        <DialogFrame
          labelledBy="life-cycle-modal-title"
          onDismiss={onClose}
          className="flex max-w-5xl flex-col overflow-hidden"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-6 sm:py-4">
            <div>
              <h2 id="life-cycle-modal-title" className="ui-section-title">
                {mode === 'create' ? 'Create Lead Life Cycle' : 'Edit Lead Life Cycle'}
              </h2>
              <p className="mt-1 text-xs font-medium text-ink-faint">
                Configure stage transitions and SLA expectations for lead progression.
              </p>
            </div>

            <button
              onClick={onClose}
              className="ui-btn ui-btn-secondary shrink-0"
            >
              Close
            </button>
          </div>

          <div className="custom-scrollbar overflow-y-auto p-4 sm:p-6">
            {isHydrating || isLoadingStages ? (
              <div className="space-y-4 animate-pulse">
                <div className="h-10 rounded-control shimmer-bg" />
                <div className="h-10 rounded-control shimmer-bg" />
                <div className="h-40 rounded-surface shimmer-bg" />
                <div className="h-10 rounded-control shimmer-bg" />
              </div>
            ) : (
              <LeadLifeCycleForm
                initialData={selectedLifeCycle}
                stageOptions={stageOptions}
                existingNames={existingNames}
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

export default React.memo(LeadLifeCycleFormModal);
