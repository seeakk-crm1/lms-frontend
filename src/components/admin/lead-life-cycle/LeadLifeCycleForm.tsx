import React, { useMemo } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Loader2, Plus, Trash2 } from 'lucide-react';
import { useFieldArray, useForm } from 'react-hook-form';
import { z } from 'zod';
import type {
  LeadLifeCycle,
  LeadLifeCycleFormValues,
  LeadStageOption,
} from '../../../types/admin/lead-life-cycle/leadLifeCycle.types';
import TransitionPreview from './TransitionPreview';

const transitionSchema = z
  .object({
    fromStageId: z.string().trim().min(1, 'From stage is required'),
    toStageId: z.string().trim().min(1, 'To stage is required'),
    numberOfDays: z
      .number()
      .int('Days must be a whole number')
      .min(1, 'Number of days must be greater than 0'),
    expiryAction: z.enum(['AUTO_LOB', 'WARN_AND_CHOOSE']),
    warningDays: z.number().int('Warning days must be a whole number').min(0, 'Warning days must be zero or greater'),
    sortOrder: z.number().int().min(1).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.fromStageId === value.toStageId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'From Stage and To Stage must be different',
        path: ['toStageId'],
      });
    }
    if (value.warningDays >= value.numberOfDays) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Warning must be earlier than the expiry day',
        path: ['warningDays'],
      });
    }
  });

const formSchema = z
  .object({
    name: z.string().trim().min(1, 'Lead life cycle name is required').max(120, 'Name is too long'),
    isDefault: z.boolean(),
    transitions: z.array(transitionSchema).min(1, 'At least one transition is required'),
  })
  .superRefine((value, ctx) => {
    const pairSet = new Set<string>();
    const sortSet = new Set<number>();

    value.transitions.forEach((transition, index) => {
      const pair = `${transition.fromStageId}::${transition.toStageId}`;
      if (pairSet.has(pair)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Duplicate transition is not allowed',
          path: ['transitions', index, 'toStageId'],
        });
      }
      pairSet.add(pair);

      const sortOrder = transition.sortOrder ?? index + 1;
      if (sortSet.has(sortOrder)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Duplicate sort order is not allowed',
          path: ['transitions', index, 'sortOrder'],
        });
      }
      sortSet.add(sortOrder);
    });
  });

type LeadLifeCycleFormSchemaValues = z.infer<typeof formSchema>;

interface Props {
  initialData: LeadLifeCycle | null;
  stageOptions: LeadStageOption[];
  existingNames: string[];
  isSubmitting: boolean;
  onCancel: () => void;
  onSubmit: (payload: LeadLifeCycleFormValues) => Promise<void> | void;
}

const getDefaults = (initialData: LeadLifeCycle | null): LeadLifeCycleFormSchemaValues => ({
  name: initialData?.name || '',
  isDefault: initialData?.isDefault || false,
  transitions:
    initialData?.transitions?.length
      ? initialData.transitions
          .slice()
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((transition, index) => ({
            fromStageId: transition.fromStageId,
            toStageId: transition.toStageId,
            numberOfDays: transition.numberOfDays,
            expiryAction: transition.expiryAction,
            warningDays: transition.warningDays ?? 0,
            sortOrder: transition.sortOrder || index + 1,
          }))
      : [{ fromStageId: '', toStageId: '', numberOfDays: 1, expiryAction: 'AUTO_LOB', warningDays: 0, sortOrder: 1 }],
});

