import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected rendering error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen w-screen flex flex-col items-center justify-center bg-app text-text-primary p-6 text-center">
          <AlertTriangle className="w-8 h-8 text-status-error mb-3" />
          <h1 className="text-base font-semibold">DevX tool Workbench Error</h1>
          <p className="mt-1 text-xs text-text-secondary max-w-md font-mono">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-accent-primary text-[#0D1117]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reload Workbench</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
