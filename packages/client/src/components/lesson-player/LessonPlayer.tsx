import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getEmbeddedVideoUrl } from "@shared/video-source";
import { VideoPlayer, type PlaybackCheckpoint } from "./VideoPlayer";
import { PdfViewer } from "./PdfViewer";
import { ArticleReader } from "./ArticleReader";

export interface LessonInput {
  id: string;
  title: string;
  description?: string;
  contentType?: string;
  content_type?: string;
  content?: string;
  contentUrl?: string;
  content_url?: string;
  contentText?: string;
  content_text?: string;
  duration?: number;
  moduleTitle?: string;
  captionsUrl?: string;
  captions_url?: string;
  captionsLanguage?: string;
  captions_language?: string;
  transcriptText?: string;
  transcript_text?: string;
}
export interface SavedLessonProgress {
  position_seconds?: number;
  duration_seconds?: number;
  watched_seconds?: number;
  review_acknowledged?: boolean;
  is_completed?: boolean;
}
interface Props {
  lesson: LessonInput;
  isCompleted: boolean;
  onComplete: (timeSpentSec?: number) => void;
  saving?: boolean;
  progress?: SavedLessonProgress;
  onCheckpoint: (data: PlaybackCheckpoint) => Promise<void>;
  onReloadMedia?: () => Promise<void>;
  scormPackageId?: string;
}
export function LessonPlayer({
  lesson,
  isCompleted,
  onComplete,
  saving,
  progress,
  onCheckpoint,
  onReloadMedia,
  scormPackageId,
}: Props) {
  const { t } = useTranslation();
  const type = lesson.contentType ?? lesson.content_type ?? "text";
  const rawUrl =
    lesson.contentUrl ?? lesson.content_url ?? lesson.content ?? "";
  const url = /^(https?:\/\/|\/api\/v1\/learner-media\/|\/uploads\/)/i.test(
    rawUrl,
  )
    ? rawUrl
    : "";
  const text =
    lesson.contentText ??
    lesson.content_text ??
    (type === "text" || type === "slide" ? lesson.content : "") ??
    "";
  const transcript = lesson.transcriptText ?? lesson.transcript_text;
  const embedded = Boolean(getEmbeddedVideoUrl(url));
  const nativeVideo = type === "video" && !embedded;
  const [acknowledged, setAcknowledged] = useState(
    Boolean(progress?.review_acknowledged),
  );
  const [ackSaving, setAckSaving] = useState(false);
  const [ackError, setAckError] = useState(false);
  const started = useRef(Date.now());
  const supported =
    ["video", "document", "text", "slide", "link", "embed"].includes(type) &&
    (["text", "slide"].includes(type) ? !!text.trim() : !!url);
  const ready = nativeVideo
    ? Number(progress?.duration_seconds) > 0 &&
      Number(progress?.watched_seconds) >=
        Number(progress?.duration_seconds) * 0.9
    : acknowledged;
  return (
    <section className="space-y-5" aria-labelledby="lesson-title">
      {lesson.moduleTitle && (
        <p className="text-sm font-medium text-slate-600">
          {lesson.moduleTitle}
        </p>
      )}
      <h2
        id="lesson-title"
        tabIndex={-1}
        className="text-xl font-semibold text-slate-900"
      >
        {lesson.title}
      </h2>
      {lesson.description && (
        <p className="text-sm text-slate-600">{lesson.description}</p>
      )}
      <div className="overflow-hidden rounded-xl border border-slate-200">
        {type === "video" ? (
          <VideoPlayer
            src={url}
            title={lesson.title}
            position={Number(progress?.position_seconds || 0)}
            captionsUrl={lesson.captionsUrl ?? lesson.captions_url}
            captionsLanguage={
              lesson.captionsLanguage ?? lesson.captions_language
            }
            onCheckpoint={onCheckpoint}
            onReloadMedia={onReloadMedia}
          />
        ) : type === "document" ? (
          <PdfViewer src={url} />
        ) : type === "text" || type === "slide" ? (
          <ArticleReader text={text} />
        ) : type === "link" || type === "embed" ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block p-6 text-indigo-700 underline"
          >
            {t("learnerExperience.openResource")}
          </a>
        ) : type === "scorm" && scormPackageId ? (
          <Link
            className="inline-block p-6 text-indigo-700 underline"
            to={`/scorm/${scormPackageId}`}
          >
            {t("learnerExperience.launchScorm")}
          </Link>
        ) : (
          <p role="alert" className="p-6 text-slate-700">
            {t("learnerExperience.unsupported")}
          </p>
        )}
      </div>
      {transcript && (
        <details className="rounded-xl border border-slate-200 p-4">
          <summary className="cursor-pointer font-medium">
            {t("learnerExperience.transcript")}
          </summary>
          <div className="mt-3 whitespace-pre-wrap break-words text-slate-700">
            {transcript}
          </div>
        </details>
      )}
      <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
        <p>
          {nativeVideo
            ? t("learnerExperience.videoRule")
            : type === "scorm"
              ? t("learnerExperience.scormRule")
              : t("learnerExperience.reviewRule")}
        </p>
        {!nativeVideo && supported && !isCompleted && (
          <label className="mt-3 flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              checked={acknowledged}
              disabled={ackSaving}
              onChange={async (e) => {
                const checked = e.target.checked;
                setAckSaving(true);
                setAckError(false);
                try {
                  await onCheckpoint({ review_acknowledged: checked });
                  setAcknowledged(checked);
                } catch {
                  setAckError(true);
                } finally {
                  setAckSaving(false);
                }
              }}
            />
            {t("learnerExperience.reviewed")}
          </label>
        )}
        {ackError && <p role="alert">{t("learnerExperience.saveFailed")}</p>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
        <p role="status" className="text-sm text-slate-700">
          {isCompleted
            ? t("player.completed")
            : t("learnerExperience.completionHint")}
        </p>
        {!isCompleted && supported && (
          <button
            type="button"
            disabled={saving || ackSaving || !ready}
            onClick={() =>
              onComplete(Math.round((Date.now() - started.current) / 1000))
            }
            className="min-h-11 rounded-lg bg-indigo-700 px-5 py-2.5 font-medium text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? t("player.saving") : t("player.markComplete")}
          </button>
        )}
      </div>
    </section>
  );
}
