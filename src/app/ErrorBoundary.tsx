import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RotateCw, TriangleAlert } from 'lucide-react';
import { kvSet } from '@/lib/storage';
import { settings } from '@/lib/settings';

/**
 * Catches a crashing tool so the rest of the app keeps working (one pane, or the whole window as a
 * last resort). The last error is kept in kv `last-error` for diagnosis.
 */
export class ErrorBoundary extends Component<{ children: ReactNode; whole?: boolean; resetKey?: string }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    void kvSet('last-error', { at: new Date().toISOString(), message: error.message, stack: error.stack?.slice(0, 2000), component: info.componentStack?.slice(0, 2000) }).catch(() => {});
  }

  componentDidUpdate(prev: { resetKey?: string }) {
    // navigating elsewhere clears the error
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    const e = this.state.error;
    if (!e) return this.props.children;
    const tr = settings.get().lang === 'tr';
    return (
      <div className={this.props.whole ? 'grid h-full place-items-center p-6' : 'grid min-h-64 flex-1 place-items-center p-6'}>
        <div className="flex max-w-md flex-col items-center gap-3 text-center">
          <TriangleAlert size={28} className="text-warn" />
          <p className="text-sm font-medium">{tr ? 'Bu bölümde bir sorun oluştu' : 'Something went wrong here'}</p>
          <p className="break-all font-mono text-2xs text-faint">{e.message}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => this.setState({ error: null })} className="flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-accent-fg">
              <RotateCw size={13} /> {tr ? 'Tekrar dene' : 'Try again'}
            </button>
            {this.props.whole && (
              <button type="button" onClick={() => location.reload()} className="h-8 rounded-md border border-line px-3 text-xs">
                {tr ? 'Yeniden yükle' : 'Reload'}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
