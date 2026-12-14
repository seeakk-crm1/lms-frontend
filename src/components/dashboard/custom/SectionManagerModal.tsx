import React, { useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { toast } from 'react-hot-toast';
import {
  X,
  Plus,
  Pencil,
  Trash2,
  LayoutGrid,
  Loader2,
  SlidersHorizontal,
  BarChart3,
  PieChart,
  Tag,
  Sparkles,
} from 'lucide-react';
import {
  PipelineSection,
  Pipeline,
  createPipelineSection,
  updatePipelineSection,
  deletePipelineSection,
  deletePipeline,
} from '../../../services/customPipelines.api';
import DialogFrame from '../../common/DialogFrame';
import { OVERLAY_Z_INDEX } from '../../../constants/overlayZIndex';

const DISPLAY_TYPE_LABELS: Record<string, string> = {
  COMPACT_CARD: 'Number Card (KPI)',
  REVENUE_CARD: 'Revenue Metric Card',
  PERCENTAGE_CARD: 'Percentage Card',
  STAGE_BAR: 'Stage Distribution Bar',
  HORIZONTAL_BAR: 'Horizontal Bar Chart',
  MINI_TABLE: 'Mini Table View',
  PROGRESS_BAR: 'Progress Bar',
  STATUS_CARD: 'Status Indicator Card',
  PIE_CHART: 'Pie / Donut Chart',
};

const METRIC_TYPE_LABELS: Record<string, string> = {
  LEAD_COUNT: 'Number Of Leads',
  TOTAL_EXPECTED_REVENUE: 'Total Expected Revenue',
  TOTAL_CLOSED_REVENUE: 'Total Closed Revenue',
  AVERAGE_REVENUE: 'Average Revenue',
  CONVERSION_RATE: 'Conversion Rate %',
  LOB_COUNT: 'Loss of Business (LOB)',
  OVERDUE_FOLLOWUP_COUNT: 'Overdue Follow-Ups',
  STAGE_DISTRIBUTION: 'Leads By Stage',
};

export interface SectionManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  sections: PipelineSection[];
  onAddPipeline?: (sectionId: string) => void;
  onEditPipeline?: (pipeline: Pipeline) => void;
  onDeletePipeline?: (pipeline: Pipeline) => void;
}

