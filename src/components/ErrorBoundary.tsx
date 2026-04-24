import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      const isQuotaError = this.state.error?.message.includes('Quota exceeded') || 
                           this.state.error?.message.includes('resource-exhausted');

      return (
        <div className="min-h-screen flex items-center justify-center bg-bg text-text-primary p-8">
          <div className="max-w-md w-full space-y-4">
            <h1 className="text-2xl font-mono uppercase tracking-widest text-red-500">
              {isQuotaError ? 'Bandwidth Scarcity' : 'System Error'}
            </h1>
            <p className="text-text-secondary font-sans">
              {isQuotaError
                ? "The laboratory has exceeded its daily free compute quota. This usually resets within 24 hours at 00:00 PST."
                : "An unexpected error occurred in the studio environment."}
            </p>
            {isQuotaError ? (
              <div className="bg-surface p-4 rounded border border-border space-y-2">
                <p className="text-[10px] font-mono text-text-muted uppercase tracking-widest leading-relaxed">
                  Detailed quota information can be found in the Firebase Console. You may need to wait for the daily reset or consider optimizing data retrieval patterns in non-production environments.
                </p>
                <a
                  href="https://firebase.google.com/pricing#cloud-firestore"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block text-[10px] font-mono text-blue-400 hover:text-blue-300 underline uppercase"
                >
                   View Pricing & Limits
                </a>
              </div>
            ) : (
              <pre className="bg-surface p-4 rounded border border-border overflow-auto text-xs font-mono text-text-muted">
                {this.state.error?.message}
              </pre>
            )}
            <button
              onClick={() => window.location.reload()}
              className="tech-button w-full py-2 font-mono uppercase text-xs tracking-widest transition-colors"
            >
              Restart Environment
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
