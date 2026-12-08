import { formatPercent } from "@/lib/utils";
import { Fragment, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ChevronDown,
  ClipboardCheck,
  Edit,
  Eye,
  ListChecks,
  Loader2,
  Plus,
  Trash2,
  Search,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { apiGet, apiDelete } from "@/api/client";
import { useAuthStore, isAdminRole } from "@/lib/auth-store";
import ConfirmModal from "./ConfirmModal";
import QuizFormModal, { CourseOption } from "./QuizFormModal";
import QuestionPanel from "./QuestionPanel";
import { getErrorMessage, getField } from "./quizAdminUtils";
import Pagination from "@/components/Pagination";

function TypeBadge({ type }: { type: string }) {
  const { t } = useTranslation();
  const map: Record<string, { bg: string; text: string; label: string }> = {
    graded: { bg: "bg-indigo-100", text: "text-indigo-700", label: "Graded" },
    practice: { bg: "bg-green-100", text: "text-green-700", label: "Practice" },
    survey: { bg: "bg-amber-100", text: "text-amber-700", label: "Survey" },
  };
  const s = map[type] ?? map.graded;
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${s.bg} ${s.text}`}>
      {t(`quizzes.quizType.${type}`, { defaultValue: s.label })}
    </span>
  );
}

export default function QuizManagePage() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [creating, setCreating] = useState(false);
  const [editingQuiz, setEditingQuiz] = useState<any | null>(null);
  const [pendingDelete, setPendingDelete] = useState<any | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

  const isAdmin = isAdminRole(user?.role);

  const coursesQuery = useQuery({
    queryKey: ["courses", { perPage: 100 }],
    queryFn: () => apiGet<any[]>("/courses", { perPage: 100 }),
    enabled: isAdmin,
  });
  const courses: CourseOption[] = (coursesQuery.data?.data ?? []).map((c: any) => ({
    id: c.id,
    title: c.title,
  }));
  const quizzesQuery = useQuery({
    queryKey: ["quizzes", "manage"],
    enabled: isAdmin,
    queryFn: () => apiGet<any[]>("/quizzes", { limit: 100 }),
  });
  const courseNames = new Map(courses.map((course) => [course.id, course.title]));
  const quizzes: any[] = (quizzesQuery.data?.data ?? []).map((quiz: any) => {
    const courseId = getField<string>(quiz, "course_id");
    return { ...quiz, courseTitle: courseId ? courseNames.get(courseId) ?? "—" : "—" };
  });
  const filteredQuizzes = quizzes.filter((quiz) => {
    const term = search.trim().toLowerCase();
    const courseId = getField<string>(quiz, "course_id");
    const type = getField<string>(quiz, "quiz_type") ?? quiz.type;
    return (!term || String(quiz.title ?? "").toLowerCase().includes(term)) && (courseFilter === "all" || courseId === courseFilter) && (typeFilter === "all" || type === typeFilter);
  });
  const visibleQuizzes = filteredQuizzes.slice((page - 1) * pageSize, page * pageSize);

  const deleteMutation = useMutation({
    mutationFn: (quizId: string) => apiDelete(`/quizzes/${quizId}`),
    onSuccess: (_data, quizId) => {
      toast.success(t("quizzes.toast.quizDeleted"));
      if (expandedId === quizId) setExpandedId(null);
      queryClient.invalidateQueries({ queryKey: ["quizzes"] });
      setPendingDelete(null);
    },
    onError: (err: any) => {
      toast.error(getErrorMessage(err, t("quizzes.toast.deleteQuizFailed")));
    },
  });

  if (!isAdmin) {
    return (
      <div className="flex h-64 flex-col items-center justify-center text-center">
        <ClipboardCheck className="h-12 w-12 text-gray-400" />
        <h2 className="mt-4 text-lg font-medium text-gray-900">{t("quizzes.accessRestricted")}</h2>
        <p className="mt-1 text-sm text-gray-500">{t("quizzes.accessRestrictedBody")}</p>
      </div>
    );
  }

  if (coursesQuery.isLoading || quizzesQuery.isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    );
  }

  const loadError = coursesQuery.isError
    ? coursesQuery.error
    : quizzesQuery.isError
      ? quizzesQuery.error
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <ClipboardCheck className="h-7 w-7 text-brand-600" />
          <h1 className="text-2xl font-bold text-gray-900">{t("quizzes.title")}</h1>
        </div>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" />
          {t("quizzes.createQuiz")}
        </button>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <label className="relative"><span className="sr-only">{t("application.searchQuizzes")}</span><Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" /><input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder={t("application.searchQuizzes")} className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm" /></label>
        <select aria-label={t("application.filterQuizzesByCourse")} value={courseFilter} onChange={(e) => { setCourseFilter(e.target.value); setPage(1); }} className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"><option value="all">{t("application.allCourses")}</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select>
        <select aria-label={t("application.filterQuizzesByType")} value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }} className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"><option value="all">{t("marketplace.type.all")}</option><option value="graded">{t("quizzes.quizType.graded")}</option><option value="practice">{t("quizzes.quizType.practice")}</option><option value="survey">{t("quizzes.quizType.survey")}</option></select>
      </div>

      {loadError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {getErrorMessage(loadError, t("quizzes.loadFailed"))}
        </div>
      ) : quizzes.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 p-12 text-center">
          <ClipboardCheck className="h-12 w-12 text-gray-400" />
          <h3 className="mt-4 text-lg font-medium text-gray-900">{t("quizzes.emptyTitle")}</h3>
          <p className="mt-1 text-sm text-gray-500">
            {t("quizzes.emptyBody")}
          </p>
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" />
            {t("quizzes.createQuiz")}
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm" tabIndex={0} role="region" aria-label={t("application.quizManagementTableScrollHorizontallyToViewMoreColumns")}>
          <p className="px-4 pt-3 text-xs text-gray-500 sm:hidden">{t("application.swipeToViewMoreColumns")}</p>
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("quizzes.table.title")}
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("quizzes.table.course")}
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("quizzes.table.type")}
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("quizzes.table.passingScore")}
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("quizzes.table.timeLimit")}
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("quizzes.table.attempts")}
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("common.actions")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {visibleQuizzes.map((quiz: any) => {
                const timeLimit = getField<number>(quiz, "time_limit_minutes");
                const expanded = expandedId === quiz.id;
                return (
                  <Fragment key={quiz.id}>
                    <tr className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm font-medium text-gray-900">
                        {quiz.title}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-500">
                        {quiz.courseTitle ?? "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm">
                        <TypeBadge type={quiz.type ?? "graded"} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500">
                        {formatPercent(getField(quiz, "passing_score") ?? 70)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500">
                        {timeLimit ? t("quizzes.minutesShort", { minutes: timeLimit }) : t("quizzes.noLimit")}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500">
                        {getField(quiz, "max_attempts") ?? 3}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-sm">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setExpandedId(expanded ? null : quiz.id)}
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition ${
                              expanded
                                ? "bg-brand-50 text-brand-700"
                                : "text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                            }`}
                            title={t("quizzes.manageQuestions")}
                          >
                            <ListChecks className="h-4 w-4" />
                            {t("quizzes.questions")}
                            <ChevronDown
                              className={`h-3.5 w-3.5 transition-transform ${expanded ? "rotate-180" : ""}`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(`/quizzes/${quiz.id}`)}
                            className="rounded-md p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-600"
                            title={t("quizzes.view")}
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingQuiz(quiz)}
                            className="rounded-md p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-600"
                            title={t("quizzes.editQuiz")}
                          >
                            <Edit className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(quiz)}
                            className="rounded-md p-1.5 text-gray-400 transition hover:bg-red-50 hover:text-red-600"
                            title={t("quizzes.deleteQuiz")}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {expanded && (
                      <tr>
                        <td colSpan={7} className="bg-gray-50 px-6 py-4">
                          <QuestionPanel quizId={quiz.id} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Pagination page={page} pageSize={pageSize} total={filteredQuizzes.length} onPageChange={(next) => { setExpandedId(null); setPage(next); }} onPageSizeChange={(size) => { setPageSize(size); setPage(1); setExpandedId(null); }} />

      {creating && (
        <QuizFormModal courses={courses} onClose={() => setCreating(false)} />
      )}

      {editingQuiz && (
        <QuizFormModal
          courses={courses}
          quiz={editingQuiz}
          onClose={() => setEditingQuiz(null)}
        />
      )}

      {pendingDelete && (
        <ConfirmModal
          title={t("quizzes.deleteQuizConfirmTitle", { title: pendingDelete.title })}
          message={t("quizzes.deleteQuizConfirmBody")}
          busy={deleteMutation.isPending}
          onConfirm={() => deleteMutation.mutate(pendingDelete.id)}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </div>
  );
}
