import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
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
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-full bg-ink px-6 text-sm font-medium text-canvas cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
