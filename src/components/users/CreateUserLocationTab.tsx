import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { MapPin, Battery, Clock, Navigation } from 'lucide-react';
import { getLiveLocations, getLocationRoute } from '../../services/locationTracking.api';
import { format } from 'date-fns';

const formatDuration = (seconds = 0) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
};

const CreateUserLocationTab: React.FC<{ userId: string }> = ({ userId }) => {
  const { data: users = [], isLoading: liveLoading } = useQuery({
    queryKey: ['location-tracking', 'live'],
    queryFn: () => getLiveLocations({ userId }),
    refetchInterval: 30000,
  });

  const { data: routeData, isLoading: routeLoading } = useQuery({
    queryKey: ['location-tracking', 'route', userId, format(new Date(), 'yyyy-MM-dd')],
    queryFn: () => getLocationRoute({ userId, date: format(new Date(), 'yyyy-MM-dd') }),
    enabled: !!userId,
  });

  const liveUser = users.find((u) => u.user.id === userId);
  const stats = routeData?.stats;

  if (liveLoading || routeLoading) {
    return <div className="flex justify-center p-8 text-ink-faint">Loading location data...</div>;
  }

  const statusColor = liveUser?.status === 'Moving' ? 'text-emerald-700 bg-emerald-50' : liveUser?.status === 'Offline' ? 'text-ink-faint bg-gray-50' : 'text-amber-700 bg-amber-50';

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="ui-surface flex items-center justify-between p-6">
        <div>
          <h3 className="text-sm font-semibold text-ink">Current Status</h3>
          <p className="mt-1 text-xs text-ink-faint">
            {liveUser?.lastUpdatedAt ? `Updated ${format(new Date(liveUser.lastUpdatedAt), 'hh:mm a')}` : 'No recent updates'}
          </p>
        </div>
        <div className={`rounded-full px-4 py-1.5 text-sm font-semibold ${statusColor}`}>
          {liveUser?.status || 'Unknown'}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="ui-surface p-5 flex items-center gap-4">
          <div className="rounded-control bg-blue-50 p-3 text-blue-600">
            <MapPin size={24} />
          </div>
          <div>
            <p className="text-xs text-ink-faint">Current Address</p>
            <p className="mt-1 font-semibold text-ink line-clamp-2 text-sm">
              {liveUser?.address || (liveUser?.latitude && liveUser?.longitude ? `${liveUser.latitude.toFixed(4)}, ${liveUser.longitude.toFixed(4)}` : 'Location not available')}
            </p>
          </div>
        </div>

        <div className="ui-surface p-5 flex items-center gap-4">
          <div className="rounded-control bg-emerald-50 p-3 text-emerald-700">
            <Navigation size={24} />
          </div>
          <div>
            <p className="text-xs text-ink-faint">Today's Distance</p>
            <p className="mt-1 text-xl font-semibold text-ink">{stats?.totalDistanceKm ?? 0} km</p>
          </div>
        </div>

        <div className="ui-surface p-5 flex items-center gap-4">
          <div className="rounded-control bg-amber-50 p-3 text-amber-700">
            <Battery size={24} />
          </div>
          <div>
            <p className="text-xs text-ink-faint">Battery Level</p>
            <p className="mt-1 text-xl font-semibold text-ink">{liveUser?.batteryPercentage ?? '--'}%</p>
          </div>
        </div>

        <div className="ui-surface p-5 flex items-center gap-4">
          <div className="rounded-control bg-purple-50 p-3 text-purple-600">
            <Clock size={24} />
          </div>
          <div>
            <p className="text-xs text-ink-faint">Moving Time</p>
            <p className="mt-1 text-xl font-semibold text-ink">{formatDuration(stats?.movingSeconds)}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateUserLocationTab;
