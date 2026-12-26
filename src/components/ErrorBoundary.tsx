import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected error occurred.' };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 bg-[#0b1016] text-stone-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#131b24] border border-white/10 p-6 rounded-sm text-center space-y-4">
            <h1 className="font-display text-2xl tracking-wide text-amber-400">REAL DHAKA CITY</h1>
            <p className="text-sm text-stone-300">
              Something went wrong while loading the scene. Your local save is preserved.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-amber-500 text-stone-950 font-semibold text-sm rounded-sm hover:bg-amber-400 cursor-pointer"
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
