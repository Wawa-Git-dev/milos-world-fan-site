import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Milo’s World crashed:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="grid min-h-dvh place-items-center bg-night-950 p-8 text-center text-moon">
        <div className="max-w-md">
          <img src="/assets/milo-avatar-256.jpg" alt="" className="mx-auto mb-6 size-24 rounded-full" />
          <h1 className="font-display text-3xl font-extrabold">Something broke in Milo’s World.</h1>
          <p className="mt-3 text-moon/70">Reload the page, or head straight to the channel while we tidy up.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button className="btn-moon" onClick={() => location.reload()}>Reload</button>
            <a className="btn-ghost" href="https://www.youtube.com/@Milosworldus">Open YouTube</a>
          </div>
        </div>
      </div>
    );
  }
}
