import React, { memo, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Building2,
  CalendarClock,
  ContactRound,
  History,
  type LucideIcon,
  Mail,
  MapPin,
  MessageSquareText,
  Pencil,
  Phone,
  Share2,
  SlidersHorizontal,
  Star,
  Tag,
  Wallet,
  Workflow,
  X,
} from 'lucide-react';
import { format } from 'date-fns';
import { useLeadDetailQuery } from '../../../hooks/useLeads';
import type { LeadListItem } from '../../../types/lead.types';
import FollowUpBadge from './FollowUpBadge';
import StageChip from '../../../components/common/StageChip';
import WhatsAppActionButton from '../../../components/common/WhatsAppActionButton';
import LeadOptOutSection from '../../../components/whatsapp/LeadOptOutSection';
import ShareLeadContactModal from '../../../components/common/ShareLeadContactModal';
import { LEAD_WHATSAPP_PERMISSIONS } from '../../../constants/whatsappPermissions';
import useAuthStore from '../../../store/useAuthStore';
import { hasAnyPermission } from '../../../utils/permission.util';
import LeadAvatar from './LeadAvatar';
import { formatPhoneWithFlag } from '../../../utils/phoneUtils';
import { getImageUrl } from '../../../utils/getImageUrl';
import { CallButton } from '../../../components/calls/CallButton';
import { CallOutcomeModal } from '../../../components/calls/CallOutcomeModal';
import { useCallTracking } from '../../../hooks/useCallTracking';

interface LeadViewDrawerProps {
  isOpen: boolean;
  lead: LeadListItem | null;
  initialTab?: 'overview' | 'history';
  onClose: () => void;
  onEdit?: (lead: LeadListItem) => void;
  onToggleStar?: (lead: LeadListItem) => void;
}

const tabs = [
  { key: 'overview', label: 'Overview' },
  { key: 'history', label: 'Activity' },
] as const;

import { formatCurrency } from '../../../utils/currency';

const SectionHeading: React.FC<{ icon: LucideIcon; title: string; className?: string }> = ({ icon: Icon, title, className = '' }) => (
  <div className={`flex items-center gap-2.5 ${className}`}>
    <span className="ui-icon-tile-soft h-8 w-8">
      <Icon className="h-4 w-4" aria-hidden="true" />
    </span>
    <h3 className="ui-section-title">{title}</h3>
  </div>
);

const DetailRow: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="flex items-start gap-4 py-1">
    <dt className="w-32 shrink-0 text-sm text-ink-faint">{label}</dt>
    <dd className="min-w-0 flex-1 break-words text-sm text-ink">{value}</dd>
  </div>
);

