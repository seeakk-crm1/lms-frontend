import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageSquare,
  Plus,
  Edit2,
  Trash2,
  Eye,
  CheckCircle2,
  XCircle,
  X,
  Search,
  Tag,
  Clock,
  User as UserIcon,
  Sparkles,
  Loader2,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  useCreateWhatsAppTemplateMutation,
  useDeleteWhatsAppTemplateMutation,
  useUpdateWhatsAppTemplateMutation,
  useWhatsAppTemplatesQuery,
} from '../../hooks/useWhatsAppTemplates';
import type {
  WhatsAppTemplate,
  WhatsAppTemplateCategory,
  WhatsAppTemplateStatus,
} from '../../types/whatsappTemplate.types';
import {
  renderWhatsAppTemplate,
  SAMPLE_PREVIEW_CONTEXT,
  WHATSAPP_TEMPLATE_VARIABLES,
} from '../../utils/renderWhatsAppTemplate';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import DialogFrame from '../../components/common/DialogFrame';
import useAuthStore from '../../store/useAuthStore';
import { hasPermission } from '../../utils/permissions';

const CATEGORIES: WhatsAppTemplateCategory[] = [
  'Follow-up',
  'Welcome',
  'Meeting',
  'Quotation',
  'Payment',
  'New Enquiry',
  'Thank You',
  'General',
  'Custom',
];

// SEEAKK sends these to customers by itself, so the server lets only administrators change them
const AUTOMATIC_CATEGORIES: WhatsAppTemplateCategory[] = ['Welcome', 'Thank You'];
const ADMIN_ONLY = 'Sent to customers automatically. Only an administrator (system configuration permission) can change it.';

