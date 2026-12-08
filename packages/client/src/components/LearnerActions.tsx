import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { apiGet } from "@/api/client";

export default function LearnerActions() {
  const { t, i18n } = useTranslation();
  const query = useQuery({
    queryKey: ["learner-actions"],
    queryFn: () => apiGet<any>("/enrollments/actions"),
  });
  const data = query.data?.data;
  const date = (value: string) =>
    new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium" }).format(
      new Date(value),
    );
  if (query.isPending) return <p role="status">{t("common.loading")}</p>;
  if (query.isError)
    return (
      <div role="alert" className="rounded-xl border border-amber-200 p-4">
        <p>{t("learnerExperience.actionsError")}</p>
        <button
          className="mt-2 min-h-11 font-semibold text-indigo-700 underline"
          disabled={query.isFetching}
          onClick={() => {
            void query.refetch();
          }}
        >
          {t("common.retry")}
        </button>
      </div>
    );
  const continuation = data?.continue_learning;
  return (
    <section
      className="learner-experience space-y-4"
      aria-labelledby="learning-next"
    >
      <h2 id="learning-next" className="text-lg font-semibold text-slate-900">
        {t("learnerExperience.nextAction")}
      </h2>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-5">
          <h3 className="font-semibold text-indigo-950">
            {t("myLearning.continue")}
          </h3>
          {continuation ? (
            <>
              <p className="mt-2 break-words text-slate-800">
                {continuation.title}
              </p>
              <Link
                to={`/courses/${continuation.course_id}/learn`}
                className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800"
              >
                {t("learnerExperience.resume")}
              </Link>
            </>
          ) : (
            <>
              <p className="mt-2 text-sm text-slate-700">
                {t("learnerExperience.startHint")}
              </p>
              <Link
                className="mt-3 inline-block min-h-11 py-3 font-medium text-indigo-800 underline"
                to="/courses"
              >
                {t("myLearning.browseCatalog")}
              </Link>
            </>
          )}
        </div>
        {[
          {
            key: "required",
            title: t("learnerExperience.required"),
            empty: t("learnerExperience.noRequired"),
          },
          {
            key: "deadlines",
            title: t("learnerExperience.deadlines"),
            empty: t("learnerExperience.noDeadlines"),
          },
        ].map(({ key, title, empty }) => (
          <div
            key={key}
            className="rounded-2xl border border-slate-200 bg-white p-5"
          >
            <h3 className="font-semibold text-slate-900">{title}</h3>
            {data?.[key]?.length ? (
              <ul className="mt-2 divide-y divide-slate-100">
                {data[key].map((item: any) => (
                  <li key={item.id} className="py-2">
                    <Link
                      className="inline-block min-h-8 break-words font-medium text-indigo-800 underline decoration-indigo-200 underline-offset-4"
                      to={`/courses/${item.course_id}${key === "required" ? "/learn" : ""}`}
                    >
                      {item.title}
                    </Link>
                    {item.due_date && (
                      <p className="text-sm text-slate-600">
                        <time dateTime={item.due_date}>
                          {date(item.due_date)}
                        </time>
                        {new Date(item.due_date).getTime() < Date.now() && (
                          <span className="ml-2 font-medium text-red-800">
                            {t("learnerExperience.overdue")}
                          </span>
                        )}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-slate-600">{empty}</p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
