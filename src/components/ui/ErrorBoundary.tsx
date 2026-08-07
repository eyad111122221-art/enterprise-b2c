import { AlertCircle, RefreshCw } from "lucide-react";
import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorKey: number;
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null, errorKey: 0 };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorKey: Date.now() };
  }

  componentDidCatch(error: Error, info: { componentStack: string }) {
    console.error("ErrorBoundary caught:", error, info.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorKey: this.state.errorKey + 1 });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 text-center">
          <div className="w-14 h-14 rounded-2xl bg-error-50 flex items-center justify-center mb-4">
            <AlertCircle className="w-7 h-7 text-error-500" />
          </div>
          <p className="font-semibold text-secondary-700">Something went wrong</p>
          <p className="text-sm text-secondary-400 mt-1 max-w-md">
            {this.state.error?.message ?? "An unexpected error occurred while rendering this page."}
          </p>
          <button
            onClick={this.handleReset}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 bg-primary-500 text-white rounded-lg text-sm font-semibold hover:bg-primary-600 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Try Again
          </button>
        </div>
      );
    }
    return <div key={this.state.errorKey}>{this.props.children}</div>;
  }
}
