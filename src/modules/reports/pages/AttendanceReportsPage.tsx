import React, { useMemo, useRef, useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import ReportPageShell from '../shared/ReportPageShell';
import ReportFiltersBar from '../shared/ReportFiltersBar';
import ReportPagination from '../shared/ReportPagination';
import { createDefaultReportFilters } from '../shared/reportFilterDefaults';
import { buildApiFilters, useReportMetaOptions, useReportUsers } from '../shared/useReportUsers';
import AttendanceActivitySection from '../summary/components/AttendanceActivitySection';
import { exportAttendanceReport, fetchAttendanceSummary } from '../../../services/summaryReports.api';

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

  // Replace onload="window.print()" so parent triggers print deterministically after load
  const cleanHtml = html.replace('onload="window.print()"', '');
  iframeDoc.open();
  iframeDoc.write(cleanHtml);
  iframeDoc.close();

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1000);
  };

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      cleanup();
    }
  }, 150);
};

const extractExportErrorMessage = async (error: any): Promise<string> => {
  const data = error?.response?.data;
  if (data instanceof Blob) {
    try {
      const text = await data.text();
      const parsed = JSON.parse(text);
      if (parsed?.message) return parsed.message;
    } catch {
      // fallback
    }
  }
  return error?.response?.data?.message || error?.message || 'Failed to export attendance report.';
};

const AttendanceReportsPage: React.FC = () => {
  const [filters, setFilters] = useState(createDefaultReportFilters());
  const [exportingMode, setExportingMode] = useState<'csv' | 'pdf' | 'html' | null>(null);
  const exportLockRef = useRef(false);

  const { data: users = [] } = useReportUsers();
  const { roleOptions, departmentOptions, supervisorOptions } = useReportMetaOptions();
  const apiFilters = useMemo(() => buildApiFilters(filters, users), [filters, users]);

  const attendanceQuery = useQuery({
    queryKey: ['summary-attendance', apiFilters],
    queryFn: () => fetchAttendanceSummary(apiFilters),
  });

  const buildFullExportPayload = (format: 'csv' | 'pdf' | 'html') => {
    // Strip UI pagination fields so export always reflects the complete filtered dataset
    const { page: _page, limit: _limit, ...exportFilterParams } = apiFilters;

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
      filters: {
        ...exportFilterParams,
        filterSummary: {
          usersLabel,
          roleLabel,
          departmentLabel,
          supervisorLabel,
          officeLabel,
        },
      },
    };
  };

  const runExport = async (format: 'csv' | 'pdf' | 'html') => {
    if (exportLockRef.current) return;
    exportLockRef.current = true;
    setExportingMode(format);

    try {
      const payload = buildFullExportPayload(format);
      const blobData = await exportAttendanceReport(payload);
      const dateSuffix = filters.startDate || Date.now();

      if (format === 'csv') {
        downloadBlobFile(blobData, `attendance-report-${dateSuffix}.csv`, 'text/csv;charset=utf-8;');
        return;
      }

      if (format === 'html') {
        downloadBlobFile(
          blobData,
          `Seeakk_Attendance_Report_Interactive_${dateSuffix}.html`,
          'text/html;charset=utf-8;',
        );
        return;
      }

      // Print / PDF: render full multi-page HTML document across all matching records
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
      title="Attendance Reports"
      description="Attendance check-in/out records and status history for the selected users and period."
      icon={<CalendarCheck className="text-emerald-600" size={20} />}
      filters={<ReportFiltersBar filters={filters} setFilters={setFilters} />}
      onExportCsv={() => void runExport('csv')}
      onPrintPdf={() => void runExport('pdf')}
      onExportInteractive={() => void runExport('html')}
      isExportingCsv={exportingMode === 'csv'}
      isExportingPdf={exportingMode === 'pdf'}
      isExportingInteractive={exportingMode === 'html'}
    >
      <div className="space-y-4">
        <AttendanceActivitySection filters={apiFilters} />
        <ReportPagination
          page={filters.page || 1}
          totalPages={attendanceQuery.data?.pagination?.totalPages}
          onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
        />
      </div>
    </ReportPageShell>
  );
};

export default AttendanceReportsPage;
