import React, { useEffect, useMemo, useRef, useState } from 'react';
import { format, subDays } from 'date-fns';
import { useQuery } from '@tanstack/react-query';
import {
  Activity, Battery, Clock, Gauge, MapPin, Navigation, Pause, Play, RefreshCw, Route, Search, Users, Filter, X
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import LocationMap from './components/LocationMap';
import { getLiveLocations, getLocationRoute, type LiveLocationUser, type RouteResponse } from '../../services/locationTracking.api';
import { motion, AnimatePresence } from 'framer-motion';
import { getImageUrl } from '../../utils/getImageUrl';

const formatDuration = (seconds = 0) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
};

const updatedAgo = (value?: string | null) => {
  if (!value) return 'No update yet';
  const seconds = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return `Updated ${seconds}s ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `Updated ${minutes}m ago`;
  return `Last seen ${format(new Date(value), 'hh:mm a')}`;
};

const LocationTrackerPage: React.FC = () => {
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [replayIndex, setReplayIndex] = useState(0);
  const [replayPlaying, setReplayPlaying] = useState(false);
  const [replaySpeed, setReplaySpeed] = useState(1);
  const replayTimerRef = useRef<number | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOffice, setSelectedOffice] = useState('All');
  const [showFilters, setShowFilters] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);

  const { data: users = [], isLoading: loading, refetch: loadLive } = useQuery({
    queryKey: ['location-tracking', 'live'],
    queryFn: () => getLiveLocations(),
    refetchInterval: 30000,
  });

  const { data: routeData, isLoading: routeLoading } = useQuery({
    queryKey: ['location-tracking', 'route', selectedUserId, selectedDate],
    queryFn: () => getLocationRoute({ userId: selectedUserId, date: selectedDate }),
    enabled: !!selectedUserId,
  });

  const offices = useMemo(() => {
    const set = new Set<string>();
    users.forEach((u) => { if (u.user.office) set.add(u.user.office); });
    return ['All', ...Array.from(set)].sort();
  }, [users]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const q = searchQuery.toLowerCase();
      const matchName = (u.user.name || '').toLowerCase().includes(q) || 
                        (u.user.role || '').toLowerCase().includes(q);
      const matchOffice = selectedOffice === 'All' || u.user.office === selectedOffice;
      return matchName && matchOffice;
    });
  }, [users, searchQuery, selectedOffice]);

  useEffect(() => {
    if (!selectedUserId && filteredUsers.length > 0) {
      setSelectedUserId(filteredUsers[0].user.id);
    }
  }, [filteredUsers, selectedUserId]);

  const selectedUser = useMemo(
    () => users.find((u) => u.user.id === selectedUserId),
    [users, selectedUserId]
  );
  
  const stats = routeData?.stats;

  // Playback Logic
  useEffect(() => {
    if (replayPlaying && routeData?.points?.length) {
      replayTimerRef.current = window.setInterval(() => {
        setReplayIndex(prev => {
          if (prev >= routeData.points.length - 1) {
            setReplayPlaying(false);
            return prev;
          }
          return prev + 1;
        });
      }, 1000 / replaySpeed);
    }
    return () => {
      if (replayTimerRef.current) clearInterval(replayTimerRef.current);
    };
  }, [replayPlaying, replaySpeed, routeData?.points?.length]);

  return (
    <DashboardLayout>
      <div className="relative h-[calc(100vh-64px)] w-full overflow-hidden bg-gray-50">
        
        {/* Fullscreen Map Background */}
        <div className="absolute inset-0 z-0">
          <LocationMap 
            latitude={selectedUser?.latitude}
            longitude={selectedUser?.longitude}
            routePoints={routeData?.points}
            stops={routeData?.stops}
            replayIndex={replayIndex}
            isReplaying={replayPlaying}
            allUsers={users}
            selectedUserId={selectedUserId}
          />
        </div>

        {/* Floating Controls Overlay */}
        <div className="pointer-events-none absolute inset-0 z-10 flex h-full w-full flex-col justify-between p-4">
          
          {/* Top Bar: Controls */}
          <div className="pointer-events-auto flex items-start justify-between gap-4">
            
            {/* Left Panel: Users & Filters */}
            <motion.div 
              initial={{ x: -300, opacity: 0 }} 
              animate={{ x: 0, opacity: 1 }}
              className={`flex w-80 flex-col gap-4 ${panelOpen ? '' : 'hidden'}`}
            >
              <div className="ui-float p-4">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-gray-800">Field Workforce</h2>
                  <button onClick={() => setShowFilters(!showFilters)} className="ui-icon-btn">
                    <Filter size={16} />
                  </button>
                </div>

                <AnimatePresence>
                  {showFilters && (
                    <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="mb-4 overflow-hidden">
                      <div className="flex flex-col gap-3 rounded-surface bg-gray-50 p-3">
                        <input
                          type="date"
                          value={selectedDate}
                          onChange={(e) => setSelectedDate(e.target.value)}
                          className="ui-input"
                        />
                        <select
                          value={selectedOffice}
                          onChange={(e) => setSelectedOffice(e.target.value)}
                          className="ui-input"
                        >
                          {offices.map((o) => <option key={o} value={o}>{o}</option>)}
                        </select>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="relative mb-4">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-ink-faint" />
                  <input
                    type="text"
                    placeholder="Search users..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="ui-input pl-9"
                  />
                </div>

                <div className="flex max-h-[calc(100vh-320px)] flex-col gap-2 overflow-y-auto pr-1">
                  {filteredUsers.map((u) => {
                    const isSelected = selectedUserId === u.user.id;
                    const statusColor = u.status === 'Moving' ? 'bg-emerald-500' : u.status === 'Offline' ? 'bg-gray-400' : 'bg-amber-500';
                    const avatarSrc = getImageUrl((u.user as any).profileImageUrl || u.user.avatarUrl);
                    return (
                      <div
                        key={u.user.id}
                        onClick={() => setSelectedUserId(u.user.id)}
                        className={`group relative flex cursor-pointer items-center gap-3 rounded-surface border p-3 transition ${
                          isSelected ? 'border-emerald-500 bg-emerald-50/80 shadow-card' : 'border-transparent bg-white hover:border-line hover:shadow-sm'
                        }`}
                      >
                        <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border border-line bg-gray-100">
                          {avatarSrc ? (
                            <img src={avatarSrc} alt={u.user.name} className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center font-medium text-ink-faint">{(u.user.name || 'U').charAt(0)}</div>
                          )}
                          <div className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white ${statusColor}`}></div>
                        </div>
                        <div className="flex-1 overflow-hidden">
                          <p className="truncate text-xs font-semibold text-ink">{u.user.name}</p>
                          <p className="truncate text-xs text-ink-faint">{updatedAgo(u.lastUpdatedAt)}</p>
                        </div>
                        {u.batteryPercentage && (
                          <div className="flex flex-col items-end text-xs font-medium text-ink-faint">
                            <Battery size={12} className={u.batteryPercentage < 20 ? 'text-red-700' : 'text-emerald-700'} />
                            {u.batteryPercentage}%
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>

            {/* Top Right: Stats Cards */}
            <div className="pointer-events-auto flex gap-3">
              <button onClick={() => setPanelOpen(!panelOpen)} className="ui-float flex h-11 w-11 items-center justify-center text-ink-soft transition-colors hover:text-ink">
                <Users size={20} />
              </button>
              
              <div className="hidden md:flex gap-3">
                {[
                  ['Active Today', users.filter(u => u.status !== 'Offline').length, Activity, 'text-emerald-700'],
                  ['Offline', users.filter(u => u.status === 'Offline').length, Navigation, 'text-ink-faint'],
                  ['Total Distance', `${stats?.totalDistanceKm ?? 0} km`, Route, 'text-blue-600'],
                ].map(([label, value, Icon, colorClass]: any) => (
                  <div key={label} className="ui-float flex items-center gap-3 px-4 py-2">
                    <div className={`rounded-control bg-gray-50 p-2 ${colorClass}`}><Icon size={16} /></div>
                    <div>
                      <p className="text-xs text-ink-faint">{label}</p>
                      <p className="text-sm font-semibold text-ink">{value}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>

          {/* Bottom Bar: Timeline & Playback */}
          {selectedUserId && (
            <motion.div 
              initial={{ y: 100, opacity: 0 }} 
              animate={{ y: 0, opacity: 1 }}
              className="border border-white/80 bg-white/97 shadow-float rounded-surface pointer-events-auto mx-auto w-full max-w-4xl p-4"
            >
              <div className="flex items-center justify-between gap-6">
                
                {/* Playback Controls */}
                <div className="flex shrink-0 items-center gap-4 border-r border-line pr-6">
                  <button 
                    onClick={() => {
                      if (replayIndex >= (routeData?.points?.length || 0) - 1) setReplayIndex(0);
                      setReplayPlaying(!replayPlaying);
                    }}
                    className={`flex h-12 w-12 items-center justify-center rounded-surface shadow-card transition ${replayPlaying ? 'bg-amber-100 text-amber-700' : 'bg-emerald-700 text-white hover:bg-emerald-800'}`}
                  >
                    {replayPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" className="ml-1" />}
                  </button>
                  <div className="flex flex-col gap-1">
                    <p className="text-xs text-ink-faint">Speed</p>
                    <div className="flex gap-1">
                      {[1, 5, 10].map(s => (
                        <button 
                          key={s} 
                          onClick={() => setReplaySpeed(s)}
                          className={`rounded-control px-2 py-1 text-xs font-semibold transition ${replaySpeed === s ? 'bg-gray-800 text-white' : 'bg-gray-100 text-ink-faint hover:bg-gray-200'}`}
                        >
                          {s}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Scrubber / Timeline overview */}
                <div className="flex-1">
                  <div className="mb-2 flex items-center justify-between text-xs font-medium text-ink-faint">
                    <span>{stats?.firstCheckIn ? format(new Date(stats.firstCheckIn), 'hh:mm a') : 'Start'}</span>
                    <span className="text-emerald-700">
                      {routeData?.points?.[replayIndex] ? format(new Date(routeData.points[replayIndex].recordedAt), 'hh:mm a') : '00:00'}
                    </span>
                    <span>{stats?.lastCheckOut ? format(new Date(stats.lastCheckOut), 'hh:mm a') : 'End'}</span>
                  </div>
                  <input 
                    type="range" 
                    min={0} 
                    max={Math.max(0, (routeData?.points?.length || 1) - 1)} 
                    value={replayIndex}
                    onChange={(e) => {
                      setReplayPlaying(false);
                      setReplayIndex(parseInt(e.target.value));
                    }}
                    className="h-2 w-full appearance-none rounded-full bg-gray-200 accent-emerald-500"
                  />
                </div>

              </div>
            </motion.div>
          )}

        </div>
      </div>
    </DashboardLayout>
  );
};

export default LocationTrackerPage;
