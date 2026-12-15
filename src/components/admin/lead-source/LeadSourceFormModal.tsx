import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Save, X } from 'lucide-react';
import { z } from 'zod';
import { CreateLeadSourceInput, LeadSource } from '../../../types/leadSource.types';
import DialogFrame from '../../common/DialogFrame';

const leadSourceSchema = z.object({
  name: z.string().trim().min(2, 'Lead source name must be at least 2 characters'),
  status: z.enum(['ACTIVE', 'INACTIVE']),
});

interface LeadSourceFormModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  title: string;
  submitText: string;
  leadSource?: LeadSource | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (data: CreateLeadSourceInput) => Promise<void> | void;
}

const LeadSourceFormModal: React.FC<LeadSourceFormModalProps> = ({
  isOpen,
  mode,
  title,
  submitText,
  leadSource,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<CreateLeadSourceInput>({
    resolver: zodResolver(leadSourceSchema),
    defaultValues: {
      name: '',
      status: 'ACTIVE',
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    reset({
      name: leadSource?.name || '',
      status: leadSource?.status || 'ACTIVE',
    });
  }, [isOpen, leadSource, reset]);

  const formSubmit = async (data: CreateLeadSourceInput) => {
    await onSubmit({ ...data, name: data.name.trim() });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <DialogFrame
          labelledBy="lead-source-modal-title"
          onDismiss={onClose}
          className="max-w-xl"
        >
          <div className="p-6 border-b border-line flex items-center justify-between">
            <div>
              <h2 id="lead-source-modal-title" className="ui-section-title">
                {title}
              </h2>
              <p className="text-xs text-ink-faint font-medium mt-1">Master Configuration</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="ui-icon-btn"
              aria-label="Close lead source modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit(formSubmit)} className="p-6 space-y-6">
            {isSubmitting ? (
              <div className="space-y-4" aria-hidden="true">
                <div className="h-3 w-32 rounded shimmer-bg" />
                <div className="h-12 w-full rounded-surface shimmer-bg" />
                <div className="h-16 w-full rounded-surface shimmer-bg" />
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <label className="ui-label">Lead Source Name</label>
                  <input
                    {...register('name')}
                    placeholder="e.g., Facebook Ads"
                    className={`ui-input ${
                      errors.name ? 'border-red-300 focus:border-red-500' : 'border-line focus:border-emerald-600'
                    }`}
                  />
                  {errors.name && <p className="text-xs text-red-700 font-medium">{errors.name.message}</p>}
                </div>

                <div className="flex items-center gap-4 p-4 bg-canvas rounded-surface border border-accent/40">
                  <Controller
                    name="status"
                    control={control}
                    render={({ field }) => (
                      <button
                        type="button"
                        onClick={() => field.onChange(field.value === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE')}
                        className={`w-14 h-7 rounded-full transition-colors relative flex items-center px-1 shrink-0 ${
                          field.value === 'ACTIVE' ? 'bg-brand' : 'bg-gray-300'
                        }`}
                        aria-label="Toggle lead source status"
                        aria-pressed={field.value === 'ACTIVE'}
                      >
                        <motion.div
                          animate={{ x: field.value === 'ACTIVE' ? 28 : 0 }}
                          transition={{ duration: 0.2 }}
                          className="w-5 h-5 bg-white rounded-full"
                        />
                      </button>
                    )}
                  />
                  <div>
                    <p className="text-sm font-semibold text-ink">Status</p>
                    <p className="text-xs text-ink-faint font-medium mt-1">{mode === 'create' ? 'Set initial state' : 'Update active state'}</p>
                  </div>
                </div>
              </>
            )}

            <div className="pt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="ui-btn ui-btn-secondary flex-1"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="ui-btn ui-btn-primary flex-1"
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {submitText}
              </button>
            </div>
          </form>
        </DialogFrame>
      )}
    </AnimatePresence>
  );
};

export default React.memo(LeadSourceFormModal);

