import React, { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      let parsedError = this.state.errorMessage;
      try {
        const json = JSON.parse(this.state.errorMessage) as { error?: string; path?: string };
        if (json.error) {
          parsedError = `${json.error}${json.path ? ` (${json.path})` : ''}`;
        }
      } catch {
        // Plain text error
      }

      const isStaleBundleError =
        /resolveDispatcher|Invalid hook call|useState|useEffect|Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(
          this.state.errorMessage,
        );

      const handleHardReload = () => {
        try {
          const url = new URL(window.location.href);
          url.searchParams.set('_r', String(Date.now()));
          window.location.replace(url.toString());
        } catch {
          window.location.reload();
        }
      };

      return (
        <div className="min-h-screen bg-[#F7F7F5] dark:bg-[#111110] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#141413] dark:text-[#F4F4F0]">
              Something interrupted your session
            </h2>
            <p className="text-sm text-[#686763] dark:text-[#A1A19B] leading-relaxed break-words">
              {isStaleBundleError
                ? 'A fresh app update was loaded. Tap below to reload your session.'
                : parsedError}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleHardReload}
                className="px-4 py-2 text-sm font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg hover:bg-[#2A2A28] dark:hover:bg-white transition-colors"
              >
                Reload Shapes
              </button>
              {!isStaleBundleError && (
                <button
                  type="button"
                  onClick={() => this.setState({ hasError: false, errorMessage: '' })}
                  className="px-4 py-2 text-sm font-medium border border-[#E4E4E0] dark:border-[#2A2A27] text-[#141413] dark:text-[#F4F4F0] rounded-lg hover:bg-[#F7F7F5] dark:hover:bg-[#232320] transition-colors"
                >
                  Return to Shapes
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
