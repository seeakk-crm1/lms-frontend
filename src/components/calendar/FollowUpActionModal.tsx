import React, { useMemo } from 'react';
import { AnimatePresence } from 'framer-motion';
import { CheckCircle2, Clock3, X, PhoneCall, Building2, Calendar, Tag, AlertCircle, FileText, ArrowRight, MessageSquare } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { formatFollowUpTypeLabel } from '../../modules/followups/followUpTypeUi';
import type { FollowUp } from '../../types/followup.types';
import WhatsAppActionButton from '../common/WhatsAppActionButton';
import { LEAD_WHATSAPP_PERMISSIONS } from '../../constants/whatsappPermissions';
import { formatPhoneWithFlag } from '../../utils/phoneUtils';
import LeadAvatar from '../../pages/leads/components/LeadAvatar';
import FollowUpContextCard from './FollowUpContextCard';
import { useFollowupWorkflowStore } from '../../store/followupWorkflowStore';
import { buildWhatsAppClickToChatUrl } from '../../utils/renderWhatsAppTemplate';
import { useRecordWhatsAppOpenedMutation } from '../../hooks/useWhatsAppTemplates';
import StageChip from '../common/StageChip';
import DialogFrame from '../common/DialogFrame';
import { OVERLAY_Z_INDEX } from '../../constants/overlayZIndex';

interface Props {
  isOpen: boolean;
  followUp: any; // Using any to accept both FollowUp and FollowUpReminderItem safely
  onClose: () => void;
  onOpenLead: (followUp: any) => void;
  onMarkCompleted: (followUp: any) => void;
  onSnooze: (followUp: any) => void;
  isMandatory?: boolean;
}

const getStatusColor = (status: string) => {
  switch (status.toUpperCase()) {
    case 'PENDING':
      return 'bg-amber-100 text-amber-700 border-amber-200';
    case 'COMPLETED':
      return 'bg-accent-soft text-emerald-800 border-accent/30';
    case 'EXTENDED':
      return 'bg-accent-soft text-emerald-800 border-accent/30';
    case 'OVERDUE':
      return 'bg-red-100 text-red-700 border-red-200';
    case 'CANCELLED':
      return 'bg-gray-100 text-gray-700 border-line';
    default:
      return 'bg-gray-100 text-gray-700 border-line';
  }
};

