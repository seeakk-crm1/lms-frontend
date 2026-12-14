import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  MessageSquare,
  FileText,
  Edit3,
  X,
  ArrowLeft,
  Search,
  Check,
  Tag,
  AlertTriangle,
  ExternalLink,
  Send,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import useAuthStore from '../../store/useAuthStore';
import { hasAnyPermission } from '../../utils/permission.util';
import { useRecordWhatsAppOpenedMutation, useWhatsAppTemplatesQuery } from '../../hooks/useWhatsAppTemplates';
import type { WhatsAppTemplate } from '../../types/whatsappTemplate.types';
import { renderWhatsAppTemplate } from '../../utils/renderWhatsAppTemplate';
import { normalizePhoneForWhatsApp, buildWhatsAppUrl, openWhatsAppChat } from '../../utils/whatsapp';
import DialogFrame from './DialogFrame';
import { OVERLAY_Z_INDEX } from '../../constants/overlayZIndex';

export type WhatsAppComposerMode = 'CHOICE' | 'SELECT_TEMPLATE' | 'PREVIEW_TEMPLATE' | 'DIRECT_MESSAGE';

export interface WhatsAppMessageComposerModalProps {
  isOpen: boolean;
  onClose: () => void;
  phone?: string | null;
  lead?: any;
  followup?: any;
  source?: string;
  audit?: any;
}

