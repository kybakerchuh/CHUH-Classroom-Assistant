import React, { Component, ErrorInfo, ReactNode } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';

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
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  private handleSignOut = async (): Promise<void> => {
    await signOut(auth);
    this.setState({ hasError: false, errorMessage: '' });
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      let friendlyMessage = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage) as {
          error?: string;
          operationType?: string;
        };
        if (parsed.error) {
          friendlyMessage = `${parsed.error} (during ${parsed.operationType || 'sync'})`;
        }
      } catch {
        // Not JSON error string
      }

      return (
        <div className="min-h-screen bg-black text-neutral-100 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-neutral-950 border border-rose-500/40 rounded-2xl p-6 space-y-4">
            <h2 className="text-xl font-bold text-rose-300">Sync or Permission Error</h2>
            <p className="text-sm text-neutral-300 leading-relaxed">
              {friendlyMessage}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={this.handleReset}
                className="px-4 py-2 bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-sm rounded-xl transition-colors"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={() => void this.handleSignOut()}
                className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 font-semibold text-sm rounded-xl border border-neutral-700 transition-colors"
              >
                Switch Account
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
