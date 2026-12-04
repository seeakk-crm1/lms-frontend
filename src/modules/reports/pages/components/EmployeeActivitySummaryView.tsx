import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  ExternalLink,
  FileEdit,
  GitBranch,
  Layers,
  MessageSquare,
  PhoneCall,
  Search,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users,
  RefreshCw,
} from 'lucide-react';
import type {
  ActivityTimelineCategory,
  ActivityTimelineItem,
  EmployeeActivitySummaryResponse,
  FieldChangeEntry,
} from '../../../../services/summaryReports.api';
import { formatCurrency } from '../../../../utils/currency';

interface EmployeeActivitySummaryViewProps {
  data?: EmployeeActivitySummaryResponse | null;
  isLoading: boolean;
  isFetching?: boolean;
  isError?: boolean;
  hasAppliedFilters?: boolean;
  onRetry?: () => void;
  timelinePage: number;
  onTimelinePageChange: (page: number) => void;
}

type CategoryGroupFilter = 'ALL' | 'ATTENDANCE' | 'FOLLOWUP' | 'STAGE' | 'LEAD' | 'CALL' | 'REMARK';

const CATEGORY_TO_GROUP: Record<ActivityTimelineCategory, Exclude<CategoryGroupFilter, 'ALL'>> = {
  ATTENDANCE: 'ATTENDANCE',
  FOLLOWUP_COMPLETED: 'FOLLOWUP',
  FOLLOWUP_EXTENDED: 'FOLLOWUP',
  STAGE_CHANGED: 'STAGE',
  CONVERSION: 'STAGE',
  APPROVAL_EVENT: 'STAGE',
  LOB_MOVED: 'LEAD',
  LEAD_CREATED: 'LEAD',
  LEAD_UPDATED: 'LEAD',
  ASSIGNMENT_CHANGED: 'LEAD',
  CALL_RECORDED: 'CALL',
  REMARK_ADDED: 'REMARK',
};

const GROUP_BADGE_CLASSES: Record<Exclude<CategoryGroupFilter, 'ALL'>, string> = {
  ATTENDANCE: 'bg-sky-50 text-sky-700 border-sky-200',
  FOLLOWUP: 'bg-amber-50 text-amber-700 border-amber-200',
  STAGE: 'bg-violet-50 text-violet-700 border-violet-200',
  LEAD: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CALL: 'bg-blue-50 text-blue-700 border-blue-200',
  REMARK: 'bg-slate-100 text-slate-700 border-slate-200',
};

const APPROVAL_BADGE_CLASSES: Record<string, string> = {
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
};

const formatDurationSeconds = (seconds?: number | null): string => {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '';
  const rounded = Math.max(0, Math.round(seconds));
  const mins = Math.floor(rounded / 60);
  const rem = rounded % 60;
  return mins > 0 ? `${mins}m ${rem}s` : `${rem}s`;
};

const FieldChangeRow: React.FC<{ change: FieldChangeEntry }> = ({ change }) => {
  const [expanded, setExpanded] = useState(false);
  const oldVal = change.oldValue ?? '—';
  const newVal = change.newValue ?? '—';
  const isLong = oldVal.length > 80 || newVal.length > 80;
  const displayOld = !expanded && oldVal.length > 80 ? `${oldVal.slice(0, 77)}...` : oldVal;
  const displayNew = !expanded && newVal.length > 80 ? `${newVal.slice(0, 77)}...` : newVal;

  return (
    <div className="flex flex-wrap items-baseline gap-1.5 text-xs py-0.5">
      <span className="font-semibold text-slate-700">{change.fieldLabel}:</span>
      <span className="text-slate-400 line-through break-all">{displayOld}</span>
      <ArrowRight size={12} className="text-slate-400 shrink-0 self-center" />
      <span className="font-semibold text-emerald-700 break-all">{displayNew}</span>
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 ml-1"
        >
          {expanded ? 'Show less' : 'Show full'}
        </button>
      )}
    </div>
  );
};