const LeadLifeCycleForm: React.FC<Props> = ({
  initialData,
  stageOptions,
  existingNames,
  isSubmitting,
  onCancel,
  onSubmit,
}) => {
  const defaultValues = useMemo(() => getDefaults(initialData), [initialData]);

  const {
    control,
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { errors, isValid },
  } = useForm<LeadLifeCycleFormSchemaValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: 'onChange',
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'transitions',
  });

  const watchedName = watch('name');
  const watchedTransitions = watch('transitions');
  const watchedDefault = watch('isDefault');

  const duplicateNameError = useMemo(() => {
    const normalized = watchedName?.trim().toLowerCase();
    if (!normalized) return '';

    const current = initialData?.name?.trim().toLowerCase();
    if (current && normalized === current) return '';

    const exists = existingNames.some((entry) => entry.trim().toLowerCase() === normalized);
    return exists ? 'Lead life cycle name already exists' : '';
  }, [existingNames, initialData?.name, watchedName]);

  const normalizedPreview = useMemo(
    () =>
      (watchedTransitions || []).map((transition: LeadLifeCycleFormSchemaValues['transitions'][number], index: number) => ({
        ...transition,
        sortOrder: transition.sortOrder ?? index + 1,
      })),
    [watchedTransitions],
  );

  const canSubmit = !isSubmitting && isValid && !duplicateNameError;

  const getFromStageOptions = (currentToStageId?: string) =>
    stageOptions.filter((stage) => !currentToStageId || stage.id !== currentToStageId);

  const getToStageOptions = (currentFromStageId?: string) =>
    stageOptions.filter((stage) => !currentFromStageId || stage.id !== currentFromStageId);

  return (
    <form
      onSubmit={handleSubmit(async (values) => {
        const payload: LeadLifeCycleFormValues = {
          name: values.name.trim(),
          isDefault: values.isDefault,
          transitions: values.transitions.map((transition: LeadLifeCycleFormSchemaValues['transitions'][number], index: number) => ({
            fromStageId: transition.fromStageId,
            toStageId: transition.toStageId,
            numberOfDays: Number(transition.numberOfDays),
            expiryAction: transition.expiryAction,
            warningDays: Number(transition.warningDays),
            sortOrder: transition.sortOrder || index + 1,
          })),
        };

        await onSubmit(payload);
      })}
      className="space-y-5"
    >
      <div className="rounded-surface border border-line bg-canvas p-4 sm:p-5">
        <p className="text-xs font-medium text-ink-faint">Basic Details</p>

        <div className="mt-3 space-y-4">
          <div>
            <label className="ui-label">Lead Life Cycle Name</label>
            <input
              {...register('name')}
              placeholder="Sales Pipeline"
              className={`ui-input mt-1.5 ${
                errors.name || duplicateNameError ? 'border-red-200' : 'border-line'
              }`}
            />
            {errors.name?.message ? <p className="mt-1 text-xs font-medium text-red-700">{errors.name.message}</p> : null}
            {!errors.name?.message && duplicateNameError ? (
              <p className="mt-1 text-xs font-medium text-red-700">{duplicateNameError}</p>
            ) : null}
          </div>

          <label className="inline-flex items-center gap-2 rounded-control border border-accent/40 bg-canvas px-3 py-2 text-sm font-medium text-emerald-800">
            <input
              type="checkbox"
              {...register('isDefault')}
              checked={watchedDefault}
              onChange={(event) => setValue('isDefault', event.target.checked, { shouldDirty: true, shouldValidate: true })}
              className="accent-emerald-700 h-4 w-4"
            />
            Set as default life cycle
          </label>

          <div className="rounded-surface border border-amber-100 bg-amber-50 px-4 py-3">
            <p className="text-xs font-medium text-amber-800">On Expiry</p>
            <p className="mt-1 text-sm font-medium text-amber-900">Choose what should happen for each stage</p>
            <p className="mt-1 text-xs font-medium text-amber-800">
              You can auto-move expired leads to LOB, or warn the user first and allow them to extend the deadline.
            </p>
          </div>
        </div>
      </div>

      <div className="ui-surface p-4 sm:p-5">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-medium text-ink-faint">Lead Life Cycle Details</p>
            <p className="mt-1 text-xs font-medium text-ink-faint">
              Define flow and SLA days between stages using active Master Lead Stages
            </p>
          </div>
          <motion.button
            type="button"
            onClick={() =>
              append({
                fromStageId: '',
                toStageId: '',
                numberOfDays: 1,
                expiryAction: 'AUTO_LOB',
                warningDays: 0,
                sortOrder: (watchedTransitions?.length || 0) + 1,
              })
            }
            className="ui-btn ui-btn-primary"
          >
            <Plus className="h-4 w-4" />
            Add More
          </motion.button>
        </div>

        {stageOptions.length === 0 ? (
          <div className="mb-3 rounded-control border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
            No lead stages found. Create stages first in Master Configuration to Lead Stages.
          </div>
        ) : null}

        <div className="space-y-3">
          <AnimatePresence initial={false}>
            {fields.map((field, index) => {
              const rowError = errors.transitions?.[index];
              const currentFromStageId = watchedTransitions?.[index]?.fromStageId;
              const currentToStageId = watchedTransitions?.[index]?.toStageId;
              const fromStageOptions = getFromStageOptions(currentToStageId);
              const toStageOptions = getToStageOptions(currentFromStageId);

              return (
                <motion.div
                  key={field.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  layout
                  className="grid grid-cols-1 gap-3 rounded-control border border-line bg-canvas p-3 md:grid-cols-14"
                >
                  <div className="md:col-span-4">
                    <label className="ui-label">From Stage</label>
                    <select
                      {...register(`transitions.${index}.fromStageId`)}
                      className={`ui-input mt-1.5 ${
                        rowError?.fromStageId ? 'border-red-200' : 'border-line'
                      }`}
                    >
                      <option value="">Select stage</option>
                      {fromStageOptions.map((stage) => (
                        <option key={stage.id} value={stage.id}>
                          {stage.name}
                        </option>
                      ))}
                    </select>
                    {rowError?.fromStageId?.message ? (
                      <p className="mt-1 text-xs font-medium text-red-700">{rowError.fromStageId.message}</p>
                    ) : null}
                  </div>

                  <div className="md:col-span-4">
                    <label className="ui-label">To Stage</label>
                    <select
                      {...register(`transitions.${index}.toStageId`)}
                      className={`ui-input mt-1.5 ${
                        rowError?.toStageId ? 'border-red-200' : 'border-line'
                      }`}
                    >
                      <option value="">Select stage</option>
                      {toStageOptions.map((stage) => (
                        <option key={stage.id} value={stage.id}>
                          {stage.name}
                        </option>
                      ))}
                    </select>
                    {rowError?.toStageId?.message ? (
                      <p className="mt-1 text-xs font-medium text-red-700">{rowError.toStageId.message}</p>
                    ) : null}
                  </div>

                  <div className="md:col-span-2">
                    <label className="ui-label">Days</label>
                    <input
                      type="number"
                      min={1}
                      {...register(`transitions.${index}.numberOfDays`, { valueAsNumber: true })}
                      className={`ui-input mt-1.5 ${
                        rowError?.numberOfDays ? 'border-red-200' : 'border-line'
                      }`}
                    />
                    {rowError?.numberOfDays?.message ? (
                      <p className="mt-1 text-xs font-medium text-red-700">{rowError.numberOfDays.message}</p>
                    ) : null}
                  </div>

                  <div className="md:col-span-3">
                    <label className="ui-label">On Expiry</label>
                    <select
                      {...register(`transitions.${index}.expiryAction`)}
                      className={`ui-input mt-1.5 ${
                        rowError?.expiryAction ? 'border-red-200' : 'border-line'
                      }`}
                    >
                      <option value="AUTO_LOB">Move to LOB automatically</option>
                      <option value="WARN_AND_CHOOSE">Warn and allow extension</option>
                    </select>
                    {rowError?.expiryAction?.message ? (
                      <p className="mt-1 text-xs font-medium text-red-700">{rowError.expiryAction.message}</p>
                    ) : null}
                  </div>

                  <div className="md:col-span-2">
                    <label className="ui-label">Warn Before</label>
                    <input
                      type="number"
                      min={0}
                      {...register(`transitions.${index}.warningDays`, { valueAsNumber: true })}
                      className={`ui-input mt-1.5 ${
                        rowError?.warningDays ? 'border-red-200' : 'border-line'
                      }`}
                    />
                    {rowError?.warningDays?.message ? (
                      <p className="mt-1 text-xs font-medium text-red-700">{rowError.warningDays.message}</p>
                    ) : null}
                  </div>

                  <div className="md:col-span-1">
                    <label className="ui-label">Order</label>
                    <input
                      type="number"
                      min={1}
                      {...register(`transitions.${index}.sortOrder`, { valueAsNumber: true })}
                      placeholder={`${index + 1}`}
                      className={`ui-input mt-1.5 ${
                        rowError?.sortOrder ? 'border-red-200' : 'border-line'
                      }`}
                    />
                  </div>

                  <div className="flex items-end md:col-span-1">
                    <button
                      type="button"
                      onClick={() => remove(index)}
                      disabled={fields.length === 1}
                      className="ui-icon-btn hover:bg-red-50 hover:text-red-700"
                      aria-label={`Remove transition ${index + 1}`}
                    >
                      <Trash2 className="mx-auto h-4 w-4" />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        {typeof errors.transitions?.message === 'string' ? (
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
            <AlertTriangle className="h-3.5 w-3.5" />
            {errors.transitions.message}
          </p>
        ) : null}

        <div className="mt-4">
          <TransitionPreview transitions={normalizedPreview} stageOptions={stageOptions} />
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={onCancel}
          className="ui-btn ui-btn-secondary w-full sm:flex-1"
        >
          Cancel
        </button>
        <motion.button
          type="submit"
          disabled={!canSubmit}
          className="ui-btn ui-btn-primary w-full sm:flex-1"
        >
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {initialData ? 'Update Life Cycle' : 'Create Life Cycle'}
        </motion.button>
      </div>
    </form>
  );
};

export default React.memo(LeadLifeCycleForm);
