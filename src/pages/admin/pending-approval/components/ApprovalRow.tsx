import React, { memo } from 'react';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import { CheckCircle2, History } from 'lucide-react';
import type { LeadApprovalListItem } from '../../../../types/lead.types';
import StatusBadge from './StatusBadge';
import { formatPhoneWithFlag } from '../../../../utils/phoneUtils';
import { formatCurrency } from '../../../../utils/currency';

interface ApprovalRowProps {
  approval: LeadApprovalListItem;
  canAct: boolean;
  onReview: (approval: LeadApprovalListItem) => void;
  onHistory: (approval: LeadApprovalListItem) => void;
}

const ApprovalRow: React.FC<ApprovalRowProps> = ({ approval, canAct, onReview, onHistory }) => {
  const isPending = approval.status === 'PENDING';

  return (
    <motion.tr
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="group"
    >
      <td className="ui-td">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onReview(approval)}
            disabled={!isPending || !canAct}
            className="ui-icon-btn h-8 w-8"
            aria-label={`Review ${approval.lead?.name || 'approval request'}`}
          >
            <CheckCircle2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onHistory(approval)}
            className="ui-icon-btn h-8 w-8"
            aria-label={`View approval history for ${approval.lead?.name || 'request'}`}
          >
            <History className="h-4 w-4" />
          </button>
        </div>
      </td>

      <td className="ui-td">
        <div className="max-w-[220px]">
          <div className="truncate text-sm font-semibold text-ink">{approval.lead?.name || 'Unknown lead'}</div>
          <div className="mt-1 text-xs text-ink-faint">
            {approval.lead?.email || (approval.lead?.phone ? formatPhoneWithFlag(approval.lead.phone) : 'No contact details')}
          </div>
        </div>
      </td>

      <td className="ui-td">
        <div className="text-sm text-ink">
          {approval.assignedTo?.displayName || approval.assignedTo?.name || 'Open queue'}
        </div>
        <div className="text-xs text-ink-faint">{approval.requestedBy?.displayName || approval.requestedBy?.name || 'Unknown requester'}</div>
      </td>

      <td className="ui-td text-ink-soft">
        {approval.type === 'ADVANCE_PAYMENT' ? 'Advance Request' : approval.fromStage?.name || 'Unknown'}
      </td>
      <td className="ui-td text-ink-soft">
        {approval.type === 'ADVANCE_PAYMENT'
          ? `Advance Request: ${formatCurrency((approval.requestData as any)?.amount)}`
          : approval.toStage?.name || 'Unknown'}
      </td>
      <td className="ui-td">
        <StatusBadge status={approval.status} />
      </td>
      <td className="ui-td">
        <div className="text-sm text-ink">{format(new Date(approval.createdAt), 'dd MMM yyyy')}</div>
        <div className="text-xs text-ink-faint">{format(new Date(approval.createdAt), 'hh:mm a')}</div>
      </td>
      <td className="ui-td">
        <div className="text-sm text-ink">{format(new Date(approval.updatedAt), 'dd MMM yyyy')}</div>
        <div className="text-xs text-ink-faint">{format(new Date(approval.updatedAt), 'hh:mm a')}</div>
      </td>
    </motion.tr>
  );
};

export default memo(ApprovalRow);
