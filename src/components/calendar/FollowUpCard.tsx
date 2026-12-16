import React, { useMemo } from 'react';
import { format } from 'date-fns';
import { MapPinned, PhoneCall, Video } from 'lucide-react';
import { motion } from 'framer-motion';
import { formatFollowUpTypeLabel } from '../../modules/followups/followUpTypeUi';
import type { FollowUp } from '../../types/followup.types';
import WhatsAppActionButton from '../common/WhatsAppActionButton';
import { LEAD_WHATSAPP_PERMISSIONS } from '../../constants/whatsappPermissions';

interface Props {
  followUp: FollowUp;
  compact?: boolean;
  onComplete?: (followUp: FollowUp) => void;
  onOpen?: (followUp: FollowUp) => void;
}

const FollowUpCard: React.FC<Props> = ({ followUp, compact = false, onComplete, onOpen }) => {
  const icon = useMemo(() => {
    if (followUp.type === 'VISIT') return MapPinned;
    if (followUp.type === 'MEETING') return Video;
    return PhoneCall;
  }, [followUp.type]);

  const Icon = icon;

  return (
    <motion.button
      whileHover={{ y: -2 }}
      type="button"
      onClick={() => onOpen?.(followUp)}
      className="w-full rounded-surface border border-red-200 bg-red-50/70 p-3 text-left transition-colors hover:border-red-300 hover:bg-red-50"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <div className="ui-kpi-icon">
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{followUp.lead?.name || followUp.user.displayName}</p>
              <p className="text-xs text-ink-faint">
                {formatFollowUpTypeLabel(followUp.type)}
              </p>
            </div>
          </div>
          <p className="mt-2 text-xs text-ink-faint">
            Lead ID: <span className="font-semibold text-gray-700">{followUp.leadId}</span>
          </p>
          {!compact && (followUp.recentDescription || followUp.description) ? (
            <p className="mt-2 line-clamp-2 text-xs text-ink-faint">{followUp.recentDescription || followUp.description}</p>
          ) : null}
        </div>

        <span
          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
            followUp.status === 'COMPLETED' ? 'bg-accent-soft text-emerald-800' : 'bg-amber-50 text-amber-700'
          }`}
        >
          <span className="ui-code">{followUp.status?.replace(/_/g, ' ')}</span>
        </span>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-xs text-ink-faint">{format(new Date(followUp.scheduledAt), 'dd MMM, hh:mm a')}</p>
        <div className="flex items-center gap-1.5">
          <WhatsAppActionButton
            phone={followUp.lead?.phone}
            variant="compact"
            stopPropagation
            requiredPermissions={LEAD_WHATSAPP_PERMISSIONS}
            audit={{
              entityType: 'FollowUp',
              entityId: followUp.id,
              entityName: followUp.lead?.name || followUp.leadId,
            }}
          />
          {followUp.status === 'PENDING' && onComplete ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onComplete(followUp);
              }}
              className="ui-btn ui-btn-primary"
            >
              Complete
            </button>
          ) : null}
        </div>
      </div>
    </motion.button>
  );
};

export default React.memo(FollowUpCard);