export const WhatsAppTemplatesPage: React.FC = () => {
  const canManageAutomatic = useAuthStore((state) => hasPermission(state.user, 'SYSTEM_CONFIG'));
  const canChange = (tpl: WhatsAppTemplate) => canManageAutomatic || !AUTOMATIC_CATEGORIES.includes(tpl.category);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<WhatsAppTemplate | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<WhatsAppTemplate | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [category, setCategory] = useState<WhatsAppTemplateCategory>('Follow-up');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<WhatsAppTemplateStatus>('ACTIVE');

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const { data: templates = [], isLoading } = useWhatsAppTemplatesQuery();
  const createMutation = useCreateWhatsAppTemplateMutation();
  const updateMutation = useUpdateWhatsAppTemplateMutation();
  const deleteMutation = useDeleteWhatsAppTemplateMutation();

  const activeWelcome = templates.find((tpl) => tpl.category === 'Welcome' && tpl.status === 'ACTIVE');
  // New Welcome templates, and templates changed into one, start inactive so they never replace the active one by surprise
  const welcomeStartsInactive = category === 'Welcome' && (!editingTemplate || editingTemplate.category !== 'Welcome');

  const handleOpenCreateModal = () => {
    setEditingTemplate(null);
    setName('');
    setCategory('Follow-up');
    setMessage(
      'Hi {{lead_name}},\n\nJust following up regarding your enquiry.\n\nPlease let me know a convenient time to connect.\n\nRegards,\n{{assigned_user}}',
    );
    setStatus('ACTIVE');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (tpl: WhatsAppTemplate) => {
    setEditingTemplate(tpl);
    setName(tpl.name);
    setCategory(tpl.category);
    setMessage(tpl.message);
    setStatus(tpl.status);
    setIsModalOpen(true);
  };

  const handleInsertVariable = (varCode: string) => {
    if (!textareaRef.current) {
      setMessage((prev) => prev + varCode);
      return;
    }

    const input = textareaRef.current;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const newText = message.substring(0, start) + varCode + message.substring(end);
    setMessage(newText);

    setTimeout(() => {
      input.focus();
      input.setSelectionRange(start + varCode.length, start + varCode.length);
    }, 50);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Template name is required');
      return;
    }
    if (!message.trim()) {
      toast.error('Message content is required');
      return;
    }
    if (message.length > 1000) {
      toast.error('Message content cannot exceed 1000 characters');
      return;
    }

    if (editingTemplate) {
      await updateMutation.mutateAsync({
        id: editingTemplate.id,
        payload: {
          name: name.trim(),
          category,
          message: message.trim(),
          // A template that becomes a Welcome template starts inactive (the server applies the same rule)
          status: welcomeStartsInactive ? 'INACTIVE' : status,
        },
      });
    } else {
      await createMutation.mutateAsync({
        name: name.trim(),
        category,
        message: message.trim(),
        status: welcomeStartsInactive ? 'INACTIVE' : status,
      });
    }
    setIsModalOpen(false);
  };

  const handleToggleStatus = async (tpl: WhatsAppTemplate) => {
    const newStatus: WhatsAppTemplateStatus = tpl.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const replaced = tpl.category === 'Welcome' && newStatus === 'ACTIVE' && activeWelcome && activeWelcome.id !== tpl.id ? activeWelcome : null;
    await updateMutation.mutateAsync({
      id: tpl.id,
      payload: { status: newStatus },
    });
    if (tpl.category === 'Welcome') {
      toast.success(
        newStatus === 'ACTIVE'
          ? `"${tpl.name}" is now sent to customers who start a new WhatsApp chat.${replaced ? ` "${replaced.name}" was deactivated.` : ''}`
          : 'No welcome message is sent until you activate a Welcome template.',
      );
    }
  };

  const handleDelete = async (tpl: WhatsAppTemplate) => {
    if (window.confirm(`Are you sure you want to delete template "${tpl.name}"?`)) {
      await deleteMutation.mutateAsync(tpl.id);
    }
  };

  const filteredTemplates = templates.filter((tpl) => {
    const matchesSearch =
      tpl.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tpl.message.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCat = selectedCategory === 'ALL' || tpl.category === selectedCategory;
    return matchesSearch && matchesCat;
  });

  return (
    <DashboardLayout>
      <div className="flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar relative p-4 md:p-8">
        <div className="max-w-[1400px] mx-auto w-full space-y-6 md:space-y-8">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line pb-5">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3">
                <span className="ui-kpi-icon">
                  <MessageSquare className="h-5 w-5" />
                </span>
                <h1 className="ui-page-title">
                  WhatsApp Templates
                </h1>
              </div>
              <p className="mt-1.5 text-xs sm:text-sm font-medium text-ink-faint max-w-2xl">
                Create reusable WhatsApp messages that can be attached to follow-ups and opened when the follow-up becomes due.
              </p>
            </div>

            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="ui-btn ui-btn-primary shrink-0 self-start sm:self-center"
            >
              <Plus className="h-4 w-4" />
              Create Template
            </button>
          </div>

          {/* Automatic welcome reply */}
          <div data-testid="welcome-status" className="ui-surface flex items-start gap-3 p-4 text-sm">
            <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-800" aria-hidden="true" />
            <p className="text-ink-soft">
              <span className="font-medium text-ink">Welcome message: </span>
              {activeWelcome
                ? <>"{activeWelcome.name}" is the active one. It is sent, once, to a customer who starts a new WhatsApp chat, if an administrator switched that on in WhatsApp settings.</>
                : <>none active. Create a template in the Welcome category and activate it, then switch on the welcome in WhatsApp settings. Only one can be active.</>}
            </p>
          </div>

          {/* Filters Toolbar */}
          <div className="ui-surface flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4">
            <div className="relative w-full lg:w-80 shrink-0">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-faint" />
              <input
                type="text"
                placeholder="Search templates..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="ui-input pl-10"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategory('ALL')}
                className={`rounded-control px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  selectedCategory === 'ALL'
                    ? 'bg-accent-soft text-emerald-900'
                    : 'text-ink-soft hover:bg-accent-faint hover:text-ink'
                }`}
              >
                All Categories
              </button>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-control px-3 py-1.5 text-sm font-medium transition-colors ${
                    selectedCategory === cat
                      ? 'bg-accent-soft text-emerald-900'
                      : 'text-ink-soft hover:bg-accent-faint hover:text-ink'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Template List Grid */}
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16 text-ink-faint space-y-3">
              <Loader2 className="h-8 w-8 animate-spin text-emerald-800" />
              <p className="text-sm font-medium">Loading templates...</p>
            </div>
          ) : filteredTemplates.length === 0 ? (
            <div className="rounded-surface border border-dashed border-gray-300 bg-white p-12 text-center">
              <MessageSquare className="h-12 w-12 text-gray-300 mx-auto mb-3" />
              <h3 className="ui-section-title">No templates found</h3>
              <p className="text-sm text-ink-faint mt-1 max-w-md mx-auto">
                {searchTerm || selectedCategory !== 'ALL'
                  ? 'Try adjusting your search or category filter.'
                  : 'Get started by creating your first WhatsApp follow-up reminder template.'}
              </p>
              {!searchTerm && selectedCategory === 'ALL' && (
                <button
                  type="button"
                  onClick={handleOpenCreateModal}
                  className="ui-btn ui-btn-primary mt-4"
                >
                  <Plus className="h-4 w-4" /> Create Template
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filteredTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  data-template-name={tpl.name}
                  className="ui-surface group flex flex-col justify-between p-5 h-full"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="min-w-0 flex-1">
                        <h3 className="ui-section-title truncate">
                          {tpl.name}
                        </h3>
                        {tpl.category === 'Welcome' && tpl.status === 'ACTIVE' && (
                          <span className="mt-1 inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">Active welcome reply</span>
                        )}
                        <span className="ui-chip mt-1">
                          <Tag className="h-3 w-3" />
                          {tpl.category}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(tpl)}
                        disabled={!canChange(tpl)}
                        title={!canChange(tpl) ? ADMIN_ONLY : tpl.category === 'Welcome' && tpl.status === 'INACTIVE' && activeWelcome ? 'Activating will replace the current active welcome template' : 'Click to toggle status'}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium border transition-colors shrink-0 disabled:cursor-not-allowed ${
                          tpl.status === 'ACTIVE'
                            ? 'bg-accent-faint text-emerald-800 border-accent/40 hover:bg-accent-soft'
                            : 'bg-gray-100 text-ink-soft border-line hover:bg-gray-200'
                        }`}
                      >
                        {tpl.status === 'ACTIVE' ? (
                          <>
                            <CheckCircle2 className="h-3 w-3 text-emerald-800" /> Active
                          </>
                        ) : (
                          <>
                            <XCircle className="h-3 w-3 text-ink-faint" /> Inactive
                          </>
                        )}
                      </button>
                    </div>

                    {/* Short Message Preview */}
                    <div className="rounded-surface bg-canvas p-3.5 border border-line mb-4">
                      <p className="text-xs text-gray-700 font-medium line-clamp-3 leading-relaxed whitespace-pre-wrap">
                        {tpl.message}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-line space-y-3">
                    <div className="flex items-center justify-between text-xs text-ink-faint font-medium">
                      <span className="flex items-center gap-1 truncate">
                        <UserIcon className="h-3 w-3 shrink-0" /> {tpl.createdBy?.name || 'System'}
                      </span>
                      <span className="flex items-center gap-1 shrink-0">
                        <Clock className="h-3 w-3" /> {format(new Date(tpl.updatedAt), 'dd MMM yyyy')}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setPreviewTemplate(tpl)}
                        className="ui-icon-btn"
                        title="Preview Template"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      {canChange(tpl) ? <>
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(tpl)}
                        className="ui-icon-btn"
                        title="Edit Template"
                        aria-label="Edit Template"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(tpl)}
                        className="ui-icon-btn"
                        title={tpl.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        aria-label={tpl.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                      >
                        {tpl.status === 'ACTIVE' ? <XCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(tpl)}
                        className="ui-icon-btn hover:bg-red-50 hover:text-red-700"
                        title="Delete Template"
                        aria-label="Delete Template"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                      </> : <span className="text-xs text-ink-faint" data-testid="template-admin-only">{ADMIN_ONLY}</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Create / Edit Form Modal */}
          <AnimatePresence>
            {isModalOpen && (
              <DialogFrame
                labelledBy="whatsapp-template-title"
                className="flex max-w-4xl flex-col overflow-hidden"
              >
                {/* Modal Header */}
                <div className="flex items-center justify-between border-b border-line px-6 py-5 bg-white sticky top-0 z-10">
                  <div className="flex items-center gap-3">
                    <span className="p-2 rounded-control bg-accent-soft text-emerald-800">
                      <MessageSquare className="h-5 w-5" />
                    </span>
                    <h2 id="whatsapp-template-title" className="ui-section-title">
                      {editingTemplate ? 'Edit WhatsApp Template' : 'Create WhatsApp Template'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="ui-icon-btn" aria-label="Close template form"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={handleSubmitForm} className="p-6 space-y-6">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Left Column: Form Controls */}
                    <div className="lg:col-span-7 space-y-5">
                      <div>
                        <label className="ui-label block mb-1.5">
                          Template Name *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Follow-up Reminder"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="ui-input"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="ui-label block mb-1.5">
                            Category *
                          </label>
                          <select
                            value={category}
                            onChange={(e) => setCategory(e.target.value as WhatsAppTemplateCategory)}
                            className="ui-input"
                          >
                            {CATEGORIES.filter((cat) => canManageAutomatic || !AUTOMATIC_CATEGORIES.includes(cat)).map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="ui-label block mb-1.5">
                            Status
                          </label>
                          <select
                            value={welcomeStartsInactive ? 'INACTIVE' : status}
                            onChange={(e) => setStatus(e.target.value as WhatsAppTemplateStatus)}
                            disabled={welcomeStartsInactive}
                            aria-label="Status"
                            className="ui-input"
                          >
                            <option value="ACTIVE">Active</option>
                            <option value="INACTIVE">Inactive</option>
                          </select>
                          {welcomeStartsInactive && (
                            <p className="mt-1 text-xs text-ink-faint">Saved as inactive. Activate it from the list when it is ready.</p>
                          )}
                          {!welcomeStartsInactive && category === 'Welcome' && status === 'ACTIVE' && activeWelcome && activeWelcome.id !== editingTemplate?.id && (
                            <p className="mt-1 text-xs text-amber-800">Saving as active replaces "{activeWelcome.name}".</p>
                          )}
                        </div>
                      </div>

                      {/* Clickable Variable Chips */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label className="ui-label block">
                            Insert Variables
                          </label>
                          <span className="text-xs font-medium text-ink-faint">
                            Click chip to insert at cursor
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {WHATSAPP_TEMPLATE_VARIABLES.map((item) => (
                            <button
                              key={item.variable}
                              type="button"
                              onClick={() => handleInsertVariable(item.variable)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-emerald-800 transition-colors hover:bg-accent/45"
                            >
                              <Plus className="h-3 w-3" />
                              {item.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Textarea Message Editor */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="ui-label block">
                            Message *
                          </label>
                          <span
                            className={`text-xs font-medium ${
                              message.length > 1000 ? 'text-red-700' : 'text-ink-faint'
                            }`}
                          >
                            {message.length} / 1000
                          </span>
                        </div>
                        <textarea
                          ref={textareaRef}
                          required
                          rows={7}
                          maxLength={1000}
                          placeholder="Write message template here..."
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                          className="ui-input leading-relaxed"
                        />
                      </div>
                    </div>

                    {/* Right Column: Live Preview */}
                    <div className="lg:col-span-5 flex flex-col">
                      <label className="ui-label block mb-1.5 flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-emerald-800" />
                        Live WhatsApp Preview
                      </label>
                      <div className="flex-1 rounded-surface bg-[#efeae2] p-4 border border-line flex flex-col justify-between min-h-[320px] relative overflow-hidden">
                        {/* Simulated WhatsApp Header */}
                        <div className="flex items-center gap-3 bg-[#075e54] text-white px-4 py-2.5 -mx-4 -mt-4 mb-4">
                          <div className="h-8 w-8 rounded-full bg-accent-soft text-emerald-900 font-medium flex items-center justify-center text-xs">
                            AK
                          </div>
                          <div>
                            <p className="text-xs font-medium leading-tight">Ahmed Khan (Sample)</p>
                            <p className="text-xs text-white/80">online</p>
                          </div>
                        </div>

                        {/* WhatsApp Bubble */}
                        <div className="max-w-[88%] self-end bg-[#dcf8c6] text-ink p-3.5 rounded-surface rounded-tr-none space-y-2 border border-accent/40">
                          <p className="text-xs font-normal whitespace-pre-wrap leading-relaxed">
                            {renderWhatsAppTemplate(message, SAMPLE_PREVIEW_CONTEXT) || (
                              <span className="text-ink-faint italic">
                                Your rendered message preview will appear here...
                              </span>
                            )}
                          </p>
                          <div className="text-xs text-emerald-800 text-right font-medium">
                            {format(new Date(), 'hh:mm a')} ✓✓
                          </div>
                        </div>

                        <div className="mt-4 pt-3 border-t border-gray-300 text-xs text-ink-soft font-medium text-center">
                          Uses safe sample data for live preview.
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Modal Actions */}
                  <div className="flex items-center justify-end gap-3 pt-4 border-t border-line">
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="ui-btn ui-btn-secondary"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={createMutation.isPending || updateMutation.isPending}
                      className="ui-btn ui-btn-primary"
                    >
                      {(createMutation.isPending || updateMutation.isPending) && (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      )}
                      {editingTemplate ? 'Save Changes' : 'Create Template'}
                    </button>
                  </div>
                </form>
              </DialogFrame>
            )}
          </AnimatePresence>

          {/* Readonly Preview Modal */}
          <AnimatePresence>
            {previewTemplate && (
              <DialogFrame
                labelledBy="whatsapp-preview-title"
                className="max-w-lg space-y-4 p-6"
              >
                <div className="flex items-center justify-between border-b border-line pb-3">
                  <div>
                    <h3 id="whatsapp-preview-title" className="ui-section-title">{previewTemplate.name}</h3>
                    <span className="text-xs font-medium text-emerald-800">{previewTemplate.category}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewTemplate(null)}
                    className="ui-icon-btn" aria-label="Close template preview"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-ink-faint">Raw Template</p>
                  <p className="rounded-control bg-canvas p-3 text-xs font-mono text-ink border border-line whitespace-pre-wrap">
                    {previewTemplate.message}
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-ink-faint">
                    Rendered Preview (Sample Data)
                  </p>
                  <div className="rounded-surface bg-[#efeae2] p-4 border border-line">
                    <div className="max-w-[90%] ml-auto bg-[#dcf8c6] text-ink p-3 rounded-surface rounded-tr-none text-xs whitespace-pre-wrap leading-relaxed">
                      {renderWhatsAppTemplate(previewTemplate.message, SAMPLE_PREVIEW_CONTEXT)}
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setPreviewTemplate(null)}
                    className="ui-btn ui-btn-primary"
                  >
                    Close
                  </button>
                </div>
              </DialogFrame>
            )}
          </AnimatePresence>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default WhatsAppTemplatesPage;
