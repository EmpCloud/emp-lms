import { useTranslation } from "react-i18next";

export function ArticleReader({ text }: { text: string }) {
  const { t } = useTranslation();
  if (!text)
    return (
      <p role="alert" className="p-6 text-slate-700">
        {t("player.noTextContent")}
      </p>
    );
  return (
    <div
      role="region"
      aria-labelledby="lesson-title"
      tabIndex={0}
      className="prose prose-sm max-h-[60vh] max-w-none overflow-y-auto whitespace-pre-wrap break-words px-6 py-5 text-slate-800"
    >
      {text.split("\n").map((line, index) => (
        <p key={index} className="my-2 leading-relaxed">
          {line}
        </p>
      ))}
    </div>
  );
}
