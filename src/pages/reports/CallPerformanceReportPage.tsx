import React, { useEffect, useMemo, useState } from 'react';
import { stageTone } from '../../utils/stageTone';
import KpiTile from '../../components/common/KpiTile';
import {
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Filter,
  Percent,
  PhoneCall,
  PhoneForwarded,
  PhoneIncoming,
  PhoneMissed,
  PhoneOff,
  Search,
  Users,
  Layers,
} from 'lucide-react';
import ReportPageShell from '../../modules/reports/shared/ReportPageShell';
import ReportFiltersBar from '../../modules/reports/shared/ReportFiltersBar';
import { createDefaultReportFilters } from '../../modules/reports/shared/reportFilterDefaults';
import { buildApiFilters, useReportUsers } from '../../modules/reports/shared/useReportUsers';
import {
  CallSummaryReportData,
  exportCallReport,
  fetchCallDetailedReport,
  fetchCallSummaryReport,
} from '../../services/calls.api';
import { getCallMetricBarWidth } from '../../utils/barWidthUtils';

export const CallPerformanceReportPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'summary' | 'substages' | 'detailed'>('summary');
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [connectionFilter, setConnectionFilter] = useState<'ALL' | 'CONNECTED' | 'NOT_CONNECTED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [filters, setFilters] = useState(createDefaultReportFilters());
  const { data: users = [] } = useReportUsers();
  const apiFilters = useMemo(() => buildApiFilters(filters, users), [filters, users]);

  // Report Data State
  const [summaryData, setSummaryData] = useState<CallSummaryReportData | null>(null);
  const [detailedData, setDetailedData] = useState<{ rows: any[]; pagination: any } | null>(null);
  // Filters of the figures on screen: the summary tiles count up when they change.
  const [statsKey, setStatsKey] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  useEffect(() => {
    loadReports();
  }, [apiFilters, connectionFilter, searchQuery, page, activeTab]);

  const loadReports = async () => {
    setLoading(true);
    setHasError(false);
    try {
      const userIds = apiFilters.userId
        ? Array.isArray(apiFilters.userId)
          ? apiFilters.userId
          : [apiFilters.userId]
        : undefined;

      const filterParams: any = {
        startDate: apiFilters.startDate,
        endDate: apiFilters.endDate,
        userIds,
        substageIds: apiFilters.substageIds,
        supervisorId: apiFilters.supervisorId,
        officeId: apiFilters.officeId,
        departmentId: apiFilters.departmentId,
        leadSource: apiFilters.leadSource,
        leadStage: apiFilters.leadStage,
        role: apiFilters.role,
        connectionStatus: connectionFilter !== 'ALL' ? connectionFilter : undefined,
      };

      if (activeTab === 'summary' || activeTab === 'substages') {
        const data = await fetchCallSummaryReport(filterParams);
        setSummaryData(data);
        setStatsKey(JSON.stringify(filterParams));
      } else {
        const data = await fetchCallDetailedReport({
          ...filterParams,
          search: searchQuery || undefined,
          page,
          limit: 20,
        });
        setDetailedData(data);
      }
    } catch (err) {
      console.error('Failed to fetch call reports:', err);
      setHasError(true);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async (format: 'xlsx' | 'csv' | 'pdf' | 'html') => {
    setExporting(true);
    setShowExportMenu(false);
    try {
      const userIds = apiFilters.userId
        ? Array.isArray(apiFilters.userId)
          ? apiFilters.userId
          : [apiFilters.userId]
        : undefined;

      const filterParams = {
        startDate: apiFilters.startDate,
        endDate: apiFilters.endDate,
        userIds,
        substageIds: apiFilters.substageIds,
        supervisorId: apiFilters.supervisorId,
        officeId: apiFilters.officeId,
        departmentId: apiFilters.departmentId,
        leadSource: apiFilters.leadSource,
        leadStage: apiFilters.leadStage,
        role: apiFilters.role,
        connectionStatus: connectionFilter !== 'ALL' ? connectionFilter : undefined,
      };
      const blobData = await exportCallReport({ format, filters: filterParams });

      if (format === 'pdf') {
        const text = await blobData.text();
        const win = window.open('', '_blank');
        if (win) {
          win.document.write(text);
          win.document.close();
        }
        return;
      }

      const extension = format === 'html' ? 'html' : format;
      const mimeType = format === 'html' ? 'text/html' : format === 'csv' ? 'text/csv' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

      const url = window.URL.createObjectURL(new Blob([blobData], { type: mimeType }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Seeakk_Call_Performance_${format === 'html' ? 'Interactive_' : ''}${Date.now()}.${extension}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error('Export failed:', err);
    } finally {
      setExporting(false);
    }
  };

  const metrics = summaryData?.metrics || {
    totalCalls: 0,
    uniqueCalls: 0,
    connectedCalls: 0,
    notConnectedCalls: 0,
    connectionRate: 0,
    leadsMoved: 0,
  };

  const userList = summaryData?.userSummaryList || [];
  const substageBreakdown = summaryData?.substageBreakdown || [];
  const maxValues = summaryData?.maxValues || {
    totalAttempts: 1,
    uniqueCalls: 1,
    connectedCalls: 1,
    notConnectedCalls: 1,
    followUpsCreated: 1,
    leadsMoved: 1,
  };

  const selectedSubstagesList = summaryData?.selectedSubstages || [];

  return (
    <ReportPageShell
      title="Call Performance Analytics"
      description="Track daily unique call attempts, agent connection ratios, substage transitions, and follow-up activities."
      icon={<PhoneCall className="text-emerald-700" size={20} />}
      filters={<ReportFiltersBar filters={filters} setFilters={setFilters} />}
      onExportCsv={() => handleExport('xlsx')}
    >
      <div className="space-y-3.5 sm:space-y-4">
        {hasError && (
          <div className="rounded-control border border-rose-200 bg-rose-50/50 p-4 text-center space-y-2">
            <p className="text-xs font-semibold text-rose-800">Unable to load call performance analytics right now.</p>
            <button
              type="button"
              onClick={() => loadReports()}
              className="ui-btn ui-btn-danger h-8 min-h-8 px-3"
            >
              Retry Call Report
            </button>
          </div>
        )}

        {/* Metric Summary Cards */}
        <dl className="ui-stats grid-cols-2 sm:grid-cols-3 xl:grid-cols-5">
          <KpiTile icon={<PhoneCall size={20} />} label="Total Attempts" value={metrics.totalCalls.toLocaleString()} runKey={statsKey} />
          <KpiTile icon={<PhoneForwarded size={20} />} label="Unique Calls" value={metrics.uniqueCalls.toLocaleString()} runKey={statsKey} />
          <KpiTile icon={<PhoneIncoming size={20} />} label="Attended Calls" value={metrics.connectedCalls.toLocaleString()} runKey={statsKey} />
          <KpiTile icon={<PhoneMissed size={20} />} label="Not Attended" value={metrics.notConnectedCalls.toLocaleString()} valueClassName="text-rose-700" runKey={statsKey} />
          <KpiTile icon={<Percent size={20} />} label="Connection Rate" value={`${metrics.connectionRate}%`} className="max-sm:col-span-2" runKey={statsKey} />
        </dl>

        {/* Section Navigation Tabs & Connection Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line pb-2">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('summary')}
              className={`px-4 py-2 text-xs font-semibold rounded-control transition ${
                activeTab === 'summary'
                  ? 'bg-emerald-700 text-white'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              Summary Performance Report
            </button>
            <button
              onClick={() => setActiveTab('substages')}
              className={`px-4 py-2 text-xs font-semibold rounded-control transition ${
                activeTab === 'substages'
                  ? 'bg-emerald-700 text-white'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              Substage Breakdown ({substageBreakdown.length})
            </button>
            <button
              onClick={() => setActiveTab('detailed')}
              className={`px-4 py-2 text-xs font-semibold rounded-control transition ${
                activeTab === 'detailed'
                  ? 'bg-emerald-700 text-white'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              Detailed Call Logs
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-ink-faint" />
              <select
                value={connectionFilter}
                onChange={(e) => setConnectionFilter(e.target.value as any)}
                className="ui-input w-auto"
              >
                <option value="ALL">All Connection Statuses</option>
                <option value="CONNECTED">Attended Calls Only</option>
                <option value="NOT_CONNECTED">Not Attended Calls Only</option>
              </select>
            </div>

            {/* Unified Export Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowExportMenu(!showExportMenu)}
                disabled={exporting}
                className="ui-btn ui-btn-primary h-8 min-h-8 px-3 gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{exporting ? 'Exporting...' : 'Export'}</span>
              </button>

              {showExportMenu && (
                <div className="ui-float absolute right-0 mt-2 w-52 p-1.5 z-50 animate-in fade-in zoom-in-95">
                  <button
                    type="button"
                    onClick={() => handleExport('pdf')}
                    className="flex w-full items-center gap-2.5 rounded-control px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-emerald-50 hover:text-emerald-700 transition"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-control bg-rose-100 text-rose-700 font-semibold text-xs">PDF</span>
                    <span>PDF Report</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('html')}
                    className="flex w-full items-center gap-2.5 rounded-control px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-emerald-50 hover:text-emerald-700 transition"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-control bg-blue-100 text-blue-600 font-semibold text-xs">HTML</span>
                    <span>Interactive HTML</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('xlsx')}
                    className="flex w-full items-center gap-2.5 rounded-control px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-emerald-50 hover:text-emerald-700 transition"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                    <span>Excel (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('csv')}
                    className="flex w-full items-center gap-2.5 rounded-control px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-emerald-50 hover:text-emerald-700 transition"
                  >
                    <Download className="w-4 h-4 text-ink-faint" />
                    <span>CSV File (.csv)</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Tab 1: Summary Performance Report */}
        {activeTab === 'summary' && (
          <div className="ui-surface ui-solid overflow-hidden">
            <div className="p-4 border-b border-line bg-gray-50 flex items-center justify-between">
              <h3 className="font-semibold text-ink text-sm">User Call Performance Breakdown</h3>
              <span className="text-xs font-medium text-ink-faint">{userList.length} user{userList.length === 1 ? '' : 's'} in report</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-600">
                <thead className="text-xs text-ink-faint bg-gray-50/80 font-semibold border-b border-line">
                  <tr>
                    <th className="ui-th min-w-[150px]">User Name</th>
                    <th className="ui-th min-w-[130px]">Unique Calls</th>
                    <th className="ui-th min-w-[130px]">Total Calls</th>
                    <th className="ui-th min-w-[130px]">Attended Calls</th>
                    <th className="ui-th min-w-[130px]">Not Attended</th>
                    <th className="ui-th text-center min-w-[110px]">Connection Rate</th>
                    {selectedSubstagesList.map((sub) => (
                      <th key={sub.id} className="ui-th min-w-[140px]">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: stageTone(sub.color) }} />
                          <div>
                            <div className="font-semibold text-ink leading-tight">{sub.name}</div>
                            {sub.parentStageName && (
                              <div className="text-xs text-ink-faint font-normal lowercase">{sub.parentStageName}</div>
                            )}
                          </div>
                        </div>
                      </th>
                    ))}
                    <th className="ui-th text-right min-w-[110px]">Follow-ups</th>
                    <th className="ui-th text-right min-w-[110px]">Stage Moved</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line font-semibold">
                  {userList.length === 0 ? (
                    <tr>
                      <td colSpan={8 + selectedSubstagesList.length} className="px-3 py-8 text-center text-ink-faint font-medium italic">
                        No call activity found for the selected filters.
                      </td>
                    </tr>
                  ) : (
                    userList.map((user: any) => {
                      const totalPct = user.totalAttempts > 0 ? 100 : 0;
                      const uniquePct = getCallMetricBarWidth(user.uniqueCalls, user.totalAttempts);
                      const connPct = getCallMetricBarWidth(user.connectedCalls, user.totalAttempts);
                      const notConnPct = getCallMetricBarWidth(user.notConnectedCalls, user.totalAttempts);

                      return (
                        <tr key={user.userId} className="hover:bg-gray-50/80 transition-colors">
                          <td className="px-3 py-3 font-semibold text-ink">
                            <div>{user.userName}</div>
                            <div className="text-xs text-ink-faint font-normal">{user.officeName} • {user.departmentName}</div>
                          </td>

                          {/* Unique Calls Bar */}
                          <td className="px-3 py-3">
                            <div className="relative flex items-center justify-between h-7 px-2.5 rounded-control bg-emerald-50/50 border border-emerald-100/60 overflow-hidden">
                              <div
                                className="absolute left-0 top-0 bottom-0 bg-emerald-200/60 rounded-r-md transition-all duration-300"
                                style={{ width: `${uniquePct}%` }}
                              />
                              <span className="relative z-10 font-semibold text-emerald-900">{user.uniqueCalls}</span>
                            </div>
                          </td>

                          {/* Total Calls Bar */}
                          <td className="px-3 py-3">
                            <div className="relative flex items-center justify-between h-7 px-2.5 rounded-control bg-blue-50/50 border border-blue-100/60 overflow-hidden">
                              <div
                                className="absolute left-0 top-0 bottom-0 bg-blue-200/60 rounded-r-md transition-all duration-300"
                                style={{ width: `${totalPct}%` }}
                              />
                              <span className="relative z-10 font-semibold text-blue-900">{user.totalAttempts}</span>
                            </div>
                          </td>

                          {/* Attended Calls Bar */}
                          <td className="px-3 py-3">
                            <div className="relative flex items-center justify-between h-7 px-2.5 rounded-control bg-teal-50/50 border border-teal-100/60 overflow-hidden">
                              <div
                                className="absolute left-0 top-0 bottom-0 bg-teal-200/60 rounded-r-md transition-all duration-300"
                                style={{ width: `${connPct}%` }}
                              />
                              <span className="relative z-10 font-semibold text-teal-900">{user.connectedCalls}</span>
                            </div>
                          </td>

                          {/* Not Attended Bar */}
                          <td className="px-3 py-3">
                            <div className="relative flex items-center justify-between h-7 px-2.5 rounded-control bg-rose-50/50 border border-rose-100/60 overflow-hidden">
                              <div
                                className="absolute left-0 top-0 bottom-0 bg-rose-200/60 rounded-r-md transition-all duration-300"
                                style={{ width: `${notConnPct}%` }}
                              />
                              <span className="relative z-10 font-semibold text-rose-900">{user.notConnectedCalls}</span>
                            </div>
                          </td>

                          <td className="px-3 py-3 text-center">
                            <span className="inline-block px-2.5 py-1 rounded-control bg-purple-50 text-purple-700 font-semibold border border-purple-100">
                              {user.connectionRate}%
                            </span>
                          </td>

                          {/* Dynamic Substage Columns */}
                          {selectedSubstagesList.map((sub) => {
                            const count = user.substageCounts?.[sub.id] || 0;
                            const barPct = getCallMetricBarWidth(count, user.totalAttempts);

                            return (
                              <td key={sub.id} className="px-3 py-3">
                                <div
                                  className="relative flex items-center justify-between h-7 px-2.5 rounded-control border overflow-hidden"
                                  style={{
                                    backgroundColor: `color-mix(in srgb, ${stageTone(sub.color)} 9%, transparent)`,
                                    borderColor: `color-mix(in srgb, ${stageTone(sub.color)} 28%, transparent)`,
                                  }}
                                >
                                  <div
                                    className="absolute left-0 top-0 bottom-0 rounded-r-md transition-all duration-300"
                                    style={{
                                      width: `${barPct}%`,
                                      backgroundColor: `color-mix(in srgb, ${stageTone(sub.color)} 26%, transparent)`,
                                    }}
                                  />
                                  <span className="relative z-10 font-semibold text-ink">
                                    {count}
                                  </span>
                                </div>
                              </td>
                            );
                          })}

                          <td className="px-3 py-3 text-right font-semibold text-gray-800">{user.followUpsCreated}</td>
                          <td className="px-3 py-3 text-right font-semibold text-gray-800">{user.leadsMoved}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 2: Substage Breakdown */}
        {activeTab === 'substages' && (
          <div className="ui-surface ui-solid overflow-hidden">
            <div className="p-4 border-b border-line bg-gray-50 flex items-center justify-between">
              <h3 className="font-semibold text-ink text-sm">Substage Selection Breakdown</h3>
              <span className="text-xs font-medium text-ink-faint">{substageBreakdown.length} substages selected</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-600">
                <thead className="text-xs text-ink-faint bg-gray-50/80 font-semibold border-b border-line">
                  <tr>
                    <th className="ui-th">Substage Name</th>
                    <th className="ui-th">Parent Lead Stage</th>
                    <th className="ui-th text-center">Outcome Category</th>
                    <th className="ui-th text-right">Selected Count</th>
                    <th className="ui-th text-right">Unique Leads</th>
                    <th className="ui-th text-right">Active Users</th>
                    <th className="ui-th text-right">Attended Calls</th>
                    <th className="ui-th text-right">Not Attended</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line font-semibold">
                  {substageBreakdown.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-3 py-8 text-center text-ink-faint font-medium italic">
                        No substage selections found for the selected filters.
                      </td>
                    </tr>
                  ) : (
                    substageBreakdown.map((sub: any) => (
                      <tr key={sub.substageId} className="hover:bg-gray-50/80 transition-colors">
                        <td className="px-3 py-3 font-semibold text-ink">
                          <span className="ui-chip">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: stageTone(sub.color) }}
                              aria-hidden="true"
                            />
                            {sub.name}
                          </span>
                        </td>
                        <td className="px-3 py-3 font-semibold text-gray-700">{sub.stageName}</td>
                        <td className="px-3 py-3 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${
                              sub.outcomeCategory === 'POSITIVE'
                                ? 'bg-emerald-100 text-emerald-800'
                                : sub.outcomeCategory === 'NEGATIVE'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-gray-100 text-gray-700'
                            }`}
                          >
                            {sub.outcomeCategory}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right font-semibold text-ink">{sub.selectedCount}</td>
                        <td className="px-3 py-3 text-right font-semibold text-gray-700">{sub.uniqueLeads}</td>
                        <td className="px-3 py-3 text-right font-semibold text-gray-700">{sub.usersCount}</td>
                        <td className="px-3 py-3 text-right font-semibold text-teal-700">{sub.connectedCalls}</td>
                        <td className="px-3 py-3 text-right font-semibold text-rose-700">{sub.notConnectedCalls}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Detailed Call Logs */}
        {activeTab === 'detailed' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-faint" />
                <input
                  type="text"
                  placeholder="Search lead name, phone, user, notes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="ui-input pl-9"
                />
              </div>
            </div>

            <div className="ui-surface ui-solid overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-gray-600">
                  <thead className="text-xs text-ink-faint bg-gray-50/80 font-semibold border-b border-line">
                    <tr>
                      <th className="ui-th">Date & Time</th>
                      <th className="ui-th">User</th>
                      <th className="ui-th">Lead Name</th>
                      <th className="ui-th">Phone</th>
                      <th className="ui-th">Connection Status</th>
                      <th className="ui-th">Target Stage</th>
                      <th className="ui-th">Selected Substage</th>
                      <th className="ui-th">Outcome Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line font-semibold">
                    {loading ? (
                      <tr>
                        <td colSpan={8} className="px-3 py-8 text-center text-ink-faint">
                          Loading call logs...
                        </td>
                      </tr>
                    ) : !detailedData?.rows || detailedData.rows.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-3 py-8 text-center text-ink-faint italic">
                          No call logs found for the selected criteria.
                        </td>
                      </tr>
                    ) : (
                      detailedData.rows.map((row: any) => (
                        <tr key={row.id} className="hover:bg-gray-50/80 transition-colors">
                          <td className="px-3 py-3 text-ink-faint whitespace-nowrap">
                            {row.submittedAt ? new Date(row.submittedAt).toLocaleString() : 'N/A'}
                          </td>
                          <td className="px-3 py-3 font-semibold text-ink">
                            <div>{row.user?.name || row.user?.email || 'N/A'}</div>
                            <div className="text-xs text-ink-faint font-normal">
                              {row.user?.office?.name || 'N/A'}
                            </div>
                          </td>
                          <td className="px-3 py-3 font-semibold text-ink">{row.lead?.name || 'N/A'}</td>
                          <td className="px-3 py-3 text-gray-700 font-mono">{row.lead?.phone || 'N/A'}</td>
                          <td className="px-3 py-3">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${
                                row.connectionStatus === 'CONNECTED'
                                  ? 'bg-teal-100 text-teal-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {row.connectionStatus === 'CONNECTED' ? 'Attended' : 'Not Attended'}
                            </span>
                          </td>
                          <td className="px-3 py-3 font-semibold text-gray-800">
                            {row.targetStage?.name || row.substage?.leadStage?.name || 'N/A'}
                          </td>
                          <td className="px-3 py-3">
                            {row.substage ? (
                              <span className="ui-chip">
                                <span
                                  className="h-2 w-2 shrink-0 rounded-full"
                                  style={{ backgroundColor: stageTone(row.substage.leadStage?.color) }}
                                  aria-hidden="true"
                                />
                                {row.substage.name}
                              </span>
                            ) : (
                              <span className="text-ink-faint italic">None</span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-gray-600 max-w-xs truncate" title={row.outcomeNotes || ''}>
                            {row.outcomeNotes || '-'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {detailedData?.pagination && detailedData.pagination.totalPages > 1 && (
                <div className="p-3 border-t border-line bg-gray-50 flex items-center justify-between text-xs">
                  <span className="text-ink-faint font-medium">
                    Page {detailedData.pagination.page} of {detailedData.pagination.totalPages} ({detailedData.pagination.total} total)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page === 1}
                      className="ui-icon-btn"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      onClick={() => setPage((p) => Math.min(detailedData.pagination.totalPages, p + 1))}
                      disabled={page === detailedData.pagination.totalPages}
                      className="ui-icon-btn"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </ReportPageShell>
  );
};

export default CallPerformanceReportPage;
