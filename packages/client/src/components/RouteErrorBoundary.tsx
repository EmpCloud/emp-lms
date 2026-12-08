import { useTranslation } from "react-i18next";
import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

interface State {
  error: Error | null;
}

export default class RouteErrorBoundary extends React.Component<
  { children: React.ReactNode; resetKey: string },
  State
> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("Route rendering failed", error, info);
  }

  componentDidUpdate(previous: Readonly<{ children: React.ReactNode; resetKey: string }>) {
    if (previous.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return <LocalizedRouteError onRetry={() => this.setState({ error: null })} />;
  }
}

function LocalizedRouteError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
      <div className="m-6 flex min-h-64 flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
        <AlertTriangle className="h-10 w-10 text-red-600" />
        <h1 className="mt-4 text-lg font-semibold text-gray-900">{t("application.pageErrorTitle")}</h1>
        <p className="mt-2 max-w-xl text-sm text-gray-600">
          {t("application.pageErrorBody")}
        </p>
        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
          >
            <RefreshCw className="h-4 w-4" /> {t("common.retry")}
          </button>
          <a href="/dashboard" className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700">
            {t("misc.backToDashboard")}
          </a>
        </div>
      </div>
    );
}
