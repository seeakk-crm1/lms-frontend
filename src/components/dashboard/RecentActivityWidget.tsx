import React from 'react';
import { Activity, CheckCircle2 } from 'lucide-react';
import { LoadError, retryDashboard, useWidgetFailed } from './LoadError';
import useDashboardStore from '../../store/useDashboardStore';

const RecentActivityWidget: React.FC = () => {
    const activities = useDashboardStore((state) => state.activities);
    const isLoading = useDashboardStore((state) => state.isLoading);
    const failed = useWidgetFailed('activities');

    if (isLoading) {
        return (
            <div className="ui-surface p-4 flex flex-col h-full">
                <div className="flex justify-between items-center mb-4">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gray-100 animate-pulse"></div>
                        <div>
                            <div className="w-24 h-4 bg-gray-100 rounded mb-1 animate-pulse"></div>
                            <div className="w-16 h-3 bg-gray-50 rounded animate-pulse"></div>
                        </div>
                    </div>
                </div>
                <div className="flex flex-col gap-4 flex-1">
                    {[1, 2, 3].map(i => (
                        <div key={i} className="flex gap-4 items-start">
                            <div className="w-10 h-10 rounded-full bg-gray-100 animate-pulse shrink-0"></div>
                            <div className="flex-1">
                                <div className="w-full h-4 bg-gray-100 rounded mb-2 animate-pulse"></div>
                                <div className="w-3/4 h-3 bg-gray-50 rounded animate-pulse"></div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div
            style={{ '--i': 6 } as React.CSSProperties}
            className="ui-rise ui-surface ui-lift p-4 flex flex-col h-full"
        >
            <div className="mb-4">
                <div className="flex items-center gap-3">
                    <span className="ui-icon-tile-soft"><Activity size={18} aria-hidden="true" /></span>
                    <div className="min-w-0">
                        <h3 className="ui-section-title">Live Activity</h3>
                        <p className="ui-hint">Team updates</p>
                    </div>
                </div>
            </div>

            {failed ? (
                <LoadError what="the activity" onRetry={retryDashboard} className="flex-1" />
            ) : activities.length === 0 ? (
                <div className="flex-1 flex items-center justify-center rounded-control bg-gray-50 px-4 text-center text-sm text-ink-soft">
                    No activity for these filters in this period.
                </div>
            ) : (
            <div className="flex flex-col gap-3 flex-1">
                {activities.map((act) => (
                    <div key={act.id} className="flex gap-3 items-start">
                        <div className="ui-avatar h-7 w-7 text-xs">
                            {act.avatar ? (
                                <img src={act.avatar} alt={act.user} className="w-full h-full object-cover" />
                            ) : (
                                act.user.charAt(0)
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm text-ink-soft">
                                <span className="font-medium text-ink">{act.user}</span> {act.action}{' '}
                                <span className="font-medium text-ink">{act.target}</span>
                            </p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-faint">
                                {act.status === 'closed' && <CheckCircle2 size={14} className="text-emerald-700" aria-hidden="true" />}
                                {act.status === 'pending' && <span className="h-2 w-2 rounded-full bg-amber-500" />}
                                {act.status === 'assigned' && <span className="h-2 w-2 rounded-full bg-blue-500" />}
                                <span>{act.time}</span>
                            </p>
                        </div>
                    </div>
                ))}
            </div>
            )}
        </div>
    );
};

export default RecentActivityWidget;
