import React from 'react';
import { format } from 'date-fns';
import { X, Loader2 } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import { useAdvancedCalendarDetailsQuery } from '../../hooks/useFollowUps';
import FollowUpCard from './FollowUpCard';
import WhatsAppActionButton from '../common/WhatsAppActionButton';
import { LEAD_WHATSAPP_PERMISSIONS } from '../../constants/whatsappPermissions';
import { formatPhoneWithFlag } from '../../utils/phoneUtils';
import {
  isFollowUpCalendarDetailType,
  type CalendarOverdueStatus,
  type FollowUp,
} from '../../types/followup.types';
import StageChip from '../common/StageChip';
import DialogFrame from '../common/DialogFrame';
import { OVERLAY_Z_INDEX } from '../../constants/overlayZIndex';

const isLateOverdueStatus = (status?: CalendarOverdueStatus | string): boolean =>
  status === 'OVERDUE' ||
  status === 'OVERDUE_EXTENDED' ||
  status === 'LATE_COMPLETED' ||
  status === 'LATE_EXTENDED';

const overdueStatusLabel = (status?: CalendarOverdueStatus | string): string => {
  switch (status) {
    case 'LATE_COMPLETED':
      return 'Late Completed';
    case 'LATE_EXTENDED':
    case 'OVERDUE_EXTENDED':
      return 'Late Extended';
    case 'OVERDUE':
      return 'Overdue';
    default:
      return 'On Time';
  }
};

interface CalendarDetailsModalProps {
  isOpen: boolean;
  date: string;
  type: string;
  stageId?: string;
  title: string;
  expectedCount?: number;
  overdueExtendedOnly?: boolean;
  onClose: () => void;
  onOpenFollowUp?: (followUp: FollowUp) => void;
  onCompleteFollowUp?: (followUp: FollowUp) => void;
  onOpenLead?: (lead: any) => void;
}

