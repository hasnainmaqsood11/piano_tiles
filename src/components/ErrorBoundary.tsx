import { Component, type ReactNode } from 'react';

/** Last line of defence: explain, and offer a way back in. Progress is already saved. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { message: string | null }> {
  state = { message: null as string | null };

  static getDerivedStateFromError(error: unknown) {
    return { message: error instanceof Error ? error.message : String(error) };
  }

  render() {
    if (this.state.message === null) return this.props.children;
    return (
      <div role="alert" className="grid h-full place-items-center p-6 text-center">
        <div className="panel max-w-sm p-6">
          <h1 className="font-neon text-2xl">The game stopped</h1>
          <p className="mt-2 text-soft">Your scores and progress are saved. Reload to keep playing.</p>
          <p className="mt-2 text-sm break-words text-soft">{this.state.message}</p>
          <button type="button" className="key mt-5 min-h-13 w-full font-semibold" onClick={() => window.location.assign('/')}>
            Reload the game
          </button>
        </div>
      </div>
    );
  }
}
