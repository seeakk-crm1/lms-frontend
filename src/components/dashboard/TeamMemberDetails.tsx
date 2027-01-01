import React, { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import {
  getTeamMemberPerformance,
  type TeamMemberPerformance,
  type TeamMemberTarget,
  type TeamPerformanceFilters,
} from '../../services/dashboard.api';
import useAuthStore from '../../store/useAuthStore';
import { useCurrency } from '../../utils/currency';
import { LoadError } from './LoadError';
import { formatPercent, TeamMemberAvatar } from './teamPerformanceParts';

const CATEGORY: Record<TeamMemberTarget['category'], string> = {
  LEADS: 'Leads',
  REVENUE: 'Revenue',
  FOLLOW_UP: 'Follow-ups',
  PRODUCTS: 'Products',
};

/** A calendar day ("2027-01-31"), without moving it to another time zone */
const formatDay = (day: string): string =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

const cycleLabel = ({ days, startDay, endDay }: TeamMemberPerformance['targets']['groups'][number]): string =>
  `${days}-day cycle · ${formatDay(startDay)} – ${formatDay(endDay)}`;

const Progress: React.FC<{ percent: number; label: string }> = ({ percent, label }) => (
  <div
    role="progressbar"
    aria-label={label}
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={Math.min(100, Math.round(percent))}
    aria-valuetext={formatPercent(percent)}
    className="h-2 w-full overflow-hidden rounded-full bg-emerald-100"
  >
    <div className="h-full origin-left animate-grow rounded-full bg-emerald-600" style={{ width: `${Math.min(100, percent)}%` }} />
  </div>
);

interface TeamMemberDetailsProps {
  userId: string;
  filters: TeamPerformanceFilters;
  onBack: () => void;
}

const TeamMemberDetails: React.FC<TeamMemberDetailsProps> = ({ userId, filters, onBack }) => {
  const viewerId = useAuthStore((state) => state.user?.id);
  const backButton = useRef<HTMLButtonElement>(null);
  const query = useQuery({
    queryKey: ['dashboard', 'team-performance', viewerId, 'user', userId, filters],
    queryFn: () => getTeamMemberPerformance(userId, filters),
  });

  useEffect(() => backButton.current?.focus({ preventScroll: true }), []);

  return (
    <>
      <button ref={backButton} type="button" onClick={onBack} className="ui-btn ui-btn-ghost -ml-2">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to team
      </button>
      <div className="mt-3">
        {query.isError ? (
          <LoadError what="team performance" onRetry={() => void query.refetch()} />
        ) : query.data ? (
          <Details data={query.data} />
        ) : (
          <div role="status" aria-label="Loading details" className="animate-pulse space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-14 w-14 rounded-full bg-gray-100" />
              <div className="h-5 w-40 rounded bg-gray-100" />
            </div>
            <div className="h-28 rounded-control bg-gray-100" />
            <div className="h-40 rounded-control bg-gray-100" />
          </div>
        )}
      </div>
    </>
  );
};

const Details: React.FC<{ data: TeamMemberPerformance }> = ({ data: { user, period, targets, revenue } }) => {
  const navigate = useNavigate();
  const { formatCurrency } = useCurrency();
  const { overall, groups } = targets;
  const amount = ({ category }: TeamMemberTarget, value: number) =>
    category === 'REVENUE' ? formatCurrency(value) : value.toLocaleString('en-IN');

  return (
    <div className="space-y-4">
      <div className="flex min-w-0 items-center gap-3">
        <TeamMemberAvatar name={user.name} photoUrl={user.photoUrl} className="h-14 w-14 text-lg" />
        <div className="min-w-0">
          <h3 className="text-lg font-semibold break-words text-ink">{user.name}</h3>
          <p className="ui-hint">{[user.role, user.office].filter(Boolean).join(' · ') || 'No role or office'}</p>
        </div>
      </div>

      <div className={`grid items-start gap-4 ${revenue ? 'lg:grid-cols-2' : ''}`}>
        <section aria-label="Targets" className="min-w-0 space-y-4">
          <div className="ui-tile">
            <p className="text-sm font-medium text-ink-soft">Overall target completion</p>
            {overall === null ? (
              <p className="mt-1 text-lg font-semibold text-ink">No target in this period</p>
            ) : (
              <>
                <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
                  <span className="text-4xl font-semibold text-ink">{formatPercent(overall)}</span>
                  <span className="text-sm text-ink-soft">
                    {overall >= 100 ? 'All targets reached' : `${formatPercent(100 - overall)} remaining`}
                  </span>
                </p>
                <div className="mt-3">
                  <Progress percent={overall} label="Overall target completion" />
                </div>
                <p className="mt-2 text-xs text-ink-soft">
                  {groups.length === 1 ? cycleLabel(groups[0]) : `${groups.length} target cycles`}
                </p>
              </>
            )}
          </div>

          {groups.map((group, index) => (
            <div key={index}>
              <p className="text-sm font-semibold break-words text-ink">{group.cycleName}</p>
              <p className="text-xs text-ink-faint">{[group.periodLabel, groups.length > 1 && cycleLabel(group)].filter(Boolean).join(' · ')}</p>
              <ul className="mt-2 space-y-3">
                {group.rows.map((row, rowIndex) => {
                  const name = CATEGORY[row.category] === row.label ? row.label : `${CATEGORY[row.category]}: ${row.label}`;
                  return (
                    <li key={rowIndex}>
                      <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                        <span className="min-w-0 font-medium break-words text-ink">{name}</span>
                        <span className="shrink-0 font-semibold text-ink tabular-nums">{formatPercent(row.percent)}</span>
                      </div>
                      <Progress percent={row.percent} label={name} />
                      <p className="mt-1 text-xs text-ink-soft tabular-nums">
                        {row.assigned === null || row.achieved === null
                          ? 'Amounts are hidden for your role'
                          : `Achieved ${amount(row, row.achieved)} of ${amount(row, row.assigned)} assigned`}
                      </p>
                      {row.category === 'REVENUE' && (
                        <p className="text-xs text-ink-faint">
                          Counted by the Targets module{revenue ? ', so it can differ from the revenue deals shown here' : ''}.
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>

        {revenue && (
          <section aria-label="Revenue deals" className="min-w-0">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <h4 className="text-sm font-semibold text-ink">Revenue deals</h4>
              <p className="text-xs text-ink-faint">{period.label}</p>
            </div>
            {revenue.count === 0 ? (
              <p className="ui-empty mt-2">No closed deals in this period.</p>
            ) : (
              <>
                <div className="custom-scrollbar mt-2 max-h-96 overflow-auto">
                  <table className="ui-table">
                    <thead>
                      <tr>
                        <th scope="col" className="ui-th">Lead</th>
                        <th scope="col" className="ui-th whitespace-nowrap">Closed</th>
                        <th scope="col" className="ui-th text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {revenue.deals.map(({ lead, closedOn, amount: value }, index) => (
                        <tr key={lead?.id ?? index}>
                          <td className="ui-td break-words">
                            {lead ? (
                              <button
                                type="button"
                                onClick={() => navigate('/leads', { state: { openLeadId: lead.id } })}
                                className="cursor-pointer rounded text-left font-medium text-brand hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                              >
                                {lead.name}
                              </button>
                            ) : (
                              <span className="text-ink-faint">Lead hidden</span>
                            )}
                          </td>
                          <td className="ui-td whitespace-nowrap text-ink-soft">{formatDay(closedOn)}</td>
                          <td className="ui-td text-right whitespace-nowrap tabular-nums">{formatCurrency(value)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="flex items-baseline justify-between gap-3 px-3 pt-3 text-sm font-semibold text-ink">
                  <span>
                    Total · {revenue.count} {revenue.count === 1 ? 'deal' : 'deals'}
                  </span>
                  <span className="tabular-nums">{formatCurrency(revenue.total)}</span>
                </p>
                {revenue.count > revenue.deals.length && (
                  <p className="px-3 text-xs text-ink-faint">The latest {revenue.deals.length} are listed. The total covers all.</p>
                )}
              </>
            )}
          </section>
        )}
      </div>
    </div>
  );
};

export default TeamMemberDetails;
