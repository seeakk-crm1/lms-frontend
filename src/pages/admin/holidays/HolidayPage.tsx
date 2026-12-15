import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  Building,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Filter,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, isToday, parseISO, startOfMonth, startOfWeek } from 'date-fns';
import { toast } from 'react-hot-toast';
import DashboardLayout from '../../../components/dashboard/DashboardLayout';
import SearchableSelect from '../../../components/SearchableSelect';
import {
  useCreateHolidayMutation,
  useDeleteHolidayMutation,
  useHolidayCalendarQuery,
  useHolidaysQuery,
  useUpdateHolidayMutation,
} from '../../../hooks/useHolidays';
import { useOfficesQuery } from '../../../hooks/useUsersQuery';
import useAuthStore from '../../../store/useAuthStore';
import type { HolidayPayload, HolidayRecord, HolidayStatus } from '../../../services/holidays.api';
import WeeklyOffPanel from './WeeklyOffPanel';
import DialogFrame from '../../../components/common/DialogFrame';
import { sentenceCase } from '../../../utils/sentenceCase';

const holidaySourceLabels: Record<string, string> = { MANUAL: 'Manual', GOOGLE: 'Google' };

type HolidayListSection = 'holidays' | 'weekly-off';

interface OfficeOption {
  id: string;
  name: string;
  code?: string;
  isActive?: boolean;
}

const roleKey = (role: unknown) =>
  String(typeof role === 'object' && role !== null ? (role as { name?: string }).name || '' : role || '')
    .toLowerCase()
    .trim()
    .replace(/[\s_-]+/g, '');

