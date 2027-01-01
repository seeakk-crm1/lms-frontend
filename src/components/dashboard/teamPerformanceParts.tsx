import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { getImageUrl } from '../../utils/getImageUrl';

interface TeamMemberAvatarProps {
  name: string;
  photoUrl: string | null;
  className?: string;
}

/** Photo, or initials if there is none or it cannot be loaded. The name is always written next to it. */
export const TeamMemberAvatar: React.FC<TeamMemberAvatarProps> = ({ name, photoUrl, className = '' }) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => Array.from(part)[0].toUpperCase())
    .join('');

  return (
    <span aria-hidden="true" className={`ui-avatar border-2 border-white shadow-sm ${className}`}>
      {photoUrl && failedUrl !== photoUrl ? (
        <img
          src={getImageUrl(photoUrl)}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover"
          onError={() => setFailedUrl(photoUrl)}
        />
      ) : (
        initials || '?'
      )}
    </span>
  );
};

export const formatPercent = (value: number): string =>
  `${value.toLocaleString('en-IN', { maximumFractionDigits: 1 })}%`;

export const LoadError: React.FC<{ onRetry: () => void }> = ({ onRetry }) => (
  <div role="alert" className="ui-empty flex-col gap-3">
    <p>Couldn&apos;t load team performance.</p>
    <button type="button" onClick={onRetry} className="ui-btn ui-btn-secondary">
      <RefreshCw className="h-4 w-4" aria-hidden="true" />
      Retry
    </button>
  </div>
);
