import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { getTodayFollowUpUtilization } from '../../services/followupSettings.api';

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

  useEffect(() => {
    let mounted = true;
    const fetchUtilization = async () => {
      try {
        const nextData = await loadTodayFollowUpUtilization();
        if (mounted && nextData) {
          setData(nextData);
        }
      } catch (error) {
        console.error('Failed to load today follow-up utilization', error);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void fetchUtilization();
    return () => {
      mounted = false;
    };
  }, []);

  if (loading || !data) {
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

  let barColor = 'bg-emerald-700';
  let badgeBg = 'bg-accent-faint text-emerald-800';
  if (isOverLimit) {
    barColor = 'bg-red-500';
    badgeBg = 'bg-red-50 text-red-700';
  } else if (pct >= 80) {
    barColor = 'bg-amber-500';
    badgeBg = 'bg-amber-50 text-amber-800';
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="ui-surface flex w-full flex-col justify-between gap-3 px-5 py-3.5 md:flex-row md:items-center"
    >
      <div>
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
            <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.4, ease: 'easeOut' }}
                className={`h-full rounded-full ${barColor}`}
              ></motion.div>
            </div>
          </div>
        )}

        <div className={`self-end sm:self-center flex items-center gap-1.5 rounded-control px-2.5 py-1.5 text-sm font-medium tabular-nums ${badgeBg}`}>
          {isOverLimit ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          Today's Follow-Ups: {count} {limitEnabled ? `/ ${limit}` : ''}
        </div>
      </div>
    </motion.div>
  );
};

export default FollowUpCapacityWidget;
