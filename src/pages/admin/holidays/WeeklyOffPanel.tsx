import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useUpdateWeeklyOffSettingsMutation, useWeeklyOffSettingsQuery } from '../../../hooks/useHolidays';

const WEEKDAY_OPTIONS = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
] as const;

const WEEKLY_OFF_COLOR_PRESETS = ['#cbd5e1', '#94a3b8', '#a5b4fc', '#c4b5fd', '#fbcfe8', '#fde68a', '#bbf7d0', '#bae6fd'];

const normalizeWeeklyOffColor = (value: string) => {
  const trimmed = value.trim();
  const normalized = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  return /^#[0-9a-fA-F]{6}$/.test(normalized) ? normalized.toLowerCase() : '#cbd5e1';
};

const WeeklyOffPanel: React.FC = () => {
  const settingsQuery = useWeeklyOffSettingsQuery();
  const updateMutation = useUpdateWeeklyOffSettingsMutation();

  const [selectedDays, setSelectedDays] = useState<number[]>([0]);
  const [color, setColor] = useState('#cbd5e1');

  useEffect(() => {
    if (!settingsQuery.data) return;
    setSelectedDays(settingsQuery.data.weeklyOffDays?.length ? settingsQuery.data.weeklyOffDays : [0]);
    setColor(normalizeWeeklyOffColor(settingsQuery.data.weeklyOffColor || '#cbd5e1'));
  }, [settingsQuery.data]);

  const selectedDayLabels = useMemo(
    () =>
      WEEKDAY_OPTIONS.filter((day) => selectedDays.includes(day.value))
        .map((day) => day.label)
        .join(', '),
    [selectedDays],
  );

  const toggleDay = (dayValue: number) => {
    setSelectedDays((current) => {
      if (current.includes(dayValue)) {
        const next = current.filter((value) => value !== dayValue);
        return next.length ? next : current;
      }
      return [...current, dayValue].sort((a, b) => a - b);
    });
  };

  const handleSave = async () => {
    if (!selectedDays.length) {
      toast.error('Select at least one weekly-off day.');
      return;
    }

    try {
      await updateMutation.mutateAsync({
        weeklyOffDays: selectedDays,
        weeklyOffColor: normalizeWeeklyOffColor(color),
      });
      toast.success('Weekly-off settings saved.');
    } catch (error: any) {
      const status = error?.response?.status;
      const message = error?.response?.data?.message || 'Failed to save weekly-off settings.';
      if (status === 404) {
        toast.error('Weekly-off API is unavailable. Redeploy the backend with the latest release.');
        return;
      }
      toast.error(message);
    }
  };

  if (settingsQuery.isLoading) {
    return (
      <div className="ui-surface flex min-h-[320px] items-center justify-center p-10">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-800" />
      </div>
    );
  }

  if (settingsQuery.isError) {
    const message =
      (settingsQuery.error as any)?.response?.data?.message ||
      (settingsQuery.error as Error)?.message ||
      'Unable to load weekly-off settings.';
    return (
      <div className="rounded-surface border border-red-100 bg-red-50 p-6 text-sm font-medium text-red-700">
        <p className="font-medium">Weekly-off settings could not be loaded.</p>
        <p className="mt-2">{message}</p>
        <p className="mt-2 text-xs text-red-700">
          If this persists, redeploy the backend and ensure database migrations have run.
        </p>
        <button
          type="button"
          onClick={() => settingsQuery.refetch()}
          className="ui-btn ui-btn-secondary text-red-700 hover:bg-red-50 hover:text-red-800 mt-4"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="ui-surface p-6 md:p-8">
      <div className="max-w-3xl space-y-8">
        <div>
          <h2 className="ui-section-title">Weekly-Off Days</h2>
          <p className="mt-2 text-sm font-medium text-ink-faint">
            Select non-working days for the entire workspace. These apply to attendance, targets, calendars, and
            follow-up scheduling.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {WEEKDAY_OPTIONS.map((day) => {
            const checked = selectedDays.includes(day.value);
            return (
              <label
                key={day.value}
                className={`flex cursor-pointer items-center gap-3 rounded-surface border px-4 py-3 transition-colors ${
                  checked ? 'border-accent/40 bg-accent-faint' : 'border-line bg-white hover:bg-accent-faint'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleDay(day.value)}
                  className="accent-emerald-700 h-4 w-4"
                />
                <span className="text-sm font-semibold text-ink">{day.label}</span>
              </label>
            );
          })}
        </div>

        <div>
          <label className="ui-label">Choose Weekly-Off Colour</label>
          <p className="mt-2 text-sm font-medium text-ink-faint">
            Used to highlight weekly-off days across calendars. Holiday colours remain managed per holiday.
          </p>

          <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
            <input
              type="color"
              value={normalizeWeeklyOffColor(color)}
              onChange={(event) => setColor(event.target.value)}
              className="h-12 w-16 cursor-pointer rounded-control border border-line bg-white"
              aria-label="Weekly-off color picker"
            />
            <input
              type="text"
              value={color}
              onChange={(event) => setColor(event.target.value)}
              className="ui-input sm:max-w-[180px]"
              aria-label="Weekly-off color hex code"
            />
            <span
              className="inline-flex h-10 w-10 rounded-full border border-line"
              style={{ backgroundColor: normalizeWeeklyOffColor(color) }}
              aria-hidden="true"
            />
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {WEEKLY_OFF_COLOR_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setColor(preset)}
                className={`h-8 w-8 rounded-full border-2 transition-colors ${
                  normalizeWeeklyOffColor(color) === preset ? 'border-gray-900' : 'border-white'
                }`}
                style={{ backgroundColor: preset }}
                aria-label={`Select ${preset} as weekly-off color`}
              />
            ))}
          </div>
        </div>

        <div className="rounded-surface border border-line bg-canvas px-4 py-3 text-sm font-medium text-ink-soft">
          Active weekly-offs: <span className="font-semibold text-ink">{selectedDayLabels || 'None'}</span>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={updateMutation.isPending}
          className="ui-btn ui-btn-primary"
        >
          {updateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Weekly-Off Settings
        </button>
      </div>
    </div>
  );
};

export default WeeklyOffPanel;
