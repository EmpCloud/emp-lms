import { formatPercent } from "@/lib/utils";
import { localizedError } from "@/lib/localized-error";
import { useMemo, useEffect, useRef, useState } from "react";
import { useParams, useSearchParams, Link, Navigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useCourse, useMarkLessonComplete } from "@/api/hooks";
import { apiGet, apiPut } from "@/api/client";
import {
  LessonPlayer,
  type SavedLessonProgress,
} from "@/components/lesson-player/LessonPlayer";
import type { PlaybackCheckpoint } from "@/components/lesson-player/VideoPlayer";

export default function LearnerRuntimePage() {
  const { t } = useTranslation();
  const { id: courseId } = useParams<{ id: string }>();
  const [params, setParams] = useSearchParams();
  const courseQuery = useCourse(courseId!);
  const course = courseQuery.data?.data;
  const enrollment = course?.enrollment;
  const resume = useQuery({
    queryKey: ["learner-resume", courseId],
    queryFn: () => apiGet<any>(`/enrollments/my/${courseId}/resume`),
    enabled: !!enrollment,
    refetchOnWindowFocus: false,
  });
  const packages = useQuery({
    queryKey: ["scorm-packages", courseId],
    queryFn: () => apiGet<any[]>(`/scorm/course/${courseId}`),
    enabled: !!enrollment,
  });
  const lessons = useMemo(
    () =>
      [...(course?.modules ?? [])]
        .sort(
          (a, b) =>
            (a.sortOrder ?? a.sort_order ?? 0) -
            (b.sortOrder ?? b.sort_order ?? 0),
        )
        .flatMap((m: any) =>
          [...(m.lessons ?? [])]
            .sort(
              (a, b) =>
                (a.sortOrder ?? a.sort_order ?? 0) -
                (b.sortOrder ?? b.sort_order ?? 0),
            )
            .map((l) => ({ ...l, moduleTitle: m.title })),
        ),
    [course],
  );
  const requested = params.get("lesson");
  const activeId = lessons.some((l) => l.id === requested)
    ? requested
    : resume.data?.data?.lesson_id;
  const active = lessons.find((l) => l.id === activeId);
  const needsMedia = Boolean(
    (
      active?.contentUrl ??
      active?.content_url ??
      active?.content ??
      ""
    ).startsWith("/uploads/") ||
      (active?.captionsUrl ?? active?.captions_url ?? "").startsWith(
        "/uploads/",
      ),
  );
  const media = useQuery({
    queryKey: ["lesson-media", enrollment?.id, activeId],
    queryFn: () => apiGet<any>(`/learner-media/${enrollment.id}/${activeId}`),
    enabled: !!enrollment && !!activeId && needsMedia,
    staleTime: 45 * 60 * 1000,
  });
  const index = lessons.findIndex((l) => l.id === activeId);
  const [localProgress, setLocalProgress] = useState<
    Record<string, SavedLessonProgress>
  >({});
  const [saveError, setSaveError] = useState(false);
  const [completionError, setCompletionError] = useState("");
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const markComplete = useMarkLessonComplete(enrollment?.id ?? "");
  const saved: Record<string, SavedLessonProgress> = Object.fromEntries(
    (resume.data?.data?.lessons ?? []).map((l: any) => [l.id, l]),
  );
  const current = activeId
    ? { ...saved[activeId], ...localProgress[activeId] }
    : {};
  const checkpoint = (
    lessonId: string,
    data: PlaybackCheckpoint,
  ): Promise<void> => {
    const request = queue.current
      .catch(() => {})
      .then(async () => {
        const response = await apiPut<any>(
          `/enrollments/${enrollment.id}/lessons/${lessonId}/checkpoint`,
          data,
        );
        setLocalProgress((p) => ({
          ...p,
          [lessonId]: { ...p[lessonId], ...response.data },
        }));
        setSaveError(false);
      });
    queue.current = request;
    return request.catch((error) => {
      setSaveError(true);
      throw error;
    });
  };
  const latestCheckpoint = useRef(checkpoint);
  latestCheckpoint.current = checkpoint;
  useEffect(() => {
    if (activeId && enrollment?.id)
      void latestCheckpoint.current(activeId, {}).catch(() => {});
  }, [activeId, enrollment?.id]);
  useEffect(() => {
    if (activeId) document.getElementById("lesson-title")?.focus();
  }, [activeId]);
  const select = (id: string) => {
    setCompletionError("");
    setParams({ lesson: id });
  };
  const complete = async (seconds = 0) => {
    setCompletionError("");
    try {
      await queue.current;
      await markComplete.mutateAsync({
        lessonId: active.id,
        time_spent: Math.floor(seconds / 60),
      });
      setLocalProgress((p) => ({
        ...p,
        [active.id]: { ...p[active.id], is_completed: true },
      }));
      await resume.refetch();
      if (lessons[index + 1]) select(lessons[index + 1].id);
    } catch (error: any) {
      setCompletionError(
        localizedError(error, t("learnerRuntime.markCompleteFailed")),
      );
    }
  };
  const done = lessons.filter(
    (l) =>
      localProgress[l.id]?.is_completed ||
      saved[l.id]?.is_completed ||
      l.is_completed,
  ).length;
  const percent = Number(enrollment?.progress ?? 0);
  if (
    !courseQuery.isLoading &&
    course &&
    (!enrollment || enrollment.status === "dropped")
  )
    return <Navigate to={`/courses/${courseId}`} replace />;
  if (courseQuery.isLoading || (!!enrollment && resume.isPending))
    return (
      <p role="status" className="p-8">
        {t("common.loading")}
      </p>
    );
  if (courseQuery.isError || resume.isError || !course)
    return (
      <div role="alert" className="space-y-4 p-8">
        <p>{t("learnerRuntime.failedToLoad")}</p>
        <button
          className="rounded-lg border px-4 py-3"
          onClick={() => {
            void courseQuery.refetch();
            void resume.refetch();
          }}
        >
          {t("common.retry")}
        </button>
        <Link className="ml-4 text-indigo-700 underline" to="/my-learning">
          {t("myLearning.title")}
        </Link>
      </div>
    );
  return (
    <div className="learner-experience mx-auto max-w-7xl space-y-6">
      <a
        className="sr-only focus:not-sr-only focus:block focus:p-3"
        href="#lesson-content"
      >
        {t("learnerExperience.skipLesson")}
      </a>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            className="text-sm text-indigo-700 underline"
            to={`/courses/${courseId}`}
          >
            {t("learnerRuntime.backToCourse")}
          </Link>
          <h1 className="mt-2 text-2xl font-semibold text-slate-900">
            {course.title}
          </h1>
        </div>
        <div className="text-sm text-slate-700">
          <p>
            {t("learnerExperience.lessonCount", {
              done,
              total: lessons.length,
            })}
          </p>
          <progress
            aria-label={t("learnerRuntime.progress")}
            value={percent}
            max={100}
            className="mt-2 h-3 w-40"
          />
          <span className="ml-2">{formatPercent(percent)}</span>
        </div>
      </header>
      {saveError && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950"
        >
          {t("learnerExperience.saveFailed")}{" "}
          <button
            className="font-semibold underline"
            onClick={() => {
              if (activeId) void checkpoint(activeId, {}).catch(() => {});
            }}
          >
            {t("common.retry")}
          </button>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <nav
          aria-label={t("learnerRuntime.courseContents")}
          className="rounded-2xl border border-slate-200 bg-white p-4"
        >
          <h2 className="mb-3 font-semibold">
            {t("learnerRuntime.courseContents")}
          </h2>
          <ol className="space-y-1">
            {lessons.map((l, i) => {
              const completed =
                localProgress[l.id]?.is_completed ||
                saved[l.id]?.is_completed ||
                l.is_completed;
              return (
                <li key={l.id}>
                  <button
                    aria-current={l.id === activeId ? "step" : undefined}
                    onClick={() => select(l.id)}
                    className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-sm ${l.id === activeId ? "bg-indigo-50 font-semibold text-indigo-800" : "text-slate-700 hover:bg-slate-50"}`}
                  >
                    <span aria-hidden="true">
                      {completed ? "\u2713" : i + 1}
                    </span>
                    <span className="min-w-0 break-words">{l.title}</span>
                    {completed && (
                      <span className="sr-only">{t("player.completed")}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
        <div
          id="lesson-content"
          tabIndex={-1}
          className="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
        >
          {completionError && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">
              {completionError}
            </p>
          )}
          {active && needsMedia && media.isPending ? (
            <p role="status">{t("common.loading")}</p>
          ) : active && needsMedia && media.isError ? (
            <div role="alert">
              <p>{t("learnerExperience.mediaError")}</p>
              <button
                className="min-h-11 underline"
                onClick={() => {
                  void media.refetch();
                }}
              >
                {t("common.retry")}
              </button>
            </div>
          ) : active ? (
            <LessonPlayer
              key={active.id}
              lesson={
                needsMedia
                  ? {
                      ...active,
                      contentUrl: media.data?.data?.content || "",
                      captionsUrl: media.data?.data?.captions || undefined,
                    }
                  : active
              }
              progress={current}
              isCompleted={Boolean(current.is_completed || active.is_completed)}
              saving={markComplete.isPending}
              onComplete={(s) => {
                void complete(s);
              }}
              onCheckpoint={(data) => checkpoint(active.id, data)}
              onReloadMedia={needsMedia ? async () => { await media.refetch({ throwOnError: true }); } : undefined}
              scormPackageId={
                (Array.isArray(packages.data?.data)
                  ? packages.data.data
                  : []
                ).find((p: any) => (p.lessonId ?? p.lesson_id) === active.id)
                  ?.id
              }
            />
          ) : (
            <p>{t("learnerRuntime.noLessons")}</p>
          )}
          <nav
            aria-label={t("learnerExperience.lessonNavigation")}
            className="flex flex-wrap justify-between gap-3 border-t pt-4"
          >
            <button
              disabled={index <= 0}
              onClick={() => select(lessons[index - 1].id)}
              className="min-h-11 rounded-lg border px-4 disabled:opacity-50"
            >
              {t("common.previous")}
            </button>
            <button
              disabled={index < 0 || index >= lessons.length - 1}
              onClick={() => select(lessons[index + 1].id)}
              className="min-h-11 rounded-lg border px-4 disabled:opacity-50"
            >
              {t("common.next")}
            </button>
          </nav>
          <Link
            className="inline-block min-h-11 py-3 font-medium text-indigo-700 underline"
            to={`/courses/${courseId}`}
          >
            {t("learnerExperience.assessments")}
          </Link>
        </div>
      </div>
    </div>
  );
}
