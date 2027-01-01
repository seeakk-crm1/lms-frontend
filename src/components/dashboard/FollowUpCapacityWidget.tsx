import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarClock, AlertCircle, CheckCircle2 } from 'lucide-react';
import { getTodayFollowUpUtilization } from '../../services/followupSettings.api';
import { LoadError } from './LoadError';

type FollowUpUtilization = { count: number; limit: number; limitEnabled: boolean };

let utilizationRequest: Promise<FollowUpUtilization | null> | null = null;

const loadTodayFollowUpUtilization = (): Promise<FollowUpUtilization | null> => {
  if (!utilizationRequest) {
    utilizationRequest = getTodayFollowUpUtilization()
      .then((res) => (res.success ? res.data : null))
      .finally(() => {
        utilizationRequest = null;
      });
  }
  return utilizationRequest;
};

const FollowUpCapacityWidget: React.FC = () => {
  const [data, setData] = useState<FollowUpUtilization | null>(null);
  const [loading, setLoading] = useState(true);

  const mounted = useRef(true);

  const fetchUtilization = useCallback(async () => {
    setLoading(true);
    try {
      const nextData = await loadTodayFollowUpUtilization();
      if (mounted.current && nextData) setData(nextData);
    } catch (error) {
      console.error('Failed to load today follow-up utilization', error);
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void fetchUtilization();
    return () => {
      mounted.current = false;
    };
  }, [fetchUtilization]);

  if (!loading && !data) {
    return (
      <div className="ui-surface p-4">
        <LoadError what="your follow-up capacity" onRetry={() => void fetchUtilization()} className="py-4" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="ui-surface w-full p-5 animate-pulse flex items-center justify-between h-20">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gray-100 rounded-full"></div>
          <div className="space-y-2">
            <div className="w-28 h-3 bg-gray-100 rounded-full"></div>
            <div className="w-20 h-2 bg-gray-100 rounded-full"></div>
          </div>
        </div>
        <div className="w-20 h-6 bg-gray-100 rounded-lg"></div>
      </div>
    );
  }

  const { count, limit, limitEnabled } = data;
  const pct = limit > 0 ? Math.min(100, Math.round((count / limit) * 100)) : 0;
  const isOverLimit = limitEnabled && count >= limit;

  let barColor = 'bg-linear-to-r from-accent to-emerald-700';
  let badgeBg = 'text-ink';
  if (isOverLimit) {
    barColor = 'bg-red-500';
    badgeBg = 'text-red-700';
  } else if (pct >= 80) {
    barColor = 'bg-amber-500';
    badgeBg = 'text-amber-800';
  }

  return (
    <div
      className="ui-rise ui-surface ui-lift flex w-full flex-col justify-between gap-3 px-4 py-3 md:flex-row md:items-center"
    >
      <div className="flex items-center gap-3">
        <span className="ui-icon-tile-soft"><CalendarClock size={18} aria-hidden="true" /></span>
        <div>
          <h4 className="text-sm font-medium text-gray-900">Daily Follow-Up Capacity</h4>
          <p className="text-sm text-gray-600">
            {limitEnabled
              ? isOverLimit
                ? 'You have reached your daily follow-up limit for today.'
                : `You have ${limit - count} remaining follow-up slots for today.`
              : 'Daily follow-up limit is currently disabled.'}
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-4 w-full md:w-auto">
        {/* Progress Bar (Only render if limits are enabled) */}
        {limitEnabled && (
          <div className="flex-1 md:w-48 space-y-1.5 min-w-[150px]">
            <div className="flex justify-between text-xs text-gray-600 tabular-nums">
              <span>Utilization</span>
              <span>{pct}%</span>
            </div>
            <div className="w-full h-2 bg-emerald-900/10 rounded-full overflow-hidden">
              <div
                style={{ width: `${pct}%` }}
                className={`h-full origin-left animate-grow rounded-full ${barColor}`}
              ></div>
            </div>
          </div>
        )}

        <div className={`self-end sm:self-center flex items-center gap-1.5 text-sm font-medium tabular-nums ${badgeBg}`}>
          {isOverLimit ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          Today's Follow-Ups: {count} {limitEnabled ? `/ ${limit}` : ''}
        </div>
      </div>
    </div>
  );
};

export default FollowUpCapacityWidget;
