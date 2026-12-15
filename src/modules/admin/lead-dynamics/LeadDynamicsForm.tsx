import React, { useCallback, useMemo } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import { AlertTriangle, FileImage, Loader2, Save, ShieldCheck, Upload } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import OptionBuilder from './OptionBuilder';
import type { LeadDynamicField, LeadDynamicsFormValues, LeadDynamicsInputType } from './types';

const optionTypeSet = new Set<LeadDynamicsInputType>(['SELECT', 'RADIO', 'CHECKBOX']);
const previewWithCustomLayout = new Set<LeadDynamicsInputType>([
  'TEXTAREA',
  'SELECT',
  'RADIO',
  'CHECKBOX',
  'FILE',
]);

const optionSchema = z.object({
  value: z.string().trim().min(1, 'Option value is required'),
  sortOrder: z.number().int().min(1, 'Sort order must be at least 1'),
});

const schema = z
  .object({
    name: z.string().trim().min(3, 'Name must be at least 3 characters').max(100, 'Name must be at most 100 characters'),
    inputType: z.enum([
      'TEXT',
      'TEXTAREA',
      'NUMBER',
      'DATE',
      'SELECT',
      'RADIO',
      'CHECKBOX',
      'FILE',
      'DATETIME',
    ]),
    sortOrder: z.number().int().min(1, 'Sort order must be at least 1'),
    isRequired: z.boolean(),
    isActive: z.boolean(),
    options: z.array(optionSchema),
  })
  .superRefine((value, ctx) => {
    const requiresOptions = optionTypeSet.has(value.inputType);
    if (requiresOptions && value.options.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['options'],
        message: `Options are required for ${value.inputType}.`,
      });
    }
    if (!requiresOptions && value.options.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['options'],
        message: `Options are not allowed for ${value.inputType}.`,
      });
    }

    const seen = new Set<string>();
    value.options.forEach((option, index) => {
      const key = option.value.trim().toLowerCase();
      if (!key) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['options', index, 'value'],
          message: 'Option value is required',
        });
        return;
      }
      if (seen.has(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['options', index, 'value'],
          message: 'Duplicate option values are not allowed',
        });
      } else {
        seen.add(key);
      }
    });
  });

interface Props {
  initialData?: LeadDynamicField | null;
  existingNames: string[];
  suggestedSortOrder: number;
  isSubmitting: boolean;
  onCancel: () => void;
  onSubmit: (payload: LeadDynamicsFormValues) => Promise<void> | void;
}

const getDefaultValues = (
  initialData: LeadDynamicField | null | undefined,
  suggestedSortOrder: number,
): LeadDynamicsFormValues => ({
  name: initialData?.name || '',
  inputType: initialData?.inputType || 'TEXT',
  sortOrder: initialData?.sortOrder || suggestedSortOrder,
  isRequired: initialData?.isRequired ?? false,
  isActive: initialData?.isActive ?? true,
  options:
    initialData?.options?.length
      ? initialData.options.map((option) => ({
          value: option.value,
          sortOrder: option.sortOrder,
        }))
      : [],
});

