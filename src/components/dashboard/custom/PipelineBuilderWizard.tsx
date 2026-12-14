import React, { useState, useEffect, useCallback } from 'react';
import { AnimatePresence } from 'framer-motion';
import { toast } from 'react-hot-toast';
import {
  X,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  Check,
  Filter,
  BarChart3,
  Users,
  Eye,
  Shield,
  Layers,
  Loader2,
  DollarSign,
} from 'lucide-react';
import {
  PipelineSection,
  Pipeline,
  FilterConditionInput,
  previewPipeline,
  createPipeline,
  updatePipeline,
} from '../../../services/customPipelines.api';
import { FilterBuilder } from './FilterBuilder';
import { PipelineWidgetRenderer } from './PipelineWidgetRenderer';
import { formatCurrency } from '../../../utils/currency';
import DialogFrame from '../../common/DialogFrame';
import { OVERLAY_Z_INDEX } from '../../../constants/overlayZIndex';

interface PipelineBuilderWizardProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  sections: PipelineSection[];
  initialSectionId?: string;
  editPipeline?: Pipeline | null;
  stages?: Array<{ id: string; name: string }>;
  substages?: Array<{ id: string; name: string; leadStageId: string }>;
  sources?: Array<{ id: string; name: string }>;
  lifecycles?: Array<{ id: string; name: string }>;
  users?: Array<{ id: string; name: string }>;
  offices?: Array<{ id: string; name: string }>;
  departments?: Array<{ id: string; name: string }>;
  dynamicFields?: Array<{ id: string; name: string; inputType: string; options?: Array<{ value: string }> }>;
}

