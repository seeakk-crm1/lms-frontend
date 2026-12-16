import React from 'react';
import { format } from 'date-fns';
import { MapPinned, PhoneCall, Video } from 'lucide-react';
import { motion } from 'framer-motion';
import { formatFollowUpTypeLabel } from '../../modules/followups/followUpTypeUi';
import type { FollowUp } from '../../types/followup.types';
import WhatsAppActionButton from '../common/WhatsAppActionButton';
import { LEAD_WHATSAPP_PERMISSIONS } from '../../constants/whatsappPermissions';

interface Props {
  items: FollowUp[];
  isLoading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  onComplete?: (followUp: FollowUp) => void;
  onOpen?: (followUp: FollowUp) => void;
}

const getIcon = (type: FollowUp['type']) => {
  if (type === 'VISIT') return MapPinned;
  if (type === 'MEETING') return Video;
  return PhoneCall;
};

const FollowUpList: React.FC<Props> = ({
  items,
  isLoading = false,
  emptyTitle = 'No follow-ups found',
  emptyDescription = 'Try changing the filters or date range.',
  onComplete,
  onOpen,
}) => {
  if (isLoading) {
    return (
      <div className="ui-surface">
        <div className="hidden md:block">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="grid animate-pulse grid-cols-6 gap-4 border-b border-gray-50 px-5 py-4 last:border-b-0">
              {Array.from({ length: 6 }).map((__, columnIndex) => (
                <div key={columnIndex} className="h-4 rounded shimmer-bg" />
              ))}
            </div>
          ))}
        </div>
        <div className="space-y-3 p-4 md:hidden">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="space-y-2 rounded-surface border border-line p-4 animate-pulse">
              <div className="h-4 w-2/3 rounded shimmer-bg" />
              <div className="h-3 w-1/2 rounded shimmer-bg" />
              <div className="h-8 w-full rounded shimmer-bg" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-surface border border-dashed border-line bg-white px-6 py-14 text-center">
        <p className="text-base font-semibold text-ink">{emptyTitle}</p>
        <p className="mt-2 text-sm text-ink-faint">{emptyDescription}</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden ui-surface">
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[960px] text-left">
          <thead>
            <tr className="border-b border-line">
              {['Lead Name', 'Contact', 'Time', 'Type', 'Status', 'Action'].map((heading) => (
                <th key={heading} className="px-5 py-3 text-xs font-medium text-ink-faint">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {items.map((item, index) => {
              const Icon = getIcon(item.type);
              return (
                <motion.tr
                  key={item.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.02 }}
                  className="cursor-pointer transition-colors hover:bg-canvas"
                  onClick={() => onOpen?.(item)}
                >
                  <td className="px-5 py-4 text-sm font-semibold text-ink">{item.lead?.name || item.leadId}</td>
                  <td className="px-5 py-4 text-sm text-ink-soft">{item.user.displayName}</td>
                  <td className="px-5 py-4 text-sm text-ink-soft">
                    {format(new Date(item.scheduledAt), 'dd MMM, hh:mm a')}
                  </td>
                  <td className="px-5 py-4">
                    <span className="inline-flex items-center gap-2 rounded-full bg-accent-faint px-3 py-1 text-xs text-ink-soft">
                      <Icon className="h-3.5 w-3.5" />
                      {formatFollowUpTypeLabel(item.type)}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                        item.status === 'COMPLETED' ? 'bg-accent-soft text-emerald-800' : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      <span className="ui-code">{item.status?.replace(/_/g, ' ')}</span>
                    </span>
                  </td>
                  <td className="px-5 py-4" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1.5">
                      <WhatsAppActionButton
                        phone={item.lead?.phone}
                        variant="compact"
                        stopPropagation
                        requiredPermissions={LEAD_WHATSAPP_PERMISSIONS}
                        audit={{
                          entityType: 'FollowUp',
                          entityId: item.id,
                          entityName: item.lead?.name || item.leadId,
                        }}
                      />
                      {item.status === 'PENDING' && onComplete ? (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            onComplete(item);
                          }}
                          className="ui-btn ui-btn-primary"
                        >
                          Complete
                        </button>
                      ) : (
                        <span className="text-xs text-ink-faint">Closed</span>
                      )}
                    </div>
                  </td>
                </motion.tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="divide-y divide-line md:hidden">
        {items.map((item) => {
          const Icon = getIcon(item.type);
          return (
            <button key={item.id} className="w-full space-y-3 p-4 text-left" type="button" onClick={() => onOpen?.(item)}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-ink">{item.lead?.name || item.leadId}</p>
                  <p className="mt-0.5 text-xs text-ink-faint">{item.user.displayName}</p>
                </div>
                <span
                  className={`rounded-full px-2 py-1 text-xs font-semibold ${
                    item.status === 'COMPLETED' ? 'bg-accent-soft text-emerald-800' : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  <span className="ui-code">{item.status?.replace(/_/g, ' ')}</span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs text-ink-faint">
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-emerald-700" />
                  {formatFollowUpTypeLabel(item.type)} • {format(new Date(item.scheduledAt), 'dd MMM, hh:mm a')}
                </div>
                <WhatsAppActionButton
                  phone={item.lead?.phone}
                  variant="compact"
                  stopPropagation
                  requiredPermissions={LEAD_WHATSAPP_PERMISSIONS}
                  audit={{
                    entityType: 'FollowUp',
                    entityId: item.id,
                    entityName: item.lead?.name || item.leadId,
                  }}
                />
              </div>
              {item.status === 'PENDING' && onComplete ? (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onComplete(item);
                  }}
                  className="ui-btn ui-btn-primary w-full"
                >
                  Complete
                </button>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default React.memo(FollowUpList);
