import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Target } from 'lucide-react';
import api from '../../services/api';

const fetchTargetCycleOptions = async () => {
  try {
    const response = await api.get('/admin/target-cycles', { params: { limit: 100, status: 'ACTIVE' } });
    return response.data?.data || [];
  } catch {
    const fallback = await api.get('/master/target-cycles', { params: { limit: 100, status: 'ACTIVE' } });
    return fallback.data?.data || [];
  }
};

interface Props {
  value: string;
  onChange: (value: string) => void;
}

const UserTargetCycleField: React.FC<Props> = ({ value, onChange }) => {
  const { data: cycles = [], isLoading } = useQuery({
    queryKey: ['target-cycle-options'],
    queryFn: fetchTargetCycleOptions,
    staleTime: 60_000,
  });

  return (
    <div className="rounded-surface border border-line bg-gray-50/50 p-5 space-y-3">
      <div className="flex items-center gap-2">
        <Target className="h-4 w-4 text-emerald-700" />
        <h4 className="text-sm font-semibold text-ink">Assigned Target Cycle</h4>
      </div>
      <p className="text-xs text-ink-faint">
        Select a reusable target cycle from Master Configuration. Performance tracking and account locking run automatically.
      </p>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={isLoading}
        className="ui-input"
      >
        <option value="">No target cycle (optional)</option>
        {cycles.map((cycle: { id: string; name: string; targetMetric?: string; targetType?: string }) => (
          <option key={cycle.id} value={cycle.id}>
            {cycle.name}
            {cycle.targetMetric ? ` · ${cycle.targetMetric}` : ''}
            {cycle.targetType ? ` · ${cycle.targetType}` : ''}
          </option>
        ))}
      </select>
    </div>
  );
};

export default UserTargetCycleField;