export const PipelineBuilderWizard: React.FC<PipelineBuilderWizardProps> = ({
  isOpen,
  onClose,
  onSuccess,
  sections,
  initialSectionId,
  editPipeline,
  stages = [],
  substages = [],
  sources = [],
  lifecycles = [],
  users = [],
  offices = [],
  departments = [],
  dynamicFields = [],
}) => {
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [showDiscardModal, setShowDiscardModal] = useState(false);
  const [previewData, setPreviewData] = useState<{
    metrics?: any;
    sampleLeads?: any[];
    appliedFiltersCount?: number;
  }>({});

  // Single Authoritative Form Draft State
  const [draft, setDraft] = useState<{
    sectionId: string;
    name: string;
    description: string;
    metricType: string;
    displayType: string;
    filtersJson: FilterConditionInput[];
    segmentsJson: Array<{
      id?: string;
      label: string;
      metricType?: string;
      filtersJson: FilterConditionInput[];
      filterLogic?: 'AND' | 'OR';
      color?: string;
    }>;
    filterLogic: 'AND' | 'OR';
    visibilityType: string;
    clickAction: string;
  }>({
    sectionId: initialSectionId || (sections && sections.length > 0 ? sections[0].id : ''),
    name: '',
    description: '',
    metricType: 'LEAD_COUNT',
    displayType: 'COMPACT_CARD',
    filtersJson: [],
    segmentsJson: [],
    filterLogic: 'AND',
    visibilityType: 'PRIVATE',
    clickAction: 'OPEN_LEADS',
  });

  const wasOpenRef = React.useRef(false);
  const initialDraftRef = React.useRef<typeof draft | null>(null);
  const DRAFT_STORAGE_KEY = 'seeakk.customPipelineDraft';

  // Strict Form Initialization Rule: ONLY run when isOpen transitions from false -> true or editPipeline.id changes
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      setStep(1);

      if (editPipeline) {
        const editDraft = {
          sectionId: editPipeline.sectionId,
          name: editPipeline.name,
          description: editPipeline.description || '',
          metricType: editPipeline.metricType || 'LEAD_COUNT',
          displayType: editPipeline.displayType || 'COMPACT_CARD',
          filtersJson: editPipeline.filtersJson || [],
          segmentsJson: editPipeline.segmentsJson || [],
          filterLogic: (editPipeline.filterLogic as 'AND' | 'OR') || 'AND',
          visibilityType: editPipeline.visibilityType || 'PRIVATE',
          clickAction: editPipeline.clickAction || 'OPEN_LEADS',
        };
        setDraft(editDraft);
        initialDraftRef.current = editDraft;
      } else {
        const defaultSec = initialSectionId || (sections && sections.length > 0 ? sections[0].id : '');
        let restoredDraft: typeof draft | null = null;
        try {
          const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object' && parsed.draft) {
              restoredDraft = parsed.draft;
            }
          }
        } catch (e) {
          // ignore
        }

        const freshDraft = restoredDraft || {
          sectionId: defaultSec,
          name: '',
          description: '',
          metricType: 'LEAD_COUNT',
          displayType: 'COMPACT_CARD',
          filtersJson: [],
          segmentsJson: [],
          filterLogic: 'AND' as const,
          visibilityType: 'PRIVATE',
          clickAction: 'OPEN_LEADS',
        };

        setDraft(freshDraft);
        initialDraftRef.current = restoredDraft ? { ...freshDraft, name: '' } : freshDraft;

        if (restoredDraft) {
          toast('Restored unsaved custom pipeline draft', { icon: '📝', id: 'restored-pipeline-draft' });
        }
      }
    } else if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
    }
  }, [isOpen, editPipeline?.id]);

  // Auto-save draft to sessionStorage while editing a new pipeline
  useEffect(() => {
    if (isOpen && !editPipeline) {
      const isDirty = Boolean(
        initialDraftRef.current && JSON.stringify(draft) !== JSON.stringify(initialDraftRef.current)
      );
      if (isDirty) {
        try {
          sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify({ draft, updatedAt: Date.now() }));
        } catch (e) {
          // ignore
        }
      }
    }
  }, [draft, isOpen, editPipeline]);

  // When switching to PIE_CHART, automatically initialize 2 default segments if empty
  useEffect(() => {
    if (draft.displayType === 'PIE_CHART' && (!draft.segmentsJson || draft.segmentsJson.length === 0)) {
      const defaultStage1 = stages[0]?.id || '';
      const defaultStage2 = stages[1]?.id || defaultStage1;
      setDraft((prev) => ({
        ...prev,
        segmentsJson: [
          {
            label: 'New Leads',
            metricType: 'LEAD_COUNT',
            filtersJson: defaultStage1 ? [{ field: 'stageId', operator: 'EQUALS', value: defaultStage1 }] : [],
            filterLogic: 'AND',
            color: '#10B981',
          },
          {
            label: 'Qualified Leads',
            metricType: 'LEAD_COUNT',
            filtersJson: defaultStage2 ? [{ field: 'stageId', operator: 'EQUALS', value: defaultStage2 }] : [],
            filterLogic: 'AND',
            color: '#3B82F6',
          },
        ],
      }));
    }
  }, [draft.displayType, draft.segmentsJson?.length]);

  // Ensure sectionId is always synchronized to a valid section in sections
  useEffect(() => {
    if (sections && sections.length > 0) {
      const isValidSection = sections.some((sec) => sec.id === draft.sectionId);
      if (!isValidSection) {
        setDraft((prev) => ({ ...prev, sectionId: sections[0].id }));
      }
    }
  }, [sections, draft.sectionId]);

  // Live preview fetch with 300ms debounce on Step 4 or when filters change
  useEffect(() => {
    if (!isOpen || step !== 4) return;

    const timer = setTimeout(() => {
      fetchPreview();
    }, 300);

    return () => clearTimeout(timer);
  }, [step, isOpen, draft.filtersJson, draft.segmentsJson, draft.filterLogic, draft.metricType, draft.displayType]);

  const fetchPreview = async () => {
    try {
      setIsPreviewLoading(true);
      const data = await previewPipeline({
        filtersJson: draft.filtersJson,
        segmentsJson: draft.displayType === 'PIE_CHART' ? draft.segmentsJson : undefined,
        displayType: draft.displayType,
        filterLogic: draft.filterLogic,
        metricType: draft.metricType,
      });
      setPreviewData(data);
    } catch (err) {
      console.error('[Dashboard Customization] Failed to load live preview', err);
    } finally {
      setIsPreviewLoading(false);
    }
  };

  const forceClose = useCallback(() => {
    try {
      sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch (e) {
      // ignore
    }
    setShowDiscardModal(false);
    onClose();
  }, [onClose]);

  const handleRequestClose = useCallback(() => {
    const isDirty = Boolean(
      initialDraftRef.current && JSON.stringify(draft) !== JSON.stringify(initialDraftRef.current)
    );
    if (isDirty) {
      setShowDiscardModal(true);
    } else {
      forceClose();
    }
  }, [draft, forceClose]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        handleRequestClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, handleRequestClose]);

  const handleSubmit = async () => {
    if (draft.displayType === 'PIE_CHART') {
      if (!draft.segmentsJson || draft.segmentsJson.length < 2) {
        toast.error('Add at least 2 data segments to create a Pie / Donut Chart.');
        return;
      }
      const invalidLabel = draft.segmentsJson.some((s) => !s.label.trim());
      if (invalidLabel) {
        toast.error('Please enter a label for every data segment.');
        return;
      }
    }

    try {
      setIsSubmitting(true);
      if (editPipeline) {
        await updatePipeline(editPipeline.id, {
          sectionId: draft.sectionId,
          name: draft.name.trim(),
          description: draft.description.trim() || undefined,
          metricType: draft.metricType,
          displayType: draft.displayType,
          filtersJson: draft.filtersJson,
          segmentsJson: draft.displayType === 'PIE_CHART' ? draft.segmentsJson : undefined,
          filterLogic: draft.filterLogic,
          visibilityType: draft.visibilityType,
          clickAction: draft.clickAction,
        });
        toast.success('Pipeline updated successfully!');
      } else {
        await createPipeline({
          sectionId: draft.sectionId,
          name: draft.name.trim(),
          description: draft.description.trim() || undefined,
          metricType: draft.metricType,
          displayType: draft.displayType,
          filtersJson: draft.filtersJson,
          segmentsJson: draft.displayType === 'PIE_CHART' ? draft.segmentsJson : undefined,
          filterLogic: draft.filterLogic,
          visibilityType: draft.visibilityType,
          clickAction: draft.clickAction,
        });
        toast.success('Pipeline created successfully!');
      }
      try {
        sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch (e) {
        // ignore
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      const serverError = err?.response?.data?.error || err?.response?.data?.message;
      const validationErrors = err?.response?.data?.errors;
      let detailedMsg = serverError || 'Failed to save custom pipeline';
      if (validationErrors && typeof validationErrors === 'object') {
        const firstField = Object.keys(validationErrors)[0];
        if (firstField && Array.isArray(validationErrors[firstField]) && validationErrors[firstField].length > 0) {
          detailedMsg = `${firstField}: ${validationErrors[firstField][0]}`;
        }
      }
      toast.error(detailedMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const modalNode = (
    <AnimatePresence>
      <DialogFrame
        labelledBy="pipeline-builder-wizard-title"
        onDismiss={handleRequestClose}
        dismissOnEscape={false}
        isolatePointer
        className="flex h-[92dvh] sm:h-[90vh] max-w-4xl flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="ui-kpi-icon">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 id="pipeline-builder-wizard-title" className="text-base font-semibold text-ink">
                {editPipeline ? 'Edit Custom Pipeline' : 'Create Custom Pipeline'}
              </h3>
              <p className="text-xs text-ink-faint">
                Build custom lead views, metrics, and filters for your Dashboard.
              </p>
            </div>
          </div>
          <button aria-label="Close"
            type="button"
            onClick={handleRequestClose}
            className="ui-icon-btn h-8 w-8"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Stepper Navigation Bar */}
        <div className="flex border-b border-line bg-canvas px-6 py-3 overflow-x-auto">
          {[
            { id: 1, label: 'Section & Details' },
            { id: 2, label: 'Metric & Display' },
            { id: 3, label: 'Filters' },
            { id: 4, label: 'Live Preview' },
            { id: 5, label: 'Visibility' },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`flex shrink-0 items-center gap-2 px-3 py-1.5 text-xs font-medium transition-colors ${
                step === s.id
                  ? 'rounded-control bg-white text-emerald-700 border border-accent/30'
                  : step > s.id
                  ? 'text-emerald-700'
                  : 'text-ink-faint'
              }`}
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full text-xs font-semibold ${
                  step === s.id
                    ? 'bg-brand text-white'
                    : step > s.id
                    ? 'bg-accent-soft text-emerald-800'
                    : 'bg-gray-200 text-ink-soft'
                }`}
              >
                {step > s.id ? <Check className="h-3 w-3" /> : s.id}
              </span>
              {s.label}
            </button>
          ))}
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <label className="ui-label block mb-2">
                  Dashboard Section <span className="text-red-700">*</span>
                </label>
                <select
                  value={draft.sectionId || (sections && sections.length > 0 ? sections[0].id : '')}
                  onChange={(e) => setDraft((prev) => ({ ...prev, sectionId: e.target.value }))}
                  className="ui-input"
                >
                  {sections.length === 0 ? (
                    <option value="">Default Dashboard Section</option>
                  ) : (
                    sections.map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        {sec.name} ({sec.layoutType})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="ui-label block">
                  Widget / Pipeline Name <span className="text-red-700">*</span>
                </label>
                <input
                  type="text"
                  value={draft.name ?? ''}
                  onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. Qualified Leads This Month"
                  className="ui-input mt-1.5"
                />
                <p className="mt-1 text-xs text-ink-faint">
                  Give this dashboard item a simple name so you can identify it later.
                </p>
              </div>

              <div>
                <label className="ui-label block">
                  Description / Subheading (Optional)
                </label>
                <textarea
                  rows={3}
                  value={draft.description ?? ''}
                  onChange={(e) => setDraft((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Provide context or explanation for this pipeline view..."
                  className="ui-input mt-1.5"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              {/* 1. Metric Selection with Category Badges */}
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                  <label className="ui-label block">
                    1. What Do You Want To Measure? (Metric)
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {[
                    { id: 'LEAD_COUNT', label: 'Number Of Leads', category: 'Leads', desc: 'Total matching leads count' },
                    { id: 'TOTAL_EXPECTED_REVENUE', label: 'Total Revenue', category: 'Sales & Revenue', desc: 'Sum of expected revenue (₹)' },
                    { id: 'TOTAL_CLOSED_REVENUE', label: 'Closed Revenue', category: 'Sales & Revenue', desc: 'Sum of won revenue (₹)' },
                    { id: 'AVERAGE_REVENUE', label: 'Average Revenue', category: 'Sales & Revenue', desc: 'Average revenue per lead' },
                    { id: 'CONVERSION_RATE', label: 'Conversion Rate %', category: 'Sales & Revenue', desc: 'Won leads ratio %' },
                    { id: 'LOB_COUNT', label: 'Loss of Business (LOB)', category: 'Leads', desc: 'Count of LOB leads' },
                    { id: 'OVERDUE_FOLLOWUP_COUNT', label: 'Overdue Follow-Ups', category: 'Follow-Ups', desc: 'Pending overdue follow-ups' },
                    { id: 'STAGE_DISTRIBUTION', label: 'Leads By Stage', category: 'Stages', desc: 'Lead counts by pipeline stage' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, metricType: m.id }))}
                      className={`p-4 text-left rounded-surface border transition-colors ${
                        draft.metricType === m.id
                          ? 'border-emerald-500 bg-canvas ring-2 ring-emerald-500/20'
                          : 'border-line bg-white hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="text-xs font-semibold text-emerald-800 bg-accent-soft px-2 py-0.5 rounded-md">
                          {m.category}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-ink">{m.label}</p>
                      <p className="mt-1 text-xs text-ink-faint">{m.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Visual Display Card Selector with Smart Recommendations */}
              <div>
                <label className="ui-label block mb-3">
                  2. How Do You Want To See It? (Display Card Style)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {[
                    {
                      id: 'COMPACT_CARD',
                      label: 'Number Card',
                      desc: 'Best for: Total Leads, Follow-Ups',
                      recommendedFor: ['LEAD_COUNT', 'LOB_COUNT', 'OVERDUE_FOLLOWUP_COUNT'],
                    },
                    {
                      id: 'REVENUE_CARD',
                      label: 'Revenue Metric Card',
                      desc: 'Best for: Expected & Closed Revenue',
                      recommendedFor: ['TOTAL_EXPECTED_REVENUE', 'TOTAL_CLOSED_REVENUE', 'AVERAGE_REVENUE'],
                    },
                    {
                      id: 'PERCENTAGE_CARD',
                      label: 'Percentage Card',
                      desc: 'Best for: Conversion Rate %',
                      recommendedFor: ['CONVERSION_RATE'],
                    },
                    {
                      id: 'STAGE_BAR',
                      label: 'Stage Distribution Bar',
                      desc: 'Best for: Lead Stage Breakdown',
                      recommendedFor: ['STAGE_DISTRIBUTION'],
                    },
                    {
                      id: 'HORIZONTAL_BAR',
                      label: 'Horizontal Bar Chart',
                      desc: 'Best for: User & Branch Comparisons',
                      recommendedFor: ['LEAD_COUNT', 'STAGE_DISTRIBUTION'],
                    },
                    {
                      id: 'MINI_TABLE',
                      label: 'Mini Table View',
                      desc: 'Best for: Detailed Breakdown & Lists',
                      recommendedFor: ['STAGE_DISTRIBUTION', 'TOTAL_EXPECTED_REVENUE'],
                    },
                    {
                      id: 'PROGRESS_BAR',
                      label: 'Progress Bar',
                      desc: 'Best for: Target Tracking & Goals',
                      recommendedFor: ['CONVERSION_RATE', 'TOTAL_CLOSED_REVENUE'],
                    },
                    {
                      id: 'STATUS_CARD',
                      label: 'Status Indicator Card',
                      desc: 'Best for: Overdue & Priority Status',
                      recommendedFor: ['OVERDUE_FOLLOWUP_COUNT', 'LOB_COUNT'],
                    },
                    {
                      id: 'PIE_CHART',
                      label: 'Pie / Donut Chart',
                      desc: 'Best for: Stage & Category Proportions',
                      recommendedFor: ['STAGE_DISTRIBUTION', 'LEAD_COUNT'],
                    },
                  ].map((d) => {
                    const isRecommended = d.recommendedFor.includes(draft.metricType);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, displayType: d.id }))}
                        className={`p-3.5 text-left rounded-surface border transition-colors relative ${
                          draft.displayType === d.id
                            ? 'border-emerald-500 bg-canvas text-ink ring-2 ring-emerald-500/20'
                            : 'border-line bg-white text-gray-700 hover:border-gray-300'
                        }`}
                      >
                        {isRecommended && (
                          <span className="mb-1.5 inline-block rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold text-emerald-800">
                            ⭐ Recommended
                          </span>
                        )}
                        <p className="text-xs font-semibold">{d.label}</p>
                        <p className={`mt-1 text-xs font-semibold ${draft.displayType === d.id ? 'text-ink-soft' : 'text-ink-faint'}`}>
                          {d.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            draft.displayType === 'PIE_CHART' ? (
              <div className="space-y-6">
                {/* Multi-Data Banner */}
                <div className="rounded-surface border border-accent/30 bg-canvas p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
                    <Sparkles className="h-4 w-4 text-emerald-700" />
                    <span>Pie / Donut Chart Multi-Data Configuration Mode</span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-emerald-700">
                    Define 2 or more independent data segments. Each segment has its own label, metric, and filter rules to form the slices of your pie chart.
                  </p>
                </div>

                {/* Segments List */}
                <div className="space-y-5">
                  {(draft.segmentsJson || []).map((seg, idx) => (
                    <div
                      key={idx}
                      className="ui-surface p-5 space-y-4 relative"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line pb-3">
                        <div className="flex items-center gap-3">
                          <span
                            className="h-4 w-4 rounded-full shrink-0"
                            style={{ backgroundColor: seg.color || '#10B981' }}
                          />
                          <span className="text-xs font-semibold text-ink">
                            Data Segment {idx + 1}
                          </span>
                        </div>

                        {(draft.segmentsJson || []).length > 2 && (
                          <button
                            type="button"
                            onClick={() => {
                              setDraft((prev) => ({
                                ...prev,
                                segmentsJson: (prev.segmentsJson || []).filter((_, i) => i !== idx),
                              }));
                            }}
                            className="text-xs font-medium text-red-700 hover:text-red-700 hover:underline transition-colors"
                          >
                            Remove Segment
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="ui-label block mb-1">
                            Segment Label <span className="text-red-700">*</span>
                          </label>
                          <input
                            type="text"
                            value={seg.label ?? ''}
                            onChange={(e) => {
                              const next = [...(draft.segmentsJson || [])];
                              next[idx] = { ...next[idx], label: e.target.value };
                              setDraft((prev) => ({ ...prev, segmentsJson: next }));
                            }}
                            placeholder="e.g. New Leads, Qualified, Won Revenue"
                            className="ui-input"
                          />
                        </div>

                        <div>
                          <label className="ui-label block mb-1">
                            Segment Metric
                          </label>
                          <select
                            value={seg.metricType || 'LEAD_COUNT'}
                            onChange={(e) => {
                              const next = [...(draft.segmentsJson || [])];
                              next[idx] = { ...next[idx], metricType: e.target.value };
                              setDraft((prev) => ({ ...prev, segmentsJson: next }));
                            }}
                            className="ui-input"
                          >
                            <option value="LEAD_COUNT">Number of Leads</option>
                            <option value="TOTAL_EXPECTED_REVENUE">Total Expected Revenue (₹)</option>
                            <option value="TOTAL_CLOSED_REVENUE">Total Closed Revenue (₹)</option>
                            <option value="AVERAGE_REVENUE">Average Revenue (₹)</option>
                          </select>
                        </div>
                      </div>

                      {/* Per-Segment Independent FilterBuilder */}
                      <div className="pt-2">
                        <label className="ui-label block mb-2">
                          Segment Filters
                        </label>
                        <FilterBuilder
                          conditions={seg.filtersJson || []}
                          filterLogic={seg.filterLogic || 'AND'}
                          onChange={(conds, logic) => {
                            const next = [...(draft.segmentsJson || [])];
                            next[idx] = { ...next[idx], filtersJson: conds, filterLogic: logic };
                            setDraft((prev) => ({ ...prev, segmentsJson: next }));
                          }}
                          stages={stages}
                          substages={substages}
                          sources={sources}
                          lifecycles={lifecycles}
                          users={users}
                          offices={offices}
                          departments={departments}
                          dynamicFields={dynamicFields}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Add Segment Button */}
                <button
                  type="button"
                  onClick={() => {
                    const DEFAULT_COLORS = ['#10B981', '#3B82F6', '#8B5CF6', '#F59E0B', '#EF4444', '#EC4899', '#06B6D4'];
                    const currentSegs = draft.segmentsJson || [];
                    setDraft((prev) => ({
                      ...prev,
                      segmentsJson: [
                        ...currentSegs,
                        {
                          label: `Segment ${currentSegs.length + 1}`,
                          metricType: 'LEAD_COUNT',
                          filtersJson: [],
                          filterLogic: 'AND',
                          color: DEFAULT_COLORS[currentSegs.length % DEFAULT_COLORS.length],
                        },
                      ],
                    }));
                  }}
                  className="w-full py-3 rounded-surface border-2 border-dashed border-emerald-300 bg-accent-faint text-emerald-700 text-xs font-semibold hover:bg-accent-faint transition-colors flex items-center justify-center gap-2"
                >
                  + Add Data Segment
                </button>
              </div>
            ) : (
              <FilterBuilder
                conditions={draft.filtersJson || []}
                filterLogic={draft.filterLogic || 'AND'}
                onChange={(conds, logic) => {
                  setDraft((prev) => ({ ...prev, filtersJson: conds, filterLogic: logic }));
                }}
                stages={stages}
                substages={substages}
                sources={sources}
                lifecycles={lifecycles}
                users={users}
                offices={offices}
                departments={departments}
                dynamicFields={dynamicFields}
              />
            )
          )}

          {step === 4 && (
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-line pb-4">
                <div>
                  <h4 className="text-sm font-semibold text-ink">Live Pipeline Preview</h4>
                  <p className="text-xs text-ink-faint">
                    Real-time calculations based on your selected metric and applied filter conditions.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={fetchPreview}
                  disabled={isPreviewLoading}
                  className="ui-btn ui-btn-secondary"
                >
                  <Loader2 className={`h-3.5 w-3.5 ${isPreviewLoading ? 'animate-spin' : ''}`} />
                  Refresh Preview
                </button>
              </div>

              {isPreviewLoading ? (
                <div className="py-12 text-center text-ink-faint">
                  <Loader2 className="mx-auto h-8 w-8 animate-spin text-emerald-700" />
                  <p className="mt-2 text-xs font-medium">Evaluating filter conditions & computing metrics...</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Exact Visual Widget Card Preview */}
                  <div className="rounded-surface border border-accent/30 bg-canvas p-6">
                    <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
                      <div className="flex items-center gap-2">
                        <span className="h-3 w-3 rounded-full bg-brand animate-pulse" />
                        <span className="text-sm font-semibold text-ink">
                          {draft.name || 'Widget Live Preview'}
                        </span>
                      </div>
                      <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-emerald-800">
                        {(draft.displayType || 'COMPACT_CARD').replace('_', ' ')}
                      </span>
                    </div>

                    {/* Exact Visual Widget Card Preview via Shared Renderer */}
                    <PipelineWidgetRenderer
                      displayType={draft.displayType}
                      metricType={draft.metricType}
                      metrics={previewData.metrics || {
                        count: 0,
                        totalExpectedRevenue: 0,
                        totalClosedRevenue: 0,
                        averageRevenue: 0,
                        secondaryMetric: 0,
                        stageBreakdown: [],
                      }}
                      name={draft.name || 'Widget Live Preview'}
                    />
                  </div>

                  {/* Metric Cards Summary */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="rounded-surface border border-accent/30 bg-canvas p-4">
                      <p className="text-xs font-semibold text-emerald-700">Matching Leads</p>
                      <p className="mt-1 text-2xl font-semibold text-emerald-900">{previewData.metrics?.count || 0}</p>
                    </div>
                    <div className="rounded-surface border border-line bg-canvas p-4">
                      <p className="text-xs font-semibold text-ink-soft">Expected Revenue</p>
                      <p className="mt-1 text-2xl font-semibold text-ink">
                        {formatCurrency(previewData.metrics?.totalExpectedRevenue || 0)}
                      </p>
                    </div>
                    <div className="rounded-surface border border-line bg-canvas p-4">
                      <p className="text-xs font-semibold text-ink-soft">Applied Filters</p>
                      <p className="mt-1 text-2xl font-semibold text-ink">{(draft.filtersJson || []).length} Conditions</p>
                    </div>
                  </div>

                  {/* Sample Matching Leads Table */}
                  <div>
                    <h5 className="mb-2 text-xs text-ink-faint">Sample Matching Leads</h5>
                    {previewData.sampleLeads && previewData.sampleLeads.length > 0 ? (
                      <div className="overflow-x-auto rounded-surface border border-line">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-canvas text-ink-faint">
                            <tr>
                              <th className="px-4 py-3">Lead Name</th>
                              <th className="px-4 py-3">Stage</th>
                              <th className="px-4 py-3">Assigned User</th>
                              <th className="px-4 py-3">Expected Revenue</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line font-semibold text-gray-700">
                            {previewData.sampleLeads.map((lead) => (
                              <tr key={lead.id} className="hover:bg-accent-faint">
                                <td className="px-4 py-3 font-medium text-ink">{lead.name}</td>
                                <td className="px-4 py-3">{lead.stage?.name || '—'}</td>
                                <td className="px-4 py-3">{lead.assignedTo?.name || '—'}</td>
                                <td className="px-4 py-3">{formatCurrency(lead.expectedRevenue || 0)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="rounded-surface border border-dashed border-line p-6 text-center text-xs text-ink-faint">
                        No leads match the selected filter criteria.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 5 && (
            <div className="space-y-5">
              <div>
                <label className="ui-label block mb-3">
                  Visibility & Sharing Controls
                </label>
                <div className="space-y-3">
                  {[
                    { id: 'PRIVATE', label: 'Private to Me', desc: 'Only you can view and monitor this custom pipeline.' },
                    { id: 'SHARED', label: 'Shared with Selected Roles / Users', desc: 'Visible to specific team members based on sharing rules.' },
                    { id: 'WORKSPACE', label: 'Workspace Dashboard', desc: 'Visible to all users across the entire workspace.' },
                  ].map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, visibilityType: v.id }))}
                      className={`w-full p-4 text-left rounded-surface border transition-colors ${
                        draft.visibilityType === v.id
                          ? 'border-emerald-500 bg-canvas ring-2 ring-emerald-500/20'
                          : 'border-line bg-white hover:border-gray-300'
                      }`}
                    >
                      <p className="text-xs font-semibold text-ink">{v.label}</p>
                      <p className="mt-1 text-xs text-ink-faint">{v.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between border-t border-line bg-canvas px-6 py-4">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep(step - 1)}
            className="ui-btn ui-btn-secondary"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </button>

          {step < 5 ? (
            <button
              type="button"
              onClick={() => setStep(step + 1)}
              disabled={!draft.name?.trim() && step === 1}
              className="ui-btn ui-btn-primary"
            >
              Next Step
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting || !draft.name?.trim()}
              className="ui-btn ui-btn-primary"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {editPipeline ? 'Save Changes' : 'Create Pipeline'}
            </button>
          )}
        </div>
      </DialogFrame>

      {/* Discard Changes Confirmation Modal */}
      {showDiscardModal && (
        <DialogFrame
          labelledBy="pipeline-builder-wizard-confirm-title"
          zIndex={OVERLAY_Z_INDEX.CRITICAL_MODAL}
          onDismiss={() => setShowDiscardModal(false)}
          dismissOnEscape={false}
          isolatePointer
          className="flex max-w-md flex-col overflow-hidden p-6"
        >
          <div className="mb-4 flex items-center gap-3">
            <div className="rounded-surface bg-red-100 p-3 text-red-700">
              <X className="h-6 w-6" />
            </div>
            <div>
              <h4 id="pipeline-builder-wizard-confirm-title" className="text-base font-semibold text-ink">Discard Unsaved Changes?</h4>
              <p className="text-xs text-ink-faint">
                You have entered custom pipeline configuration changes. If you close now, all unsaved changes will be lost.
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowDiscardModal(false)}
              className="ui-btn ui-btn-secondary"
            >
              Keep Editing
            </button>
            <button
              type="button"
              onClick={forceClose}
              className="ui-btn ui-btn-danger"
            >
              Discard Changes
            </button>
          </div>
        </DialogFrame>
      )}
    </AnimatePresence>
  );

  return modalNode;
};

export default PipelineBuilderWizard;
