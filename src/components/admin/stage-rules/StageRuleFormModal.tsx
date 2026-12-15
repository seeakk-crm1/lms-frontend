import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CheckCircle2,
  ChevronDown,
  FileType2,
  ListChecks,
  Loader2,
  Plus,
  Save,
  TextCursorInput,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import { z } from 'zod';
import { toast } from 'react-hot-toast';
import { CreateStageRuleInput, StageRule, StageRuleInputType } from '../../../types/stageRule.types';
import DialogFrame from '../../common/DialogFrame';

interface StageRuleFormValues {
  name: string;
  inputType: StageRuleInputType;
  sortOrder: number;
  required: boolean;
  minCharacters?: number | null;
  status: 'ACTIVE' | 'INACTIVE';
}

const stageRuleSchema = z.object({
  name: z.string().trim().min(2, 'Rule name must be at least 2 characters'),
  inputType: z.enum(['TEXT', 'TEXTAREA', 'RADIO', 'SELECT']),
  sortOrder: z.number().int().min(1, 'Sort order must be greater than 0'),
  required: z.boolean(),
  minCharacters: z
    .number()
    .int('Minimum Characters must be a whole number')
    .min(1, 'Minimum Characters must be at least 1')
    .max(10000, 'Minimum Characters cannot exceed 10000')
    .optional()
    .nullable()
    .or(z.nan())
    .transform((val): number | null => (typeof val === 'number' && !isNaN(val) ? val : null)),
  status: z.enum(['ACTIVE', 'INACTIVE']),
});

interface StageRuleFormModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  title: string;
  submitText: string;
  stageRule?: StageRule | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (data: CreateStageRuleInput) => Promise<void> | void;
}

const inputTypeOptions: Array<{ value: StageRuleInputType; label: string; icon: React.ElementType }> = [
  { value: 'TEXT', label: 'Text', icon: Type },
  { value: 'TEXTAREA', label: 'Text Area', icon: TextCursorInput },
  { value: 'RADIO', label: 'Radio', icon: ListChecks },
  { value: 'SELECT', label: 'Select', icon: FileType2 },
];

const buildPreviewOptions = (ruleName: string): string[] => {
  const normalizedName = ruleName.trim();
  if (!normalizedName) {
    return ['Option 1', 'Option 2', 'Option 3'];
  }

  return [
    `${normalizedName} - Primary`,
    `${normalizedName} - Secondary`,
    `${normalizedName} - Follow-up`,
  ];
};