const CalendarDetailsModal: React.FC<CalendarDetailsModalProps> = ({
  isOpen,
  date,
  type,
  stageId,
  title,
  expectedCount,
  overdueExtendedOnly,
  onClose,
  onOpenFollowUp,
  onCompleteFollowUp,
  onOpenLead,
}) => {
  const { data, isLoading } = useAdvancedCalendarDetailsQuery({
    date,
    type,
    stageId,
    limit: Math.max(100, expectedCount || 0),
    overdueExtendedOnly,
  });

  const isFollowUpDetail = isFollowUpCalendarDetailType(type);

  return (
    <AnimatePresence>
      {isOpen ? (
        <DialogFrame
          labelledBy="calendar-details-modal-title"
          zIndex={OVERLAY_Z_INDEX.PAGE_MODAL + 10}
          onDismiss={onClose}
          className="flex max-w-3xl flex-col sm:max-h-[85vh]"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h3 id="calendar-details-modal-title" className="text-base font-semibold text-ink">{title}</h3>
              <p className="mt-1 text-xs text-ink-faint">{format(new Date(date), 'EEEE, MMMM do, yyyy')}</p>
            </div>
            <button aria-label="Close" onClick={onClose} className="ui-icon-btn h-8 w-8">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="custom-scrollbar flex-1 overflow-y-auto p-5">
            {isLoading ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 className="h-8 w-8 animate-spin text-emerald-700" />
              </div>
            ) : data?.items?.length ? (
              <div className="space-y-3">
                {data.items.map((item: any) => {
                  if (isFollowUpDetail) {
                    return (
                      <div
                        key={item.id}
                        className={`rounded-surface border p-4 ${
                          isLateOverdueStatus(item.overdueStatus)
                            ? 'border-red-200 bg-red-50/60'
                            : 'border-line bg-canvas'
                        }`}
                      >
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-sm font-semibold text-ink">{item.lead?.name || item.leadName}</h4>
                          {item.leadStage || item.lead?.stage ? (
                            <StageChip
                              color={(item.leadStage || item.lead?.stage)?.color}
                              name={
                                (item.leadStage || item.lead?.stage)?.calendarLabel ||
                                (item.leadStage || item.lead?.stage)?.stageShortForm ||
                                (item.leadStage || item.lead?.stage)?.name ||
                                ''
                              }
                            />
                          ) : null}
                        </div>
                        <dl className="grid gap-2 text-xs text-ink-soft sm:grid-cols-2">
                          {(item.leadStage || item.lead?.stage)?.name ? (
                            <>
                              <div>
                                <dt className="text-ink-faint">Stage Name</dt>
                                <dd className="font-semibold text-ink">{(item.leadStage || item.lead?.stage)?.name}</dd>
                              </div>
                              <div>
                                <dt className="text-ink-faint">Stage Short Form</dt>
                                <dd className="font-semibold text-ink">
                                  {(item.leadStage || item.lead?.stage)?.stageShortForm || '—'}
                                </dd>
                              </div>
                            </>
                          ) : null}
                          <div>
                            <dt className="text-ink-faint">Customer</dt>
                            <dd className="font-semibold text-ink">{item.customerName || '—'}</dd>
                          </div>
                          <div>
                            <dt className="text-ink-faint">Scheduled Date</dt>
                            <dd className="font-semibold text-ink">
                              {item.scheduledAt ? format(new Date(item.scheduledAt), 'PPp') : '—'}
                            </dd>
                          </div>
                          {item.completedAt ? (
                            <div>
                              <dt className="text-ink-faint">Completed Date</dt>
                              <dd className="font-semibold text-ink">
                                {format(new Date(item.completedAt), 'PPp')}
                              </dd>
                            </div>
                          ) : null}
                          {item.snoozedAt || item.newFollowupDate ? (
                            <div>
                              <dt className="text-ink-faint">Extended Date</dt>
                              <dd className="font-semibold text-ink">
                                {format(
                                  new Date(item.snoozedAt || item.newFollowupDate),
                                  'PPp',
                                )}
                              </dd>
                            </div>
                          ) : null}
                          <div>
                            <dt className="text-ink-faint">Assigned User</dt>
                            <dd className="font-semibold text-ink">{item.assignedUserName || item.user?.displayName || '—'}</dd>
                          </div>
                          <div>
                            <dt className="text-ink-faint">Follow-Up Status</dt>
                            <dd className="font-semibold text-ink"><span className="ui-code">{item.status?.replace(/_/g, ' ')}</span></dd>
                          </div>
                          <div>
                            <dt className="text-ink-faint">Status</dt>
                            <dd
                              className={`font-medium ${
                                isLateOverdueStatus(item.overdueStatus) ? 'text-red-700' : 'text-emerald-700'
                              }`}
                            >
                              {overdueStatusLabel(item.overdueStatus)}
                            </dd>
                          </div>
                          <div className="sm:col-span-2">
                            <dt className="text-ink-faint">Follow-Up Notes</dt>
                            <dd className="font-semibold text-ink">{item.followUpNotes || item.description || '—'}</dd>
                          </div>
                        </dl>
                        <div className="mt-3 flex gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenFollowUp?.(item)}
                            className="ui-btn ui-btn-primary"
                          >
                            Actions
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={item.id}
                      onClick={() => onOpenLead?.(item)}
                      className="cursor-pointer ui-surface p-4 transition-colors hover:border-accent/30"
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-semibold text-ink">{item.name}</h4>
                        {(item.currentStage || item.stage) ? (
                          <StageChip
                            color={(item.currentStage || item.stage)?.color}
                            name={(item.currentStage || item.stage)?.calendarLabel || (item.currentStage || item.stage)?.stageShortForm || (item.currentStage || item.stage)?.name}
                          />
                        ) : null}
                      </div>
                      <dl className="mt-3 grid gap-2 text-xs text-ink-soft sm:grid-cols-2">
                        <div>
                          <dt className="text-ink-faint">Customer</dt>
                          <dd className="font-semibold text-ink">{item.customerName || item.email || item.phone || '—'}</dd>
                        </div>
                        <div>
                          <dt className="text-ink-faint">Stage Name</dt>
                          <dd className="font-semibold text-ink">{(item.currentStage || item.stage)?.name || '—'}</dd>
                        </div>
                        <div>
                          <dt className="text-ink-faint">Stage Short Form</dt>
                          <dd className="font-semibold text-ink">
                            {(item.currentStage || item.stage)?.stageShortForm || '—'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-ink-faint">Previous Stage</dt>
                          <dd className="font-semibold text-ink">
                            {item.previousStage?.name
                              ? `${item.previousStage.stageShortForm ? `${item.previousStage.stageShortForm} · ` : ''}${item.previousStage.name}`
                              : '—'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-ink-faint">Current Stage</dt>
                          <dd className="font-semibold text-ink">{(item.currentStage || item.stage)?.name || '—'}</dd>
                        </div>
                        <div>
                          <dt className="text-ink-faint">Date/Time</dt>
                          <dd className="font-semibold text-ink">
                            {item.changedAt || item.createdAt
                              ? format(new Date(item.changedAt || item.createdAt), 'PPp')
                              : '—'}
                          </dd>
                        </div>
                      </dl>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-faint">
                        {item.email && <span>{item.email}</span>}
                        {item.phone && <span>{formatPhoneWithFlag(item.phone)}</span>}
                        <WhatsAppActionButton
                          phone={item.phone}
                          variant="inline"
                          stopPropagation
                          requiredPermissions={LEAD_WHATSAPP_PERMISSIONS}
                          audit={{
                            entityType: 'Lead',
                            entityId: item.id,
                            entityName: item.name,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <p className="text-sm text-ink-faint">No items found.</p>
              </div>
            )}
          </div>
        </DialogFrame>
      ) : null}
    </AnimatePresence>
  );
};

export default CalendarDetailsModal;
