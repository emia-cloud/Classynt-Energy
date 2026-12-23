import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || error?.name || 'Unexpected error';
    return { hasError: true, errorMessage: raw.slice(0, 180) };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Handled gracefully with reload recovery UI
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-6 text-center text-ink">
          <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-8 shadow-sm">
            <h1 className="font-display text-xl font-semibold text-ink">
              Page needs a quick refresh
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              A temporary network hiccup or updated build interrupted this view. Tap below to reload cleanly.
            </p>
            {this.state.errorMessage && (
              <p className="mt-3 rounded-xl border border-line bg-well px-3 py-2 font-mono text-[11px] text-muted break-words">
                {this.state.errorMessage}
              </p>
            )}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-ink px-6 text-sm font-medium text-canvas cursor-pointer"
              >
                Reload Page
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    window.sessionStorage.removeItem('classynt_chunk_reload_at');
                  } catch {
                    // ignore
                  }
                  window.location.assign('/');
                }}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-line bg-well px-5 text-sm font-medium text-ink cursor-pointer"
              >
                Go Home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

interface SectionErrorBoundaryProps {
  children: ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  resetKey?: string | number;
  className?: string;
}

interface SectionErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Local boundary for heavy optional sections (3D Showroom, inline 3D viewer)
 * so a WebGL or mobile chunk hiccup never replaces the entire storefront.
 */
export class SectionErrorBoundary extends Component<
  SectionErrorBoundaryProps,
  SectionErrorBoundaryState
> {
  state: SectionErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): SectionErrorBoundaryState {
    const raw = error?.message || error?.name || 'Unable to load this section';
    return { hasError: true, errorMessage: raw.slice(0, 160) };
  }

  componentDidUpdate(prevProps: SectionErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Keep failure isolated to this section
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className={`flex flex-col items-center justify-center rounded-3xl border border-line bg-well px-6 py-12 text-center ${
            this.props.className ?? ''
          }`}
        >
          <p className="font-display text-base font-semibold text-ink">{this.props.title}</p>
          <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-muted">
            {this.props.description}
          </p>
          {this.state.errorMessage && (
            <p className="mt-2.5 max-w-sm rounded-lg border border-line bg-surface px-2.5 py-1.5 font-mono text-[10px] text-muted break-words">
              {this.state.errorMessage}
            </p>
          )}
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {this.props.actionLabel && this.props.onAction && (
              <button
                type="button"
                onClick={this.props.onAction}
                className="min-h-[40px] rounded-full bg-ink px-5 text-xs font-medium text-canvas cursor-pointer"
              >
                {this.props.actionLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              className="min-h-[40px] rounded-full border border-line bg-surface px-4 text-xs font-medium text-ink cursor-pointer"
            >
              Try Again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
