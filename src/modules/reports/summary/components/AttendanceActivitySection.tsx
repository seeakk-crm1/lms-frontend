import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchAttendanceSummary, SummaryFilters } from '../../../../services/summaryReports.api';
import { Clock } from 'lucide-react';
import {
  formatAttendanceTime,
  formatAttendanceDate,
  resolveAttendanceCheckIn,
  resolveAttendanceCheckOut,
} from '../../../../utils/attendanceTimezone';

interface AttendanceActivitySectionProps {
  filters: SummaryFilters;
  hideIfEmpty?: boolean;
}

const AttendanceActivitySection: React.FC<AttendanceActivitySectionProps> = ({ filters, hideIfEmpty = false }) => {
  const { data, isLoading } = useQuery({
    queryKey: ['summary-attendance', filters],
    queryFn: () => fetchAttendanceSummary(filters),
  });

  if (isLoading) return <div className="h-32 bg-gray-100/80 animate-pulse rounded-control border border-line" />;

  const records = data?.data || [];
  const totalRecords = data?.pagination?.total ?? records.length;

  if (records.length === 0 && hideIfEmpty) return null;

  return (
    <div className="space-y-3 sm:space-y-3.5">
      <div className="flex items-center justify-between pb-2 border-b border-line">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-control bg-sky-50 text-sky-600 border border-sky-100/80">
            <Clock size={15} />
          </div>
          <h3 className="text-sm sm:text-base font-semibold text-ink">Attendance Activity</h3>
        </div>
        <span className="text-xs font-medium text-ink-faint">
          {totalRecords} {totalRecords === 1 ? 'Record' : 'Records'}
        </span>
      </div>

      {records.length === 0 ? (
        <div className="ui-surface p-8 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-ink-faint mb-2">
            <Clock size={20} />
          </div>
          <p className="text-sm font-semibold text-gray-800">No attendance records found for the selected date range.</p>
          <p className="text-xs text-ink-faint mt-1">Try adjusting the date range or user filters.</p>
        </div>
      ) : (
        <div className="ui-surface ui-solid overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-gray-600">
              <thead className="text-xs text-ink-faint bg-gray-50/90 font-semibold border-b border-line">
                <tr>
                  <th className="ui-th">User</th>
                  <th className="ui-th">Date</th>
                  <th className="ui-th">Check In</th>
                  <th className="ui-th">Check Out</th>
                  <th className="ui-th text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {records.map((att: any) => {
                  const resolvedCheckIn = resolveAttendanceCheckIn(att);
                  const resolvedCheckOut = resolveAttendanceCheckOut(att);
                  return (
                    <tr key={att.id} className="hover:bg-gray-50/60 transition-colors">
                      <td className="px-3 py-2.5 font-semibold text-ink">{att.user?.name || '-'}</td>
                      <td className="px-3 py-2.5 text-gray-600">{formatAttendanceDate(att.date)}</td>
                      <td className="px-3 py-2.5 text-gray-600">{formatAttendanceTime(resolvedCheckIn)}</td>
                      <td className="px-3 py-2.5 text-gray-600">{formatAttendanceTime(resolvedCheckOut)}</td>
                      <td className="px-3 py-2.5 text-right">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-700 border border-line">
                          <span className="ui-code">{(att.status || 'PRESENT').replace(/_/g, ' ')}</span>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default AttendanceActivitySection;
