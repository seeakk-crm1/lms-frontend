import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { CalendarPlus, Mail, Search, Users } from 'lucide-react';
import type { RosterUser } from './types';

interface Props {
  users: RosterUser[];
  isLoading: boolean;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onOpenRoster: (user: RosterUser) => void;
}

const RosterTable: React.FC<Props> = ({
  users,
  isLoading,
  page,
  limit,
  total,
  totalPages,
  onPageChange,
  onOpenRoster,
}) => {
  const pageButtons = useMemo(() => Array.from({ length: totalPages }, (_, idx) => idx + 1), [totalPages]);
  const safeFrom = total === 0 ? 0 : (page - 1) * limit + 1;
  const safeTo = Math.min(page * limit, total);

  return (
    <div className="ui-surface ui-solid overflow-hidden flex flex-col">
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left min-w-[980px]">
          <thead>
            <tr className="bg-gray-50/60">
              <th className="ui-th">User</th>
              <th className="ui-th">Status</th>
              <th className="ui-th">Department</th>
              <th className="ui-th">Supervisor</th>
              <th className="ui-th text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {isLoading ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <tr key={`skeleton-${idx}`} className="animate-pulse">
                  {Array.from({ length: 5 }).map((__, col) => (
                    <td key={col} className="px-3 py-3">
                      <div className="h-4 rounded w-24 shimmer-bg" />
                    </td>
                  ))}
                </tr>
              ))
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-20 text-center">
                  <Search className="w-8 h-8 text-gray-300 mx-auto mb-3" />
                  <p className="text-sm font-semibold text-gray-700">No users found</p>
                  <p className="text-xs text-ink-faint mt-1">Try changing filters or search</p>
                </td>
              </tr>
            ) : (
              users.map((user, index) => (
                <motion.tr
                  key={user.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: index * 0.02 }}
                  className="hover:bg-gray-50/60 transition-colors"
                >
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-3">
                      <div className="ui-avatar h-10 w-10">
                        {(user.name || user.email).charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-ink">{user.name}</p>
                        <p className="text-xs text-ink-faint inline-flex items-center gap-1">
                          <Mail className="w-3 h-3" />
                          {user.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                        user.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-ink-faint'
                      }`}
                    >
                      <span className="ui-code">{user.status}</span>
                    </span>
                  </td>
                  <td className="px-3 py-3 text-sm font-semibold text-gray-700">{user.department || 'Unassigned'}</td>
                  <td className="px-3 py-3 text-sm font-semibold text-gray-700">{user.supervisor || 'N/A'}</td>
                  <td className="px-3 py-3 text-right">
                    <button
                      onClick={() => onOpenRoster(user)}
                      className="inline-flex items-center gap-2 px-3 py-2 rounded-control bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs font-semibold transition-all hover:shadow-sm"
                      aria-label={`Open roster for ${user.name}`}
                      title="Open roster"
                    >
                      <CalendarPlus className="w-4 h-4" />
                      Roster
                    </button>
                  </td>
                </motion.tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="md:hidden divide-y divide-line">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, idx) => (
            <div key={`mobile-skeleton-${idx}`} className="p-4 animate-pulse space-y-2">
              <div className="h-4 w-1/2 rounded shimmer-bg" />
              <div className="h-3 w-2/3 rounded shimmer-bg" />
              <div className="h-9 w-full rounded-control shimmer-bg" />
            </div>
          ))
        ) : users.length === 0 ? (
          <div className="py-14 text-center px-6">
            <Users className="w-8 h-8 mx-auto text-gray-300" />
            <p className="text-sm font-semibold text-gray-700 mt-2">No users found</p>
          </div>
        ) : (
          users.map((user) => (
            <div key={user.id} className="p-4 space-y-3 hover:bg-gray-50/60 transition-colors">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-semibold text-ink">{user.name}</p>
                  <p className="text-xs text-ink-faint">{user.email}</p>
                </div>
                <span
                  className={`px-2 py-1 rounded-full text-xs font-semibold ${
                    user.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-ink-faint'
                  }`}
                >
                  <span className="ui-code">{user.status}</span>
                </span>
              </div>
              <div className="text-xs font-medium text-gray-600">
                {user.department || 'Unassigned'} • {user.supervisor || 'N/A'}
              </div>
              <button
                onClick={() => onOpenRoster(user)}
                className="w-full py-2 rounded-control bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs font-semibold"
              >
                Open Roster
              </button>
            </div>
          ))
        )}
      </div>

      <div className="p-4 border-t border-line bg-gray-50/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="text-xs font-medium text-ink-faint">
          Showing {safeFrom}-{safeTo} of {total} users
        </span>
        <div className="flex items-center gap-1 overflow-x-auto">
          {pageButtons.map((p) => (
            <button
              key={p}
              onClick={() => onPageChange(p)}
              className={`w-8 h-8 rounded-control text-xs font-semibold ${
                p === page ? 'bg-emerald-700 text-white' : 'bg-white border border-line text-ink-faint hover:text-ink'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default React.memo(RosterTable);
