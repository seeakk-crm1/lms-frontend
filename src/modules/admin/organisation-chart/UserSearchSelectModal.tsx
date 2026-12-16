import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Search, Users, Loader2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { getUsers } from '../../../services/users.api';

interface UserSearchSelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (userId: string) => void;
  title: string;
  excludeIds: Set<string>;
  includeInactive: boolean;
}

const UserSearchSelectModal: React.FC<UserSearchSelectModalProps> = ({
  isOpen,
  onClose,
  onSelect,
  title,
  excludeIds,
  includeInactive,
}) => {
  const [search, setSearch] = useState('');

  // Fetch all eligible users
  const { data, isLoading } = useQuery({
    queryKey: ['org-chart-picker-users', includeInactive],
    queryFn: () => getUsers({ limit: 1000, isActive: includeInactive ? undefined : true }),
    enabled: isOpen,
    staleTime: 30_000,
  });

  const users = data?.users || [];

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users.filter((u: any) => {
      // Exclude invalid choices (self, current parent, descendants)
      if (excludeIds.has(u.id)) return false;

      if (query) {
        const name = (u.name || '').toLowerCase();
        const email = (u.email || '').toLowerCase();
        const roleName = (typeof u.role === 'object' ? u.role?.name : u.role || '').toLowerCase();
        const deptName = (typeof u.department === 'object' ? u.department?.name : u.department || '').toLowerCase();
        
        return name.includes(query) || email.includes(query) || roleName.includes(query) || deptName.includes(query);
      }
      return true;
    });
  }, [users, search, excludeIds]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-emerald-950/45 lg:backdrop-blur-[3px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="border border-white/80 bg-white/97 shadow-float rounded-surface relative w-full max-w-md overflow-hidden flex flex-col max-h-[85vh]"
          >
            {/* Header */}
            <div className="p-6 border-b border-line flex items-center justify-between bg-white sticky top-0 z-10">
              <div className="flex items-center gap-3">
                <div className="ui-icon-tile-soft w-12 h-12">
                  <Users className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-ink leading-tight">{title}</h2>
                  <p className="text-xs text-ink-faint">
                    Select User
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="ui-icon-btn"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search Input */}
            <div className="px-6 py-4 border-b border-line bg-gray-50/50">
              <div className="relative">
                <Search className="w-4 h-4 text-ink-faint absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search user by name, email, role..."
                  className="ui-input pl-10"
                />
              </div>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2 min-h-[300px]">
              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-20 text-ink-faint gap-2">
                  <Loader2 className="w-8 h-8 animate-spin text-emerald-700" />
                  <p className="text-sm font-semibold">Loading users...</p>
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="text-center py-20 text-ink-faint">
                  <p className="text-sm font-semibold">No matching users found</p>
                  <p className="text-xs text-ink-faint mt-1">Try searching for a different name or email.</p>
                </div>
              ) : (
                filteredUsers.map((u: any) => {
                  const roleName = typeof u.role === 'object' ? u.role?.name : u.role;
                  const deptName = typeof u.department === 'object' ? u.department?.name : u.department;
                  
                  return (
                    <div
                      key={u.id}
                      onClick={() => {
                        onSelect(u.id);
                        onClose();
                      }}
                      className="flex items-center gap-3 p-3 rounded-surface hover:bg-emerald-50/50 border border-transparent hover:border-emerald-100 transition-all cursor-pointer group"
                    >
                      <div className="h-10 w-10 shrink-0 ui-avatar">
                        {(u.name || u.email).charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-ink truncate group-hover:text-emerald-900 transition-colors">
                          {u.name || u.email.split('@')[0]}
                        </p>
                        <p className="text-xs text-ink-faint truncate">{u.email}</p>
                        <div className="flex items-center gap-1.5 mt-1">
                          {roleName && (
                            <span className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 text-xs font-medium">
                              {roleName}
                            </span>
                          )}
                          {deptName && (
                            <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-600 text-xs font-semibold">
                              {deptName}
                            </span>
                          )}
                          {!u.isActive && (
                            <span className="px-1.5 py-0.5 rounded bg-red-50 text-red-700 text-xs font-semibold">
                              Inactive
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default UserSearchSelectModal;
