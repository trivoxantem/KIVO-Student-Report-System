import { Link } from "@tanstack/react-router";
import { AlertCircle } from "lucide-react";

export function ApiErrorMessage({ error, className = "" }) {
  if (!error) return null;
  return (
    <div
      role="alert"
      className={`rounded-xl border border-rose-400/20 bg-rose-400/[0.06] px-4 py-3 text-[0.78rem] text-rose-200 ${className}`}
    >
      <div className="flex items-start gap-2">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <p>{error.message || "The request failed. Please try again."}</p>
          {error.status === 401 && (
            <Link
              to="/login"
              className="mt-1 inline-block font-medium text-primary underline-offset-4 hover:underline"
            >
              Sign in to KIVO
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

export function ApiLoading({ label = "Loading from Django…" }) {
  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-card/60 px-4 py-3 text-[0.78rem] text-muted-foreground"
    >
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      {label}
    </div>
  );
}
