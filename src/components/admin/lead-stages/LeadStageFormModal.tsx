import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Check, ChevronDown, Loader2, Save, Search, X } from 'lucide-react';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { CreateLeadStageInput, LeadStage, LeadStageRuleAssignment } from '../../../types/leadStage.types';
import { DEFAULT_STAGE_COLOR, normalizeStageHexColor } from '../../../utils/leadStageColor';
import { useQuery } from '@tanstack/react-query';
import { getStageRules } from '../../../services/stageRule.api';
import type { StageRule } from '../../../types/stageRule.types';
import DialogFrame from '../../common/DialogFrame';
import { sentenceCase } from '../../../utils/sentenceCase';
import { stageTone } from '../../../utils/stageTone';

const normalizeShortForm = (value: string) =>
  value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);

const leadStageSchema = z
  .object({
  name: z.string().trim().min(2, 'Lead stage name must be at least 2 characters'),
  stageShortForm: z.string().optional().default(''),
  showInCalendar: z.boolean().default(true),
  color: z.string().regex(/^#([0-9A-Fa-f]{6})$/, 'Pick a valid color'),
  isApprovalRequired: z.boolean(),
  isLOB: z.boolean(),
  isClosed: z.boolean(),
  stageOrder: z.number().int().min(1, 'Stage order must be greater than 0'),
  status: z.enum(['ACTIVE', 'INACTIVE']),
  ruleAssignments: z.array(
    z.object({
      ruleId: z.string().trim().min(1, 'Rule is required'),
      required: z.boolean(),
    }),
  ),
  substages: z.array(
    z.object({
      id: z.string().optional(),
      name: z.string().trim().min(1, 'Substage name is required'),
    }),
  ).optional().default([]),
})
  .transform((value) => ({
    ...value,
    stageShortForm: normalizeShortForm(value.stageShortForm || ''),
  }))
  .refine((value) => !value.showInCalendar || value.stageShortForm.length > 0, {
    message: 'Stage short form is required when Show In Calendar is enabled.',
    path: ['stageShortForm'],
  })
  .refine((value) => !value.stageShortForm || /^[A-Z0-9]{1,10}$/.test(value.stageShortForm), {
    message: 'Use letters and numbers only (max 10 characters).',
    path: ['stageShortForm'],
  });

type LeadStageFormValues = z.input<typeof leadStageSchema>;

interface LeadStageFormModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  title: string;
  submitText: string;
  leadStage?: LeadStage | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (data: CreateLeadStageInput) => Promise<void> | void;
}

const ToggleField: React.FC<{
  label: string;
  description: string;
  value: boolean;
  onChange: (value: boolean) => void;
  ariaLabel: string;
  disabled?: boolean;
}> = React.memo(({ label, description, value, onChange, ariaLabel, disabled = false }) => (
  <div className="flex items-center gap-4 p-4 bg-canvas rounded-surface border border-accent/40">
    <button
      type="button"
      onClick={() => {
        if (disabled) return;
        onChange(!value);
      }}
      aria-label={ariaLabel}
      aria-pressed={value}
      disabled={disabled}
      className={`w-14 h-7 rounded-full transition-colors relative flex items-center px-1 shrink-0 ${
        disabled
          ? 'cursor-not-allowed opacity-60'
          : value
            ? 'bg-brand'
            : 'bg-gray-300'
      }`}
    >
      <motion.div animate={{ x: value ? 28 : 0 }} transition={{ duration: 0.2 }} className="w-5 h-5 bg-white rounded-full" />
    </button>
    <div>
      <p className="text-sm font-semibold text-ink">{label}</p>
      <p className="text-xs text-ink-faint font-medium mt-1">{description}</p>
    </div>
  </div>
));