export const WhatsAppMessageComposerModal: React.FC<WhatsAppMessageComposerModalProps> = ({
  isOpen,
  onClose,
  phone,
  lead,
  followup,
  source = 'Lead List',
  audit,
}) => {
  const { user } = useAuthStore();
  const recordOpenedMut = useRecordWhatsAppOpenedMutation();

  const [mode, setMode] = useState<WhatsAppComposerMode>('CHOICE');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<WhatsAppTemplate | null>(null);
  const [renderedMessage, setRenderedMessage] = useState('');
  const [directMessage, setDirectMessage] = useState('');

  const canManageTemplates = hasAnyPermission(user?.permissions || [], [
    'WHATSAPP_TEMPLATES_CREATE',
    'SYSTEM_CONFIG',
    'manage_followup_settings',
  ]);

  const { data: templates = [], isLoading: isLoadingTemplates } = useWhatsAppTemplatesQuery('ACTIVE', isOpen);

  const rawPhone = phone || lead?.phone || lead?.leadPhone || followup?.leadPhone || null;
  const leadName = lead?.name || lead?.leadName || followup?.leadName || audit?.entityName || 'Lead';
  const companyName = lead?.companyName || lead?.leadCompanyName || followup?.leadCompanyName || '';
  const assignedUserName = lead?.assignedTo?.displayName || lead?.assignedUserName || followup?.assignedUserName || user?.displayName || user?.name || '';
  const leadStageName = lead?.stage?.name || lead?.leadStage?.name || followup?.leadStage?.name || '';

  const normalizedPhone = useMemo(() => normalizePhoneForWhatsApp(rawPhone), [rawPhone]);
  const hasValidPhone = Boolean(normalizedPhone);

  const followupContext = useMemo(() => {
    const scheduledAtRaw = followup?.scheduledAt || lead?.nextFollowUpDate || lead?.scheduledAt;
    if (!scheduledAtRaw) {
      return { followupDate: '', followupTime: '' };
    }
    try {
      const dt = new Date(scheduledAtRaw);
      if (Number.isNaN(dt.getTime())) {
        return { followupDate: '', followupTime: '' };
      }
      return {
        followupDate: format(dt, 'dd MMM yyyy'),
        followupTime: format(dt, 'hh:mm a'),
      };
    } catch {
      return { followupDate: '', followupTime: '' };
    }
  }, [followup, lead]);

  const renderContext = useMemo(
    () => ({
      leadName,
      mobile: rawPhone || '',
      assignedUser: assignedUserName,
      companyName,
      followupDate: followupContext.followupDate,
      followupTime: followupContext.followupTime,
      leadStage: leadStageName,
    }),
    [leadName, rawPhone, assignedUserName, companyName, followupContext, leadStageName]
  );

  const handleSelectTemplate = (tpl: WhatsAppTemplate, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    setSelectedTemplate(tpl);
    const compiled = renderWhatsAppTemplate(tpl.message, renderContext, { emptyFallback: '' });
    setRenderedMessage(compiled);
    setMode('PREVIEW_TEMPLATE');
  };

  const handleReset = () => {
    setMode('CHOICE');
    setSearchTerm('');
    setSelectedTemplate(null);
    setRenderedMessage('');
    setDirectMessage('');
  };

  const handleClose = (e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    handleReset();
    onClose();
  };

  const handleOpenWhatsApp = (messageText: string, isTemplateMode: boolean, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }

    if (!hasValidPhone) {
      toast.error('Unable to open WhatsApp. Please update the lead\'s mobile number.');
      return;
    }
    if (!messageText.trim()) {
      toast.error('Please enter a message before opening WhatsApp.');
      return;
    }

    const opened = openWhatsAppChat(rawPhone, { message: messageText.trim() });
    if (!opened) {
      toast.error('Failed to open WhatsApp window.');
      return;
    }

    // Fire audit logging
    const leadId = lead?.id || followup?.leadId || audit?.entityId;
    const followUpId = followup?.id;

    recordOpenedMut.mutate({
      leadId,
      followUpId,
      mode: isTemplateMode ? 'TEMPLATE' : 'DIRECT',
      templateName: isTemplateMode ? selectedTemplate?.name || 'Template' : undefined,
      source,
    });

    handleClose();
  };

  const filteredTemplates = useMemo(() => {
    if (!searchTerm.trim()) return templates;
    const term = searchTerm.toLowerCase();
    return templates.filter(
      (t) => t.name.toLowerCase().includes(term) || t.category.toLowerCase().includes(term)
    );
  }, [templates, searchTerm]);

  // Handle ESC key cleanly
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  if (!isOpen) return null;

  const modalNode = (
    <AnimatePresence>
      <DialogFrame
        labelledBy="whats-app-message-composer-modal-title"
        zIndex={OVERLAY_Z_INDEX.CRITICAL_MODAL}
        onDismiss={handleClose}
        dismissOnEscape={false}
        isolatePointer
        className="max-w-lg overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-6 py-4 bg-white sticky top-0 z-10">
          <div className="flex items-center gap-3">
            {mode !== 'CHOICE' ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  if (mode === 'PREVIEW_TEMPLATE') setMode('SELECT_TEMPLATE');
                  else setMode('CHOICE');
                }}
                className="ui-icon-btn h-8 w-8"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            ) : (
              <span className="ui-kpi-icon">
                <MessageSquare className="h-5 w-5" />
              </span>
            )}
            <div>
              <h3 id="whats-app-message-composer-modal-title" className="text-base font-semibold text-ink leading-tight">
                {mode === 'CHOICE' && 'Send WhatsApp Message'}
                {mode === 'SELECT_TEMPLATE' && 'Select WhatsApp Template'}
                {mode === 'PREVIEW_TEMPLATE' && 'WhatsApp Message Preview'}
                {mode === 'DIRECT_MESSAGE' && 'Direct WhatsApp Message'}
              </h3>
              <p className="text-xs text-ink-faint">
                {leadName} {rawPhone ? `• ${rawPhone}` : ''}
              </p>
            </div>
          </div>

          <button aria-label="Close"
            type="button"
            onClick={handleClose}
            className="ui-icon-btn h-8 w-8"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Invalid Phone Warning Banner */}
        {!hasValidPhone && (
          <div className="bg-amber-50 px-6 py-3 border-b border-amber-200 flex items-center gap-2.5 text-amber-800 text-xs font-medium">
            <AlertTriangle className="h-4 w-4 text-amber-700 flex-shrink-0" />
            <span>WhatsApp number unavailable. Please update lead's mobile number.</span>
          </div>
        )}

        {/* Body Content by Mode */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {/* MODE 1: CHOICE */}
          {mode === 'CHOICE' && (
            <div className="space-y-4">
              <p className="text-xs text-ink-faint">
                How would you like to continue?
              </p>

              <div className="grid grid-cols-1 gap-3.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    setMode('SELECT_TEMPLATE');
                  }}
                  className="group flex items-start gap-4 rounded-surface border border-accent/30 bg-canvas p-4 text-left hover:bg-accent-faint hover:border-emerald-300 transition-colors"
                >
                  <span className="p-3 rounded-control bg-brand text-white group-hover:scale-105 transition-transform">
                    <Sparkles className="h-5 w-5" />
                  </span>
                  <div className="flex-1">
                    <h4 className="text-sm font-semibold text-ink group-hover:text-emerald-800">
                      Use Template
                    </h4>
                    <p className="text-xs font-medium text-ink-soft mt-0.5 leading-relaxed">
                      Choose a saved WhatsApp template and personalize it automatically with lead details.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    setMode('DIRECT_MESSAGE');
                  }}
                  className="group flex items-start gap-4 ui-surface p-4 text-left hover:bg-accent-faint hover:border-gray-300 transition-colors"
                >
                  <span className="p-3 rounded-control bg-brand text-white group-hover:scale-105 transition-transform">
                    <Edit3 className="h-5 w-5" />
                  </span>
                  <div className="flex-1">
                    <h4 className="text-sm font-semibold text-ink">Write Message</h4>
                    <p className="text-xs font-medium text-ink-soft mt-0.5 leading-relaxed">
                      Write a message directly to the lead without using a saved template.
                    </p>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* MODE 2: SELECT TEMPLATE */}
          {mode === 'SELECT_TEMPLATE' && (
            <div className="space-y-4">
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-faint" />
                <input
                  type="text"
                  placeholder="Search templates by name or category..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                  className="ui-input pl-10 pr-4"
                />
              </div>

              {isLoadingTemplates ? (
                <div className="flex flex-col items-center justify-center py-10 text-ink-faint space-y-2">
                  <Loader2 className="h-6 w-6 animate-spin text-emerald-700" />
                  <p className="text-xs font-semibold">Loading active templates...</p>
                </div>
              ) : filteredTemplates.length === 0 ? (
                <div className="rounded-surface border border-dashed border-gray-300 bg-canvas p-8 text-center space-y-3">
                  <MessageSquare className="h-10 w-10 text-ink-faint mx-auto" />
                  <div>
                    <p className="text-xs font-medium text-ink">
                      {searchTerm ? 'No templates match your search.' : 'No active WhatsApp templates available.'}
                    </p>
                    <p className="text-xs text-ink-faint mt-1">
                      You can write a direct message instead.
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        setMode('DIRECT_MESSAGE');
                      }}
                      className="ui-btn ui-btn-primary"
                    >
                      Write Direct Message
                    </button>
                    {canManageTemplates && (
                      <Link
                        to="/settings/whatsapp-templates"
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="ui-btn ui-btn-secondary"
                      >
                        Manage Templates <ExternalLink className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                  {filteredTemplates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={(e) => handleSelectTemplate(tpl, e)}
                      className="w-full group flex flex-col ui-surface p-3.5 text-left hover:border-emerald-500 hover:bg-accent-faint transition-colors"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-semibold text-ink group-hover:text-emerald-700">
                          {tpl.name}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md bg-accent-soft px-2 py-0.5 text-xs font-medium text-emerald-800">
                          <Tag className="h-2.5 w-2.5" />
                          {tpl.category}
                        </span>
                      </div>
                      <p className="text-xs text-ink-soft line-clamp-2 leading-relaxed whitespace-pre-wrap">
                        {tpl.message}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* MODE 3: PREVIEW TEMPLATE */}
          {mode === 'PREVIEW_TEMPLATE' && selectedTemplate && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs border-b border-line pb-2">
                <span className="text-ink-faint">Template:</span>
                <span className="font-semibold text-emerald-700 bg-accent-faint px-2.5 py-0.5 rounded-full border border-accent/30">
                  {selectedTemplate.name} ({selectedTemplate.category})
                </span>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="ui-label block">
                    Rendered Message (Editable Preview)
                  </label>
                  <span className="text-xs text-ink-faint">
                    Edits apply to this chat only
                  </span>
                </div>
                <div className="rounded-surface bg-[#efeae2] p-3.5 border border-line">
                  <div className="bg-[#dcf8c6] text-ink p-3 rounded-surface rounded-tr-none border border-accent/30">
                    <textarea
                      rows={6}
                      value={renderedMessage}
                      onChange={(e) => setRenderedMessage(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                      className="w-full bg-transparent text-xs font-medium text-ink border-none outline-none resize-y leading-relaxed font-sans focus:ring-0 p-0"
                    />
                    <div className="text-xs text-emerald-800 text-right font-semibold mt-1">
                      {format(new Date(), 'hh:mm a')} ✓✓
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODE 4: DIRECT MESSAGE */}
          {mode === 'DIRECT_MESSAGE' && (
            <div className="space-y-3.5">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="ui-label block">
                    Message Content *
                  </label>
                  <span
                    className={`text-xs font-medium ${
                      directMessage.length > 1000 ? 'text-red-700' : 'text-ink-faint'
                    }`}
                  >
                    {directMessage.length} / 1000
                  </span>
                </div>
                <textarea
                  rows={7}
                  maxLength={1000}
                  placeholder="Type your message here..."
                  value={directMessage}
                  onChange={(e) => setDirectMessage(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                  className="ui-input"
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-line px-6 py-4 bg-white sticky bottom-0 z-10">
          <button
            type="button"
            onClick={handleClose}
            className="ui-btn ui-btn-secondary"
          >
            Cancel
          </button>

          {mode === 'PREVIEW_TEMPLATE' && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  setMode('SELECT_TEMPLATE');
                }}
                className="ui-btn ui-btn-secondary"
              >
                Back
              </button>
              <button
                type="button"
                disabled={!hasValidPhone || !renderedMessage.trim() || recordOpenedMut.isPending}
                onClick={(e) => handleOpenWhatsApp(renderedMessage, true, e)}
                className="ui-btn ui-btn-primary"
              >
                {recordOpenedMut.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Open WhatsApp
              </button>
            </div>
          )}

          {mode === 'DIRECT_MESSAGE' && (
            <button
              type="button"
              disabled={!hasValidPhone || !directMessage.trim() || recordOpenedMut.isPending}
              onClick={(e) => handleOpenWhatsApp(directMessage, false, e)}
              className="ui-btn ui-btn-primary"
            >
              {recordOpenedMut.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Open WhatsApp
            </button>
          )}
        </div>
      </DialogFrame>
    </AnimatePresence>
  );

  return modalNode;
};

export default WhatsAppMessageComposerModal;
