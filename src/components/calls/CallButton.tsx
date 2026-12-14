import React from 'react';
import { PhoneCall } from 'lucide-react';

interface CallButtonProps {
  leadId: string;
  leadName?: string;
  phone?: string | null;
  sourceContext?: 'ALL_LEADS' | 'LEAD_DETAILS' | 'FOLLOW_UP_POPUP';
  followUpId?: string;
  currentStageName?: string;
  currentSubstageName?: string;
  variant?: 'icon' | 'button' | 'pill';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  onInitiate: (
    leadId: string,
    leadName: string,
    phone: string,
    sourceContext: 'ALL_LEADS' | 'LEAD_DETAILS' | 'FOLLOW_UP_POPUP',
    followUpId?: string,
    currentStageName?: string,
    currentSubstageName?: string,
  ) => void;
}

export const CallButton: React.FC<CallButtonProps> = ({
  leadId,
  leadName = 'Lead',
  phone,
  sourceContext = 'ALL_LEADS',
  followUpId,
  currentStageName,
  currentSubstageName,
  variant = 'icon',
  size = 'md',
  className = '',
  onInitiate,
}) => {
  const hasPhone = Boolean(phone && phone.trim());

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!hasPhone) return;
    onInitiate(leadId, leadName, phone!, sourceContext, followUpId, currentStageName, currentSubstageName);
  };

  const sizeClasses = {
    sm: 'p-1.5 text-xs',
    md: 'p-2 text-xs',
    lg: 'px-3 py-2 text-sm',
  }[size];

  if (variant === 'pill') {
    return (
      <button
        type="button"
        onClick={handleClick}
        disabled={!hasPhone}
        title={hasPhone ? `Call ${phone}` : 'No phone number available'}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-medium text-xs transition-colors ${
          hasPhone
            ? 'cursor-pointer bg-brand text-white hover:bg-brand-strong'
            : 'bg-gray-100 text-gray-500 cursor-not-allowed'
        } ${className}`}
      >
        <PhoneCall className="h-4 w-4" />
        <span>Call</span>
      </button>
    );
  }

  if (variant === 'button') {
    return (
      <button
        type="button"
        onClick={handleClick}
        disabled={!hasPhone}
        title={hasPhone ? `Call ${phone}` : 'No phone number available'}
        className={`inline-flex items-center justify-center gap-2 rounded-control font-medium transition-colors ${
          hasPhone
            ? 'cursor-pointer bg-brand text-white hover:bg-brand-strong'
            : 'bg-gray-100 text-gray-500 cursor-not-allowed'
        } ${sizeClasses} ${className}`}
      >
        <PhoneCall className="w-4 h-4" />
        <span>Call Lead</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={!hasPhone}
      title={hasPhone ? `Call ${phone}` : 'No phone number available'}
      className={`inline-flex items-center justify-center rounded-full transition-colors ${
        hasPhone
          ? 'cursor-pointer bg-accent-soft text-emerald-800 hover:bg-accent/45 hover:text-emerald-900'
          : 'bg-gray-100 text-gray-400 cursor-not-allowed'
      } ${sizeClasses} ${className}`}
    >
      <PhoneCall className="w-4 h-4" />
    </button>
  );
};
