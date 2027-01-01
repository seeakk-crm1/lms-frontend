import React from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, Video, Phone } from 'lucide-react';
import { LoadError, retryDashboard, useWidgetFailed } from './LoadError';
import useDashboardStore, { type Meeting } from '../../store/useDashboardStore';
import useAuthStore from '../../store/useAuthStore';
import { hasAnyPermission } from '../../utils/permission.util';

const CalendarWidget: React.FC = () => {
    const navigate = useNavigate();
    const user = useAuthStore((state) => state.user);
    const meetings = useDashboardStore((state) => state.meetings);
    const isLoading = useDashboardStore((state) => state.isLoading);
    const failed = useWidgetFailed('meetings');
    const meetingsTotal = useDashboardStore((state) => state.meetingsTotal);
    const scheduleDateLabel = useDashboardStore((state) => state.scheduleDateLabel);

    const canSeeCalendar = hasAnyPermission(user?.permissions || [], [
        'LEADS_VIEW_ALL',
        'LEADS_VIEW_OWN',
        'LEADS_VIEW_TEAM',
        'SYSTEM_CONFIG',
    ]);

    const handleItemClick = (meeting: Meeting) => {
        if (!canSeeCalendar) return;
        navigate('/calendar', {
            state: {
                openFollowUpId: meeting.id,
                scheduledAt: meeting.scheduledAt,
            },
        });
    };

    if (isLoading) {
        return (
            <div className="ui-surface p-4 flex flex-col h-full">
                <div className="flex justify-between items-center mb-4">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gray-100 animate-pulse"></div>
                        <div>
                            <div className="w-20 h-4 bg-gray-100 rounded mb-1 animate-pulse"></div>
                            <div className="w-16 h-3 bg-gray-50 rounded animate-pulse"></div>
                        </div>
                    </div>
                </div>
                <div className="flex flex-col gap-4 flex-1">
                    {[1, 2, 3].map(i => (
                        <div key={i} className="flex gap-4">
                            <div className="w-3 h-full flex flex-col items-center">
                                <div className="w-2 h-2 rounded-full bg-gray-200 mt-1.5 animate-pulse"></div>
                                <div className="w-px h-full bg-gray-100 my-1"></div>
                            </div>
                            <div className="flex-1 pb-4">
                                <div className="w-3/4 h-4 bg-gray-100 rounded mb-2 animate-pulse"></div>
                                <div className="w-1/2 h-3 bg-gray-50 rounded animate-pulse"></div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div
            style={{ '--i': 8 } as React.CSSProperties}
            className="ui-rise ui-surface ui-lift p-4 flex flex-col h-full"
        >
            <div className="mb-4">
                <div className="flex items-center gap-3">
                    <span className="ui-icon-tile-soft"><CalendarDays size={18} aria-hidden="true" /></span>
                    <div className="min-w-0">
                        <h3 className="ui-section-title">Schedule</h3>
                        <p className="ui-hint">Today, {scheduleDateLabel || 'No date'}</p>
                    </div>
                </div>
            </div>

            {failed ? (
                <LoadError what="today's schedule" onRetry={retryDashboard} className="flex-1" />
            ) : meetings.length === 0 ? (
                <div className="flex-1 flex items-center justify-center rounded-control bg-gray-50 px-4 text-center text-sm text-ink-soft">
                    No follow-ups scheduled for today.
                </div>
            ) : (
            <div className="flex flex-col flex-1">
                {meetings.map((meeting) => (
                    <div
                        key={meeting.id}
                        role={canSeeCalendar ? 'button' : undefined}
                        tabIndex={canSeeCalendar ? 0 : undefined}
                        onClick={() => handleItemClick(meeting)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleItemClick(meeting);
                            }
                        }}
                        className={`-mx-2 flex items-center gap-3 rounded-control px-2 py-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                            canSeeCalendar ? 'cursor-pointer hover:bg-canvas' : ''
                        }`}
                    >
                        <span className="w-18 shrink-0 text-sm text-ink-soft tabular-nums">{meeting.time}</span>
                        <span className="min-w-0 flex-1 text-sm font-medium text-ink">{meeting.title}</span>
                        {meeting.type === 'video' ? (
                            <Video size={16} className="shrink-0 text-ink-faint" aria-hidden="true" />
                        ) : (
                            <Phone size={16} className="shrink-0 text-ink-faint" aria-hidden="true" />
                        )}
                    </div>
                ))}
            </div>
            )}

            <div className="mt-3">
                <button
                    onClick={() => canSeeCalendar && navigate('/calendar')}
                    className="cursor-pointer rounded text-sm font-medium text-emerald-700 hover:text-emerald-900"
                >
                    {!failed && meetingsTotal > meetings.length
                        ? `${meetingsTotal - meetings.length} more today. View full calendar`
                        : 'View full calendar'}
                </button>
            </div>
        </div>
    );
};

export default CalendarWidget;
