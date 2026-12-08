import { useTranslation } from "react-i18next";
export function PdfViewer({ src }: { src: string }) {
  const { t } = useTranslation();
  if (!src)
    return (
      <p role="alert" className="p-6">
        {t("learnerExperience.missingContent")}
      </p>
    );
  return (
    <div className="bg-slate-50">
      <a
        href={src}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-block p-4 font-medium text-indigo-700 underline"
      >
        {t("learnerExperience.openDocument")}
      </a>
      <iframe
        src={src}
        title={t("player.lessonDocument")}
        className="h-[60vh] w-full"
      />
    </div>
  );
}
