import React from 'react';
import { RefreshCw } from 'lucide-react';
import useDashboardStore from '../../store/useDashboardStore';

interface LoadErrorProps {
  /** "Couldn't load …" */
  what: string;
  onRetry: () => void;
  className?: string;
}

/** In place of a widget's content when it could not be loaded: never a 0, an empty chart or endless loading. */
export const LoadError: React.FC<LoadErrorProps> = ({ what, onRetry, className = '' }) => (
  <div role="alert" className={`ui-empty flex-col gap-3 ${className}`}>
    <p>Couldn&apos;t load {what}.</p>
    <button type="button" onClick={onRetry} className="ui-btn ui-btn-secondary">
      <RefreshCw className="h-4 w-4" aria-hidden="true" />
      Retry
    </button>
  </div>
);

/** True if this part of the dashboard summary, or all of it, could not be loaded */
export const useWidgetFailed = (widget: string): boolean =>
  useDashboardStore((state) => state.error !== null || state.failedWidgets.includes(widget));

export const retryDashboard = (): void => void useDashboardStore.getState().fetchDashboardData();
