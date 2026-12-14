import React from 'react';
import { addDays, addMonths, addWeeks, format, parseISO } from 'date-fns';
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import type { CalendarContentFilter, FollowUpUserOption, FollowUpView } from '../../types/followup.types';

interface Props {
  view: FollowUpView;
  contentFilter: CalendarContentFilter;
  selectedDate: string;
  selectedUser: string;
  users: FollowUpUserOption[];
  onToday: () => void;
  onNavigate: (nextDate: string) => void;
  onViewChange: (view: FollowUpView) => void;
  onContentFilterChange: (filter: CalendarContentFilter) => void;
  onUserChange: (userId: string) => void;
}

const views: FollowUpView[] = ['month', 'week', 'day', 'list'];

const CalendarHeader: React.FC<Props> = ({
  view,
  contentFilter,
  selectedDate,
  selectedUser,
  users,
  onToday,
  onNavigate,
  onViewChange,
  onContentFilterChange,
  onUserChange,
}) => {
  const currentDate = parseISO(selectedDate);

  const shiftDate = (direction: 'prev' | 'next') => {
    const multiplier = direction === 'prev' ? -1 : 1;
    const nextDate =
      view === 'month'
        ? addMonths(currentDate, multiplier)
        : view === 'week'
          ? addWeeks(currentDate, multiplier)
          : addDays(currentDate, multiplier);
    onNavigate(nextDate.toISOString());
  };

  return (
    <div className="space-y-4 ui-surface p-4 md:p-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h1 className="ui-page-title">{format(currentDate, 'MMMM yyyy')}</h1>
          <p className="mt-1 text-sm text-ink-faint">Track pending and completed follow-ups with a calendar-first workflow.</p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={onToday}
            className="ui-btn ui-btn-secondary"
          >
            Today
          </button>

          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftDate('prev')}
              className="ui-icon-btn h-8 w-8"
              aria-label="Previous period"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => shiftDate('next')}
              className="ui-icon-btn h-8 w-8"
              aria-label="Next period"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="inline-flex items-center gap-0.5 rounded-control border border-line bg-white p-0.5">
            {views.map((entry) => (
              <button
                key={entry}
                type="button"
                onClick={() => onViewChange(entry)}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium capitalize transition-colors ${
                  entry === view ? 'bg-accent-soft text-emerald-900' : 'text-ink-soft hover:bg-accent-faint hover:text-ink'
                }`}
              >
                {entry}
              </button>
            ))}
          </div>

          <select
            value={contentFilter}
            onChange={(event) => onContentFilterChange(event.target.value as CalendarContentFilter)}
            className="ui-input sm:w-44"
            aria-label="Filter calendar content"
          >
            <option value="ALL">All</option>
            <option value="FOLLOW_UPS">Follow-Ups</option>
            <option value="LEADS">Leads</option>
          </select>

          <select
            value={selectedUser}
            onChange={(event) => onUserChange(event.target.value)}
            className="ui-input sm:w-52"
            aria-label="Filter by user"
          >
            <option value="">My follow-ups</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
};

export default React.memo(CalendarHeader);
