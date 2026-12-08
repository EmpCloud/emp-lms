import { useTranslation } from "react-i18next";
import { AlertTriangle, RefreshCw } from "lucide-react";

interface PageQueryErrorProps {
  title: string;
  error?: any;
  onRetry: () => void;
}

export default function PageQueryError({ title, error, onRetry }: PageQueryErrorProps) {
  const { t } = useTranslation();
  const status = error?.response?.status;
  const detail = status
    ? t("application.httpError", { status })
    : t("application.backendUnavailable");

  return (
    <div role="alert" className="mx-auto my-10 max-w-xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
      <AlertTriangle className="mx-auto h-10 w-10 text-amber-700" aria-hidden="true" />
      <h1 className="mt-3 text-lg font-semibold text-amber-950">{title}</h1>
      <p className="mt-2 text-sm text-amber-800">{detail}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-5 inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-white px-4 py-2 text-sm font-medium text-amber-900 hover:bg-amber-100"
      >
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        {t("common.retry")}</button>
    </div>
  );
}
