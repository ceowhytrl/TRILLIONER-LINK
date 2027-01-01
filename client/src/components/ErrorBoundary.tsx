import { cn } from "@/lib/utils";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Keep technical details in the console for debugging; never show a raw
    // stack trace to users in production.
    console.error("TRILLIONER LINK error:", error, info);
  }

  render() {
    if (this.state.hasError) {
      const showDetails = import.meta.env.DEV && this.state.error?.stack;
      return (
        <div className="flex items-center justify-center min-h-screen p-4 bg-background text-foreground">
          <div className="flex w-full max-w-md flex-col items-center rounded-xl border border-border bg-card p-8 text-center text-card-foreground shadow-lg">
            <AlertTriangle size={48} className="text-destructive mb-4 flex-shrink-0" aria-hidden="true" />

            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-sm text-muted-foreground mb-6">
              Sorry, this page ran into a problem. Reloading usually fixes it. If it keeps
              happening, head back home and try again in a little while.
            </p>

            {showDetails ? (
              <div className="p-4 w-full rounded bg-muted overflow-auto mb-6 text-left">
                <pre className="text-xs text-muted-foreground whitespace-break-spaces">
                  {this.state.error?.stack}
                </pre>
              </div>
            ) : null}

            <div className="flex flex-wrap justify-center gap-3">
              <button
                onClick={() => window.location.reload()}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-lg",
                  "bg-primary text-primary-foreground",
                  "hover:opacity-90 cursor-pointer"
                )}
              >
                <RotateCcw size={16} aria-hidden="true" />
                Reload
              </button>
              <button
                onClick={() => {
                  window.location.href = "/";
                }}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-lg",
                  "border border-border bg-secondary/30 text-foreground",
                  "hover:bg-secondary/50 cursor-pointer"
                )}
              >
                <Home size={16} aria-hidden="true" />
                Go home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