const TimelineEventCard: React.FC<{
  item: ActivityTimelineItem;
  onOpenLead: (leadId: string) => void;
}> = ({ item, onOpenLead }) => {
  const group = CATEGORY_TO_GROUP[item.category] || 'LEAD';
  const badgeCls = GROUP_BADGE_CLASSES[group];

  const durationFormatted =
    item.category === 'CALL_RECORDED' && item.metadata?.durationSeconds !== null && item.metadata?.durationSeconds !== undefined
      ? formatDurationSeconds(Number(item.metadata.durationSeconds))
      : '';

  return (
    <div className="flex flex-col sm:flex-row gap-3 p-3.5 rounded-xl border border-slate-200 bg-white hover:border-emerald-200 transition-colors">
      <div className="sm:w-32 shrink-0 flex sm:flex-col items-center sm:items-start justify-between sm:justify-start gap-1.5">
        <span className="text-xs font-bold text-slate-900 tabular-nums">{item.formattedTime}</span>
        <span className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wide ${badgeCls}`}>
          {item.category.replace(/_/g, ' ')}
        </span>
      </div>

      <div className="flex-1 min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-slate-900">{item.title}</span>
            <span className="text-xs text-slate-500">
              by <strong className="font-semibold text-slate-700">{item.actorName}</strong>
            </span>
            {item.sourceEventIds && item.sourceEventIds.length > 1 && (
              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                {item.sourceEventIds.length} grouped edits
              </span>
            )}
          </div>

          {item.leadName && (
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500">Lead:</span>
              {item.canOpenLead && item.leadId ? (
                <button
                  type="button"
                  onClick={() => onOpenLead(item.leadId!)}
                  className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:text-emerald-800 hover:underline"
                >
                  <span>{item.leadName}</span>
                  <ExternalLink size={12} />
                </button>
              ) : (
                <span className="font-semibold text-slate-800">{item.leadName}</span>
              )}
            </div>
          )}
        </div>

        {(item.fromValue !== undefined || item.toValue !== undefined) && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {item.fromValue !== undefined && item.fromValue !== null && (
              <>
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 font-medium">
                  {item.fromValue}
                </span>
                <ArrowRight size={13} className="text-slate-400" />
              </>
            )}
            {item.toValue !== undefined && item.toValue !== null && (
              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                {item.toValue}
              </span>
            )}
          </div>
        )}

        {item.changes && item.changes.length > 0 && (
          <div className="bg-slate-50 rounded-lg border border-slate-200/80 px-3 py-2 space-y-0.5">
            {item.changes.map((chg, idx) => (
              <FieldChangeRow key={`${chg.fieldKey}-${idx}`} change={chg} />
            ))}
          </div>
        )}

        {item.category === 'CALL_RECORDED' && item.metadata && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {item.metadata.connectionStatus && (
              <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 font-semibold">
                {String(item.metadata.connectionStatus)}
              </span>
            )}
            {durationFormatted && (
              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                Duration: {durationFormatted}
              </span>
            )}
            {item.metadata.substageName && (
              <span className="text-slate-600">Sub-stage: {String(item.metadata.substageName)}</span>
            )}
          </div>
        )}

        {item.remarkOrNote && (
          <div className="rounded-lg bg-emerald-50/50 border-l-2 border-emerald-500 px-3 py-1.5 text-xs text-slate-700 whitespace-pre-wrap break-words">
            {item.remarkOrNote}
          </div>
        )}
      </div>
    </div>
  );
};

const EmployeeActivitySummaryView: React.FC<EmployeeActivitySummaryViewProps> = ({
  data,
  isLoading,
  isFetching,
  isError,
  hasAppliedFilters = true,
  onRetry,
  timelinePage,
  onTimelinePageChange,
}) => {
  const navigate = useNavigate();
  const [categoryFilter, setCategoryFilter] = useState<CategoryGroupFilter>('ALL');
  const [actorFilter, setActorFilter] = useState<string>('ALL');
  const [timelineSearch, setTimelineSearch] = useState<string>('');
  const [showFollowupDetails, setShowFollowupDetails] = useState<boolean>(false);
  const [showCallDetails, setShowCallDetails] = useState<boolean>(false);
  const [showAttendanceDays, setShowAttendanceDays] = useState<boolean>(true);

  const handleOpenLead = (leadId: string) => {
    navigate('/leads', { state: { openLeadId: leadId } });
  };

  const filteredTimelineItems = useMemo(() => {
    const items = data?.timeline?.items || [];
    const q = timelineSearch.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'ALL' && CATEGORY_TO_GROUP[item.category] !== categoryFilter) {
        return false;
      }
      if (actorFilter !== 'ALL' && item.actorId !== actorFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          item.title,
          item.actorName,
          item.leadName,
          item.fromValue,
          item.toValue,
          item.remarkOrNote,
          ...(item.changes?.map((c) => `${c.fieldLabel} ${c.oldValue || ''} ${c.newValue || ''}`) || []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [data?.timeline?.items, categoryFilter, actorFilter, timelineSearch]);

  const groupedTimeline = useMemo(() => {
    const groups = new Map<string, { formattedDate: string; items: ActivityTimelineItem[] }>();
    for (const item of filteredTimelineItems) {
      const existing = groups.get(item.localDateKey);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.set(item.localDateKey, {
          formattedDate: item.formattedDate || item.localDateKey,
          items: [item],
        });
      }
    }
    return Array.from(groups.entries());
  }, [filteredTimelineItems]);

  if (!hasAppliedFilters) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600 shadow-sm">
        Select your report filters to view employee activity.
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm font-medium text-slate-600 flex items-center gap-2.5 shadow-sm">
          <div className="w-4 h-4 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
          <span>Loading employee activity summary...</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((idx) => (
            <div key={idx} className="h-28 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-slate-100 animate-pulse" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-10 text-center space-y-3 shadow-sm">
        <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-rose-100 text-rose-600 mx-auto">
          <AlertTriangle size={20} />
        </div>
        <p className="text-sm font-semibold text-slate-800">
          Unable to load Summary Report. Please try again.
        </p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors"
          >
            <RefreshCw size={14} />
            Retry
          </button>
        )}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
        No activities found for the selected users and date range.
      </div>
    );
  }

  const { period, scope, combined, employees, timeline } = data;
  const isCompletelyEmpty =
    timeline.total === 0 &&
    combined.attendance.daysAttended === 0 &&
    combined.attendance.totalWorkingHours === 0 &&
    combined.followups.dueInPeriod === 0 &&
    combined.followups.createdInPeriod === 0 &&
    combined.followups.completed === 0 &&
    combined.followups.extended === 0 &&
    combined.followups.overdueBacklog === 0 &&
    combined.leadActivity.leadsCreated === 0 &&
    combined.leadActivity.leadsEdited === 0 &&
    combined.leadActivity.stageChangesCount === 0 &&
    combined.leadActivity.lobMovementsCount === 0 &&
    combined.leadActivity.assignmentActionsCount === 0 &&
    combined.leadActivity.remarksAddedCount === 0 &&
    combined.calls.totalAttempts === 0;
  const singleEmployee = employees.length === 1 ? employees[0] : null;
  const periodLabel =
    period.startDate === period.endDate ? period.startDate : `${period.startDate} to ${period.endDate}`;

  return (
    <div className={`space-y-6 ${isFetching ? 'opacity-75 transition-opacity' : ''}`}>
      {/* Scope & Period Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
            {singleEmployee ? <UserCheck size={20} /> : <Users size={20} />}
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              {singleEmployee
                ? singleEmployee.name
                : scope.userMode === 'multiple'
                  ? `Multi-User Activity Summary (${scope.selectedUserCount} Employees)`
                  : `All Permitted Employees (${scope.selectedUserCount} Active)`}
            </h2>
            <p className="text-xs text-slate-500">
              {singleEmployee
                ? `${singleEmployee.roleName || 'Employee'}${singleEmployee.departmentName ? ` • ${singleEmployee.departmentName}` : ''}${singleEmployee.officeName ? ` • ${singleEmployee.officeName}` : ''}`
                : 'Combined unique actions across selected team with per-employee attribution'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-semibold">
            Period: {periodLabel}
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
            TZ: {period.timeZone}
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-semibold">
            Total Timeline Events: {timeline.total}
          </span>
        </div>
      </div>

      {isCompletelyEmpty && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-3.5 text-xs font-medium text-slate-600 text-center">
          No activities found for the selected users and date range.
        </div>
      )}

      {/* SECTION 1: Working Hours & Attendance */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock size={18} className="text-emerald-600" />
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
              1. Employee Working Hours &amp; Attendance
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {combined.attendance.hasMissingCheckOut && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-bold">
                <AlertTriangle size={12} />
                {combined.attendance.inProgressCount} In Progress / Missing Check-Out
              </span>
            )}
            {singleEmployee && singleEmployee.attendance.dayRecords.length > 0 && (
              <button
                type="button"
                onClick={() => setShowAttendanceDays((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900"
              >
                {showAttendanceDays ? 'Hide Daily Log' : 'Show Daily Log'}
                {showAttendanceDays ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="text-[11px] font-bold uppercase text-slate-500">Total Logged Hours</div>
            <div className="mt-1 text-2xl font-black text-slate-900 tabular-nums">
              {combined.attendance.totalWorkingHoursFormatted}
            </div>
            <div className="mt-1 flex flex-wrap gap-2 text-[11px] font-semibold">
              <span className="text-emerald-700">Approved: {combined.attendance.approvedHoursFormatted}</span>
              <span className="text-amber-700">Pending: {combined.attendance.pendingHoursFormatted}</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="text-[11px] font-bold uppercase text-slate-500">Days Attended</div>
            <div className="mt-1 text-2xl font-black text-slate-900 tabular-nums">
              {combined.attendance.daysAttended}
            </div>
            <div className="mt-1 text-[11px] text-slate-600">
              Status: <span className="font-bold">{combined.attendance.primaryStatus}</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="text-[11px] font-bold uppercase text-slate-500">First Check-In / Last Out</div>
            <div className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums">
              {combined.attendance.firstCheckIn || '—'} / {combined.attendance.lastCheckOut || '—'}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              {combined.attendance.hasMissingCheckOut ? 'Active shift or unclosed check-out' : 'Shift punches recorded'}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="text-[11px] font-bold uppercase text-slate-500">Approval Status</div>
            <div className="mt-1.5 flex items-center gap-2">
              <span
                className={`px-2.5 py-1 rounded-full border text-xs font-bold ${
                  APPROVAL_BADGE_CLASSES[combined.attendance.primaryApprovalStatus] ||
                  'bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                {combined.attendance.primaryApprovalStatus}
              </span>
            </div>
            <div className="mt-1.5 text-[11px] text-slate-500">
              Rejected records: {combined.attendance.rejectedCount}
            </div>
          </div>
        </div>

        {singleEmployee && showAttendanceDays && singleEmployee.attendance.dayRecords.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-extrabold">
                <tr>
                  <th className="px-3.5 py-2.5">Date</th>
                  <th className="px-3.5 py-2.5">Status</th>
                  <th className="px-3.5 py-2.5">Approval</th>
                  <th className="px-3.5 py-2.5">Check In</th>
                  <th className="px-3.5 py-2.5">Check Out</th>
                  <th className="px-3.5 py-2.5 text-right">Worked</th>
                  <th className="px-3.5 py-2.5">Type / Late</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {singleEmployee.attendance.dayRecords.map((day) => (
                  <tr key={day.id} className="hover:bg-slate-50/60">
                    <td className="px-3.5 py-2.5 font-semibold text-slate-900">{day.formattedDate}</td>
                    <td className="px-3.5 py-2.5">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">{day.status}</span>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                          APPROVAL_BADGE_CLASSES[day.approvalStatus] || 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {day.approvalStatus}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 tabular-nums text-slate-700">{day.checkInTime || '—'}</td>
                    <td className="px-3.5 py-2.5 tabular-nums text-slate-700">
                      {day.isInProgress ? (
                        <span className="text-amber-700 font-semibold">Missing Check-Out</span>
                      ) : (
                        day.checkOutTime || '—'
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-bold tabular-nums text-slate-900">
                      {day.workingHoursFormatted}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">
                      {day.attendanceType}
                      {day.lateMinutes > 0 ? ` • ${day.lateMinutes}m late` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* SECTION 2: Follow-Up Performance */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarClock size={18} className="text-amber-600" />
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
              2. Follow-Up Performance
            </h3>
          </div>
          {(combined.followups.completedItems.length > 0 || combined.followups.extendedItems.length > 0) && (
            <button
              type="button"
              onClick={() => setShowFollowupDetails((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-800"
            >
              {showFollowupDetails ? 'Hide Completion & Extension Notes' : 'View Completion & Extension Notes'}
              {showFollowupDetails ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-[11px] font-bold uppercase text-slate-500">Completed</div>
            <div className="mt-1 text-2xl font-black text-emerald-700 tabular-nums">{combined.followups.completed}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-[11px] font-bold uppercase text-slate-500">Extended</div>
            <div className="mt-1 text-2xl font-black text-amber-700 tabular-nums">{combined.followups.extended}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-[11px] font-bold uppercase text-slate-500">Scheduled / Due</div>
            <div className="mt-1 text-2xl font-black text-slate-900 tabular-nums">{combined.followups.dueInPeriod}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-[11px] font-bold uppercase text-slate-500">Created</div>
            <div className="mt-1 text-2xl font-black text-slate-900 tabular-nums">{combined.followups.createdInPeriod}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-[11px] font-bold uppercase text-slate-500">Completion Rate</div>
            <div className="mt-1 text-2xl font-black text-slate-900 tabular-nums">{combined.followups.completionRate}%</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-rose-50/50 p-3.5">
            <div className="text-[11px] font-bold uppercase text-rose-700">Overdue Backlog</div>
            <div className="mt-1 text-2xl font-black text-rose-700 tabular-nums">{combined.followups.overdueBacklog}</div>
          </div>
        </div>

        {showFollowupDetails && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
            <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5">
              <div className="text-xs font-extrabold uppercase text-emerald-700">
                Completed Follow-Ups ({combined.followups.completedItems.length})
              </div>
              {combined.followups.completedItems.length === 0 ? (
                <p className="text-xs text-slate-500">No follow-ups completed in this period.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {combined.followups.completedItems.map((item) => (
                    <div key={item.id} className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenLead(item.leadId)}
                          className="font-bold text-slate-900 hover:text-emerald-700 hover:underline text-left"
                        >
                          {item.leadName}
                        </button>
                        <span className="text-[11px] text-slate-500">{item.completedByName}</span>
                      </div>
                      {item.completionNote && <p className="text-slate-700">{item.completionNote}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5">
              <div className="text-xs font-extrabold uppercase text-amber-700">
                Extended Follow-Ups ({combined.followups.extendedItems.length})
              </div>
              {combined.followups.extendedItems.length === 0 ? (
                <p className="text-xs text-slate-500">No follow-ups extended in this period.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {combined.followups.extendedItems.map((ext) => (
                    <div key={ext.id} className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenLead(ext.leadId)}
                          className="font-bold text-slate-900 hover:text-emerald-700 hover:underline text-left"
                        >
                          {ext.leadName}
                        </button>
                        <span className="text-[11px] text-slate-500">{ext.extendedByName}</span>
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Due shifted: <span className="font-medium">{ext.previousDueAt}</span> →{' '}
                        <span className="font-bold text-amber-700">{ext.newDueAt}</span>
                      </div>
                      {(ext.reason || ext.note) && <p className="text-slate-700">{ext.reason || ext.note}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* SECTION 3: Lead Activity Summary */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <TrendingUp size={18} className="text-emerald-600" />
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
            3. Lead Activity &amp; Pipeline Summary
          </h3>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-slate-500">
              <CheckCircle2 size={13} className="text-emerald-600" />
              Leads Created
            </div>
            <div className="mt-1 text-2xl font-black text-slate-900 tabular-nums">{combined.leadActivity.leadsCreated}</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-slate-500">
              <FileEdit size={13} className="text-blue-600" />
              Leads Edited
            </div>
            <div className="mt-1 text-2xl font-black text-slate-900 tabular-nums">{combined.leadActivity.leadsEdited}</div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              {combined.leadActivity.fieldChangesCount} field change{combined.leadActivity.fieldChangesCount === 1 ? '' : 's'}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-slate-500">
              <GitBranch size={13} className="text-violet-600" />
              Stage Changes
            </div>
            <div className="mt-1 text-2xl font-black text-slate-900 tabular-nums">{combined.leadActivity.stageChangesCount}</div>
            <div className="mt-0.5 text-[11px] text-emerald-700 font-semibold">
              {combined.leadActivity.conversionsCount} conversion{combined.leadActivity.conversionsCount === 1 ? '' : 's'}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-slate-500">
              <Layers size={13} className="text-slate-600" />
              LOB / Assignments
            </div>
            <div className="mt-1 text-2xl font-black text-slate-900 tabular-nums">
              {combined.leadActivity.lobMovementsCount} / {combined.leadActivity.assignmentActionsCount}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-slate-500">
              <MessageSquare size={13} className="text-slate-600" />
              Remarks &amp; Approvals
            </div>
            <div className="mt-1 text-2xl font-black text-slate-900 tabular-nums">{combined.leadActivity.remarksAddedCount}</div>
            <div className="mt-0.5 text-[11px] text-slate-500 flex items-center gap-1">
              <ShieldCheck size={11} />
              {combined.leadActivity.approvalsRequestedCount} req / {combined.leadActivity.approvalsDecidedCount} dec
            </div>
          </div>
        </div>

        {scope.canViewRevenue && combined.leadActivity.revenueGenerated !== null && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-emerald-800">
              Verified Revenue Attributed in Period
            </span>
            <span className="text-lg font-black text-emerald-700 tabular-nums">
              {formatCurrency(combined.leadActivity.revenueGenerated)}
            </span>
          </div>
        )}
      </section>

      {/* SECTION 4: Call Performance */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <PhoneCall size={18} className="text-blue-600" />
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
              4. Call Performance
            </h3>
          </div>
          {combined.calls.recentCalls.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCallDetails((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:text-blue-800"
            >
              {showCallDetails ? 'Hide Call Log' : `View Call Outcomes (${combined.calls.recentCalls.length})`}
              {showCallDetails ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-[11px] font-bold uppercase text-slate-500">Total Attempts</div>
            <div className="mt-1 text-2xl font-black text-slate-900 tabular-nums">{combined.calls.totalAttempts}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-[11px] font-bold uppercase text-slate-500">Unique Leads Called</div>
            <div className="mt-1 text-2xl font-black text-slate-900 tabular-nums">{combined.calls.uniqueLeadsContacted}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-[11px] font-bold uppercase text-slate-500">Attended</div>
            <div className="mt-1 text-2xl font-black text-emerald-700 tabular-nums">{combined.calls.attendedCalls}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-[11px] font-bold uppercase text-slate-500">Not Attended</div>
            <div className="mt-1 text-2xl font-black text-rose-700 tabular-nums">{combined.calls.notAttendedCalls}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-[11px] font-bold uppercase text-slate-500">Connection Rate</div>
            <div className="mt-1 text-2xl font-black text-slate-900 tabular-nums">{combined.calls.connectionRate}%</div>
          </div>
        </div>

        {showCallDetails && combined.calls.recentCalls.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-extrabold">
                <tr>
                  <th className="px-3.5 py-2.5">Lead</th>
                  <th className="px-3.5 py-2.5">Employee</th>
                  <th className="px-3.5 py-2.5">Status</th>
                  <th className="px-3.5 py-2.5">Duration</th>
                  <th className="px-3.5 py-2.5">Sub-stage / Notes</th>
                  <th className="px-3.5 py-2.5 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {combined.calls.recentCalls.map((call) => (
                  <tr key={call.id} className="hover:bg-slate-50/60">
                    <td className="px-3.5 py-2.5 font-bold">
                      <button
                        type="button"
                        onClick={() => handleOpenLead(call.leadId)}
                        className="text-slate-900 hover:text-emerald-700 hover:underline text-left"
                      >
                        {call.leadName}
                      </button>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-700">{call.actorName}</td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          call.connectionStatus === 'CONNECTED'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {call.connectionStatus}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-700 tabular-nums">
                      {call.durationSeconds !== null ? formatDurationSeconds(call.durationSeconds) : '—'}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">
                      {[call.substageName, call.targetStageName, call.outcomeNotes].filter(Boolean).join(' • ') || '—'}
                    </td>
                    <td className="px-3.5 py-2.5 text-right text-slate-500 whitespace-nowrap">{call.submittedAt}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* MULTI-USER / TEAM BREAKDOWN */}
      {employees.length > 1 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
              Employee Performance Breakdown ({employees.length})
            </h3>
            {actorFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setActorFilter('ALL')}
                className="text-xs font-bold text-emerald-700 hover:underline"
              >
                Clear Timeline Filter
              </button>
            )}
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-extrabold">
                <tr>
                  <th className="px-3.5 py-2.5">Employee</th>
                  <th className="px-3.5 py-2.5 text-right">Approved Hrs</th>
                  <th className="px-3.5 py-2.5 text-right">Pending Hrs</th>
                  <th className="px-3.5 py-2.5 text-right">FU Done</th>
                  <th className="px-3.5 py-2.5 text-right">FU Ext</th>
                  <th className="px-3.5 py-2.5 text-right">Created</th>
                  <th className="px-3.5 py-2.5 text-right">Edited</th>
                  <th className="px-3.5 py-2.5 text-right">Stages / Conv</th>
                  <th className="px-3.5 py-2.5 text-right">Calls Att/Tot</th>
                  {scope.canViewRevenue && <th className="px-3.5 py-2.5 text-right">Revenue</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employees.map((emp) => {
                  const isFocused = actorFilter === emp.userId;
                  return (
                    <tr
                      key={emp.userId}
                      onClick={() => setActorFilter((prev) => (prev === emp.userId ? 'ALL' : emp.userId))}
                      className={`cursor-pointer transition-colors ${
                        isFocused ? 'bg-emerald-50/70' : 'hover:bg-slate-50/70'
                      }`}
                      title="Click to filter timeline for this employee"
                    >
                      <td className="px-3.5 py-2.5">
                        <div className="font-bold text-slate-900">{emp.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {emp.roleName}
                          {emp.officeName ? ` • ${emp.officeName}` : ''}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums font-semibold text-emerald-700">
                        {emp.attendance.approvedHoursFormatted}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-amber-700">
                        {emp.attendance.pendingHoursFormatted}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums font-semibold">{emp.followups.completed}</td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums">{emp.followups.extended}</td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums font-semibold">{emp.leadActivity.leadsCreated}</td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums">
                        {emp.leadActivity.leadsEdited}{' '}
                        <span className="text-slate-400">({emp.leadActivity.fieldChangesCount})</span>
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums">
                        {emp.leadActivity.stageChangesCount} / {emp.leadActivity.conversionsCount}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums">
                        {emp.calls.attendedCalls} / {emp.calls.totalAttempts}
                      </td>
                      {scope.canViewRevenue && (
                        <td className="px-3.5 py-2.5 text-right tabular-nums font-bold text-slate-900">
                          {emp.leadActivity.revenueGenerated !== null
                            ? formatCurrency(emp.leadActivity.revenueGenerated)
                            : '—'}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* SECTION 5: Detailed Employee Activity Timeline */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
              5. Detailed Employee Activity Timeline
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Chronological audit-backed trail grouped by local date and correlated actions.
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-500">
            Currently Loaded: {filteredTimelineItems.length} • Total Timeline Events: {timeline.total}
          </span>
        </div>

        {/* Interactive Timeline Filter Bar */}
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between bg-slate-50 border border-slate-200 rounded-xl p-3">
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'ATTENDANCE', 'FOLLOWUP', 'STAGE', 'LEAD', 'CALL', 'REMARK'] as CategoryGroupFilter[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                  categoryFilter === cat
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {cat === 'ALL' ? 'All' : cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {employees.length > 1 && (
              <select
                value={actorFilter}
                onChange={(e) => setActorFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
              >
                <option value="ALL">All Employees</option>
                {employees.map((emp) => (
                  <option key={emp.userId} value={emp.userId}>
                    {emp.name}
                  </option>
                ))}
              </select>
            )}

            <div className="relative flex-1 min-w-[200px]">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={timelineSearch}
                onChange={(e) => setTimelineSearch(e.target.value)}
                placeholder="Search lead, field, remark..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>
          </div>
        </div>

        {/* Grouped Timeline Items */}
        {groupedTimeline.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
            No timeline events match the current filters for {periodLabel}.
          </div>
        ) : (
          <div className="space-y-5">
            {groupedTimeline.map(([dateKey, group]) => (
              <div key={dateKey} className="space-y-2.5">
                <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200/80">
                  <span className="text-xs font-extrabold text-emerald-800">{group.formattedDate}</span>
                  <span className="text-[11px] font-semibold text-emerald-700">
                    {group.items.length} event{group.items.length === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="space-y-2">
                  {group.items.map((item) => (
                    <TimelineEventCard key={item.id} item={item} onOpenLead={handleOpenLead} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Server Pagination for Timeline */}
        {timeline.totalPages > 1 && (
          <div className="flex items-center justify-between pt-3 border-t border-slate-200 text-xs">
            <span className="text-slate-500 font-medium">
              Page {timelinePage} of {timeline.totalPages} ({timeline.total} total events)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={timelinePage <= 1}
                onClick={() => onTimelinePageChange(timelinePage - 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 disabled:opacity-40 hover:bg-slate-50"
              >
                <ChevronLeft size={14} /> Previous
              </button>
              <button
                type="button"
                disabled={timelinePage >= timeline.totalPages}
                onClick={() => onTimelinePageChange(timelinePage + 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 disabled:opacity-40 hover:bg-slate-50"
              >
                Next <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

export default EmployeeActivitySummaryView;