export const SectionManagerModal: React.FC<SectionManagerModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  sections,
  onAddPipeline,
  onEditPipeline,
  onDeletePipeline,
}) => {
  const [isCreating, setIsCreating] = useState(false);
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Section Form State
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [layoutType, setLayoutType] = useState<string>('AUTO');
  const [visibilityType, setVisibilityType] = useState<string>('PRIVATE');

  // Delete Section Confirmation State
  const [deletingSection, setDeletingSection] = useState<PipelineSection | null>(null);
  const [movePipelinesToId, setMovePipelinesToId] = useState<string>('');

  const currentSection = sections.find((s) => s.id === editingSectionId);
  const currentPipelines = currentSection?.pipelines || [];

  const startCreate = () => {
    setEditingSectionId(null);
    setName('');
    setDescription('');
    setLayoutType('AUTO');
    setVisibilityType('PRIVATE');
    setIsCreating(true);
  };

  const startEdit = (sec: PipelineSection) => {
    setEditingSectionId(sec.id);
    setName(sec.name);
    setDescription(sec.description || '');
    setLayoutType(sec.layoutType);
    setVisibilityType(sec.visibilityType);
    setIsCreating(true);
  };

  const handleSaveSection = async () => {
    if (!name.trim()) return;
    try {
      setIsSubmitting(true);
      if (editingSectionId) {
        await updatePipelineSection(editingSectionId, {
          name: name.trim(),
          description: description.trim() || undefined,
          layoutType,
          visibilityType,
        });
        toast.success('Section details saved!');
      } else {
        const created = await createPipelineSection({
          name: name.trim(),
          description: description.trim() || undefined,
          layoutType,
          visibilityType,
        });
        toast.success('New section created successfully!');
        setEditingSectionId(created.id);
      }
      onSuccess();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to save section');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteSection = async () => {
    if (!deletingSection) return;
    try {
      setIsSubmitting(true);
      await deletePipelineSection(deletingSection.id, movePipelinesToId || undefined);
      toast.success('Section deleted successfully!');
      setDeletingSection(null);
      onSuccess();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to delete section');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteSinglePipeline = async (pipeline: Pipeline) => {
    if (onDeletePipeline) {
      onDeletePipeline(pipeline);
    } else {
      try {
        await deletePipeline(pipeline.id);
        toast.success(`Widget "${pipeline.name}" deleted.`);
        onSuccess();
      } catch (err: any) {
        toast.error(err?.response?.data?.error || 'Failed to delete widget');
      }
    }
  };

  if (!isOpen) return null;

  const modalNode = (
    <AnimatePresence>
      <DialogFrame
        labelledBy="section-manager-modal-title"
        zIndex={OVERLAY_Z_INDEX.SETUP_MODAL}
        onDismiss={onClose}
        isolatePointer
        className="flex max-w-3xl flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-6 py-4 bg-white sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <div className="ui-kpi-icon">
              <LayoutGrid className="h-5 w-5" />
            </div>
            <div>
              <h3 id="section-manager-modal-title" className="text-base font-semibold text-ink">
                {isCreating ? (editingSectionId ? 'Edit Section & Widgets' : 'Create New Section') : 'Manage Pipeline Sections'}
              </h3>
              <p className="text-xs text-ink-faint">
                Configure custom dashboard sections, grid layouts, widget visualizations, and filter rules.
              </p>
            </div>
          </div>
          <button aria-label="Close"
            type="button"
            onClick={onClose}
            className="ui-icon-btn h-8 w-8"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {deletingSection ? (
            <div className="space-y-4 rounded-surface border border-red-100 bg-red-50/40 p-5">
              <h4 className="text-sm font-semibold text-red-900">
                Delete Section &ldquo;{deletingSection.name}&rdquo;?
              </h4>
              <p className="text-xs font-semibold text-red-700">
                This section currently contains {deletingSection.pipelines.length} pipelines/widgets. Choose how to handle contained pipelines:
              </p>

              {deletingSection.pipelines.length > 0 && (
                <div>
                  <label className="ui-label block mb-1.5">
                    Move Pipelines to Another Section:
                  </label>
                  <select
                    value={movePipelinesToId}
                    onChange={(e) => setMovePipelinesToId(e.target.value)}
                    className="ui-input"
                  >
                    <option value="">-- Delete Contained Pipelines Too --</option>
                    {sections
                      .filter((s) => s.id !== deletingSection.id)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          Move to {s.name}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDeletingSection(null)}
                  className="flex-1 ui-surface py-2.5 text-xs font-medium text-gray-700 hover:bg-accent-faint"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeleteSection}
                  disabled={isSubmitting}
                  className="ui-btn ui-btn-danger flex-1"
                >
                  {isSubmitting ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : 'Confirm Delete'}
                </button>
              </div>
            </div>
          ) : isCreating ? (
            <div className="space-y-6">
              {/* Section Details Form */}
              <div className="space-y-4 rounded-surface border border-accent/30 bg-canvas p-5">
                <div className="flex items-center justify-between border-b border-accent/30 pb-3">
                  <h4 className="text-xs font-semibold text-emerald-900 flex items-center gap-2">
                    <LayoutGrid className="h-4 w-4 text-emerald-700" />
                    Section Details & Layout
                  </h4>
                  {editingSectionId && (
                    <span className="text-xs font-semibold text-emerald-800 bg-accent-soft px-2 py-0.5 rounded-full border border-accent/30">
                      {currentPipelines.length} Widgets
                    </span>
                  )}
                </div>

                <div>
                  <label className="ui-label block">
                    Section Name / Heading <span className="text-red-700">*</span>
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Digital Marketing Performance"
                    className="ui-input mt-1.5"
                  />
                </div>

                <div>
                  <label className="ui-label block">
                    Description (Optional)
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g. Marketing pipeline performance, conversion rates, and lead sources"
                    className="ui-input mt-1.5"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="ui-label block">
                      Grid Layout
                    </label>
                    <select
                      value={layoutType}
                      onChange={(e) => setLayoutType(e.target.value)}
                      className="ui-input mt-1.5"
                    >
                      <option value="AUTO">Auto Responsive Grid</option>
                      <option value="FULL">Full Width (1 Column)</option>
                      <option value="TWO_COL">2 Columns</option>
                      <option value="THREE_COL">3 Columns</option>
                      <option value="FOUR_COL">4 Columns</option>
                    </select>
                  </div>

                  <div>
                    <label className="ui-label block">
                      Visibility
                    </label>
                    <select
                      value={visibilityType}
                      onChange={(e) => setVisibilityType(e.target.value)}
                      className="ui-input mt-1.5"
                    >
                      <option value="PRIVATE">Private to Me</option>
                      <option value="SHARED">Shared</option>
                      <option value="WORKSPACE">Workspace Dashboard</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-end pt-1">
                  <button
                    type="button"
                    onClick={handleSaveSection}
                    disabled={isSubmitting || !name.trim()}
                    className="ui-btn ui-btn-primary"
                  >
                    {isSubmitting ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : 'Save Section Details'}
                  </button>
                </div>
              </div>

              {/* Section Widgets & Pipelines Configurator */}
              {editingSectionId && (
                <div className="space-y-4 ui-surface p-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line pb-3">
                    <div>
                      <h4 className="text-xs font-semibold text-ink flex items-center gap-2">
                        <SlidersHorizontal className="h-4 w-4 text-emerald-700" />
                        Section Widgets & Pipelines ({currentPipelines.length})
                      </h4>
                      <p className="text-xs text-ink-faint mt-0.5">
                        Add, edit, or configure KPI cards, pie charts, bar charts, line charts, tables, and funnels for this section.
                      </p>
                    </div>

                    {onAddPipeline && (
                      <button
                        type="button"
                        onClick={() => onAddPipeline(editingSectionId)}
                        className="ui-btn ui-btn-primary"
                      >
                        <Plus className="h-4 w-4" />
                        Add Widget / Pipeline
                      </button>
                    )}
                  </div>

                  {currentPipelines.length === 0 ? (
                    <div className="rounded-surface border border-dashed border-line bg-canvas p-8 text-center space-y-2">
                      <BarChart3 className="h-8 w-8 text-ink-faint mx-auto" />
                      <p className="text-xs font-medium text-gray-700">No widgets or pipelines added to this section yet</p>
                      <p className="text-xs text-ink-faint max-w-sm mx-auto">
                        Click below to configure your first KPI card, pie/donut chart, bar chart, line chart, or conversion funnel.
                      </p>
                      {onAddPipeline && (
                        <button
                          type="button"
                          onClick={() => onAddPipeline(editingSectionId)}
                          className="ui-btn ui-btn-primary mt-2"
                        >
                          <Plus className="h-4 w-4" />
                          Add First Widget
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {currentPipelines.map((pipe, index) => {
                        const displayLabel = DISPLAY_TYPE_LABELS[pipe.displayType] || pipe.displayType;
                        const metricLabel = METRIC_TYPE_LABELS[pipe.metricType] || pipe.metricType;
                        const filtersCount = pipe.filtersJson?.length || 0;

                        return (
                          <div
                            key={pipe.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-surface border border-line bg-canvas p-4 hover:bg-accent-faint hover:border-accent/30 transition-colors"
                          >
                            <div className="flex items-start gap-3">
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-control bg-gray-200 text-xs font-semibold text-gray-700 mt-0.5">
                                {index + 1}
                              </span>
                              <div>
                                <h5 className="text-xs font-semibold text-ink">{pipe.name}</h5>
                                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                  <span className="inline-flex items-center gap-1 rounded-md bg-accent-soft px-2 py-0.5 text-xs font-medium text-emerald-800 border border-accent/30">
                                    <PieChart className="h-2.5 w-2.5" />
                                    {displayLabel}
                                  </span>
                                  <span className="inline-flex items-center gap-1 rounded-md bg-canvas px-2 py-0.5 text-xs font-medium text-emerald-800 border border-line">
                                    <Tag className="h-2.5 w-2.5" />
                                    {metricLabel}
                                  </span>
                                  {filtersCount > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-canvas px-2 py-0.5 text-xs font-medium text-emerald-800 border border-line">
                                      {filtersCount} {filtersCount === 1 ? 'Filter' : 'Filters'} ({pipe.filterLogic || 'AND'})
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 self-end sm:self-center">
                              {onEditPipeline && (
                                <button
                                  type="button"
                                  onClick={() => onEditPipeline(pipe)}
                                  className="ui-btn ui-btn-secondary"
                                >
                                  <Pencil className="h-3.5 w-3.5 text-emerald-700" />
                                  Edit Widget
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteSinglePipeline(pipe)}
                                className="ui-icon-btn h-8 w-8"
                                title="Delete widget"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  className="ui-btn ui-btn-secondary"
                >
                  Back to Sections List
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs text-ink-faint">
                  Existing Pipeline Sections ({sections.length})
                </h4>
                <button
                  type="button"
                  onClick={startCreate}
                  className="ui-btn ui-btn-primary"
                >
                  <Plus className="h-4 w-4" />
                  New Section
                </button>
              </div>

              {sections.length === 0 ? (
                <div className="rounded-surface border border-dashed border-line p-8 text-center bg-canvas">
                  <p className="text-xs font-medium text-ink-soft">No custom sections created yet</p>
                  <button
                    type="button"
                    onClick={startCreate}
                    className="ui-btn ui-btn-primary mt-3"
                  >
                    Create First Section
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {sections.map((sec) => (
                    <div
                      key={sec.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 ui-surface p-4 hover:border-gray-300 transition-colors"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <h5 className="text-sm font-semibold text-ink">{sec.name}</h5>
                          <span className="rounded-full bg-accent-faint px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-accent/30">
                            {sec.pipelines.length} {sec.pipelines.length === 1 ? 'Widget' : 'Widgets'}
                          </span>
                        </div>
                        {sec.description && (
                          <p className="text-xs text-ink-faint mt-0.5">{sec.description}</p>
                        )}
                        <p className="text-xs text-ink-faint mt-1">
                          Grid Layout: {sec.layoutType} • Visibility: {sec.visibilityType}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 self-end sm:self-center">
                        {onAddPipeline && (
                          <button
                            type="button"
                            onClick={() => onAddPipeline(sec.id)}
                            className="ui-btn ui-btn-secondary"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add Widget
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => startEdit(sec)}
                          className="ui-icon-btn h-8 w-8"
                          title="Edit Section & Widgets"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingSection(sec)}
                          className="ui-icon-btn h-8 w-8"
                          title="Delete Section"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </DialogFrame>
    </AnimatePresence>
  );

  return modalNode;
};

export default SectionManagerModal;
