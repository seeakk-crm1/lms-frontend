import React from 'react';
import type { LeadApprovalStatus } from '../../../../types/lead.types';

const toneMap: Record<LeadApprovalStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-800',
  APPROVED: 'bg-accent-soft text-emerald-900',
  DENIED: 'bg-red-50 text-red-700',
};

const StatusBadge: React.FC<{ status: LeadApprovalStatus }> = ({ status }) => (
  <span
    className={`inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${toneMap[status]}`}
  >
    <span className="ui-code">{status}</span>
  </span>
);

export default StatusBadge;
