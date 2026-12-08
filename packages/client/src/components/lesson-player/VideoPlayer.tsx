import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { getEmbeddedVideoUrl } from "@shared/video-source";

export interface PlaybackCheckpoint {
  position_seconds?: number;
  duration_seconds?: number;
  watched_delta?: number;
  playback_rate?: number;
  review_acknowledged?: boolean;
}
interface Props {
  src: string;
  title?: string;
  position?: number;
  captionsUrl?: string;
  captionsLanguage?: string;
  onCheckpoint?: (data: PlaybackCheckpoint) => Promise<void>;
  onReloadMedia?: () => Promise<void>;
}

export function VideoPlayer({
  src,
  title,
  position = 0,
  captionsUrl,
  captionsLanguage = "en",
  onCheckpoint,
  onReloadMedia,
}: Props) {
  const { t } = useTranslation();
  const video = useRef<HTMLVideoElement>(null);
  const lastVideo = useRef<HTMLVideoElement | null>(null);
  const pending = useRef(0);
  const lastTime = useRef<number | null>(null);
  const inFlight = useRef(false);
  const saveRef = useRef(onCheckpoint);
  saveRef.current = onCheckpoint;
  const [failed, setFailed] = useState(false);
  const [mediaFailed, setMediaFailed] = useState(false);
  const [saved, setSaved] = useState(false);
  const save = async () => {
    const el = video.current || lastVideo.current;
    if (
      !el ||
      !Number.isFinite(el.duration) ||
      inFlight.current ||
      !saveRef.current
    )
      return;
    inFlight.current = true;
    const delta = Math.min(15, pending.current);
    try {
      await saveRef.current({
        position_seconds: el.currentTime,
        duration_seconds: el.duration,
        watched_delta: delta,
        playback_rate: Math.min(2, Math.max(0.25, el.playbackRate)),
      });
      pending.current = Math.max(0, pending.current - delta);
      setFailed(false);
      setSaved(true);
    } catch {
      setFailed(true);
    } finally {
      inFlight.current = false;
    }
  };
  const flush = useRef(save);
  flush.current = save;
  useEffect(() => {
    lastVideo.current = video.current;
    const timer = window.setInterval(() => {
      void flush.current();
    }, 5000);
    const hide = () => {
      if (document.visibilityState === "hidden") void flush.current();
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", hide);
      void flush.current();
    };
  }, []);
  const embedded = getEmbeddedVideoUrl(src);
  if (!src)
    return (
      <p role="alert" className="p-6">
        {t("learnerExperience.missingContent")}
      </p>
    );
  if (embedded)
    return (
      <div>
        <iframe
          src={embedded}
          title={title || t("player.lessonVideo")}
          allowFullScreen
          className="aspect-video w-full"
        />
        <p className="p-3 text-sm text-slate-600">
          {t("learnerExperience.embeddedNotice")}
        </p>
        <a href={src} target="_blank" rel="noopener noreferrer" className="mx-3 mb-3 inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 text-sm font-medium text-indigo-700 hover:bg-indigo-50">{t("learnerExperience.openResource")}</a>
      </div>
    );
  return (
    <div>
      <video
        ref={video}
        src={src}
        controls
        playsInline
        preload="metadata"
        aria-label={title || t("player.lessonVideo")}
        className="aspect-video w-full bg-black"
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          el.currentTime = Math.min(position, Math.max(0, el.duration - 0.1));
          lastTime.current = el.currentTime;
        }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          const delta = el.currentTime - (lastTime.current ?? el.currentTime);
          if (
            (!el.paused || el.ended) &&
            !el.seeking &&
            delta > 0 &&
            delta <= 2.5 * Math.max(1, el.playbackRate)
          )
            pending.current += delta;
          lastTime.current = el.currentTime;
        }}
        onSeeking={() => {
          lastTime.current = null;
        }}
        onSeeked={(e) => {
          lastTime.current = e.currentTarget.currentTime;
        }}
        onPause={() => {
          void save();
        }}
        onEnded={() => {
          void save();
        }}
        onError={() => setMediaFailed(true)}
      >
        {captionsUrl && (
          <track
            kind="captions"
            src={captionsUrl}
            srcLang={captionsLanguage}
            label={captionsLanguage}
            default
          />
        )}
        {t("learnerExperience.missingContent")}
      </video>
      {mediaFailed && (
        <div role="alert" className="space-y-3 border-t border-amber-200 bg-amber-50 p-4 text-amber-950">
          <p>{t("learnerExperience.mediaError")}</p>
          <button
            className="min-h-11 rounded-lg border border-amber-400 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-amber-100"
            onClick={async () => {
              setMediaFailed(false);
              try { if (onReloadMedia) await onReloadMedia(); else video.current?.load(); }
              catch { setMediaFailed(true); }
            }}
          >
            {t("common.retry")}
          </button>
          <a href={src} target="_blank" rel="noopener noreferrer" className="ml-3 inline-flex min-h-11 items-center text-sm font-medium underline">{t("learnerExperience.openResource")}</a>
        </div>
      )}
      {!mediaFailed && <div className="p-3 text-sm text-slate-600" role="status">
        {failed ? (
          <>
            <span>{t("learnerExperience.saveFailed")}</span>{" "}
            <button
              className="font-semibold underline"
              onClick={() => {
                void save();
              }}
            >
              {t("common.retry")}
            </button>
          </>
        ) : saved ? (
          t("learnerExperience.saved")
        ) : (
          t("learnerExperience.saveHint")
        )}
      </div>}
      {!mediaFailed && !captionsUrl && (
        <p className="px-3 pb-3 text-sm text-slate-600">
          {t("learnerExperience.noCaptions")}
        </p>
      )}
    </div>
  );
}
