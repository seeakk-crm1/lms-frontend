import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface ReportPaginationProps {
  page: number;
  totalPages?: number;
  onPageChange: (page: number) => void;
}

const ReportPagination: React.FC<ReportPaginationProps> = ({ page, totalPages = 1, onPageChange }) => {
  if (!totalPages || totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between pt-2 border-t border-line print:hidden">
      <p className="text-xs text-ink-faint">
        Page <span className="font-semibold text-gray-800">{page}</span> of <span className="font-semibold text-gray-800">{totalPages}</span>
      </p>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="ui-btn ui-btn-secondary h-8 min-h-8 px-3 gap-1"
        >
          <ChevronLeft size={13} />
          <span>Previous</span>
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="ui-btn ui-btn-secondary h-8 min-h-8 px-3 gap-1"
        >
          <span>Next</span>
          <ChevronRight size={13} />
        </button>
      </div>
    </div>
  );
};

export default ReportPagination;