const statusOptions: Array<{ value: '' | HolidayStatus; label: string }> = [
  { value: '', label: 'All Statuses' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
];

const HOLIDAY_COLOR_PRESETS = ['#fda4af', '#fb7185', '#f97316', '#f59e0b', '#34d399', '#10b981', '#38bdf8', '#6366f1', '#a78bfa', '#f472b6'];

const normalizeHolidayColor = (value?: string | null) => {
  if (typeof value !== 'string') {
    return '#fda4af';
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return '#fda4af';
  }

  const normalized = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  return /^#[0-9a-fA-F]{6}$/.test(normalized) ? normalized.toLowerCase() : '#fda4af';
};

const hexToRgba = (hex: string | undefined | null, alpha: number) => {
  const normalized = normalizeHolidayColor(hex).replace('#', '');
  if (normalized.length !== 6) {
    return `rgba(253, 164, 175, ${alpha})`;
  }

  const bigint = Number.parseInt(normalized, 16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const OfficeBadges: React.FC<{ offices?: Array<{ id: string; name: string }> }> = ({ offices }) => {
  const [showAll, setShowAll] = useState(false);

  if (!offices || offices.length === 0) {
    return (
      <span className="ui-chip">
        <Building className="w-3.5 h-3.5 text-ink-faint" />
        All Offices
      </span>
    );
  }

  const displayed = offices.slice(0, 2);
  const remaining = offices.slice(2);

  return (
    <div className="relative inline-flex items-center flex-wrap gap-1.5">
      {displayed.map((o) => (
        <span
          key={o.id}
          className="ui-chip border-transparent bg-accent-soft text-emerald-800"
        >
          <Building className="w-3.5 h-3.5 text-emerald-800" />
          {o.name}
        </span>
      ))}
      {remaining.length > 0 && (
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowAll(!showAll)}
            onMouseEnter={() => setShowAll(true)}
            onMouseLeave={() => setShowAll(false)}
            className="ui-btn ui-btn-secondary"
          >
            +{remaining.length} More
          </button>
          {showAll && (
            <div className="absolute left-0 top-full mt-1 z-30 min-w-[200px] p-2 bg-white rounded-surface border border-line space-y-1">
              <p className="text-xs font-medium text-ink-faint px-2 py-1">Assigned Offices</p>
              {offices.map((o) => (
                <div key={o.id} className="flex items-center gap-2 px-2.5 py-1.5 text-xs font-semibold text-ink rounded-control hover:bg-accent-faint">
                  <Building className="w-3.5 h-3.5 text-emerald-800" />
                  {o.name}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const OfficeMultiSelect: React.FC<{
  offices: OfficeOption[];
  selectedOfficeIds: string[];
  onChange: (ids: string[]) => void;
  error?: string;
}> = ({ offices, selectedOfficeIds, onChange, error }) => {
  const [search, setSearch] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const activeOffices = useMemo(
    () => offices.filter((o) => o.isActive !== false),
    [offices]
  );

  const filteredOffices = useMemo(() => {
    if (!search.trim()) return activeOffices;
    const term = search.toLowerCase().trim();
    return activeOffices.filter(
      (o) =>
        o.name.toLowerCase().includes(term) ||
        (o.code && o.code.toLowerCase().includes(term))
    );
  }, [activeOffices, search]);

  const selectedOffices = useMemo(
    () => activeOffices.filter((o) => selectedOfficeIds.includes(o.id)),
    [activeOffices, selectedOfficeIds]
  );

  const isAllSelected = activeOffices.length > 0 && selectedOfficeIds.length === activeOffices.length;

  const toggleOffice = (id: string) => {
    if (selectedOfficeIds.includes(id)) {
      onChange(selectedOfficeIds.filter((item) => item !== id));
    } else {
      onChange([...selectedOfficeIds, id]);
    }
  };

  const handleSelectAll = () => {
    if (isAllSelected) {
      onChange([]);
    } else {
      onChange(activeOffices.map((o) => o.id));
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="ui-label">
          Applicable Offices <span className="text-red-700">*</span>
        </label>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSelectAll}
            className="text-xs font-medium text-emerald-800 hover:underline"
          >
            {isAllSelected ? 'Deselect All' : 'Select All'}
          </button>
          {selectedOfficeIds.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-xs font-medium text-ink-faint hover:text-ink-soft"
            >
              Clear All
            </button>
          )}
        </div>
      </div>

      {selectedOffices.length > 0 && (
        <div className="flex flex-wrap gap-1.5 p-2 bg-canvas rounded-surface border border-accent/40 max-h-28 overflow-y-auto custom-scrollbar">
          {selectedOffices.map((office) => (
            <span
              key={office.id}
              className="ui-chip"
            >
              <Building className="w-3.5 h-3.5 text-emerald-800" />
              <span>{office.name}</span>
              {office.code && <span className="text-xs opacity-60">({office.code})</span>}
              <button
                type="button"
                onClick={() => toggleOffice(office.id)}
                aria-label={`Remove ${office.name}`}
                className="p-0.5 rounded-full hover:bg-accent-soft text-emerald-800 transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="relative">
        <div className="relative">
          <Search className="w-4 h-4 text-ink-faint absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onFocus={() => setIsOpen(true)}
            placeholder={
              selectedOfficeIds.length === 0
                ? "Search & select offices..."
                : `${selectedOfficeIds.length} of ${activeOffices.length} offices selected`
            }
            className="ui-input pl-9 pr-10"
          />
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            aria-label="Show offices"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-faint hover:text-ink-soft"
          >
            <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {isOpen && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />
            <div className="absolute left-0 right-0 top-full mt-1.5 z-20 max-h-60 overflow-y-auto rounded-surface border border-line bg-white custom-scrollbar p-1.5 space-y-1">
              {filteredOffices.length === 0 ? (
                <div className="p-4 text-center text-xs font-medium text-ink-faint">
                  No offices found matching "{search}"
                </div>
              ) : (
                filteredOffices.map((office) => {
                  const isChecked = selectedOfficeIds.includes(office.id);
                  return (
                    <label
                      key={office.id}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-control text-sm font-medium cursor-pointer transition-colors ${
                        isChecked ? 'bg-accent-faint text-emerald-900' : 'hover:bg-accent-faint text-gray-700'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleOffice(office.id)}
                          className="accent-emerald-700 h-4 w-4"
                        />
                        <span>{office.name}</span>
                      </div>
                      {office.code && (
                        <span className="ui-chip">
                          {office.code}
                        </span>
                      )}
                    </label>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
      {error && <p className="text-xs font-medium text-red-700">{error}</p>}
    </div>
  );
};

const HolidayFormModal: React.FC<{
  open: boolean;
  initialValue: HolidayRecord | null;
  offices: OfficeOption[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: HolidayPayload) => Promise<void>;
}> = ({ open, initialValue, offices, isSubmitting, onClose, onSubmit }) => {
  const [name, setName] = useState('');
  const [holidayDate, setHolidayDate] = useState('');
  const [selectedOfficeIds, setSelectedOfficeIds] = useState<string[]>([]);
  const [color, setColor] = useState('#fda4af');
  const [status, setStatus] = useState<HolidayStatus>('ACTIVE');
  const [isRecurring, setIsRecurring] = useState(false);
  const [officeError, setOfficeError] = useState('');

  useEffect(() => {
    if (!open) return;
    setName(initialValue?.name || '');
    setHolidayDate(initialValue?.holidayDate ? format(parseISO(initialValue.holidayDate), 'yyyy-MM-dd') : '');
    setSelectedOfficeIds(initialValue?.offices ? initialValue.offices.map((o) => o.id) : []);
    setColor(normalizeHolidayColor(initialValue?.color));
    setStatus(initialValue?.status || 'ACTIVE');
    setIsRecurring(initialValue?.isRecurring || false);
    setOfficeError('');
  }, [initialValue, open]);

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error('Holiday name is required.');
      return;
    }
    if (!holidayDate) {
      toast.error('Holiday date is required.');
      return;
    }
    if (selectedOfficeIds.length === 0) {
      setOfficeError('At least one office must be selected.');
      toast.error('At least one office must be selected.');
      return;
    }

    setOfficeError('');
    await onSubmit({
      name: name.trim(),
      holidayDate,
      color,
      officeIds: selectedOfficeIds,
      isRecurring,
      status,
    });
  };

  return (
    <AnimatePresence>
      {open ? (
        <DialogFrame
          labelledBy="holiday-modal-title"
          onDismiss={onClose}
          className="flex max-w-2xl flex-col"
        >
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <h2 id="holiday-modal-title" className="ui-section-title">{initialValue ? 'Edit Holiday' : 'Add Holiday'}</h2>
              <p className="mt-1 text-sm font-medium text-ink-faint">
                Configure office-specific holiday coverage for company calendars.
              </p>
            </div>
            <button type="button" onClick={onClose} className="ui-icon-btn" aria-label="Close holiday modal">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-5 p-5 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="ui-label">Holiday Name</label>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Enter holiday name"
                className="ui-input mt-1.5"
              />
            </div>

            <div>
              <label className="ui-label">Holiday Date</label>
              <input
                type="date"
                value={holidayDate}
                onChange={(event) => setHolidayDate(event.target.value)}
                className="ui-input mt-1.5"
              />
            </div>

            <div>
              <label className="ui-label">Status</label>
              <SearchableSelect
                options={[
                  { value: 'ACTIVE', label: 'Active' },
                  { value: 'INACTIVE', label: 'Inactive' },
                ]}
                value={status}
                onChange={(event) => setStatus(event.target.value as HolidayStatus)}
                placeholder="Select status"
                name="status"
              />
            </div>

            {/* Office Selector */}
            <div className="md:col-span-2">
              <OfficeMultiSelect
                offices={offices}
                selectedOfficeIds={selectedOfficeIds}
                onChange={(ids) => {
                  setSelectedOfficeIds(ids);
                  if (ids.length > 0) setOfficeError('');
                }}
                error={officeError}
              />
            </div>

            <div className="md:col-span-2">
              <label className="ui-label">Holiday Color</label>
              <div className="mt-1.5 space-y-3 rounded-surface border border-line bg-canvas p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="color"
                    value={color}
                    onChange={(event) => setColor(event.target.value)}
                    className="h-10 w-10 rounded-control border border-line bg-transparent cursor-pointer"
                    aria-label="Holiday color picker"
                  />
                  <input
                    value={color}
                    onChange={(event) => setColor(event.target.value)}
                    className="ui-input min-w-[140px] flex-1"
                    aria-label="Holiday color hex code"
                  />
                  <div className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-2">
                    <span className="h-4 w-4 rounded-full border border-white" style={{ backgroundColor: normalizeHolidayColor(color) }} />
                    <span className="text-xs font-medium text-ink-faint">Preview</span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {HOLIDAY_COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setColor(preset)}
                      className={`h-8 w-8 rounded-full border-2 transition-colors ${normalizeHolidayColor(color) === preset.toLowerCase() ? 'border-gray-900 ring-2 ring-emerald-500/30' : 'border-white'}`}
                      style={{ backgroundColor: preset }}
                      aria-label={`Select ${preset} as holiday color`}
                      title={preset}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="md:col-span-2 flex items-center gap-3 rounded-surface border border-line bg-canvas px-4 py-3">
              <button
                type="button"
                onClick={() => setIsRecurring((value) => !value)}
                role="switch"
                aria-checked={isRecurring}
                aria-label="Recurring holiday"
                className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${isRecurring ? 'bg-brand' : 'bg-gray-300'}`}
              >
                <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${isRecurring ? 'translate-x-6' : 'translate-x-1'}`} />
              </button>
              <div>
                <p className="text-sm font-semibold text-ink">Recurring Holiday</p>
                <p className="text-xs font-medium text-ink-faint">Use yearly recurrence for annual public holidays.</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-line px-5 py-4 sm:flex-row">
            <button type="button" onClick={onClose} className="ui-btn ui-btn-secondary w-full sm:flex-1">
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSubmitting}
              className="ui-btn ui-btn-primary w-full sm:flex-1"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {initialValue ? 'Save Changes' : 'Add Holiday'}
            </button>
          </div>
        </DialogFrame>
      ) : null}
    </AnimatePresence>
  );
};

const HolidayPage: React.FC = () => {
  const [section, setSection] = useState<HolidayListSection>('holidays');
  const [view, setView] = useState<'CALENDAR' | 'LIST'>('CALENDAR');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'' | HolidayStatus>('');
  const [selectedCalendarOfficeIds, setSelectedCalendarOfficeIds] = useState<string[]>([]);
  const [isOfficeFilterOpen, setIsOfficeFilterOpen] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(() => format(new Date(), 'yyyy-MM'));
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedHoliday, setSelectedHoliday] = useState<HolidayRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HolidayRecord | null>(null);

  const { user } = useAuthStore();
  const holidaysQuery = useHolidaysQuery();
  const calendarQuery = useHolidayCalendarQuery(currentMonth, selectedCalendarOfficeIds);
  const createMutation = useCreateHolidayMutation();
  const updateMutation = useUpdateHolidayMutation();
  const deleteMutation = useDeleteHolidayMutation();
  const officesQuery = useOfficesQuery();

  const canManage = ['admin', 'superadmin'].includes(roleKey(user?.role));

  const officeList: OfficeOption[] = useMemo(() => {
    const raw = officesQuery.data?.offices || officesQuery.data?.data?.offices || officesQuery.data?.data || [];
    return Array.isArray(raw) ? raw : [];
  }, [officesQuery.data]);

  const holidays = holidaysQuery.data || [];

  const filteredRows = useMemo(() => {
    return holidays.filter((item) => {
      const matchesSearch = !search || item.name.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = !status || item.status === status;
      const matchesOffice =
        selectedCalendarOfficeIds.length === 0 ||
        !item.offices ||
        item.offices.length === 0 ||
        item.offices.some((o) => selectedCalendarOfficeIds.includes(o.id));
      return matchesSearch && matchesStatus && matchesOffice;
    });
  }, [holidays, search, status, selectedCalendarOfficeIds]);

  const holidayCounts = useMemo(
    () => ({
      total: holidays.length,
      active: holidays.filter((item) => item.status === 'ACTIVE').length,
      recurring: holidays.filter((item) => item.isRecurring).length,
    }),
    [holidays],
  );

  const calendarDays = useMemo(() => {
    const date = parseISO(`${currentMonth}-01`);
    return eachDayOfInterval({
      start: startOfWeek(startOfMonth(date), { weekStartsOn: 0 }),
      end: endOfWeek(endOfMonth(date), { weekStartsOn: 0 }),
    });
  }, [currentMonth]);

  const calendarItemsByDate = useMemo(() => {
    const map = new Map<string, Array<{ title: string; source: string; color: string; type: string }>>();
    (calendarQuery.data || []).forEach((item) => {
      const existing = map.get(item.date) || [];
      const color =
        item.type === 'WEEKLY_OFF' ? item.color : normalizeHolidayColor(item.color);
      existing.push({ title: item.title, source: item.source, color, type: item.type });
      map.set(item.date, existing);
    });
    return map;
  }, [calendarQuery.data]);

  const handleSave = async (payload: HolidayPayload) => {
    try {
      if (selectedHoliday?.id) {
        await updateMutation.mutateAsync({ id: selectedHoliday.id, payload });
        toast.success('Holiday updated successfully.');
      } else {
        await createMutation.mutateAsync(payload);
        toast.success('Holiday created successfully.');
      }
      setIsModalOpen(false);
      setSelectedHoliday(null);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to save holiday.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      toast.success('Holiday deleted successfully.');
      setDeleteTarget(null);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to delete holiday.');
    }
  };

  const monthLabel = useMemo(() => format(parseISO(`${currentMonth}-01`), 'MMMM yyyy'), [currentMonth]);

  return (
    <DashboardLayout>
      <div className="custom-scrollbar relative flex-1 overflow-x-hidden overflow-y-auto p-4 md:p-8">
        <div className="mx-auto max-w-[1480px] space-y-6">
          <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <h1 className="ui-page-title">Holiday List</h1>
              <p className="mt-1 max-w-3xl text-sm text-ink-soft">
                {section === 'holidays'
                  ? 'Manage office-specific holidays used in calendar planning and SLA working-day calculations.'
                  : 'Configure global weekly-off days and calendar colour for non-working days across the platform.'}
              </p>
            </div>

            {section === 'holidays' && canManage ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedHoliday(null);
                    setIsModalOpen(true);
                  }}
                  className="ui-btn ui-btn-primary w-full sm:w-auto"
                >
                  <Plus className="h-4 w-4" />
                  Add Holiday
                </button>
              </div>
            ) : null}
          </div>

          <div className="ui-surface inline-flex w-full gap-1 p-1 sm:w-auto">
            <button
              type="button"
              onClick={() => setSection('holidays')}
              className={`flex-1 rounded-control px-4 py-2 text-sm font-medium transition-colors sm:flex-none ${
                section === 'holidays' ? 'bg-accent-soft text-emerald-900' : 'text-ink-soft hover:bg-accent-faint'
              }`}
            >
              Holidays
            </button>
            <button
              type="button"
              onClick={() => setSection('weekly-off')}
              className={`flex-1 rounded-control px-4 py-2 text-sm font-medium transition-colors sm:flex-none ${
                section === 'weekly-off'
                  ? 'bg-accent-soft text-emerald-900'
                  : 'text-ink-soft hover:bg-accent-faint'
              }`}
            >
              Weekly-Off
            </button>
          </div>

          {section === 'weekly-off' ? (
            <WeeklyOffPanel />
          ) : (
            <>
              <dl className="ui-stats sm:grid-cols-3">
                {[
                  { label: 'Configured Holidays', value: holidayCounts.total, icon: CalendarDays },
                  { label: 'Active Holidays', value: holidayCounts.active, icon: CheckCircle2 },
                  { label: 'Recurring Rules', value: holidayCounts.recurring, icon: RefreshCw },
                ].map((card) => (
                  <div key={card.label} className="ui-stat max-sm:flex-row max-sm:items-center">
                    <span className="ui-kpi-icon">
                      <card.icon className="h-5 w-5" />
                    </span>
                    <div className="flex min-w-0 flex-col-reverse">
                      <dt className="truncate text-xs text-ink-soft sm:text-sm">{card.label}</dt>
                      <dd className="text-xl font-semibold tabular-nums text-ink sm:text-2xl">{card.value}</dd>
                    </div>
                  </div>
                ))}
              </dl>

              <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                <div className="grid gap-3 sm:grid-cols-2 xl:flex xl:flex-wrap xl:items-center">
                  <label className="relative sm:col-span-2 xl:min-w-[260px]">
                    <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                    <input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search holidays"
                      className="ui-input pl-11"
                    />
                  </label>

                  <div className="sm:min-w-[200px]">
                    <SearchableSelect
                      options={statusOptions.map((item) => ({ value: item.value, label: item.label }))}
                      value={status}
                      onChange={(event) => setStatus((event.target.value as '' | HolidayStatus) || '')}
                      placeholder="Filter status"
                      name="status"
                    />
                  </div>

                  {/* Office Filter for Calendar / List */}
                  <div className="relative sm:min-w-[240px]">
                    <button
                      type="button"
                      onClick={() => setIsOfficeFilterOpen(!isOfficeFilterOpen)}
                      className="ui-input flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <Building className="w-4 h-4 text-emerald-800 shrink-0" />
                        <span className="truncate">
                          {selectedCalendarOfficeIds.length === 0
                            ? 'All Offices'
                            : `${selectedCalendarOfficeIds.length} Office${selectedCalendarOfficeIds.length > 1 ? 's' : ''}`}
                        </span>
                      </div>
                      <ChevronDown className={`w-4 h-4 text-ink-faint shrink-0 transition-transform ${isOfficeFilterOpen ? 'rotate-180' : ''}`} />
                    </button>

                    {isOfficeFilterOpen && (
                      <>
                        <div className="fixed inset-0 z-10" onClick={() => setIsOfficeFilterOpen(false)} />
                        <div className="absolute left-0 right-0 top-full mt-1.5 z-20 max-h-64 overflow-y-auto rounded-surface border border-line bg-white custom-scrollbar p-2 space-y-1">
                          <div className="flex items-center justify-between px-3 py-1.5 border-b border-line">
                            <span className="text-xs font-medium text-ink-faint">Office Filter</span>
                            {selectedCalendarOfficeIds.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setSelectedCalendarOfficeIds([])}
                                className="text-xs font-medium text-emerald-800 hover:underline"
                              >
                                Reset to All
                              </button>
                            )}
                          </div>

                          <label
                            className={`flex items-center gap-3 px-3 py-2 rounded-control text-xs font-medium cursor-pointer transition-colors ${
                              selectedCalendarOfficeIds.length === 0 ? 'bg-accent-faint text-emerald-900' : 'hover:bg-accent-faint text-gray-700'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={selectedCalendarOfficeIds.length === 0}
                              onChange={() => setSelectedCalendarOfficeIds([])}
                              className="accent-emerald-700 h-4 w-4"
                            />
                            <span>All Offices</span>
                          </label>

                          {officesQuery.isError ? (
                            <div className="p-3 text-center text-xs font-medium text-red-700 space-y-1">
                              <p>Unable to load offices.</p>
                              <button
                                type="button"
                                onClick={() => officesQuery.refetch()}
                                className="text-emerald-800 underline font-medium"
                              >
                                Retry
                              </button>
                            </div>
                          ) : (
                            officeList.map((office: any) => {
                              const isChecked = selectedCalendarOfficeIds.includes(office.id);
                              return (
                                <label
                                  key={office.id}
                                  className={`flex items-center justify-between px-3 py-2 rounded-control text-xs font-medium cursor-pointer transition-colors ${
                                    isChecked ? 'bg-accent-faint text-emerald-900' : 'hover:bg-accent-faint text-gray-700'
                                  }`}
                                >
                                  <div className="flex items-center gap-3">
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      onChange={() => {
                                        if (isChecked) {
                                          setSelectedCalendarOfficeIds(selectedCalendarOfficeIds.filter((id) => id !== office.id));
                                        } else {
                                          setSelectedCalendarOfficeIds([...selectedCalendarOfficeIds, office.id]);
                                        }
                                      }}
                                      className="accent-emerald-700 h-4 w-4"
                                    />
                                    <span>{office.name}</span>
                                  </div>
                                  {office.code && (
                                    <span className="ui-chip">
                                      {office.code}
                                    </span>
                                  )}
                                </label>
                              );
                            })
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  <div className="inline-flex items-center gap-2 px-1 py-2 text-sm text-ink-soft">
                    <Filter className="h-4 w-4 text-ink-faint" />
                    <span>{search || status || selectedCalendarOfficeIds.length > 0 ? 'Filters applied' : 'No filters applied'}</span>
                  </div>
                </div>

                <div className="ui-surface inline-flex w-full gap-1 p-1 sm:w-auto">
                  {[
                    { value: 'CALENDAR', label: 'Calendar' },
                    { value: 'LIST', label: 'List' },
                  ].map((tab) => (
                    <button
                      key={tab.value}
                      type="button"
                      onClick={() => setView(tab.value as 'CALENDAR' | 'LIST')}
                      className={`flex-1 rounded-control px-4 py-2 text-sm font-medium transition-colors sm:flex-none ${view === tab.value ? 'bg-accent-soft text-emerald-900' : 'text-ink-soft hover:bg-accent-faint'}`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <section className="ui-surface p-4 sm:p-6">
                {view === 'CALENDAR' ? (
                  <div className="space-y-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h2 className="ui-section-title">{monthLabel}</h2>
                        <p className="mt-1 text-sm font-medium text-ink-faint">Holiday coverage for the selected month.</p>
                      </div>
                      <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center sm:gap-3">
                        <button
                          type="button"
                          onClick={() => setCurrentMonth(format(new Date(parseISO(`${currentMonth}-01`).setMonth(parseISO(`${currentMonth}-01`).getMonth() - 1)), 'yyyy-MM'))}
                          className="ui-btn ui-btn-secondary"
                        >
                          Prev
                        </button>
                        <button
                          type="button"
                          onClick={() => setCurrentMonth(format(new Date(), 'yyyy-MM'))}
                          className="ui-btn ui-btn-secondary"
                        >
                          Today
                        </button>
                        <button
                          type="button"
                          onClick={() => setCurrentMonth(format(new Date(parseISO(`${currentMonth}-01`).setMonth(parseISO(`${currentMonth}-01`).getMonth() + 1)), 'yyyy-MM'))}
                          className="ui-btn ui-btn-secondary"
                        >
                          Next
                        </button>
                      </div>
                    </div>

                    <div className="hidden md:block">
                      <div className="grid grid-cols-7 gap-3 text-center text-xs font-medium text-ink-faint">
                        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                          <div key={day} className="py-2">{day}</div>
                        ))}
                      </div>

                      <div className="grid grid-cols-7 gap-3">
                        {calendarDays.map((day) => {
                          const key = format(day, 'yyyy-MM-dd');
                          const items = calendarItemsByDate.get(key) || [];
                          return (
                            <div
                              key={key}
                              className={`min-h-[120px] rounded-surface border p-3 ${isSameMonth(day, parseISO(`${currentMonth}-01`)) ? 'border-line bg-white' : 'border-transparent bg-canvas opacity-60'}`}
                            >
                              <div className={`mb-3 inline-flex h-9 w-9 items-center justify-center rounded-full text-sm font-medium ${isToday(day) ? 'bg-brand text-white' : 'text-gray-700'}`}>
                                {format(day, 'd')}
                              </div>
                              <div className="space-y-2">
                                {items.length ? (
                                  items.slice(0, 3).map((item, index) => (
                                    <div
                                      key={`${key}-${index}`}
                                      className="rounded-control border border-l-4 px-2.5 py-1.5 text-xs font-medium text-ink"
                                      style={{
                                        backgroundColor: hexToRgba(item.color, 0.14),
                                        borderColor: hexToRgba(item.color, 0.28),
                                        borderLeftColor: normalizeHolidayColor(item.color),
                                      }}
                                    >
                                      {item.title}
                                    </div>
                                  ))
                                ) : (
                                  <div className="text-xs font-medium text-gray-500">No events</div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-3 md:hidden">
                      {calendarDays.map((day) => {
                        if (!isSameMonth(day, parseISO(`${currentMonth}-01`))) return null;
                        const key = format(day, 'yyyy-MM-dd');
                        const items = calendarItemsByDate.get(key) || [];
                        return (
                          <div key={key} className="rounded-surface border border-line bg-canvas p-4">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className={`inline-flex h-10 w-10 items-center justify-center rounded-full text-sm font-medium ${isToday(day) ? 'bg-brand text-white' : 'bg-white text-gray-700 border border-line'}`}>
                                  {format(day, 'd')}
                                </div>
                                <div>
                                  <p className="text-sm font-semibold text-ink">{format(day, 'EEEE')}</p>
                                  <p className="text-xs font-medium text-ink-faint">{format(day, 'dd MMM yyyy')}</p>
                                </div>
                              </div>
                              <span className="ui-chip">
                                {items.length} items
                              </span>
                            </div>
                            <div className="mt-3 space-y-2">
                              {items.length ? (
                                items.map((item, index) => (
                                  <div
                                    key={`${key}-${index}`}
                                    className="rounded-control border border-l-4 px-2.5 py-1.5 text-xs font-medium text-ink"
                                    style={{
                                      backgroundColor: hexToRgba(item.color, 0.14),
                                      borderColor: hexToRgba(item.color, 0.28),
                                      borderLeftColor: normalizeHolidayColor(item.color),
                                    }}
                                  >
                                    {item.title}
                                  </div>
                                ))
                              ) : (
                                <div className="rounded-surface border border-dashed border-line px-3 py-3 text-xs font-medium text-ink-faint">
                                  No holiday
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h2 className="ui-section-title">Holiday List</h2>
                        <p className="mt-1 text-sm font-medium text-ink-faint">Search, review, edit, and retire office holiday records.</p>
                      </div>
                      <div className="text-sm text-ink-soft">{filteredRows.length} records</div>
                    </div>

                    <div className="hidden md:block">
                      <div className="overflow-x-auto">
                        <table className="ui-table min-w-[960px] [&_td]:bg-canvas">
                          <thead>
                            <tr>
                              <th className="ui-th">Holiday</th>
                              <th className="ui-th">Date</th>
                              <th className="ui-th">Applicable Offices</th>
                              <th className="ui-th">Source</th>
                              <th className="ui-th">Status</th>
                              <th className="ui-th">Recurring</th>
                              <th className="ui-th text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {holidaysQuery.isLoading ? (
                              Array.from({ length: 6 }).map((_, index) => (
                                <tr key={`holiday-skeleton-${index}`} className="animate-pulse">
                                  {Array.from({ length: 7 }).map((__, column) => (
                                    <td key={`holiday-skeleton-${index}-${column}`} className="ui-td">
                                      <div className="h-4 rounded-full bg-gray-100" />
                                    </td>
                                  ))}
                                </tr>
                              ))
                            ) : filteredRows.length ? (
                              filteredRows.map((item) => (
                                <tr key={item.id}>
                                  <td className="ui-td">
                                    <div className="flex items-center gap-3">
                                      <span className="h-3.5 w-3.5 rounded-full border border-white" style={{ backgroundColor: normalizeHolidayColor(item.color) }} />
                                      <span className="font-semibold text-ink">{item.name}</span>
                                    </div>
                                  </td>
                                  <td className="ui-td">{format(parseISO(item.holidayDate), 'dd MMM yyyy')}</td>
                                  <td className="ui-td">
                                    <OfficeBadges offices={item.offices} />
                                  </td>
                                  <td className="ui-td">{holidaySourceLabels[item.source] || item.source}</td>
                                  <td className="ui-td">
                                    <span className={`ui-chip border-transparent ${item.status === 'ACTIVE' ? 'bg-accent-soft text-emerald-800' : 'bg-gray-100 text-ink-soft'}`}>
                                      {sentenceCase(item.status)}
                                    </span>
                                  </td>
                                  <td className="ui-td">{item.isRecurring ? 'Yes' : 'No'}</td>
                                  <td className="ui-td">
                                    <div className="flex items-center justify-end gap-2">
                                      {canManage ? (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setSelectedHoliday(item);
                                              setIsModalOpen(true);
                                            }}
                                            className="ui-btn ui-btn-secondary"
                                          >
                                            Edit
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setDeleteTarget(item)}
                                        aria-label={`Retire ${item.name}`}
                                            className="ui-icon-btn hover:bg-red-50 hover:text-red-700"
                                          >
                                            <Trash2 className="h-4 w-4" />
                                          </button>
                                        </>
                                      ) : (
                                        <span className="text-xs font-medium text-ink-faint">View Only</span>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan={7} className="ui-td py-16 text-center">
                                  <div className="mx-auto max-w-md space-y-3">
                                    <p className="text-base font-semibold text-ink">No holidays found</p>
                                    <p className="text-sm font-medium text-ink-faint">
                                      Try changing the filters or add the first holiday for this workspace.
                                    </p>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="space-y-3 md:hidden">
                      {holidaysQuery.isLoading ? (
                        Array.from({ length: 4 }).map((_, index) => (
                          <div key={`holiday-mobile-skeleton-${index}`} className="ui-surface animate-pulse p-5">
                            <div className="h-5 w-1/2 rounded-full bg-gray-100" />
                            <div className="mt-3 h-4 w-1/3 rounded-full bg-gray-100" />
                            <div className="mt-5 flex gap-2">
                              <div className="h-9 flex-1 rounded-surface bg-gray-100" />
                              <div className="h-9 w-20 rounded-surface bg-gray-100" />
                            </div>
                          </div>
                        ))
                      ) : filteredRows.length ? (
                        filteredRows.map((item) => (
                          <div key={item.id} className="ui-surface p-5 space-y-3">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="flex items-center gap-3">
                                  <span className="h-3.5 w-3.5 rounded-full border border-white" style={{ backgroundColor: normalizeHolidayColor(item.color) }} />
                                  <h3 className="ui-section-title">{item.name}</h3>
                                </div>
                                <p className="mt-1 text-sm font-medium text-ink-faint">{format(parseISO(item.holidayDate), 'dd MMM yyyy')}</p>
                              </div>
                              <span className={`ui-chip border-transparent ${item.status === 'ACTIVE' ? 'bg-accent-soft text-emerald-800' : 'bg-gray-100 text-ink-soft'}`}>
                                {sentenceCase(item.status)}
                              </span>
                            </div>

                            <div className="py-2 border-t border-b border-line">
                              <p className="text-xs font-medium text-ink-faint mb-1.5">Applicable Offices</p>
                              <OfficeBadges offices={item.offices} />
                            </div>

                            <div className="grid grid-cols-2 gap-3 text-sm">
                              <div className="rounded-surface bg-canvas px-3 py-3">
                                <p className="text-xs font-medium text-ink-faint">Source</p>
                                <p className="mt-1 font-medium text-gray-700">{holidaySourceLabels[item.source] || item.source}</p>
                              </div>
                              <div className="rounded-surface bg-canvas px-3 py-3">
                                <p className="text-xs font-medium text-ink-faint">Recurring</p>
                                <p className="mt-1 font-medium text-gray-700">{item.isRecurring ? 'Yes' : 'No'}</p>
                              </div>
                            </div>

                            {canManage && (
                              <div className="flex gap-2 pt-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedHoliday(item);
                                    setIsModalOpen(true);
                                  }}
                                  className="ui-btn ui-btn-secondary flex-1"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(item)}
                                        aria-label={`Retire ${item.name}`}
                                  className="ui-icon-btn hover:bg-red-50 hover:text-red-700"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            )}
                          </div>
                        ))
                      ) : (
                        <div className="ui-surface p-8 text-center">
                          <p className="text-base font-semibold text-ink">No holidays found</p>
                          <p className="text-xs font-medium text-ink-faint mt-1">Try changing filters or add a new holiday.</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </section>
            </>
          )}

          {/* Form Modal */}
          <HolidayFormModal
            open={isModalOpen}
            initialValue={selectedHoliday}
            offices={officeList}
            isSubmitting={createMutation.isPending || updateMutation.isPending}
            onClose={() => {
              setIsModalOpen(false);
              setSelectedHoliday(null);
            }}
            onSubmit={handleSave}
          />

          {/* Delete Confirmation Modal */}
          <AnimatePresence>
            {deleteTarget ? (
              <DialogFrame
                labelledBy="holiday-delete-title"
                onDismiss={() => setDeleteTarget(null)}
                className="max-w-md space-y-4 p-6"
              >
                <h3 id="holiday-delete-title" className="ui-section-title">Retire Holiday</h3>
                <p className="text-sm font-medium text-ink-faint">
                  Are you sure you want to retire <span className="font-semibold text-ink">"{deleteTarget.name}"</span>?
                  This will set its status to INACTIVE.
                </p>
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(null)}
                    className="ui-btn ui-btn-secondary flex-1"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={deleteMutation.isPending}
                    className="ui-btn ui-btn-danger flex-1"
                  >
                    {deleteMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mx-auto" /> : 'Retire Holiday'}
                  </button>
                </div>
              </DialogFrame>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default HolidayPage;
