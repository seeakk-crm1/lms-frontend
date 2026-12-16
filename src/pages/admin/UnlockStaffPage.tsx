import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Loader2, ShieldOff, Timer } from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import { extendTargetGrace, listLockedStaff, unlockTargetStaff } from '../../services/target.api';
import { getOffices } from '../../services/users.api';
import type { Office } from '../../types/admin/office/office.types';

const UnlockStaffPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [graceUserId, setGraceUserId] = useState<string | null>(null);
  const [graceDate, setGraceDate] = useState('');
  const [reason, setReason] = useState('');
  const [selectedOfficeId, setSelectedOfficeId] = useState<string>('ALL');

  const officesQuery = useQuery({
    queryKey: ['offices-options'],
    queryFn: getOffices,
    staleTime: 5 * 60_000,
  });

  const offices = useMemo(() => {
    const raw = (officesQuery.data?.offices || []) as Office[];
    return raw
      .filter((o) => o.id && o.isActive !== false)
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [officesQuery.data]);

  const { data, isLoading } = useQuery({
    queryKey: ['locked-staff', selectedOfficeId],
    queryFn: () => listLockedStaff({ officeId: selectedOfficeId !== 'ALL' ? selectedOfficeId : undefined }),
  });

  const unlockMutation = useMutation({
    mutationFn: ({ userId, reason: unlockReason }: { userId: string; reason?: string }) =>
      unlockTargetStaff(userId, unlockReason),
    onSuccess: () => {
      toast.success('Staff account unlocked.');
      queryClient.invalidateQueries({ queryKey: ['locked-staff'] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Unlock failed'),
  });

  const graceMutation = useMutation({
    mutationFn: ({ userId, graceUntil }: { userId: string; graceUntil: string }) =>
      extendTargetGrace(userId, graceUntil, reason),
    onSuccess: () => {
      toast.success('Grace period extended.');
      setGraceUserId(null);
      setGraceDate('');
      setReason('');
      queryClient.invalidateQueries({ queryKey: ['locked-staff'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to extend grace'),
  });

  const lockedUsers = data?.data || [];

  return (
    <DashboardLayout>
      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 md:p-8">
        <div className="max-w-[1200px] mx-auto space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h1 className="ui-page-title">Unlock Staff</h1>
              <p className="text-sm text-ink-faint mt-1">
                Target-locked accounts can only be unlocked by their supervisor or an authorized admin.
              </p>
            </div>
            
            <div className="flex flex-wrap gap-2">
              <select
                value={selectedOfficeId}
                onChange={(e) => setSelectedOfficeId(e.target.value)}
                className="ui-input w-auto"
              >
                <option value="ALL">All Offices</option>
                {offices.map((office) => (
                  <option key={office.id} value={office.id}>
                    {office.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="ui-surface ui-solid overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-gray-50 border-b border-line">
                <tr>
                  {['Staff', 'Target Cycle', 'Completion', 'Lock Reason', 'Supervisor', 'Actions'].map((h) => (
                    <th key={h} className="ui-th">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-12 text-center text-sm text-ink-faint">
                      <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                      Loading locked staff…
                    </td>
                  </tr>
                ) : lockedUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-12 text-center text-sm font-medium text-ink-faint">
                      {selectedOfficeId !== 'ALL'
                        ? 'No locked staff found for this office.'
                        : 'No locked staff at the moment.'}
                    </td>
                  </tr>
                ) : (
                  lockedUsers.map((row: any) => (
                    <tr key={row.id} className="hover:bg-gray-50/50">
                      <td className="px-3 py-3">
                        <p className="text-sm font-semibold text-ink">{row.name || row.email}</p>
                        <p className="text-xs text-ink-faint">{row.email}</p>
                        {row.office?.name && (
                          <span className="inline-block mt-1 px-2 py-0.5 rounded-control bg-gray-100 text-gray-600 text-xs font-medium">
                            {row.office.name}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-sm font-semibold text-gray-700">
                        {row.targetCycle?.name || '—'}
                      </td>
                      <td className="px-3 py-3 text-sm font-semibold text-rose-700">
                        {Math.round(row.completionPercentage || 0)}%
                      </td>
                      <td className="px-3 py-3 text-xs text-gray-600 max-w-[240px]">
                        <p className="font-semibold text-ink line-clamp-2">{row.targetLockReason || 'Target incomplete'}</p>
                        {row.targetLockedAt ? (
                          <p className="text-xs text-ink-faint mt-1">
                            {format(new Date(row.targetLockedAt), 'dd MMM yyyy, hh:mm a')}
                          </p>
                        ) : null}
                        <div className="mt-2 flex flex-wrap gap-1">
                          {row.isEscalatedLock ? (
                            <span className="inline-block px-2 py-0.5 rounded-control bg-amber-100 text-amber-900 text-xs font-semibold border border-amber-300">
                              Supervisor Lock {row.escalationLevel > 0 ? `(L${row.escalationLevel})` : ''}
                            </span>
                          ) : (
                            <span className="inline-block px-2 py-0.5 rounded-control bg-rose-50 text-rose-700 text-xs font-semibold">
                              Direct Target Lock
                            </span>
                          )}
                          {row.originatingUser && (
                            <span className="inline-block px-2 py-0.5 rounded-control bg-purple-50 text-purple-700 text-xs font-semibold">
                              From: {row.originatingUser.name || row.originatingUser.email}
                            </span>
                          )}
                          {row.hasUsedSelfUnlock && (
                            <span className="inline-block px-2 py-0.5 rounded-control bg-blue-50 text-blue-700 text-xs font-semibold border border-blue-200">
                              Self-Unlocked {row.reEvaluationAt ? `(Due: ${format(new Date(row.reEvaluationAt), 'dd MMM')})` : ''}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-sm text-gray-600">
                        {row.supervisor?.name || row.supervisor?.email || 'No supervisor'}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => unlockMutation.mutate({ userId: row.id, reason })}
                            disabled={unlockMutation.isPending}
                            className="ui-btn ui-btn-primary h-8 min-h-8 px-3 gap-1"
                          >
                            <ShieldOff className="h-3.5 w-3.5" />
                            Unlock
                          </button>
                          <button
                            type="button"
                            onClick={() => setGraceUserId(row.id)}
                            className="ui-btn ui-btn-secondary h-8 min-h-8 px-3 gap-1"
                          >
                            <Timer className="h-3.5 w-3.5" />
                            Grace
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {graceUserId ? (
            <div className="rounded-surface border border-amber-100 bg-amber-50 p-4 flex flex-wrap items-end gap-3">
              <div>
                <label className="ui-label block mb-1">Grace until</label>
                <input
                  type="date"
                  value={graceDate}
                  onChange={(e) => setGraceDate(e.target.value)}
                  className="ui-input w-auto"
                />
              </div>
              <div className="flex-1 min-w-[200px]">
                <label className="ui-label block mb-1">Reason</label>
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="ui-input"
                  placeholder="Optional note"
                />
              </div>
              <button
                type="button"
                disabled={!graceDate || graceMutation.isPending}
                onClick={() => graceMutation.mutate({ userId: graceUserId, graceUntil: graceDate })}
                className="ui-btn ui-btn-primary"
              >
                Apply grace
              </button>
              <button type="button" onClick={() => setGraceUserId(null)} className="text-sm font-semibold text-ink-faint">
                Cancel
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default UnlockStaffPage;
