import { Loader2 } from "lucide-react";

export default function LoadingSpinner() {
  return (
    <div role="status" aria-live="polite" className="flex min-h-[40vh] w-full flex-col items-center justify-center gap-3 p-6">
      <Loader2 className="h-8 w-8 animate-spin text-brand-600" aria-hidden="true" />
      <p className="text-sm font-medium text-gray-600">Loading page…</p>
    </div>
  );
}
