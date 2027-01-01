import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Trophy } from 'lucide-react';
import {
  getTeamPerformance,
  type TeamPerformanceFilters,
  type TeamPerformanceSummary,
  type TeamPerformanceView,
} from '../../services/dashboard.api';
import useAuthStore from '../../store/useAuthStore';
import useDashboardStore from '../../store/useDashboardStore';
import { useCurrency } from '../../utils/currency';
import { hasAnyPermission } from '../../utils/permissions';
import CountUp from '../common/CountUp';
import TeamMemberDetails from './TeamMemberDetails';
import { formatPercent, LoadError, TeamMemberAvatar } from './teamPerformanceParts';

const TOP_COUNT = 3;
const COLUMN_HEIGHT = 168;

type RankedUser = TeamPerformanceSummary['users'][number];

interface ColumnProps {
  user: RankedUser;
  /** Height of the column as a share of the tallest possible one */
  share: number;
  text: string;
  runKey: string;
  wide: boolean;
  onOpen: () => void;
}

const Column: React.FC<ColumnProps> = ({ user, share, text, runKey, wide, onOpen }) => {
  const height = share > 0 ? Math.max(6, Math.round(share * COLUMN_HEIGHT)) : 2;
  return (
    <button
      type="button"
      data-user-id={user.id}
      onClick={onOpen}
      aria-label={`${user.name}: ${text}. Show details`}
      className={`group flex cursor-pointer flex-col items-center rounded-control px-1 pt-1 pb-2 transition-colors duration-200 hover:bg-accent-soft/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
        wide ? 'min-w-0 flex-1' : 'w-28 shrink-0'
      }`}
    >
      <span
        className="flex w-full flex-col items-center justify-end"
        style={{ height: COLUMN_HEIGHT + 88, '--column': `${height}px` } as React.CSSProperties}
      >
        <span className="flex max-w-full animate-ride-up flex-col items-center">
          <span
            className={`max-w-full rounded-full border border-line bg-white px-2 py-0.5 text-center font-semibold break-words tabular-nums shadow-sm ${
              wide ? 'text-xs sm:text-sm' : 'text-xs'
            } ${user.value ? 'text-ink' : 'text-ink-soft'}`}
          >
            <CountUp value={text} runKey={runKey} />
          </span>
          {/* The photo overlaps its column, but never the line below */}
          <span className="relative z-10 mt-1.5" style={{ marginBottom: -Math.min(12, height - 2) }}>
            <TeamMemberAvatar name={user.name} photoUrl={user.photoUrl} className="h-12 w-12 text-sm" />
          </span>
        </span>
        <span
          aria-hidden="true"
          className={`block shrink-0 origin-bottom animate-grow-up rounded-t-lg ${wide ? 'w-14 sm:w-20' : 'w-12'} ${
            share > 0 ? 'bg-emerald-600 group-hover:bg-emerald-700' : 'bg-gray-300'
          }`}
          style={{ height }}
        />
      </span>
      <span className="w-full border-t border-line pt-2 text-center text-sm font-medium break-words text-ink">{user.name}</span>
    </button>
  );
};

const ColumnSkeleton: React.FC = () => (
  <div role="status" aria-label="Loading team performance" className="flex items-end justify-around gap-4" style={{ height: COLUMN_HEIGHT + 120 }}>
    {[0.9, 0.65, 0.45].map((share) => (
      <div key={share} className="flex flex-1 animate-pulse flex-col items-center gap-2">
        <div className="h-12 w-12 rounded-full bg-gray-100" />
        <div className="w-14 rounded-t-lg bg-gray-100 sm:w-20" style={{ height: share * COLUMN_HEIGHT }} />
        <div className="h-4 w-20 rounded bg-gray-100" />
      </div>
    ))}
  </div>
);

