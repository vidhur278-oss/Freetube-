import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
    };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error in FreeTube component tree:', error, errorInfo);
    try {
      (window as any).Android?.hideSplashScreen?.();
    } catch {}
  }

  private handleReset = () => {
    try {
      localStorage.removeItem('freetube_videos');
    } catch {}
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6 text-center select-none">
          <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 mb-6 shadow-xl shadow-red-500/5">
            <AlertTriangle className="w-8 h-8" />
          </div>

          <h1 className="text-2xl font-bold tracking-tight mb-2">FreeTube Recovery</h1>
          <p className="text-sm text-slate-400 max-w-sm mb-6 leading-relaxed">
            The application encountered an unexpected display issue. Your personal data, history, and subscriptions are safe.
          </p>

          {this.state.error?.message && (
            <div className="w-full max-w-md bg-slate-900/80 border border-slate-800 rounded-xl p-3 mb-6 text-left">
              <p className="text-xs font-mono text-slate-400 break-all line-clamp-3">
                {this.state.error.message}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={this.handleReset}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-semibold transition-all shadow-lg shadow-red-500/20 active:scale-95 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload App
            </button>
            <button
              onClick={() => {
                this.setState({ hasError: false, error: null });
              }}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold transition-all border border-slate-700/60 active:scale-95 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              Try Dismissing
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
