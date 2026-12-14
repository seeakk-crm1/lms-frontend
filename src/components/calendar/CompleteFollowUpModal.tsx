import React, { useCallback } from 'react';
import { AnimatePresence } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, X, ShieldAlert } from 'lucide-react';
import { z } from 'zod';
import { formatFollowUpTypeLabel } from '../../modules/followups/followUpTypeUi';
import type { FollowUp } from '../../types/followup.types';
import FollowUpContextCard from './FollowUpContextCard';
import DialogFrame from '../common/DialogFrame';
import { OVERLAY_Z_INDEX } from '../../constants/overlayZIndex';

const formSchema = z.object({
  description: z.string().trim().min(1, 'Description is required').max(2000, 'Description is too long'),
});

type FormValues = z.infer<typeof formSchema>;

interface Props {
  isOpen: boolean;
  followUp: FollowUp | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: { description: string }) => Promise<void> | void;
  /** Renders above mandatory overdue gate (z-index 9998). */
  stackAboveMandatoryGate?: boolean;
  /** When true, modal cannot be dismissed via X, Cancel, backdrop, or Escape */
  isMandatory?: boolean;
}

const CompleteFollowUpModal: React.FC<Props> = ({
  isOpen,
  followUp,
  isSubmitting,
  onClose,
  onSubmit,
  stackAboveMandatoryGate = false,
  isMandatory = false,
}) => {
  const isLockedMandatory = isMandatory || stackAboveMandatoryGate;
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { description: '' },
  });

  const resetModal = useCallback(() => {
    if (isLockedMandatory) return;
    reset({ description: '' });
    onClose();
  }, [isLockedMandatory, onClose, reset]);

  return (
    <AnimatePresence>
      {isOpen && followUp ? (
        <DialogFrame
          labelledBy="complete-follow-up-modal-title"
          zIndex={stackAboveMandatoryGate ? OVERLAY_Z_INDEX.FORM_DRAWER : OVERLAY_Z_INDEX.PAGE_MODAL}
          onDismiss={isLockedMandatory ? undefined : resetModal}
          className="max-w-2xl"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 id="complete-follow-up-modal-title" className="text-base font-semibold text-ink">Complete Follow-up</h3>
                {isLockedMandatory && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                    <ShieldAlert className="h-3 w-3" />
                    Mandatory Follow-Up
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-ink-faint">
                {isLockedMandatory ? (
                  <span className="text-red-700 font-medium">This follow-up must be completed or extended before continuing.</span>
                ) : (
                  <>
                    Mark <span className="font-semibold text-gray-700">{formatFollowUpTypeLabel(followUp.type)}</span> for lead{' '}
                    <span className="font-semibold text-gray-700">{followUp.leadId}</span> as completed.
                  </>
                )}
              </p>
            </div>
            {!isLockedMandatory && (
              <button aria-label="Close" onClick={resetModal} className="ui-icon-btn h-8 w-8">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <form
            onSubmit={handleSubmit(async (values) => {
              await onSubmit({ description: values.description.trim() });
              reset({ description: '' });
            })}
            className="space-y-5 p-5"
          >
            <FollowUpContextCard leadId={followUp.leadId} />

            <div>
              <label className="ui-label">Description</label>
              <textarea
                {...register('description')}
                rows={5}
                placeholder="Add the follow-up outcome, next context, or visit notes..."
                className={`mt-1.5 w-full rounded-surface border bg-canvas px-4 py-3 text-sm font-semibold text-ink outline-none transition-colors focus:bg-white ${
                  errors.description ? 'border-red-200' : 'border-line focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                }`}
              />
              {errors.description ? <p className="mt-1 text-xs font-medium text-red-700">{errors.description.message}</p> : null}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              {!isLockedMandatory && (
                <button
                  type="button"
                  onClick={resetModal}
                  className="ui-btn ui-btn-secondary w-full sm:flex-1"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={isSubmitting}
                className={`ui-btn ui-btn-primary w-full ${
                  isLockedMandatory ? 'sm:w-full' : 'sm:flex-1'
                }`}
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Complete Follow-up
              </button>
            </div>
          </form>
        </DialogFrame>
      ) : null}
    </AnimatePresence>
  );
};

export default React.memo(CompleteFollowUpModal);
