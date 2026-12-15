import React from 'react';
import type { LOBReasonStatus } from '../types/lobReason.types';

const styles: Record<LOBReasonStatus, string> = {
  ACTIVE: 'bg-accent-soft text-emerald-800',
  INACTIVE: 'bg-gray-100 text-ink-soft',
};

const labels: Record<LOBReasonStatus, string> = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
};

const StatusBadge: React.FC<{ status: LOBReasonStatus }> = ({ status }) => (
  <span className={`ui-chip border-transparent ${styles[status]}`}>
    {labels[status]}
  </span>
);

export default StatusBadge;
