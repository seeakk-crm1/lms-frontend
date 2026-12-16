import { Component, ErrorInfo, ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import { isChunkLoadError, requestFreshAppReload } from '../utils/chunkLoadRecovery';

type Props = {
  children: ReactNode;
};

type State = {
  error: unknown;
};

export default class ChunkLoadBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: unknown): State {
    return { error };
  }

  componentDidCatch(error: unknown, errorInfo: ErrorInfo) {
    if (isChunkLoadError(error)) {
      requestFreshAppReload();
      return;
    }

    console.error('Unhandled React render error', error, errorInfo);
  }

  render() {
    if (!this.state.error) return this.props.children;

    const isChunkError = isChunkLoadError(this.state.error);

    return (
      <div className="glass-page ui-backdrop min-h-screen px-4 text-ink">
        <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center text-center">
          <div className="ui-icon-tile mb-5 h-14 w-14">
            <RefreshCw className="h-6 w-6" />
          </div>
          <h1 className="ui-page-title">
            {isChunkError ? 'Updating app' : 'Something went wrong'}
          </h1>
          <p className="mt-3 text-sm leading-6 text-ink-soft">
            {isChunkError
              ? 'A newer version is available. Refresh once to load the latest files.'
              : 'Refresh the page and try again.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="ui-btn ui-btn-primary mt-6 gap-2"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>
      </div>
    );
  }
}
