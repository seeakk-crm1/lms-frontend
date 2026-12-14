import React, { memo, useMemo } from 'react';
import { AlertTriangle, CalendarClock, CheckCircle2 } from 'lucide-react';
import { format, formatDistanceToNowStrict, isPast, isToday, isTomorrow, parseISO } from 'date-fns';

interface FollowUpBadgeProps {
  value: string | null;
}

const FollowUpBadge: React.FC<FollowUpBadgeProps> = ({ value }) => {
  const descriptor = useMemo(() => {
    if (!value) {
      return {
        label: 'No follow-up',
        subtitle: 'Not scheduled',
        className: 'text-gray-500',
        icon: CalendarClock,
      };
    }

    const date = parseISO(value);

    if (isPast(date) && !isToday(date)) {
      return {
        label: 'Overdue',
        subtitle: format(date, 'dd MMM, hh:mm a'),
        className: 'bg-red-50 px-2 text-red-700',
        icon: AlertTriangle,
      };
    }

    if (isToday(date)) {
      return {
        label: 'Due today',
        subtitle: format(date, 'hh:mm a'),
        className: 'bg-amber-50 px-2 text-amber-800',
        icon: CalendarClock,
      };
    }

    if (isTomorrow(date)) {
      return {
        label: 'Tomorrow',
        subtitle: format(date, 'hh:mm a'),
        className: 'text-gray-700',
        icon: CheckCircle2,
      };
    }

    return {
      label: formatDistanceToNowStrict(date, { addSuffix: true }),
      subtitle: format(date, 'dd MMM, hh:mm a'),
      className: 'text-gray-700',
      icon: CheckCircle2,
    };
  }, [value]);

  const Icon = descriptor.icon;

  return (
    <div className={`inline-flex items-center gap-1.5 rounded-control py-1 text-xs whitespace-nowrap ${descriptor.className}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span className="font-medium">{descriptor.label}</span>
      <span className="tabular-nums">· {descriptor.subtitle}</span>
    </div>
  );
};

export default memo(FollowUpBadge);