const FollowUpActionModal: React.FC<Props> = ({
  isOpen,
  followUp,
  onClose,
  onOpenLead,
  onMarkCompleted,
  onSnooze,
  isMandatory = true,
}) => {
  const recordWhatsAppOpenedMut = useRecordWhatsAppOpenedMutation();
  const isEditingFromFollowup = useFollowupWorkflowStore((state) => state.isEditingFromFollowup);
  const typeLabel = useMemo(() => (followUp ? formatFollowUpTypeLabel(followUp.type) : ''), [followUp]);
  const isCompleted = followUp?.status === 'COMPLETED';

  if (!isOpen || !followUp || isEditingFromFollowup) return null;

  // Extract fields whether it's FollowUp or FollowUpReminderItem
  const leadId = followUp.lead?.id || followUp.leadId;
  const leadName = followUp.lead?.name || followUp.leadName || 'Unknown Lead';
  const leadEmail = followUp.lead?.email || followUp.leadEmail;
  const leadCompany = followUp.lead?.companyName || followUp.leadCompanyName;
  const leadPhone = followUp.lead?.phone || followUp.leadPhone;
  const leadImage =
    followUp.lead?.profileImageUrl ||
    followUp.lead?.profileImage ||
    followUp.lead?.avatarUrl ||
    followUp.lead?.image ||
    followUp.profileImageUrl ||
    followUp.leadProfileImage ||
    followUp.image;
  const stageName = followUp.lead?.stage?.name || followUp.leadStage?.name;
  const stageColor = followUp.lead?.stage?.color || followUp.leadStage?.color || '#6b7280';

  const assignedUserName = followUp.assignedUserName || followUp.lead?.assignedTo?.name || 'Unassigned';
  const officeName = followUp.officeName || followUp.user?.office?.name || 'Not available';

  const originalDate = followUp.originalScheduledDate || followUp.previousFollowupDate || followUp.scheduledAt;
  const extendedDate = followUp.extendedDate || followUp.newFollowupDate;

  const latestNote = followUp.latestFollowupNote || followUp.recentDescription || followUp.description || 'No notes available';

  return (
    <AnimatePresence>
      <DialogFrame
        labelledBy="follow-up-action-modal-title"
        zIndex={OVERLAY_Z_INDEX.PAGE_MODAL + 20}
        onDismiss={isMandatory ? undefined : onClose}
        className="max-w-[600px] flex flex-col overflow-hidden"
      >
        {/* Top Header */}
        <div className="flex items-center justify-between gap-3 border-b border-line bg-white px-5 py-4 shrink-0 z-10 sticky top-0">
          <div>
            <h3 id="follow-up-action-modal-title" className="text-base font-semibold text-ink">Follow-up Reminder</h3>
          </div>
          {!isMandatory && (
            <button aria-label="Close" onClick={onClose} className="ui-icon-btn h-8 w-8">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="overflow-y-auto overflow-x-hidden p-5 flex-1 space-y-4 bg-canvas">
          {/* Lead Profile Header Card */}
          <div className="ui-surface p-5">
            <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-center justify-between">
              <div className="flex items-center gap-4">
                <LeadAvatar name={leadName} imageUrl={leadImage} className="h-16 w-16" textClassName="text-xl" />
                <div>
                  <h4 className="text-base font-semibold text-ink">{leadName}</h4>
                  {stageName && (
                    <StageChip name={stageName} color={stageColor} className="mt-1.5" />
                  )}
                </div>
              </div>

              {leadPhone ? (
                <div className="flex flex-col sm:items-end w-full sm:w-auto">
                  <p className="text-sm text-ink-faint mb-1">Phone Number</p>
                  <p className="text-base font-semibold text-ink">{formatPhoneWithFlag(leadPhone)}</p>
                  <div className="mt-3 flex items-center gap-2 w-full">
                    <a
                      href={`tel:${leadPhone.replace(/[^0-9+]/g, '')}`}
                      className="ui-btn ui-btn-secondary flex-1 sm:flex-none"
                    >
                      <PhoneCall className="h-4 w-4" />
                      Call
                    </a>
                    <div className="flex-1 sm:flex-none *:w-full *:justify-center *:rounded-full">
                      <WhatsAppActionButton
                        phone={leadPhone}
                        lead={followUp?.lead || { id: leadId, name: leadName, phone: leadPhone, companyName: leadCompany, stage: followUp?.leadStage }}
                        followup={followUp}
                        source="Follow-up Popup"
                        variant="cta"
                        stopPropagation={false}
                        requiredPermissions={LEAD_WHATSAPP_PERMISSIONS}
                        title="WhatsApp"
                        audit={{
                          entityType: 'FollowUp',
                          entityId: followUp.id,
                          entityName: leadName,
                        }}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-right hidden sm:block">
                  <p className="text-sm text-ink-faint">Phone Number</p>
                  <p className="text-ink-faint italic">No Phone Number</p>
                </div>
              )}
            </div>
          </div>

          {/* Customer Information */}
          <div className="ui-surface p-5">
            <h5 className="ui-section-title mb-3">Customer Information</h5>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-ink-faint">Customer Name</p>
                <p className="mt-1 font-medium text-ink">{leadName}</p>
              </div>
              <div>
                <p className="text-xs text-ink-faint">Company Name</p>
                <p className="mt-1 font-medium text-ink">{leadCompany || '-'}</p>
              </div>
              <div>
                <p className="text-xs text-ink-faint">Email</p>
                <p className="mt-1 font-medium text-ink truncate" title={leadEmail || ''}>{leadEmail || '-'}</p>
              </div>
            </div>
          </div>

          {/* Follow-up Details Grid */}
          <div className="ui-surface p-5">
            <h5 className="ui-section-title mb-4">Follow-up Details</h5>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-5 gap-x-4">
              <div className="flex items-center gap-3">
                <LeadAvatar name={assignedUserName} className="h-9 w-9" textClassName="text-sm" />
                <div>
                  <p className="text-xs text-ink-faint">Assigned User</p>
                  <p className="font-medium text-ink">{assignedUserName}</p>
                </div>
              </div>

              <div>
                <p className="flex items-center gap-1.5 text-xs text-ink-faint"><Building2 className="h-3.5 w-3.5" /> Office</p>
                <p className="mt-1 font-medium text-ink">{officeName}</p>
              </div>

              <div>
                <p className="flex items-center gap-1.5 text-xs text-ink-faint"><Tag className="h-3.5 w-3.5" /> Type</p>
                <p className="mt-1 font-medium text-ink">{typeLabel}</p>
              </div>

              <div>
                <p className="flex items-center gap-1.5 text-xs text-ink-faint"><AlertCircle className="h-3.5 w-3.5" /> Status</p>
                <span className={`mt-1 inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium border ${getStatusColor(followUp.status)}`}>
                  <span className="ui-code">{followUp.status?.replace(/_/g, ' ')}</span>
                </span>
              </div>

              <div>
                <p className="flex items-center gap-1.5 text-xs text-ink-faint"><Calendar className="h-3.5 w-3.5" /> Scheduled Time</p>
                <p className="mt-1 font-medium text-ink">{format(new Date(followUp.scheduledAt), 'dd MMM yyyy, hh:mm a')}</p>
              </div>

              {extendedDate ? (
                <div>
                  <p className="flex items-center gap-1.5 text-xs text-ink-faint"><Clock3 className="h-3.5 w-3.5" /> Original Date</p>
                  <p className="mt-1 text-ink-faint line-through decoration-gray-400">{format(new Date(originalDate), 'dd MMM yyyy, hh:mm a')}</p>
                </div>
              ) : null}
            </div>

            <div className="mt-5 border-t border-line pt-5">
              <p className="flex items-center gap-1.5 text-xs text-ink-faint mb-2">
                <FileText className="h-3.5 w-3.5" /> Latest Follow-up Note
              </p>
              <div className="rounded-control bg-canvas p-4 border border-line">
                <p className="text-sm font-semibold text-gray-700 whitespace-pre-wrap leading-relaxed">
                  {latestNote}
                </p>
              </div>
            </div>
          </div>

          {/* WhatsApp Message Ready Card (if reminder enabled & message ready) */}
          {(followUp.whatsappReminderEnabled || followUp.renderedWhatsAppMessage) && (followUp.renderedWhatsAppMessage || followUp.whatsappTemplateSnapshot || followUp.whatsappTemplate?.message) ? (
            <div className="rounded-surface border border-accent/30 bg-canvas p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-900 font-semibold text-sm">
                  <MessageSquare className="h-5 w-5 text-emerald-700" />
                  <span>WhatsApp Message Ready</span>
                </div>
                <span className="text-xs font-medium text-emerald-800 bg-accent-soft px-2.5 py-0.5 rounded-full">
                  Pre-filled Prompt
                </span>
              </div>

              <div className="rounded-control bg-white p-4 border border-accent/30 space-y-2">
                <p className="text-xs font-semibold text-ink whitespace-pre-wrap leading-relaxed">
                  {followUp.renderedWhatsAppMessage || followUp.whatsappTemplateSnapshot || followUp.whatsappTemplate?.message}
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <p className="text-xs font-medium text-emerald-900">
                  Do you want to send this message?
                </p>
                <div className="flex items-center gap-2">
                  <a
                    href={
                      followUp.clickToChatUrl ||
                      buildWhatsAppClickToChatUrl(
                        leadPhone,
                        followUp.renderedWhatsAppMessage || followUp.whatsappTemplateSnapshot || followUp.whatsappTemplate?.message
                      ) ||
                      '#'
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      if (!leadPhone) {
                        toast.error("Unable to open WhatsApp. Please update the lead's mobile number.");
                        return;
                      }
                      if (recordWhatsAppOpenedMut) {
                        recordWhatsAppOpenedMut.mutate(followUp.id);
                      }
                    }}
                    className="ui-btn ui-btn-primary"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Open WhatsApp
                  </a>
                </div>
              </div>
            </div>
          ) : null}

          <div className="px-5 mt-2 mb-4">
            <FollowUpContextCard leadId={leadId} />
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="shrink-0 border-t border-line bg-white px-5 py-4 sticky bottom-0 z-10">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => {
                useFollowupWorkflowStore.getState().openLeadFromFollowup(followUp, 'CALENDAR');
                onOpenLead(followUp);
              }}
              className="ui-btn ui-btn-secondary w-full"
            >
              <ArrowRight className="h-4 w-4" />
              Open Lead
            </button>

            {!isCompleted ? (
              <>
                <button
                  type="button"
                  onClick={() => onSnooze(followUp)}
                  className="ui-btn ui-btn-secondary w-full"
                >
                  <Clock3 className="h-4 w-4" />
                  Extend
                </button>
                <button
                  type="button"
                  onClick={() => onMarkCompleted(followUp)}
                  className="ui-btn ui-btn-primary w-full"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Complete
                </button>
              </>
            ) : null}
          </div>
        </div>
      </DialogFrame>
    </AnimatePresence>
  );
};

export default React.memo(FollowUpActionModal);
