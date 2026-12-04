import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import ReportPageShell from '../shared/ReportPageShell';
import ReportFiltersBar from '../shared/ReportFiltersBar';
import { createDefaultReportFilters } from '../shared/reportFilterDefaults';
import { buildApiFilters, useReportMetaOptions, useReportUsers } from '../shared/useReportUsers';
import EmployeeActivitySummaryView from './components/EmployeeActivitySummaryView';
import { exportSummaryReport, fetchEmployeeActivitySummary } from '../../../services/summaryReports.api';

const downloadBlobFile = (blob: Blob, filename: string, mimeType: string) => {
  const url = window.URL.createObjectURL(new Blob([blob], { type: mimeType }));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

const openPrintableHtmlFallbackIframe = (html: string) => {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentWindow?.document;
  if (!iframeDoc) {
    document.body.removeChild(iframe);
    return;
  }

  const cleanHtml = html.replace('onload="window.print()"', '');
  iframeDoc.open();
  iframeDoc.write(cleanHtml);
  iframeDoc.close();

  iframe.onload = () => {
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 1000);
    }, 150);
  };
};

const extractExportErrorMessage = async (error: any): Promise<string> => {
  const fallback = error?.message || 'Unable to export Summary Report';
  const data = error?.response?.data;
  if (data instanceof Blob) {
    try {
      const text = await data.text();
      const parsed = JSON.parse(text);
      if (parsed?.message) return parsed.message;
    } catch {
      return fallback;
    }
  }
  return error?.response?.data?.message || fallback;
};

const ManagementSummaryPage: React.FC = () => {
  const [filters, setFilters] = useState(createDefaultReportFilters);
  const [timelinePage, setTimelinePage] = useState(1);
  const [exportingMode, setExportingMode] = useState<'pdf' | 'html' | null>(null);
  const exportLockRef = useRef(false);

  const { data: users = [] } = useReportUsers();
  const { roleOptions, departmentOptions, supervisorOptions } = useReportMetaOptions();

  const apiFilters = useMemo(() => buildApiFilters(filters), [filters]);
  const filterSignature = useMemo(() => JSON.stringify(apiFilters), [apiFilters]);

  useEffect(() => {
    setTimelinePage(1);
  }, [filterSignature]);

  const hasAppliedFilters = Boolean(filters.startDate || filters.endDate);

  const queryFilters = useMemo(() => {
    const { page: _ignoredPage, limit: _ignoredLimit, ...rest } = apiFilters;
    return {
      ...rest,
      timelinePage,
      timelineLimit: 100,
    };
  }, [apiFilters, timelinePage]);

  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ['reports', 'employee-activity-summary', queryFilters],
    queryFn: ({ signal }) => fetchEmployeeActivitySummary(queryFilters, signal),
    enabled: hasAppliedFilters,
    refetchOnWindowFocus: false,
    retry: (failureCount, err: any) => {
      const status = err?.response?.status;
      if (!status && err?.message === 'Network Error') return false;
      // Do not retry deterministic client, authorization, validation, or 500 errors
      if (status && (status < 500 || status === 500 || status === 501)) return false;
      return failureCount < 1;
    },
  });

  const buildExportPayload = (format: 'pdf' | 'html') => {
    const selectedUserIds = Array.isArray(filters.userId)
      ? filters.userId
      : filters.userId
        ? [filters.userId]
        : [];
    const usersLabel =
      filters.userMode === 'single' && selectedUserIds.length === 1
        ? users.find((u: any) => u.id === selectedUserIds[0])?.name || '1 User'
        : filters.userMode === 'multiple' && selectedUserIds.length > 0
          ? `${selectedUserIds.length} Selected Users`
          : 'All Permitted Users';

    const roleLabel = filters.role
      ? roleOptions.find((r) => r.value === filters.role)?.label || filters.role
      : undefined;
    const departmentLabel = filters.departmentId
      ? departmentOptions.find((d) => d.value === filters.departmentId)?.label || filters.departmentId
      : undefined;
    const supervisorLabel = filters.supervisorId
      ? supervisorOptions.find((s) => s.value === filters.supervisorId)?.label || filters.supervisorId
      : undefined;

    const officeId = filters.officeId || filters.branchId;
    const officeLabel = officeId
      ? users.find((u: any) => u.office?.id === officeId || u.officeId === officeId)?.office?.name || 'Selected Office'
      : undefined;

    return {
      format,
      filters: apiFilters,
      filterSummary: {
        usersLabel,
        ...(roleLabel ? { roleLabel } : {}),
        ...(departmentLabel ? { departmentLabel } : {}),
        ...(supervisorLabel ? { supervisorLabel } : {}),
        ...(officeLabel ? { officeLabel } : {}),
      },
    };
  };

  const runExport = async (format: 'pdf' | 'html') => {
    if (exportLockRef.current) return;
    exportLockRef.current = true;
    setExportingMode(format);

    try {
      const payload = buildExportPayload(format);
      const blobData = await exportSummaryReport(payload);
      const dateSuffix = filters.startDate || Date.now();

      if (format === 'html') {
        downloadBlobFile(
          blobData,
          `Seeakk_Summary_Report_Interactive_${dateSuffix}.html`,
          'text/html;charset=utf-8;',
        );
        return;
      }

      const htmlText = await blobData.text();
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.open();
        printWindow.document.write(htmlText);
        printWindow.document.close();
      } else {
        openPrintableHtmlFallbackIframe(htmlText);
      }
    } catch (error: any) {
      const message = await extractExportErrorMessage(error);
      toast.error(message);
    } finally {
      exportLockRef.current = false;
      setExportingMode(null);
    }
  };

  return (
    <ReportPageShell
      title="Summary Reports"
      description="Accurate, timezone-aligned employee working hours, follow-ups, lead updates, calls, and chronological activity timeline."
      icon={<BarChart3 className="text-emerald-600" size={20} />}
      filters={<ReportFiltersBar filters={filters} setFilters={setFilters} />}
      onPrintPdf={() => void runExport('pdf')}
      onExportInteractive={() => void runExport('html')}
      isExportingPdf={exportingMode === 'pdf'}
      isExportingInteractive={exportingMode === 'html'}
    >
      <EmployeeActivitySummaryView
        data={data}
        isLoading={isLoading}
        isFetching={isFetching}
        isError={isError}
        hasAppliedFilters={hasAppliedFilters}
        onRetry={() => void refetch()}
        timelinePage={timelinePage}
        onTimelinePageChange={setTimelinePage}
      />
    </ReportPageShell>
  );
};

export default ManagementSummaryPage;
