import React, { useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import LeadDynamicsForm from './LeadDynamicsForm';
import type { LeadDynamicField, LeadDynamicsFormValues } from './types';
import DialogFrame from '../../../components/common/DialogFrame';

interface Props {
  isOpen: boolean;
  mode: 'create' | 'edit';
  selectedField: LeadDynamicField | null;
  existingNames: string[];
  suggestedSortOrder: number;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: LeadDynamicsFormValues) => Promise<void> | void;
}

const LeadDynamicsModal: React.FC<Props> = ({
  isOpen,
  mode,
  selectedField,
  existingNames,
  suggestedSortOrder,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const [isHydrating, setIsHydrating] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setIsHydrating(true);
    const timer = window.setTimeout(() => setIsHydrating(false), 220);
    return () => window.clearTimeout(timer);
  }, [isOpen, mode, selectedField?.id]);

  return (
    <AnimatePresence>
      {isOpen ? (
        <DialogFrame
          labelledBy="lead-dynamics-modal-title"
          onDismiss={onClose}
          className="flex max-w-4xl flex-col overflow-hidden"
        >
          <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-line flex items-center justify-between gap-3">
            <div>
              <h2 id="lead-dynamics-modal-title" className="ui-section-title">
                {mode === 'create' ? 'Add Lead Dynamics Field' : 'Edit Lead Dynamics Field'}
              </h2>
              <p className="text-xs text-ink-faint font-medium mt-1">
                Configure custom fields for lead forms.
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
            {isHydrating ? (
              <div className="space-y-4 animate-pulse">
                <div className="h-11 rounded-control shimmer-bg" />
                <div className="h-11 rounded-control shimmer-bg" />
                <div className="h-40 rounded-surface shimmer-bg" />
                <div className="h-11 rounded-control shimmer-bg" />
              </div>
            ) : (
              <LeadDynamicsForm
                initialData={selectedField}
                existingNames={existingNames}
                suggestedSortOrder={suggestedSortOrder}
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

export default React.memo(LeadDynamicsModal);