const TeamPerformance: React.FC<{ canSeeRevenue: boolean }> = ({ canSeeRevenue }) => {
  const filters = useDashboardStore((state) => state.filters);
  const viewerId = useAuthStore((state) => state.user?.id);
  const { formatCurrency } = useCurrency();
  const [chosenView, setChosenView] = useState<TeamPerformanceView>('revenue');
  const [showAll, setShowAll] = useState(false);
  const [openUserId, setOpenUserId] = useState<string | null>(null);
  const lastOpened = useRef<string | null>(null);
  const columns = useRef<HTMLDivElement>(null);
  const view: TeamPerformanceView = canSeeRevenue ? chosenView : 'target';

  const { officeId, userId, stageId, sourceId, status, dateFrom, dateTo } = filters;
  const sectionFilters = useMemo<TeamPerformanceFilters>(
    () => ({ officeId, userId, stageId, sourceId, status, dateFrom, dateTo }),
    [officeId, userId, stageId, sourceId, status, dateFrom, dateTo],
  );
  const query = useQuery({
    queryKey: ['dashboard', 'team-performance', viewerId, view, sectionFilters],
    queryFn: () => getTeamPerformance(view, sectionFilters),
  });

  // The open user may not be part of the newly chosen office or user
  useEffect(() => setOpenUserId(null), [officeId, userId]);

  // Back from the details: the keyboard continues on the same column
  useEffect(() => {
    if (openUserId) {
      lastOpened.current = openUserId;
    } else if (lastOpened.current) {
      const column = [...(columns.current?.querySelectorAll<HTMLElement>('[data-user-id]') ?? [])].find(
        ({ dataset }) => dataset.userId === lastOpened.current,
      );
      column?.focus({ preventScroll: true });
      lastOpened.current = null;
    }
  }, [openUserId]);

  if (openUserId) {
    return <TeamMemberDetails userId={openUserId} filters={sectionFilters} onBack={() => setOpenUserId(null)} />;
  }

  const data = query.isError ? undefined : query.data;
  const users = data?.users ?? [];
  const best = users.filter(({ value }) => value).slice(0, TOP_COUNT);
  const shown = showAll ? users : best;
  const highest = view === 'target' ? 100 : Math.max(1, ...users.map(({ value }) => value ?? 0));
  const format = (value: number | null) =>
    value === null ? 'No target' : view === 'target' ? formatPercent(value) : formatCurrency(value);

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="ui-icon-tile-soft">
            <Trophy size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="ui-section-title">Team Performance</h3>
            <p className="ui-hint">{data ? data.period.label : query.isError ? 'Not available' : 'Loading…'}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canSeeRevenue && (
            <div role="group" aria-label="Measure" className="ui-segment h-9">
              {(['revenue', 'target'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={view === option}
                  onClick={() => setChosenView(option)}
                  className="ui-segment-btn"
                >
                  {option === 'revenue' ? 'Revenue' : 'Target %'}
                </button>
              ))}
            </div>
          )}
          {users.length > 0 && (
            <button type="button" onClick={() => setShowAll(!showAll)} className="ui-btn ui-btn-secondary">
              {showAll ? `Show top ${TOP_COUNT}` : `View all users (${users.length})`}
            </button>
          )}
        </div>
      </div>

      <div ref={columns} className="mt-4">
        {query.isError ? (
          <LoadError onRetry={() => void query.refetch()} />
        ) : !data ? (
          <ColumnSkeleton />
        ) : users.length === 0 ? (
          <p className="ui-empty">No users match these filters.</p>
        ) : shown.length === 0 ? (
          <p className="ui-empty">
            {view === 'revenue'
              ? 'No closed deals with an amount in this period.'
              : users.some(({ value }) => value !== null)
                ? 'No progress on targets in this period yet.'
                : 'Nobody has a target in this period.'}
          </p>
        ) : (
          <div
            key={`${view}-${showAll}-${JSON.stringify(sectionFilters)}`}
            className={`flex items-start gap-2 ${showAll ? 'custom-scrollbar overflow-x-auto p-1 pb-3' : 'mx-auto max-w-3xl'}`}
          >
            {shown.map((user) => (
              <Column
                key={user.id}
                user={user}
                share={(user.value ?? 0) / highest}
                text={format(user.value)}
                runKey="shown"
                wide={!showAll}
                onOpen={() => setOpenUserId(user.id)}
              />
            ))}
          </div>
        )}
      </div>

      <p className="mt-3 border-t border-line pt-3 text-xs text-ink-faint">
        {view === 'revenue'
          ? 'Closed Won leads by closing date, counted for the assigned user. Closed leads without an assigned user are not included.'
          : "Average of each user's targets, each counted up to 100%, for the target period running at the end of the dates above (or today)."}{' '}
        Stage, source and status filters apply to revenue leads only.
      </p>
      {/* Remove when the Revenue card counts by closing date too (DF-4) */}
      {view === 'revenue' && (
        <p className="mt-1 text-xs text-ink-faint">
          Revenue here is counted by closing date; the Revenue card above currently counts by lead creation date.
        </p>
      )}
    </>
  );
};

const TeamPerformanceSection: React.FC = () => {
  const user = useAuthStore((state) => state.user);
  if (!hasAnyPermission(user, ['DASHBOARD_TEAM_PERFORMANCE', 'SUPERADMIN'])) return null;
  return (
    <section
      aria-label="Team performance"
      style={{ '--i': 1 } as React.CSSProperties}
      className="ui-rise ui-surface min-w-0 p-4"
    >
      <TeamPerformance canSeeRevenue={hasAnyPermission(user, ['VIEW_TOTAL_REVENUE', 'SUPERADMIN'])} />
    </section>
  );
};

export default TeamPerformanceSection;
