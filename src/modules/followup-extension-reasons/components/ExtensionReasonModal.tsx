import React, { useEffect, useMemo } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X } from 'lucide-react';
import type { ExtensionReason, ExtensionReasonPayload } from '../types/followUpExtensionReason.types';
import DialogFrame from '../../../components/common/DialogFrame';
import { OVERLAY_Z_INDEX } from '../../../constants/overlayZIndex';

interface ExtensionReasonModalProps {
  open: boolean;
  onClose: () => void;
  initialValue?: ExtensionReason | null;
  onSubmit: (payload: ExtensionReasonPayload) => Promise<void>;
  isSubmitting?: boolean;
}

const schema = z.object({
  reasonName: z.string().trim().min(1, 'Reason Name is required').max(255, 'Reason Name must not exceed 255 characters'),
  description: z.string().trim().max(1000, 'Description must not exceed 1000 characters').optional().nullable(),
  isActive: z.boolean(),
  sortOrder: z.number().int().min(0, 'Sort Order must be at least 0'),
});

type FormValues = z.infer<typeof schema>;

const inputStyles =
  'peer w-full ui-surface px-4 pb-3 pt-6 text-sm font-semibold text-ink outline-none transition-colors placeholder:text-transparent focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100';

const textareaStyles =
  'peer w-full ui-surface px-4 pb-3 pt-6 text-sm font-semibold text-ink outline-none transition-colors placeholder:text-transparent focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100 resize-y min-h-[80px]';

const floatingLabelStyles =
  'pointer-events-none absolute left-4 top-3 text-xs text-ink-faint transition-colors peer-placeholder-shown:top-4.5 peer-placeholder-shown:text-sm peer-placeholder-shown:font-semibold peer-placeholder-shown:normal-case peer-placeholder-shown:tracking-normal peer-focus:top-3 peer-focus:text-xs peer-focus:font-semibold peer-focus:uppercase peer-focus:tracking-[0.18em] peer-focus:text-emerald-700';

const ExtensionReasonModal: React.FC<ExtensionReasonModalProps> = ({ open, onClose, initialValue, onSubmit, isSubmitting }) => {
  const defaultValues = useMemo<FormValues>(
    () => ({
      reasonName: initialValue?.reasonName || '',
      description: initialValue?.description || '',
      isActive: initialValue ? initialValue.isActive : true,
      sortOrder: initialValue ? initialValue.sortOrder : 0,
    }),
    [initialValue],
  );

  const {
    register,
    handleSubmit,
    control,
    reset,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues,
  });

  useEffect(() => {
    if (open) {
      reset(defaultValues);
    }
  }, [open, defaultValues, reset]);

  const selectedIsActive = watch('isActive');

  const handleFormSubmit = async (values: FormValues) => {
    await onSubmit({
      reasonName: values.reasonName.trim(),
      description: values.description?.trim() || null,
      isActive: values.isActive,
      sortOrder: values.sortOrder,
    });
  };

  return (
    <AnimatePresence>
      {open ? (
        <DialogFrame
          labelledBy="extension-reason-modal-title"
          zIndex={OVERLAY_Z_INDEX.PAGE_MODAL}
          onDismiss={onClose}
          className="flex max-w-2xl flex-col overflow-hidden"
        >
          <div className="flex items-start justify-between gap-4 border-b border-line px-4 py-4 sm:px-8 sm:py-5">
            <div className="min-w-0">
              <h2 id="extension-reason-modal-title" className="text-xl font-semibold text-ink sm:text-2xl">
                {initialValue ? 'Update extension reason' : 'Add extension reason'}
              </h2>
              <p className="mt-1 text-sm text-ink-faint">
                Configure pre-defined reasons that users can choose when extending/snoozing reminders or follow-ups.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="ui-icon-btn h-8 w-8"
              aria-label="Close modal"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-8">
            <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-5">
              <label className="relative block">
                <input {...register('reasonName')} placeholder="Reason Name" className={inputStyles} />
                <span className={floatingLabelStyles}>Reason Name</span>
                {errors.reasonName ? (
                  <span className="mt-2 block text-xs font-medium text-red-700">{errors.reasonName.message}</span>
                ) : null}
              </label>

              <label className="relative block">
                <textarea {...register('description')} placeholder="Description (Optional)" className={textareaStyles} />
                <span className={floatingLabelStyles}>Description (Optional)</span>
                {errors.description ? (
                  <span className="mt-2 block text-xs font-medium text-red-700">{errors.description.message}</span>
                ) : null}
              </label>

              <label className="relative block">
                <input type="number" {...register('sortOrder', { valueAsNumber: true })} placeholder="Sort Order" className={inputStyles} />
                <span className={floatingLabelStyles}>Sort Order</span>
                {errors.sortOrder ? (
                  <span className="mt-2 block text-xs font-medium text-red-700">{errors.sortOrder.message}</span>
                ) : null}
              </label>

              <div className="rounded-surface border border-line bg-canvas p-4">
                <div className="mb-3 text-xs text-ink-faint">Status</div>
                <Controller
                  control={control}
                  name="isActive"
                  render={({ field }) => (
                    <div className="grid gap-3 sm:flex sm:flex-wrap">
                      <button
                        type="button"
                        onClick={() => field.onChange(true)}
                        className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                          selectedIsActive
                            ? 'border-accent/30 bg-accent-faint text-emerald-700 '
                            : 'border-line bg-white text-ink-faint hover:border-gray-300 hover:text-gray-700'
                        }`}
                      >
                        <span className={`h-2.5 w-2.5 rounded-full ${selectedIsActive ? 'bg-brand' : 'bg-gray-300'}`} />
                        <span>Active</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => field.onChange(false)}
                        className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                          !selectedIsActive
                            ? 'border-accent/30 bg-accent-faint text-emerald-700 '
                            : 'border-line bg-white text-ink-faint hover:border-gray-300 hover:text-gray-700'
                        }`}
                      >
                        <span className={`h-2.5 w-2.5 rounded-full ${!selectedIsActive ? 'bg-brand' : 'bg-gray-300'}`} />
                        <span>Inactive</span>
                      </button>
                    </div>
                  )}
                />
              </div>

              <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="ui-btn ui-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="ui-btn ui-btn-primary"
                >
                  {isSubmitting ? 'Saving...' : initialValue ? 'Save Changes' : 'Create Reason'}
                </button>
              </div>
            </form>
          </div>
        </DialogFrame>
      ) : null}
    </AnimatePresence>
  );
};

export default ExtensionReasonModal;