const buildPreviewByType = (
  inputType: StageRuleInputType,
  ruleName: string,
  previewOptionsList: string[],
  previewValue: string,
  minCharacters: number | null | undefined,
  onPreviewValueChange: (value: string) => void,
): React.ReactNode => {
  const normalizedName = ruleName.trim();
  const label = normalizedName || 'Field Preview';
  const placeholder = normalizedName ? `Enter ${normalizedName.toLowerCase()}` : 'Enter value';
  const previewOptions = previewOptionsList.length > 0 ? previewOptionsList : buildPreviewOptions(ruleName);

  if (inputType === 'TEXT') {
    return (
      <input
        type="text"
        readOnly
        placeholder={placeholder}
        className="ui-input"
      />
    );
  }

  if (inputType === 'TEXTAREA') {
    return (
      <div className="space-y-2">
        <textarea
          readOnly
          rows={4}
          placeholder={`${label} notes...`}
          className="ui-input resize-none"
        />
        {minCharacters && minCharacters > 0 ? (
          <div className="flex items-center justify-between text-xs font-medium text-ink-faint">
            <span>0 / {minCharacters} minimum characters</span>
            <span className="font-medium text-emerald-800">Minimum {minCharacters} characters required</span>
          </div>
        ) : null}
      </div>
    );
  }

  if (inputType === 'RADIO') {
    return (
      <div className="ui-surface space-y-2 p-3">
        {previewOptions.map((option) => (
          <label key={option} className="flex cursor-pointer items-center gap-2 text-sm font-medium text-gray-700">
            <input
              type="radio"
              name="preview-radio"
              value={option}
              checked={previewValue === option}
              onChange={(event) => onPreviewValueChange(event.target.value)}
              className="accent-emerald-700"
            />
            {option}
          </label>
        ))}
      </div>
    );
  }

  return (
    <div className="relative">
      <select
        value={previewValue}
        onChange={(event) => onPreviewValueChange(event.target.value)}
        className="ui-input"
      >
        <option value="">{`Select ${label.toLowerCase()}`}</option>
        {previewOptions.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
    </div>
  );
};

const StageRuleFormModal: React.FC<StageRuleFormModalProps> = ({
  isOpen,
  mode,
  title,
  submitText,
  stageRule,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const [previewValue, setPreviewValue] = useState('');
  const [optionRows, setOptionRows] = useState<string[]>(['']);

  const {
    register,
    handleSubmit,
    control,
    watch,
    reset,
    setValue,
    formState: { errors },
  } = useForm<StageRuleFormValues>({
    resolver: zodResolver(stageRuleSchema),
    defaultValues: {
      name: '',
      inputType: 'TEXT',
      sortOrder: 1,
      required: false,
      minCharacters: null,
      status: 'ACTIVE',
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    reset({
      name: stageRule?.name || '',
      inputType: stageRule?.inputType || 'TEXT',
      sortOrder: stageRule?.sortOrder || 1,
      required: stageRule?.required || false,
      minCharacters: stageRule?.inputType === 'TEXTAREA' ? (stageRule?.minCharacters ?? null) : null,
      status: stageRule?.status || 'ACTIVE',
    });
    setOptionRows(stageRule?.options?.length ? [...stageRule.options] : ['']);
  }, [isOpen, stageRule, reset]);

  const watchedName = watch('name');
  const watchedInputType = watch('inputType');
  const watchedRequired = watch('required');
  const watchedMinCharacters = watch('minCharacters');

  useEffect(() => {
    if (watchedInputType !== 'TEXTAREA') {
      setValue('minCharacters', null);
    }
  }, [watchedInputType, setValue]);

  useEffect(() => {
    setPreviewValue('');
  }, [isOpen, watchedInputType, watchedName]);

  const previewOptionList = useMemo(
    () => optionRows.map((row) => row.trim()).filter(Boolean),
    [optionRows],
  );

  const previewContent = useMemo(
    () =>
      buildPreviewByType(
        watchedInputType,
        watchedName || '',
        previewOptionList,
        previewValue,
        watchedMinCharacters,
        setPreviewValue,
      ),
    [previewOptionList, previewValue, watchedInputType, watchedName, watchedMinCharacters],
  );

  const selectedInputTypeMeta = useMemo(
    () => inputTypeOptions.find((option) => option.value === watchedInputType) || inputTypeOptions[0],
    [watchedInputType],
  );

  const handleFormSubmit = async (data: Record<string, any>) => {
    const cleanedOptions = optionRows.map((row) => row.trim()).filter(Boolean);
    if (data.inputType === 'RADIO' || data.inputType === 'SELECT') {
      if (cleanedOptions.length < 1) {
        toast.error('Add at least one option for radio or select fields.');
        return;
      }
    }

    const minCharsValue =
      data.inputType === 'TEXTAREA' && data.minCharacters && Number(data.minCharacters) > 0
        ? Number(data.minCharacters)
        : null;

    await onSubmit({
      name: String(data.name || '').trim(),
      inputType: data.inputType as StageRuleInputType,
      sortOrder: Number(data.sortOrder || 1),
      required: Boolean(data.required),
      status: (data.status || 'ACTIVE') as 'ACTIVE' | 'INACTIVE',
      minCharacters: minCharsValue,
      options: data.inputType === 'TEXT' || data.inputType === 'TEXTAREA' ? [] : cleanedOptions,
    });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <DialogFrame
          labelledBy="stage-rule-modal-title"
          onDismiss={onClose}
          className="flex max-w-2xl flex-col overflow-hidden"
        >
          <div className="p-4 sm:p-6 border-b border-line flex items-center justify-between gap-3">
            <div>
              <h2 id="stage-rule-modal-title" className="ui-section-title">
                {title}
              </h2>
              <p className="text-xs text-ink-faint font-medium mt-1">Dynamic Form Configuration</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="ui-icon-btn"
              aria-label="Close stage rule modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit(handleFormSubmit)} className="p-4 sm:p-6 space-y-5 sm:space-y-6 overflow-y-auto custom-scrollbar">
            {isSubmitting ? (
              <div className="space-y-4" aria-hidden="true">
                <div className="h-12 w-full rounded-surface shimmer-bg" />
                <div className="h-12 w-full rounded-surface shimmer-bg" />
                <div className="h-20 w-full rounded-surface shimmer-bg" />
              </div>
            ) : (
              <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5 md:col-span-2">
                    <label className="ui-label">Rule Name</label>
                    <input
                      {...register('name')}
                      placeholder="e.g., Customer Comment"
                      className={`ui-input ${
                        errors.name ? 'border-red-300 focus:border-red-500' : 'border-line focus:border-emerald-600'
                      }`}
                      aria-invalid={Boolean(errors.name)}
                    />
                    {errors.name && <p className="text-xs text-red-700 font-medium">{errors.name.message}</p>}
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <label className="ui-label">Input Type</label>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {inputTypeOptions.map((option) => {
                        const Icon = option.icon;
                        const isSelected = watchedInputType === option.value;

                        return (
                          <label
                            key={option.value}
                            className={`cursor-pointer rounded-surface border p-3 transition-colors ${
                              isSelected
                                ? 'border-emerald-600 bg-accent-faint'
                                : 'border-line bg-white hover:border-accent/40 hover:bg-accent-faint'
                            }`}
                          >
                            <input
                              type="radio"
                              value={option.value}
                              {...register('inputType')}
                              className="sr-only"
                            />
                            <div className="flex items-start gap-3">
                              <div className={`rounded-control p-2 ${isSelected ? 'bg-white text-emerald-800' : 'bg-white text-ink-faint'}`}>
                                <Icon className="h-4 w-4" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-sm font-semibold text-ink">{option.label}</p>
                                  {isSelected ? <CheckCircle2 className="h-4 w-4 text-emerald-800" /> : null}
                                </div>
                                <p className="mt-1 text-xs font-medium text-ink-soft">
                                  {option.value === 'TEXT'
                                    ? 'Single line input'
                                    : option.value === 'TEXTAREA'
                                      ? 'Long form response'
                                      : option.value === 'RADIO'
                                        ? 'Single choice'
                                        : 'Dropdown choice'}
                                </p>
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                    {errors.inputType && <p className="text-xs text-red-700 font-medium">{errors.inputType.message}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <label className="ui-label">Sort Order</label>
                    <input
                      type="number"
                      min={1}
                      {...register('sortOrder', { valueAsNumber: true })}
                      className={`ui-input ${
                        errors.sortOrder ? 'border-red-300 focus:border-red-500' : 'border-line focus:border-emerald-600'
                      }`}
                      aria-invalid={Boolean(errors.sortOrder)}
                    />
                    {errors.sortOrder && <p className="text-xs text-red-700 font-medium">{errors.sortOrder.message}</p>}
                  </div>

                  {watchedInputType === 'TEXTAREA' ? (
                    <div className="space-y-1.5">
                      <label className="ui-label">
                        Minimum Characters
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={10000}
                        placeholder="e.g., 50"
                        {...register('minCharacters', { valueAsNumber: true })}
                        className={`ui-input ${
                          errors.minCharacters ? 'border-red-300 focus:border-red-500' : 'border-line focus:border-emerald-600'
                        }`}
                        aria-invalid={Boolean(errors.minCharacters)}
                      />
                      {errors.minCharacters ? (
                        <p className="text-xs text-red-700 font-medium">{errors.minCharacters.message}</p>
                      ) : (
                        <p className="text-xs font-medium text-ink-faint">
                          Set the minimum number of characters users must enter before this field can be submitted.
                        </p>
                      )}
                    </div>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <Controller
                    name="status"
                    control={control}
                    render={({ field }) => (
                      <div className="space-y-1.5">
                        <label className="ui-label">Status</label>
                        <div className="flex bg-white gap-1 p-1 rounded-control border border-line w-full">
                          <button
                            type="button"
                            onClick={() => field.onChange('ACTIVE')}
                            className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-control transition-colors ${
                              field.value === 'ACTIVE' ? 'bg-accent-soft text-emerald-900' : 'text-ink-soft'
                            }`}
                          >
                            Active
                          </button>
                          <button
                            type="button"
                            onClick={() => field.onChange('INACTIVE')}
                            className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-control transition-colors ${
                              field.value === 'INACTIVE' ? 'bg-amber-50 text-amber-800' : 'text-ink-soft'
                            }`}
                          >
                            Inactive
                          </button>
                        </div>
                      </div>
                    )}
                  />

                  <Controller
                    name="required"
                    control={control}
                    render={({ field }) => (
                      <div className="space-y-1.5">
                        <label className="ui-label">Required Field</label>
                        <div className="flex items-center gap-4 p-3 bg-canvas rounded-surface border border-accent/40">
                          <button
                            type="button"
                            onClick={() => field.onChange(!field.value)}
                            className={`w-14 h-7 rounded-full transition-colors relative flex items-center px-1 shrink-0 ${
                              field.value ? 'bg-brand' : 'bg-gray-300'
                            }`}
                            aria-label="Toggle required field"
                            aria-pressed={field.value}
                          >
                            <motion.div
                              animate={{ x: field.value ? 28 : 0 }}
                              transition={{ duration: 0.2 }}
                              className="w-5 h-5 bg-white rounded-full"
                            />
                          </button>
                          <p className="text-xs font-medium text-gray-700">{field.value ? 'Mandatory on transition' : 'Optional field'}</p>
                        </div>
                      </div>
                    )}
                  />
                </div>

                {watchedInputType === 'RADIO' || watchedInputType === 'SELECT' ? (
                  <div className="space-y-3 rounded-surface border border-accent/40 bg-canvas p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-emerald-800">Options</p>
                      <button
                        type="button"
                        onClick={() => setOptionRows((rows) => [...rows, ''])}
                        className="ui-btn ui-btn-secondary"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add option
                      </button>
                    </div>
                    <div className="space-y-2">
                      {optionRows.map((row, index) => (
                        <div key={index} className="flex gap-2">
                          <input
                            type="text"
                            value={row}
                            onChange={(event) =>
                              setOptionRows((rows) =>
                                rows.map((item, rowIndex) => (rowIndex === index ? event.target.value : item)),
                              )
                            }
                            placeholder={`Option ${index + 1}`}
                            className="ui-input flex-1"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setOptionRows((rows) => (rows.length <= 1 ? [''] : rows.filter((_, rowIndex) => rowIndex !== index)))
                            }
                            className="ui-icon-btn hover:bg-red-50 hover:text-red-700 shrink-0"
                            aria-label="Remove option"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                    <p className="text-xs font-medium text-ink-soft">
                      These values appear in the transition popup and are validated on submit.
                    </p>
                  </div>
                ) : null}

                <div className="space-y-3">
                  <p className="text-xs font-medium text-ink-faint">Input Preview</p>
                  <div className="overflow-hidden rounded-surface border border-line bg-canvas">
                    <div className="flex items-center justify-between gap-3 border-b border-line bg-white/80 px-4 py-3">
                      <div>
                        <p className="text-xs font-semibold text-ink">{watchedName?.trim() || 'Field Preview'}</p>
                        <p className="mt-1 text-xs font-medium text-ink-faint">
                          {selectedInputTypeMeta.label} input
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`ui-chip border-transparent ${
                            watchedRequired ? 'bg-red-50 text-red-700' : 'bg-gray-100 text-ink-soft'
                          }`}
                        >
                          {watchedRequired ? 'Required' : 'Optional'}
                        </span>
                        {watchedInputType === 'TEXTAREA' && watchedMinCharacters && Number(watchedMinCharacters) > 0 ? (
                          <span className="ui-chip border-transparent bg-accent-soft text-emerald-800">
                            Minimum {watchedMinCharacters} characters
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="p-4">
                      {previewContent}
                      <p className="mt-3 text-xs font-medium text-ink-faint">
                        This preview shows how the field will appear during stage transition data entry.
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-ink-faint font-medium">
                    Keep labels short, specific, and action-oriented for better data quality
                  </p>
                </div>
              </>
            )}

            <div className="pt-2 flex flex-col-reverse sm:flex-row items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="ui-btn ui-btn-secondary w-full sm:flex-1"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="ui-btn ui-btn-primary w-full sm:flex-1"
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

export default React.memo(StageRuleFormModal);