const LeadDynamicsForm: React.FC<Props> = ({
  initialData,
  existingNames,
  suggestedSortOrder,
  isSubmitting,
  onCancel,
  onSubmit,
}) => {
  const defaultValues = useMemo(
    () => getDefaultValues(initialData, suggestedSortOrder),
    [initialData, suggestedSortOrder],
  );

  const normalizedNames = useMemo(
    () => existingNames.map((item) => item.trim().toLowerCase()),
    [existingNames],
  );

  const {
    watch,
    setValue,
    register,
    handleSubmit,
    formState: { errors, isValid },
  } = useForm<LeadDynamicsFormValues>({
    resolver: zodResolver(schema),
    mode: 'onChange',
    defaultValues,
  });

  const values = watch();
  const options = values.options || [];
  const needsOptions = optionTypeSet.has(values.inputType);

  const duplicateNameError = useMemo(() => {
    const normalized = values.name?.trim().toLowerCase();
    if (!normalized) return '';
    const initialName = initialData?.name?.trim().toLowerCase();
    if (initialName && initialName === normalized) return '';
    return normalizedNames.includes(normalized) ? 'Field name already exists' : '';
  }, [initialData?.name, normalizedNames, values.name]);

  const optionRowErrors = useMemo(() => {
    const rowErrors: Record<number, string> = {};
    const seen = new Set<string>();

    options.forEach((option, index) => {
      const value = option.value?.trim();
      if (!value) {
        rowErrors[index] = 'Option value is required';
        return;
      }
      const key = value.toLowerCase();
      if (seen.has(key)) rowErrors[index] = 'Duplicate option value';
      seen.add(key);
    });

    return rowErrors;
  }, [options]);

  const onAddOption = useCallback(() => {
    const nextSortOrder =
      options.length === 0 ? 1 : Math.max(...options.map((item) => item.sortOrder || 1)) + 1;
    setValue(
      'options',
      [...options, { value: '', sortOrder: nextSortOrder }],
      { shouldDirty: true, shouldValidate: true },
    );
  }, [options, setValue]);

  const onRemoveOption = useCallback(
    (index: number) => {
      const next = options.filter((_, idx) => idx !== index).map((option, idx) => ({
        ...option,
        sortOrder: idx + 1,
      }));
      setValue('options', next, { shouldDirty: true, shouldValidate: true });
    },
    [options, setValue],
  );

  const onChangeOption = useCallback(
    (index: number, patch: { value?: string; sortOrder?: number }) => {
      const next = options.map((option, idx) =>
        idx === index ? { ...option, ...patch } : option,
      );
      setValue('options', next, { shouldDirty: true, shouldValidate: true });
    },
    [options, setValue],
  );

  const onInputTypeChange = useCallback(
    (inputType: LeadDynamicsInputType) => {
      setValue('inputType', inputType, { shouldDirty: true, shouldValidate: true });
      if (!optionTypeSet.has(inputType)) {
        setValue('options', [], { shouldDirty: true, shouldValidate: true });
      } else if (options.length === 0) {
        setValue('options', [{ value: '', sortOrder: 1 }], {
          shouldDirty: true,
          shouldValidate: true,
        });
      }
    },
    [options.length, setValue],
  );

  const isSubmitDisabled =
    isSubmitting ||
    !isValid ||
    Boolean(duplicateNameError) ||
    Object.keys(optionRowErrors).length > 0;

  return (
    <form
      onSubmit={handleSubmit(async (formValues) => {
        const payload: LeadDynamicsFormValues = {
          name: formValues.name.trim(),
          inputType: formValues.inputType,
          sortOrder: Number(formValues.sortOrder),
          isRequired: formValues.isRequired,
          isActive: formValues.isActive,
          options: formValues.options
            .map((item, index) => ({
              value: item.value.trim(),
              sortOrder: index + 1,
            }))
            .filter((item) => item.value.length > 0),
        };

        await onSubmit(payload);
      })}
      className="space-y-5"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <label className="ui-label">Field Name</label>
          <input
            {...register('name')}
            placeholder="Call Category"
            className={`ui-input mt-1 ${
              errors.name || duplicateNameError ? 'border-red-200' : 'border-line'
            }`}
          />
          {errors.name ? <p className="text-xs text-red-700 font-medium mt-1">{errors.name.message}</p> : null}
          {!errors.name && duplicateNameError ? (
            <p className="text-xs text-red-700 font-medium mt-1">{duplicateNameError}</p>
          ) : null}
        </div>

        <div>
          <label className="ui-label">Input Type</label>
          <select
            value={values.inputType}
            onChange={(event) => onInputTypeChange(event.target.value as LeadDynamicsInputType)}
            className="ui-input mt-1"
          >
            <option value="TEXT">Text</option>
            <option value="TEXTAREA">Text area</option>
            <option value="NUMBER">Number</option>
            <option value="SELECT">Select</option>
            <option value="RADIO">Radio</option>
            <option value="CHECKBOX">Checkbox</option>
            <option value="DATE">Date</option>
            <option value="FILE">File</option>
            <option value="DATETIME">Date and time</option>
          </select>
          <div className="mt-2 min-h-[34px]">
            {values.inputType === 'FILE' ? (
              <div className="rounded-control border border-accent/40 bg-canvas px-3 py-2">
                <p className="text-xs font-medium text-emerald-800">
                  File Upload Field
                </p>
                <p className="mt-1 text-xs font-medium leading-5 text-emerald-800">
                  Leads will upload a document or image here. The app should save only the final
                  secure file URL from S3 or Cloudinary, not a local file path.
                </p>
              </div>
            ) : (
              <p className="text-xs font-medium text-ink-faint">
                Pick the best input format for how your team will capture this lead detail.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div>
          <label className="ui-label">Sort Order</label>
          <input
            type="number"
            min={1}
            {...register('sortOrder', { valueAsNumber: true })}
            className={`ui-input mt-1 ${
              errors.sortOrder ? 'border-red-200' : 'border-line'
            }`}
          />
          <p className="text-xs font-medium text-ink-faint mt-1">
            Suggested: {suggestedSortOrder}
          </p>
          {errors.sortOrder ? (
            <p className="text-xs text-red-700 font-medium mt-1">{errors.sortOrder.message}</p>
          ) : null}
        </div>

        <div>
          <label className="ui-label">Required</label>
          <div className="mt-1 p-1 rounded-control border border-line bg-white flex gap-1">
            <button
              type="button"
              onClick={() => setValue('isRequired', true, { shouldDirty: true, shouldValidate: true })}
              className={`flex-1 py-2 rounded-control text-xs font-medium transition-colors ${
                values.isRequired ? 'bg-accent-soft text-emerald-900' : 'text-ink-soft'
              }`}
            >
              Mandatory
            </button>
            <button
              type="button"
              onClick={() => setValue('isRequired', false, { shouldDirty: true, shouldValidate: true })}
              className={`flex-1 py-2 rounded-control text-xs font-medium transition-colors ${
                !values.isRequired ? 'bg-accent-soft text-emerald-900' : 'text-ink-soft'
              }`}
            >
              Optional
            </button>
          </div>
        </div>

        <div>
          <label className="ui-label">Status</label>
          <div className="mt-1 p-1 rounded-control border border-line bg-white flex gap-1">
            <button
              type="button"
              onClick={() => setValue('isActive', true, { shouldDirty: true, shouldValidate: true })}
              className={`flex-1 py-2 rounded-control text-xs font-medium transition-colors ${
                values.isActive ? 'bg-accent-soft text-emerald-900' : 'text-ink-soft'
              }`}
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => setValue('isActive', false, { shouldDirty: true, shouldValidate: true })}
              className={`flex-1 py-2 rounded-control text-xs font-medium transition-colors ${
                !values.isActive ? 'bg-amber-50 text-amber-800' : 'text-ink-soft'
              }`}
            >
              Inactive
            </button>
          </div>
        </div>
      </div>

      {needsOptions ? (
        <OptionBuilder
          options={options}
          rowErrors={optionRowErrors}
          canDelete={options.length > 1}
          onAddOption={onAddOption}
          onRemoveOption={onRemoveOption}
          onChangeOption={onChangeOption}
        />
      ) : null}

      {errors.options?.message ? (
        <p className="text-xs text-red-700 font-medium inline-flex items-center gap-1.5" title={errors.options.message}>
          <AlertTriangle className="w-3.5 h-3.5" />
          {errors.options.message}
        </p>
      ) : null}

      <div className="rounded-surface border border-accent/40 bg-canvas p-4 space-y-2">
        <p className="text-xs font-medium text-emerald-800">Live Preview</p>
        <label className="ui-label">
          {values.name || 'Field Preview'}
          {values.isRequired ? <span className="text-red-700 ml-1">*</span> : null}
        </label>
        {values.inputType === 'TEXTAREA' ? (
          <textarea
            disabled
            placeholder="Preview textarea"
            className="ui-input h-20 resize-none"
          />
        ) : null}
        {values.inputType === 'SELECT' ? (
          <select disabled className="ui-input">
            <option>Select option</option>
            {options.map((option) => (
              <option key={`preview-select-${option.sortOrder}`} value={option.value}>
                {option.value || `Option ${option.sortOrder}`}
              </option>
            ))}
          </select>
        ) : null}
        {values.inputType === 'RADIO' ? (
          <div className="space-y-2 rounded-control border border-line bg-white/80 px-3 py-2">
            {options.length === 0 ? <p className="text-xs text-ink-faint">No options yet</p> : null}
            {options.map((option) => (
              <label
                key={`preview-radio-${option.sortOrder}`}
                className="flex items-center gap-2 text-sm text-gray-700"
              >
                <input type="radio" disabled className="accent-emerald-700" />
                {option.value || `Option ${option.sortOrder}`}
              </label>
            ))}
          </div>
        ) : null}
        {values.inputType === 'CHECKBOX' ? (
          <div className="space-y-2 rounded-control border border-line bg-white/80 px-3 py-2">
            {options.length === 0 ? <p className="text-xs text-ink-faint">No options yet</p> : null}
            {options.map((option) => (
              <label
                key={`preview-check-${option.sortOrder}`}
                className="flex items-center gap-2 text-sm text-gray-700"
              >
                <input type="checkbox" disabled className="accent-emerald-700" />
                {option.value || `Option ${option.sortOrder}`}
              </label>
            ))}
          </div>
        ) : null}
        {values.inputType === 'FILE' ? (
          <div className="rounded-surface border border-dashed border-accent/40 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-surface bg-accent-soft text-emerald-800">
                  <Upload className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">Upload supporting file</p>
                  <p className="mt-1 text-xs font-medium leading-5 text-ink-faint">
                    Drag and drop a file here, or browse from your device. Uploaded files should
                    resolve to a secure HTTPS URL before saving.
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-white/90 px-3 py-1.5 text-xs font-medium text-emerald-800">
                <ShieldCheck className="h-3.5 w-3.5" />
                URL Validated
              </div>
            </div>

            <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_220px]">
              <div className="flex min-h-[116px] items-center justify-center rounded-surface border border-dashed border-accent/40 bg-white/90 px-4 py-6 text-center">
                <div className="space-y-2">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-surface bg-accent-soft text-emerald-800">
                    <FileImage className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-medium text-gray-700">Drop file to upload</p>
                  <p className="text-xs font-medium text-ink-faint">
                    PNG, JPG, PDF, DOCX or any supported CRM attachment
                  </p>
                </div>
              </div>

              <div className="rounded-surface border border-line bg-white/90 p-3">
                <p className="text-xs font-medium text-ink-faint">
                  Stored Value
                </p>
                <code className="mt-2 block rounded-control bg-ink px-3 py-2 text-xs font-medium text-emerald-800 break-all">
                  https://files.seeakk.com/leads/proof-of-visit.pdf
                </code>
                <p className="mt-2 text-xs font-medium leading-5 text-ink-faint">
                  Backend accepts only uploaded file URLs, which keeps lead submissions auditable
                  and safe across devices.
                </p>
              </div>
            </div>
          </div>
        ) : null}
        {!previewWithCustomLayout.has(values.inputType) ? (
          <input
            disabled
            type={
              values.inputType === 'NUMBER'
                ? 'number'
                : values.inputType === 'DATE'
                  ? 'date'
                  : values.inputType === 'DATETIME'
                    ? 'datetime-local'
                    : 'text'
            }
            placeholder={`Preview ${values.inputType.toLowerCase()} input`}
            className="ui-input"
          />
        ) : null}
      </div>

      <div className="flex flex-col sm:flex-row gap-3 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="ui-btn ui-btn-secondary w-full sm:flex-1"
        >
          Cancel
        </button>
        <motion.button
          type="submit"
          disabled={isSubmitDisabled}
          className="ui-btn ui-btn-primary w-full sm:flex-1"
        >
          {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {initialData ? 'Update Field' : 'Create Field'}
        </motion.button>
      </div>
    </form>
  );
};

export default React.memo(LeadDynamicsForm);