const LeadStageFormModal: React.FC<LeadStageFormModalProps> = ({
  isOpen,
  mode,
  title,
  submitText,
  leadStage,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const navigate = useNavigate();
  const [isRulesDropdownOpen, setIsRulesDropdownOpen] = useState(false);
  const [ruleSearchTerm, setRuleSearchTerm] = useState('');
  const [substageInput, setSubstageInput] = useState('');
  const isSubmittingRef = React.useRef(false);

  const activeStageRulesQuery = useQuery({
    queryKey: ['stage-rules', 'active-for-lead-stage-modal'],
    queryFn: async () => {
      const response = await getStageRules({ search: '', page: 1, limit: 100, status: 'ACTIVE' });
      return response.data || [];
    },
    staleTime: 60_000,
    gcTime: 300_000,
    refetchOnWindowFocus: false,
  });
  const {
    register,
    control,
    reset,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<LeadStageFormValues>({
    resolver: zodResolver(leadStageSchema),
    defaultValues: {
      name: '',
      stageShortForm: '',
      showInCalendar: true,
      color: DEFAULT_STAGE_COLOR,
      isApprovalRequired: false,
      isLOB: false,
      isClosed: false,
      stageOrder: 1,
      status: 'ACTIVE',
      ruleAssignments: [],
      substages: [],
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    setSubstageInput('');
    reset({
      name: leadStage?.name || '',
      stageShortForm: leadStage?.stageShortForm ?? '',
      showInCalendar: leadStage?.showInCalendar !== false,
      color: leadStage?.color || DEFAULT_STAGE_COLOR,
      isApprovalRequired: leadStage?.isApprovalRequired || false,
      isLOB: leadStage?.isLOB || false,
      isClosed: leadStage?.isClosed || false,
      stageOrder: leadStage?.stageOrder || 1,
      status: leadStage?.status || 'ACTIVE',
      ruleAssignments:
        leadStage?.rules?.map((rule) => ({
          ruleId: rule.id,
          required: rule.required,
        })) || [],
      substages: leadStage?.substages?.map((sub) => ({ id: sub.id, name: sub.name })) || [],
    });
  }, [isOpen, leadStage, reset]);

  const selectedRuleAssignments = watch('ruleAssignments');
  const isClosedStage = watch('isClosed');
  const isLOBStage = watch('isLOB');
  const showInCalendar = watch('showInCalendar');
  const currentSubstages = watch('substages') || [];
  const activeStageRules = activeStageRulesQuery.data || [];

  const handleAddSubstage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = substageInput.trim();
    if (!trimmed) return;

    const isDuplicate = currentSubstages.some(
      (sub) => sub.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (isDuplicate) return;

    setValue('substages', [...currentSubstages, { name: trimmed }], { shouldDirty: true });
    setSubstageInput('');
  };

  const handleRemoveSubstage = (index: number) => {
    const updated = currentSubstages.filter((_, i) => i !== index);
    setValue('substages', updated, { shouldDirty: true });
  };

  useEffect(() => {
    if (!isOpen) {
      setIsRulesDropdownOpen(false);
      setRuleSearchTerm('');
    }
  }, [isOpen]);

  const selectedRules = useMemo(
    () =>
      selectedRuleAssignments
        .map((assignment) => {
          const rule = activeStageRules.find((entry: StageRule) => entry.id === assignment.ruleId);
          if (!rule) return null;

          return {
            ...rule,
            assignmentRequired: assignment.required,
          };
        })
        .filter(Boolean) as Array<StageRule & { assignmentRequired: boolean }>,
    [activeStageRules, selectedRuleAssignments],
  );

  const filteredStageRules = useMemo(() => {
    const normalizedSearch = ruleSearchTerm.trim().toLowerCase();
    if (!normalizedSearch) return activeStageRules;

    return activeStageRules.filter((rule: StageRule) => {
      const searchable = [rule.name, rule.inputType, String(rule.sortOrder), rule.required ? 'required' : 'optional']
        .join(' ')
        .toLowerCase();
      return searchable.includes(normalizedSearch);
    });
  }, [activeStageRules, ruleSearchTerm]);

  const updateSelectedRuleAssignments = useCallback(
    (nextAssignments: LeadStageRuleAssignment[]) => {
      const dedupedAssignments = Array.from(
        new Map(nextAssignments.map((assignment) => [assignment.ruleId, assignment])).values(),
      );

      setValue('ruleAssignments', dedupedAssignments, {
        shouldDirty: true,
        shouldValidate: true,
      });
    },
    [setValue],
  );

  const toggleRuleSelection = useCallback(
    (ruleId: string) => {
      const nextAssignments = selectedRuleAssignments.some((entry) => entry.ruleId === ruleId)
        ? selectedRuleAssignments.filter((entry) => entry.ruleId !== ruleId)
        : [...selectedRuleAssignments, { ruleId, required: false }];
      updateSelectedRuleAssignments(nextAssignments);
    },
    [selectedRuleAssignments, updateSelectedRuleAssignments],
  );

  const updateRuleRequirement = useCallback(
    (ruleId: string, required: boolean) => {
      updateSelectedRuleAssignments(
        selectedRuleAssignments.map((entry) => (entry.ruleId === ruleId ? { ...entry, required } : entry)),
      );
    },
    [selectedRuleAssignments, updateSelectedRuleAssignments],
  );

  const formSubmit = async (data: LeadStageFormValues) => {
    if (isSubmitting || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    try {
      const payload: any = {
        ...data,
        name: data.name.trim(),
        stageShortForm: data.stageShortForm || null,
        showInCalendar: Boolean(data.showInCalendar),
        ruleAssignments: Array.from(new Map(data.ruleAssignments.map((rule) => [rule.ruleId, rule])).values()),
      };

      if (!payload.isApprovalRequired) {
        delete payload.approvalRuleId;
        delete payload.approvalRules;
        delete payload.approverRuleId;
        delete payload.approvalConfiguration;
      }

      await onSubmit(payload);
    } finally {
      isSubmittingRef.current = false;
    }
  };

  const modalSkeleton = useMemo(
    () => (
      <div className="space-y-4" aria-hidden="true">
        <div className="h-12 w-full rounded-surface shimmer-bg" />
        <div className="h-12 w-full rounded-surface shimmer-bg" />
        <div className="h-24 w-full rounded-surface shimmer-bg" />
      </div>
    ),
    [],
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <DialogFrame
          labelledBy="lead-stage-modal-title"
          onDismiss={onClose}
          className="flex max-w-3xl flex-col overflow-hidden"
        >
          <div className="p-4 sm:p-6 border-b border-line flex items-center justify-between gap-3">
            <div>
              <h2 id="lead-stage-modal-title" className="ui-section-title">
                {title}
              </h2>
              <p className="text-xs text-ink-faint font-medium mt-1">Pipeline Configuration</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="ui-icon-btn"
              aria-label="Close lead stage modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit(formSubmit)} className="p-4 sm:p-6 space-y-5 sm:space-y-6 overflow-y-auto custom-scrollbar">
            {isSubmitting ? (
              modalSkeleton
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5 md:col-span-2">
                    <label className="ui-label">Lead Stage Name</label>
                    <input
                      {...register('name')}
                      placeholder="e.g., Proposal Sent"
                      className={`ui-input ${
                        errors.name ? 'border-red-300 focus:border-red-500' : 'border-line focus:border-emerald-600'
                      }`}
                    />
                    {errors.name && <p className="text-xs text-red-700 font-medium">{errors.name.message}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <label className="ui-label">Stage Short Form</label>
                    <input
                      {...register('stageShortForm', {
                        onChange: (event) => {
                          event.target.value = normalizeShortForm(event.target.value);
                        },
                      })}
                      maxLength={10}
                      placeholder="e.g., QLF"
                      className={`ui-input uppercase ${
                        errors.stageShortForm ? 'border-red-300 focus:border-red-500' : 'border-line focus:border-emerald-600'
                      }`}
                    />
                    <p className="text-xs font-medium text-ink-faint">
                      Up to 10 characters, letters and numbers only. Used in calendar chips (e.g. QLF Follow-Up 4).
                    </p>
                    {errors.stageShortForm && (
                      <p className="text-xs text-red-700 font-medium">{errors.stageShortForm.message}</p>
                    )}
                  </div>

                  <div className="space-y-1.5 md:col-span-2">
                    <Controller
                      name="showInCalendar"
                      control={control}
                      render={({ field }) => (
                        <ToggleField
                          label="Show In Calendar"
                          description="Display this stage short form on follow-up and lead calendar views"
                          value={Boolean(field.value)}
                          onChange={field.onChange}
                          ariaLabel="Toggle show in calendar"
                        />
                      )}
                    />
                    {showInCalendar ? null : (
                      <p className="text-xs font-medium text-amber-800">
                        Hidden stages remain active in the pipeline but are excluded from calendar summaries.
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="ui-label">Stage Color Picker</label>
                    <Controller
                      name="color"
                      control={control}
                      render={({ field }) => (
                        <div className="flex items-center gap-3 flex-wrap px-3 py-2.5 bg-canvas border border-line rounded-surface">
                          <input
                            type="color"
                            value={field.value}
                            onChange={(event) => field.onChange(event.target.value)}
                            className="h-8 w-8 rounded-control border border-line bg-transparent"
                            aria-label="Stage color picker"
                          />
                          <input
                            value={field.value}
                            onChange={(event) => field.onChange(normalizeStageHexColor(event.target.value))}
                            onBlur={() => field.onChange(normalizeStageHexColor(field.value))}
                            className="flex-1 min-w-[120px] bg-transparent outline-none text-sm font-medium text-gray-700 uppercase"
                            aria-label="Stage color hex code"
                          />
                          <span
                            className="h-4 w-4 rounded-full"
                            style={{ backgroundColor: stageTone(field.value || DEFAULT_STAGE_COLOR) }}
                          />
                        </div>
                      )}
                    />
                    {errors.color && <p className="text-xs text-red-700 font-medium">{errors.color.message}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <label className="ui-label">Stage Order</label>
                    <input
                      type="number"
                      min={1}
                      {...register('stageOrder', { valueAsNumber: true })}
                      className={`ui-input ${
                        errors.stageOrder ? 'border-red-300 focus:border-red-500' : 'border-line focus:border-emerald-600'
                      }`}
                    />
                    {errors.stageOrder && <p className="text-xs text-red-700 font-medium">{errors.stageOrder.message}</p>}
                  </div>

                  <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-3">
                    <Controller
                      name="isApprovalRequired"
                      control={control}
                      render={({ field }) => (
                        <ToggleField
                          label="Approval Required"
                          description="Require review before lead enters this stage"
                          value={field.value}
                          onChange={field.onChange}
                          ariaLabel="Toggle approval required"
                          disabled={false}
                        />
                      )}
                    />
                    <Controller
                      name="isLOB"
                      control={control}
                      render={({ field }) => (
                        <ToggleField
                          label="Is LOB"
                          description="Mark as loss-of-business (Lost)"
                          value={field.value}
                          onChange={(val) => {
                            field.onChange(val);
                            if (val) setValue('isClosed', false, { shouldDirty: true });
                          }}
                          ariaLabel="Toggle LOB stage"
                        />
                      )}
                    />
                    <Controller
                      name="isClosed"
                      control={control}
                      render={({ field }) => (
                        <ToggleField
                          label="Closed Status"
                          description="Mark as successful outcome (Won)"
                          value={field.value}
                          onChange={(val) => {
                            field.onChange(val);
                            if (val) setValue('isLOB', false, { shouldDirty: true });
                          }}
                          ariaLabel="Toggle closed status"
                        />
                      )}
                    />
                  </div>
                </div>

                  {/* Substages Section */}
                  <div className="space-y-3 rounded-surface border border-line bg-canvas p-4">
                    <div>
                      <h3 className="text-sm font-semibold text-ink">Substages</h3>
                      <p className="text-xs font-medium text-ink-faint mt-0.5">
                        Add optional substages under this lead stage. These substages will appear in call outcomes and lead workflow selections.
                      </p>
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={substageInput}
                        onChange={(e) => setSubstageInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddSubstage();
                          }
                        }}
                        placeholder="Enter substage name"
                        className="ui-input flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddSubstage()}
                        disabled={!substageInput.trim()}
                        className="ui-btn ui-btn-primary shrink-0"
                      >
                        + Add
                      </button>
                    </div>

                    {currentSubstages.length > 0 ? (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {currentSubstages.map((sub, idx) => (
                          <span
                            key={sub.id || idx}
                            className="ui-chip"
                          >
                            <span>{sub.name}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveSubstage(idx)}
                              title="Remove Substage"
                              aria-label="Remove Substage"
                              className="p-0.5 text-ink-faint hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs font-medium text-ink-faint italic">
                        No substages added yet. Type a name above and click + Add.
                      </p>
                    )}
                  </div>

                  <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-ink">Stage Rules</h3>
                        <p className="text-xs text-ink-faint font-medium">Connect existing rules to this stage</p>
                      </div>
                      <button
                        type="button"
                      onClick={() => navigate('/admin/stage-rules')}
                      className="ui-btn ui-btn-secondary w-full sm:w-auto"
                    >
                        Add Stage Rules
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                  {activeStageRulesQuery.isLoading ? (
                    <div className="space-y-2" aria-hidden="true">
                      <div className="h-12 w-full rounded-surface shimmer-bg" />
                      <div className="h-12 w-full rounded-surface shimmer-bg" />
                    </div>
                  ) : activeStageRulesQuery.data && activeStageRulesQuery.data.length > 0 ? (
                    <div className="space-y-3">
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setIsRulesDropdownOpen((current) => !current)}
                          className={`flex w-full items-center justify-between rounded-surface border px-4 py-3 text-left transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500/30 ${
                            isRulesDropdownOpen
                              ? 'border-emerald-600 bg-white'
                              : 'border-line bg-white hover:border-accent/40 hover:bg-accent-faint'
                          }`}
                          aria-expanded={isRulesDropdownOpen}
                          aria-haspopup="listbox"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-ink">
                              {selectedRules.length > 0
                                ? `${selectedRules.length} stage rule${selectedRules.length > 1 ? 's' : ''} selected`
                                : 'Select stage rules'}
                            </p>
                            <p className="mt-1 text-xs font-medium text-ink-faint">
                              Search and attach existing rules to this stage
                            </p>
                          </div>
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-ink-faint transition-transform ${isRulesDropdownOpen ? 'rotate-180' : ''}`}
                          />
                        </button>

                        <AnimatePresence>
                          {isRulesDropdownOpen ? (
                            <motion.div
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: 4 }}
                              transition={{ duration: 0.18 }}
                              className="absolute z-20 mt-2 w-full overflow-hidden rounded-surface border border-accent/40 bg-white"
                            >
                              <div className="border-b border-line p-3">
                                <div className="flex items-center gap-2 rounded-control border border-line bg-canvas px-3 py-2">
                                  <Search className="h-4 w-4 text-ink-faint" />
                                  <input
                                    value={ruleSearchTerm}
                                    onChange={(event) => setRuleSearchTerm(event.target.value)}
                                    placeholder="Search rules by name, type, or order"
                                    className="w-full bg-transparent text-sm font-medium text-gray-700 outline-none placeholder:text-ink-faint"
                                  />
                                </div>
                              </div>

                              <div className="max-h-72 overflow-y-auto p-2">
                                {filteredStageRules.length > 0 ? (
                                  filteredStageRules.map((rule: StageRule) => {
                                    const selected = selectedRuleAssignments.some((entry) => entry.ruleId === rule.id);
                                    return (
                                      <button
                                        key={rule.id}
                                        type="button"
                                        onClick={() => toggleRuleSelection(rule.id)}
                                        className={`mb-2 flex w-full items-start gap-3 rounded-surface border p-3 text-left transition-colors last:mb-0 ${
                                          selected
                                            ? 'border-accent/40 bg-accent-faint'
                                            : 'border-transparent bg-white hover:border-accent/40 hover:bg-accent-faint'
                                        }`}
                                      >
                                        <span
                                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                                            selected
                                              ? 'border-emerald-600 bg-brand text-white'
                                              : 'border-gray-300 bg-white text-transparent'
                                          }`}
                                        >
                                          <Check className="h-3.5 w-3.5" />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                          <div className="flex flex-wrap items-center gap-2">
                                            <p className="text-sm font-semibold text-ink">{rule.name}</p>
                                            <span className="ui-chip">
                                              {sentenceCase(rule.inputType)}
                                            </span>
                                            <span className="ui-chip">
                                              #{rule.sortOrder}
                                            </span>
                                            {rule.required ? (
                                              <span className="ui-chip border-transparent bg-red-50 text-red-700">
                                                Required
                                              </span>
                                            ) : null}
                                          </div>
                                        </div>
                                      </button>
                                    );
                                  })
                                ) : (
                                  <div className="rounded-surface border border-dashed border-line bg-canvas px-4 py-6 text-center">
                                    <p className="text-sm font-medium text-gray-700">No matching stage rules</p>
                                    <p className="mt-1 text-xs font-medium text-ink-faint">
                                      Try a different keyword
                                    </p>
                                  </div>
                                )}
                              </div>
                            </motion.div>
                          ) : null}
                        </AnimatePresence>
                      </div>

                      {selectedRules.length > 0 ? (
                        <div className="space-y-3">
                          {selectedRules.map((rule) => (
                            <motion.div
                              key={rule.id}
                              initial={{ opacity: 0, scale: 0.96 }}
                              animate={{ opacity: 1, scale: 1 }}
                              className="flex flex-col gap-3 rounded-surface border border-accent/40 bg-canvas p-3 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-medium text-emerald-800">{rule.name}</span>
                                  <span className="ui-chip">
                                    {sentenceCase(rule.inputType)}
                                  </span>
                                  <span className="ui-chip">
                                    #{rule.sortOrder}
                                  </span>
                                </div>
                                <p className="mt-1 text-xs font-medium text-emerald-800">
                                  Choose whether this rule is optional or mandatory for this stage
                                </p>
                              </div>

                              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                <select
                                  value={rule.assignmentRequired ? 'MANDATORY' : 'OPTIONAL'}
                                  onChange={(event) => updateRuleRequirement(rule.id, event.target.value === 'MANDATORY')}
                                  className="ui-input min-w-[160px] w-auto"
                                  aria-label={`${rule.name} requirement`}
                                >
                                  <option value="OPTIONAL">Optional</option>
                                  <option value="MANDATORY">Mandatory</option>
                                </select>
                                <button
                                  type="button"
                                  onClick={() => toggleRuleSelection(rule.id)}
                                  className="ui-icon-btn hover:bg-red-50 hover:text-red-700"
                                  aria-label={`Remove ${rule.name}`}
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </div>
                            </motion.div>
                          ))}
                        </div>
                      ) : (
                        <div className="rounded-surface border border-dashed border-line bg-canvas px-4 py-4">
                          <p className="text-sm font-medium text-gray-700">No rules selected yet</p>
                          <p className="mt-1 text-xs font-medium text-ink-faint">
                            Use the dropdown above to attach one or more rules
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-surface border border-dashed border-line bg-canvas px-4 py-6 text-center">
                      <p className="text-sm font-medium text-gray-700">No stage rules available</p>
                      <p className="mt-1 text-xs font-medium text-ink-faint">
                        Create rules first, then connect them here
                      </p>
                    </div>
                  )}

                  {errors.ruleAssignments ? (
                    <p className="text-xs text-red-700 font-medium">{errors.ruleAssignments.message}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <label className="ui-label">Status</label>
                  <Controller
                    name="status"
                    control={control}
                    render={({ field }) => (
                      <div className="flex bg-white gap-1 p-1 rounded-control border border-line w-full sm:w-fit">
                        <button
                          type="button"
                          onClick={() => field.onChange('ACTIVE')}
                          className={`px-3 py-1.5 text-xs font-medium rounded-control transition-colors ${
                            field.value === 'ACTIVE' ? 'bg-accent-soft text-emerald-900' : 'text-ink-soft'
                          }`}
                        >
                          Active
                        </button>
                        <button
                          type="button"
                          onClick={() => field.onChange('INACTIVE')}
                          className={`px-3 py-1.5 text-xs font-medium rounded-control transition-colors ${
                            field.value === 'INACTIVE' ? 'bg-amber-50 text-amber-800' : 'text-ink-soft'
                          }`}
                        >
                          Inactive
                        </button>
                      </div>
                    )}
                  />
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

export default React.memo(LeadStageFormModal);