const LeadViewDrawer: React.FC<LeadViewDrawerProps> = ({
  isOpen,
  lead,
  initialTab = 'overview',
  onClose,
  onEdit,
  onToggleStar,
}) => {
  const callTracking = useCallTracking();
  const permissions = useAuthStore((s) => s.user?.permissions || []);
  const canShareContact = useMemo(
    () => hasAnyPermission(permissions, [...LEAD_WHATSAPP_PERMISSIONS]),
    [permissions],
  );
  const [activeTab, setActiveTab] = useState<'overview' | 'history'>(initialTab);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const { data, isLoading } = useLeadDetailQuery(lead?.id, isOpen);
  const resolvedLead = (data || lead) as LeadListItem | null;
  const isClosedLead = Boolean(
    !resolvedLead?.isLOB && (resolvedLead?.isClosed || resolvedLead?.closureType) && resolvedLead?.stage?.isLOB !== true,
  );

  useEffect(() => {
    if (!isOpen) {
      setIsShareModalOpen(false);
      return;
    }
    setActiveTab(initialTab);
  }, [initialTab, isOpen]);

  useEffect(() => {
    setIsShareModalOpen(false);
  }, [lead?.id]);

  const timeline = useMemo(() => {
    if (!resolvedLead) return [];

    const items = [
      {
        id: 'created',
        label: 'Lead created',
        detail: resolvedLead.createdBy?.displayName || resolvedLead.createdBy?.email || 'System',
        at: resolvedLead.createdAt,
      },
      ...(resolvedLead.closedAt
        ? [
            {
              id: 'closed',
              label: `Lead closed${resolvedLead.closureType ? ` as ${resolvedLead.closureType}` : ''}`,
              detail: resolvedLead.closedBy?.displayName || resolvedLead.closedBy?.email || 'System',
              at: resolvedLead.closedAt,
            },
          ]
        : []),
      ...(resolvedLead.lobLogs || []).map((log) => ({
        id: log.id,
        label: 'LOB entry captured',
        detail: log.remarks || log.reasonId,
        at: log.changedAt,
      })),
      ...(resolvedLead.followUps || []).flatMap((fu: any) => {
        const events: any[] = [];
        const typeLabel = fu.type.replace(/_/g, ' ');
        if (fu.status === 'COMPLETED') {
          events.push({
            id: `fu-completed-${fu.id}`,
            label: `Follow-up completed (${typeLabel})`,
            detail: fu.description || 'No description',
            at: fu.scheduledAt,
          });
        } else {
          events.push({
            id: `fu-scheduled-${fu.id}`,
            label: `Follow-up scheduled (${typeLabel})`,
            detail: fu.description || 'No description',
            at: fu.scheduledAt,
          });
        }

        if (fu.activityLogs && fu.activityLogs.length > 0) {
          fu.activityLogs.forEach((log: any) => {
            let detail = '';
            if (log.extensionReasonName) {
              detail += `Reason:\n${log.extensionReasonName}\n\n`;
            }
            if (log.recentDescription) {
              detail += `Description:\n${log.recentDescription}\n\n`;
            }
            detail += `Old Date:\n${format(new Date(log.previousFollowupDate), 'dd-MMM-yyyy')}\n\n`;
            detail += `New Date:\n${format(new Date(log.newFollowupDate), 'dd-MMM-yyyy')}`;

            events.push({
              id: `fu-log-${log.id}`,
              label: 'Follow-Up Extended',
              detail: detail,
              at: log.snoozedAt,
            });
          });
        }

        return events;
      }),
    ];

    return items.sort((left, right) => new Date(right.at).getTime() - new Date(left.at).getTime());
  }, [resolvedLead]);

  const followUpTypeLabel = resolvedLead?.nextFollowUpType
    ? resolvedLead.nextFollowUpType.replace(/_/g, ' ')
    : null;

  return (
    <AnimatePresence>
      {isOpen ? (
        <div className="fixed inset-0 z-[10200] flex justify-end">
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-emerald-950/45 lg:backdrop-blur-[3px]"
            aria-label="Close lead details"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="relative flex h-full w-full max-w-lg flex-col overflow-hidden border-l border-white/80 bg-canvas shadow-float sm:rounded-l-3xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="lead-view-title"
          >
            <div className="border-b border-line bg-white/95 px-5 pt-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <LeadAvatar
                    name={resolvedLead?.name}
                    imageUrl={getImageUrl(resolvedLead?.profileImageThumbnail || resolvedLead?.profileImageUrl)}
                    className="h-12 w-12"
                    textClassName="text-lg"
                  />
                  <div className="min-w-0">
                    <p className="text-xs text-ink-faint">{isClosedLead ? 'Closed lead' : 'Lead details'}</p>
                    <h2 id="lead-view-title" className="truncate text-lg leading-6 font-semibold text-ink">
                      {resolvedLead?.name || '—'}
                    </h2>
                    {resolvedLead?.stage?.name ? (
                      <StageChip name={resolvedLead.stage.name} color={resolvedLead.stage.color} className="mt-1" />
                    ) : null}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {resolvedLead ? (
                    <button
                      type="button"
                      onClick={() => onToggleStar?.(resolvedLead)}
                      className={`rounded-full p-1.5 transition-colors hover:bg-amber-50 ${
                        resolvedLead.isStarred ? 'text-amber-500' : 'text-gray-400 hover:text-amber-500'
                      }`}
                      aria-label={resolvedLead.isStarred ? `Unstar ${resolvedLead.name}` : `Star ${resolvedLead.name}`}
                      title={resolvedLead.isStarred ? 'Unstar lead' : 'Star lead'}
                    >
                      <Star className={`h-5 w-5 ${resolvedLead.isStarred ? 'fill-current' : ''}`} />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={onClose}
                    className="ui-icon-btn"
                    aria-label="Close"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              <div className="mt-3 flex gap-5">
                {tabs.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    aria-pressed={activeTab === tab.key}
                    className={`-mb-px cursor-pointer border-b-2 pb-2 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                      activeTab === tab.key
                        ? 'border-accent text-ink'
                        : 'border-transparent text-ink-faint hover:text-ink'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              {isLoading || !resolvedLead ? (
                <div className="space-y-3 p-5">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <div key={index} className="h-14 rounded-control shimmer-bg" />
                  ))}
                </div>
              ) : activeTab === 'overview' ? (
                <div className="space-y-3 p-4">
                  <section className="ui-surface ui-solid px-4 py-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <SectionHeading icon={ContactRound} title="Contact" />
                      {canShareContact && !resolvedLead.deletedAt && (
                        <button
                          type="button"
                          onClick={() => setIsShareModalOpen(true)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-medium text-emerald-700 transition-colors hover:bg-accent-soft"
                          aria-label="Share Contact to WhatsApp"
                        >
                          <Share2 className="h-4 w-4" />
                          <span>Share Contact to WhatsApp</span>
                        </button>
                      )}
                    </div>
                    <div className="space-y-2 text-sm text-ink">
                      <div className="flex items-center gap-2.5">
                        <Mail className="h-4 w-4 shrink-0 text-ink-faint" />
                        <span>{resolvedLead.email || 'No email'}</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <Phone className="h-4 w-4 shrink-0 text-ink-faint" />
                        <span>{resolvedLead.phone ? formatPhoneWithFlag(resolvedLead.phone) : 'No phone'}</span>
                        <WhatsAppActionButton
                          phone={resolvedLead.phone}
                          lead={resolvedLead}
                          source="Lead Details"
                          variant="compact"
                          stopPropagation={false}
                          requiredPermissions={LEAD_WHATSAPP_PERMISSIONS}
                          audit={{
                            entityType: 'Lead',
                            entityId: resolvedLead.id,
                            entityName: resolvedLead.name,
                          }}
                        />
                        <CallButton
                          leadId={resolvedLead.id}
                          leadName={resolvedLead.name}
                          phone={resolvedLead.phone}
                          sourceContext="LEAD_DETAILS"
                          currentStageName={resolvedLead.stage?.name}
                          size="sm"
                          variant="pill"
                          onInitiate={callTracking.startCall}
                        />
                      </div>
                      <div className="flex items-center gap-2.5">
                        <Building2 className="h-4 w-4 shrink-0 text-ink-faint" />
                        <span>{resolvedLead.companyName?.trim() || 'No company'}</span>
                      </div>
                      <div className="flex items-start gap-2.5">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink-faint" />
                        <span className="whitespace-pre-wrap">
                          {resolvedLead.address?.trim() || 'No address'}
                        </span>
                      </div>
                    </div>
                  </section>

                  <section className="ui-surface ui-solid px-4 py-4">
                    <SectionHeading icon={CalendarClock} title="Next follow-up" className="mb-3" />
                    <div className="flex flex-wrap items-center gap-2">
                      <FollowUpBadge value={resolvedLead.nextFollowUpAt || null} />
                      <WhatsAppActionButton
                        phone={resolvedLead.phone}
                        lead={resolvedLead}
                        source="Lead Details"
                        variant="compact"
                        stopPropagation={false}
                        requiredPermissions={LEAD_WHATSAPP_PERMISSIONS}
                        title="Open WhatsApp for follow-up"
                        audit={{
                          entityType: 'Lead',
                          entityId: resolvedLead.id,
                          entityName: resolvedLead.name,
                        }}
                      />
                    </div>
                    {followUpTypeLabel ? (
                      <p className="mt-2 text-sm text-ink-faint">
                        Type: <span className="text-gray-800">{followUpTypeLabel}</span>
                      </p>
                    ) : null}
                    {resolvedLead.followUpDescription ? (
                      <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                        {resolvedLead.followUpDescription}
                      </p>
                    ) : null}
                  </section>

                  <LeadOptOutSection leadId={resolvedLead.id} phone={resolvedLead.phone} />

                  <section className="ui-surface ui-solid px-4 py-4">
                    <SectionHeading icon={MessageSquareText} title="Remarks" className="mb-3" />
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-700">
                      {resolvedLead.remarks?.trim() || 'No remarks available.'}
                    </p>
                  </section>

                  {resolvedLead.dynamicValues?.length ? (
                    <section className="ui-surface ui-solid px-4 py-4">
                      <SectionHeading icon={SlidersHorizontal} title="Advanced fields" className="mb-3" />
                      <dl>
                        {resolvedLead.dynamicValues.map((entry) => (
                          <DetailRow
                            key={entry.id || entry.fieldId}
                            label={entry.field?.name || 'Field'}
                            value={<span className="whitespace-pre-wrap">{entry.value}</span>}
                          />
                        ))}
                      </dl>
                    </section>
                  ) : null}

                  <section className="ui-surface ui-solid px-4 py-4">
                    <SectionHeading icon={Workflow} title="Pipeline" className="mb-3" />
                    <dl>
                      <DetailRow
                        label="Assigned to"
                        value={
                          <div className="flex items-center gap-2">
                            <span className="order-2 inline-flex min-w-0 flex-col">
                              <span>{resolvedLead.assignedTo?.displayName || 'Unassigned'}</span>
                              {resolvedLead.assignedTo?.email ? (
                                <span className="text-xs text-ink-faint">
                                  {resolvedLead.assignedTo.email}
                                </span>
                              ) : null}
                            </span>
                            {resolvedLead.assignedTo && (
                              <div className="ui-avatar h-7 w-7 text-xs">
                                {resolvedLead.assignedTo.profileImageUrl ? (
                                  <img
                                    src={getImageUrl(resolvedLead.assignedTo.profileImageUrl)}
                                    alt="Assigned"
                                    className="w-full h-full object-cover"
                                    onError={(e) => {
                                      (e.currentTarget as HTMLElement).style.display = 'none';
                                    }}
                                  />
                                ) : (
                                  (resolvedLead.assignedTo.displayName || resolvedLead.assignedTo.email || 'U').charAt(0).toUpperCase()
                                )}
                              </div>
                            )}
                          </div>
                        }
                      />
                      <DetailRow label="Life cycle" value={resolvedLead.lifecycle?.name || 'No lifecycle'} />
                      <DetailRow label="Source" value={resolvedLead.source?.name || 'Unknown'} />
                      <DetailRow
                        label="Created"
                        value={format(new Date(resolvedLead.createdAt), 'dd MMM yyyy, hh:mm a')}
                      />
                      <DetailRow
                        label="Last updated"
                        value={format(new Date(resolvedLead.updatedAt), 'dd MMM yyyy, hh:mm a')}
                      />
                      {resolvedLead.createdBy ? (
                        <DetailRow
                          label="Created by"
                          value={resolvedLead.createdBy.displayName || resolvedLead.createdBy.email}
                        />
                      ) : null}
                    </dl>
                  </section>

                  <section className="ui-surface ui-solid px-4 py-4">
                    <SectionHeading icon={Wallet} title="Revenue" className="mb-3" />
                    <div>
                        <p className="text-sm text-ink-faint">Expected</p>
                        <p className="text-base font-semibold tabular-nums text-ink">
                          {formatCurrency(resolvedLead.expectedRevenue || 0)}
                        </p>
                    </div>
                    {isClosedLead ? (
                      <div className="mt-3 pt-0">
                        <p className="text-sm text-ink-faint">Generated</p>
                        <p
                          className={`text-base font-semibold tabular-nums ${
                            resolvedLead.closureType === 'WON' ? 'text-emerald-700' : 'text-ink'
                          }`}
                        >
                          {formatCurrency(resolvedLead.totalAmount || resolvedLead.generatedRevenue || 0)}
                        </p>
                        <p className="mt-1 text-sm text-ink-faint">
                          Closure: {resolvedLead.closureType || '—'}
                        </p>
                      </div>
                    ) : null}
                  </section>

                  {!isClosedLead && resolvedLead.slaState ? (
                    <section className="rounded-surface border border-amber-200 bg-amber-50 px-4 py-3">
                      <div className="flex items-center gap-2 text-amber-800">
                        <Tag className="h-4 w-4" />
                        <p className="text-sm font-medium">
                          SLA: {resolvedLead.slaState.replace(/_/g, ' ')}
                        </p>
                      </div>
                    </section>
                  ) : null}
                </div>
              ) : (
                <div className="ui-surface ui-solid m-4 divide-y divide-line px-4">
                  {timeline.length === 0 ? (
                    <p className="py-10 text-center text-sm text-ink-faint">
                      No activity recorded yet.
                    </p>
                  ) : (
                    timeline.map((item) => (
                      <div
                        key={item.id}
                        className="flex gap-3 py-3"
                      >
                        <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center text-ink-faint">
                          <History className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-ink">{item.label}</p>
                          <p className="mt-0.5 text-sm text-ink-soft whitespace-pre-wrap">{item.detail}</p>
                          <p className="mt-1 text-xs text-ink-faint">
                            {format(new Date(item.at), 'dd MMM yyyy, hh:mm a')}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {resolvedLead && !isLoading && onEdit && !isClosedLead && !resolvedLead.deletedAt ? (
              <div className="border-t border-line bg-white/95 px-5 py-3">
                <button
                  type="button"
                  onClick={() => onEdit(resolvedLead)}
                  className="ui-btn ui-btn-primary h-10 w-full sm:h-9"
                >
                  <Pencil className="h-4 w-4" />
                  Edit lead
                </button>
              </div>
            ) : null}
          </motion.aside>

          {callTracking.isModalOpen && callTracking.activeSession && (
            <CallOutcomeModal
              isOpen={callTracking.isModalOpen}
              onClose={callTracking.closeModal}
              callSessionId={callTracking.activeSession.callSessionId}
              leadId={callTracking.activeSession.leadId}
              leadName={callTracking.activeSession.leadName}
              leadPhone={callTracking.activeSession.leadPhone}
              sourceContext={callTracking.activeSession.sourceContext as any}
              currentStageName={callTracking.activeSession.currentStageName}
              currentSubstageName={callTracking.activeSession.currentSubstageName}
            />
          )}

          <ShareLeadContactModal
            isOpen={isShareModalOpen}
            lead={resolvedLead}
            onClose={() => setIsShareModalOpen(false)}
            source="Lead Details"
          />
        </div>
      ) : null}
    </AnimatePresence>
  );
};

export default memo(LeadViewDrawer);
