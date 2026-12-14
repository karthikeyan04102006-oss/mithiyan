import { Component } from "react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error?.message || "Unexpected rendering error" };
  }

  componentDidCatch(error, info) {
    console.error("ProofLens ErrorBoundary caught:", error, info);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback !== undefined) {
        return this.props.fallback;
      }
      return (
        <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] p-8 text-center space-y-4 shadow-sm">
            <div className="text-xl font-bold text-[var(--text-primary)]">
              Proof<span className="text-[var(--green-accent)]">Lens</span>
            </div>
            <p className="text-sm text-[var(--text-secondary)]">
              Something went wrong while rendering this view ({this.state.errorMessage}).
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="sb-btn-primary px-6 py-2.5 text-sm"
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
