import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Mail, Phone, Shield, Building2, User, Clock, Users, Briefcase } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import api from '../../../services/api';
import { useOrganisationChartStore } from './organisationChart.store';
import { formatPhoneWithFlag } from '../../../utils/phoneUtils';

interface UserDetails {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  createdAt: string;
  role: string | null;
  department: string | null;
  supervisor: { name: string; id: string } | null;
  subordinates: { id: string; name: string; email: string; role: { name: string }; isActive: boolean }[];
  permissionsCount: number;
  openLeadsCount: number;
  todayAttendance: string;
}

const fetchUserDetails = async (userId: string): Promise<UserDetails> => {
  console.log('[Organisation Chart] User Card Clicked');
  console.log('[Organisation Chart] Selected User ID:', userId);
  console.log('[Organisation Chart] Calling Details API:', `/admin/organisation-chart/${userId}/details`);
  
  const response = await api.get(`/admin/organisation-chart/${userId}/details`);
  
  console.log('[Organisation Chart] API Response Received');
  return response.data.data;
};

const UserSidePanel: React.FC = () => {
  const { selectedNode, setSelectedNode } = useOrganisationChartStore();

  const { data: user, isLoading, isError } = useQuery({
    queryKey: ['organisation-user-details', selectedNode],
    queryFn: () => fetchUserDetails(selectedNode!),
    enabled: !!selectedNode && !selectedNode.startsWith('dept-') && !selectedNode.startsWith('root-'),
  });

  const isOpen = !!selectedNode;
  const isDepartmentOrWorkspace = selectedNode?.startsWith('dept-') || selectedNode?.startsWith('root-');

  if (isOpen) {
    console.log('[Organisation Chart] Rendering Details Drawer:', selectedNode);
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedNode(null)}
            className="fixed inset-0 z-40 transition-opacity bg-emerald-950/45 lg:backdrop-blur-[3px]"
          />
          <motion.div
            initial={{ x: '100%', boxShadow: '0 0 0 rgba(0,0,0,0)' }}
            animate={{ x: 0, boxShadow: '-10px 0 30px rgba(0,0,0,0.1)' }}
            exit={{ x: '100%', boxShadow: '0 0 0 rgba(0,0,0,0)' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed top-0 right-0 h-full w-full max-w-md bg-white z-50 flex flex-col shadow-card border-l border-line"
          >
            <div className="flex items-center justify-between px-6 py-5 border-b border-line bg-gray-50/50">
              <h2 className="text-lg font-semibold text-ink tracking-tight">Details</h2>
              <button
                onClick={() => setSelectedNode(null)}
                className="ui-icon-btn"
                aria-label="Close panel"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
              {isDepartmentOrWorkspace ? (
                <div className="text-center py-20 text-ink-faint">
                  <Building2 className="w-12 h-12 mx-auto text-gray-300 mb-3" />
                  <p className="text-lg font-semibold">Group Selected</p>
                  <p className="text-sm mt-1">Select an individual user to view their complete details.</p>
                </div>
              ) : isLoading ? (
                <div className="space-y-6 animate-pulse">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 bg-gray-200 rounded-surface" />
                    <div className="space-y-2 flex-1">
                      <div className="h-5 bg-gray-200 rounded w-1/2" />
                      <div className="h-3 bg-gray-200 rounded w-1/3" />
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div className="h-20 bg-gray-100 rounded-control" />
                    <div className="h-20 bg-gray-100 rounded-control" />
                  </div>
                </div>
              ) : isError ? (
                <div className="text-center py-20 text-red-700">
                  <p className="text-lg font-semibold">Failed to load user</p>
                  <p className="text-sm mt-1 text-red-700">Please try again later.</p>
                </div>
              ) : user ? (
                <div className="space-y-8">
                  {/* Header Profile */}
                  <div className="flex items-start gap-4">
                    <div className="h-16 w-16 shrink-0 ui-avatar text-2xl">
                      {user.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-xl font-semibold text-ink">{user.name}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${user.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-600'}`}>
                          {user.isActive ? 'Active User' : 'Inactive'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Contact Info */}
                  <div className="ui-tile p-4 space-y-3">
                    <div className="flex items-center gap-3 text-sm font-medium text-gray-600">
                      <Mail className="w-4 h-4 text-ink-faint" />
                      <a href={`mailto:${user.email}`} className="hover:text-emerald-700 truncate">{user.email}</a>
                    </div>
                    {user.phone && (
                      <div className="flex items-center gap-3 text-sm font-medium text-gray-600">
                        <Phone className="w-4 h-4 text-ink-faint" />
                        <a href={`tel:${user.phone}`} className="hover:text-emerald-700">{formatPhoneWithFlag(user.phone)}</a>
                      </div>
                    )}
                  </div>

                  {/* Roles and Department */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="ui-surface p-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-ink-faint mb-1">
                        <Shield className="w-3.5 h-3.5" />
                        Role
                      </div>
                      <p className="text-sm font-semibold text-ink truncate">{user.role || 'Unassigned'}</p>
                    </div>
                    <div className="ui-surface p-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-ink-faint mb-1">
                        <Building2 className="w-3.5 h-3.5" />
                        Department
                      </div>
                      <p className="text-sm font-semibold text-ink truncate">{user.department || 'Unassigned'}</p>
                    </div>
                    <div className="ui-surface p-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-ink-faint mb-1">
                        <User className="w-3.5 h-3.5" />
                        Supervisor
                      </div>
                      <p className="text-sm font-semibold text-ink truncate">{user.supervisor?.name || 'Top Level'}</p>
                    </div>
                    <div className="ui-surface p-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-ink-faint mb-1">
                        <Clock className="w-3.5 h-3.5" />
                        Today's Status
                      </div>
                      <p className="text-sm font-semibold text-ink truncate">{user.todayAttendance.replace(/_/g, ' ')}</p>
                    </div>
                  </div>

                  {/* Metrics */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="ui-tile">
                      <p className="text-2xl font-bold text-ink tabular-nums">{user.permissionsCount}</p>
                      <p className="text-xs text-ink-soft mt-0.5">Permissions</p>
                    </div>
                    <div className="ui-tile">
                      <p className="text-2xl font-bold text-ink tabular-nums">{user.openLeadsCount}</p>
                      <p className="text-xs text-ink-soft mt-0.5">Open Leads</p>
                    </div>
                  </div>

                  {/* Subordinates List */}
                  {user.subordinates && user.subordinates.length > 0 && (
                    <div className="space-y-3 pt-4 border-t border-line">
                      <h4 className="text-sm font-semibold text-ink flex items-center gap-2">
                        <Users className="w-4 h-4 text-emerald-700" />
                        Direct Reports ({user.subordinates.length})
                      </h4>
                      <div className="space-y-2">
                        {user.subordinates.map((sub) => (
                          <div
                            key={sub.id}
                            onClick={() => setSelectedNode(sub.id)}
                            className="flex items-center gap-3 p-3 rounded-control hover:bg-gray-50 border border-transparent hover:border-line transition-colors cursor-pointer group"
                          >
                            <div className="h-8 w-8 rounded-control bg-gray-100 text-gray-600 font-semibold flex items-center justify-center text-xs group-hover:bg-emerald-100 group-hover:text-emerald-700 transition-colors">
                              {sub.name.charAt(0).toUpperCase()}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-ink truncate">{sub.name}</p>
                              <p className="text-xs text-ink-faint truncate">{sub.role?.name || 'No Role'}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-8 pb-4 text-center">
                    <p className="text-xs text-ink-faint">
                      Member since {new Date(user.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default UserSidePanel;
