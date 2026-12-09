import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";

export default function LoadingSpinner() {
  const { t } = useTranslation(undefined, { useSuspense: false });
  return (
    <div role="status" aria-live="polite" className="flex min-h-[40vh] w-full flex-col items-center justify-center gap-3 p-6">
      <Loader2 className="h-8 w-8 animate-spin text-brand-600" aria-hidden="true" />
      <p className="text-sm font-medium text-gray-600">{t("application.loadingPage", { defaultValue: "Loading page…" })}</p>
    </div>
  );
}
