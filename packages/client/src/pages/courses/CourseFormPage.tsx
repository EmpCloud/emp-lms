import { localizedError } from "@/lib/localized-error";
import { useEffect, useMemo } from "react";
import { useParams, useNavigate, Navigate, Link } from "react-router-dom";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import {
  BookOpen,
  ArrowLeft,
  Save,
  Loader2,
  ShieldCheck,
  FileText,
  Settings2,
  Image as ImageIcon,
  Tag as TagIcon,
  AlertCircle,
  Clock,
  Target,
  Layers,
  Star,
} from "lucide-react";
import {
  useCourse,
  useCreateCourse,
  useUpdateCourse,
  useCategories,
} from "@/api/hooks";
import { useAuthStore, isAdminRole } from "@/lib/auth-store";
import { cn } from "@/lib/utils";

/* ── Schema ──────────────────────────────────────────────────────────────── */
const buildCourseSchema = (t: TFunction) =>
  z.object({
    title: z.string().min(3, t("courseForm.validation.titleMin")).max(200),
    description: z.string().min(10, t("courseForm.validation.descriptionMin")),
    short_description: z.string().max(300).optional().or(z.literal("")),
    category_id: z.string().min(1, t("courseForm.validation.categoryRequired")),
    // BUG-10: the blank select submits "" (not undefined), which made Zod emit
    // the raw "Invalid enum value. Expected 'beginner' | ..." message. Map "" to
    // undefined so the friendly required_error is shown instead.
    difficulty: z.preprocess(
      (v) => (v === "" ? undefined : v),
      z.enum(["beginner", "intermediate", "advanced"], {
        required_error: t("courseForm.validation.difficultyRequired"),
      }),
    ),
    duration: z.coerce
      .number()
      .int(t("courseForm.validation.durationInt"))
      .min(1, t("courseForm.validation.durationMin")),
    is_mandatory: z.boolean().default(false),
    is_featured: z.boolean().default(false),
    is_compliance: z.boolean().default(false),
    compliance_type: z
      .enum(["policy", "training", "document_submission", "quiz"])
      .nullable()
      .optional(),
    compliance_code: z.string().max(50).optional().or(z.literal("")),
    skills: z.string().optional(),
    roles: z.string().optional(),
    language: z.string().max(35).optional(),
    tags: z.string().optional().or(z.literal("")),
    passing_score: z.coerce
      .number()
      .int(t("courseForm.validation.passingScoreInt"))
      .min(0)
      .max(100)
      .optional()
      .or(z.literal(0)),
    thumbnail_url: z
      .string()
      .url(t("courseForm.validation.urlInvalid"))
      .optional()
      .or(z.literal("")),
  });

type CourseFormData = z.infer<ReturnType<typeof buildCourseSchema>>;

/* ── Field Wrapper ───────────────────────────────────────────────────────── */
function Field({
  label,
  error,
  required,
  children,
}: {
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-gray-700">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </label>
      {children}
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  );
}

/* ── Input class ─────────────────────────────────────────────────────────── */
const inputCls =
  "w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100";

/* ── Main Page ───────────────────────────────────────────────────────────── */
export default function CourseFormPage() {
  const currentUser = useAuthStore((s) => s.user);

  if (!isAdminRole(currentUser?.role)) {
    return <Navigate to="/courses" replace />;
  }

  return <CourseFormContent />;
}

function CourseFormContent() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEdit = !!id;

  const { data: courseRes, isLoading: courseLoading } = useCourse(id ?? "");
  const { data: categoriesRes } = useCategories();
  const createCourse = useCreateCourse();
  const updateCourse = useUpdateCourse(id ?? "");

  const categories: any[] = categoriesRes?.data ?? [];

  const courseSchema = useMemo(() => buildCourseSchema(t), [t]);

  const {
    register,
    handleSubmit,
    reset,
    control,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CourseFormData>({
    resolver: zodResolver(courseSchema),
    defaultValues: {
      title: "",
      description: "",
      short_description: "",
      category_id: "",
      difficulty: undefined,
      duration: 1,
      is_mandatory: false,
      is_featured: false,
      is_compliance: false,
      compliance_type: null,
      compliance_code: "",
      tags: "",
      passing_score: 70,
      thumbnail_url: "",
    },
  });

  /* Populate form when editing */
  useEffect(() => {
    if (isEdit && courseRes?.data) {
      const c = courseRes.data;
      reset({
        title: c.title ?? "",
        description: c.description ?? "",
        short_description: c.shortDescription ?? c.short_description ?? "",
        category_id: c.categoryId ?? c.category_id ?? "",
        difficulty: c.difficulty ?? "beginner",
        duration: c.durationMinutes ?? c.duration_minutes ?? c.duration ?? 0,
        is_mandatory: Boolean(c.isMandatory ?? c.is_mandatory ?? false),
        is_featured: Boolean(c.isFeatured ?? c.is_featured ?? false),
        is_compliance: Boolean(c.isCompliance ?? c.is_compliance ?? false),
        compliance_type: c.complianceType ?? c.compliance_type ?? null,
        compliance_code: c.complianceCode ?? c.compliance_code ?? "",
        skills: (c.metadata?.skills ?? []).join(", "),
        roles: (c.metadata?.roles ?? []).join(", "),
        language: c.metadata?.language ?? "",
        tags: Array.isArray(c.tags) ? c.tags.join(", ") : (c.tags ?? ""),
        passing_score: c.passingScore ?? c.passing_score ?? 70,
        thumbnail_url: c.thumbnailUrl ?? c.thumbnail_url ?? "",
      });
    }
  }, [isEdit, courseRes, reset]);

  async function onSubmit(data: CourseFormData) {
    // The server schema names the field duration_minutes and silently strips
    // unknown keys — sending `duration` would persist the default of 0.
    // thumbnail_url is validated as a URL, so an empty string must become
    // an omission (create) or an explicit null (edit, to clear the saved one).
    const { duration, thumbnail_url, skills, roles, language, ...rest } = data;
    const payload = {
      ...rest,
      metadata: {
        ...(courseRes?.data?.metadata ?? {}),
        skills: (skills || "")
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean),
        roles: (roles || "")
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean),
        language: language?.trim() || null,
      },
      duration_minutes: duration,
      ...(thumbnail_url
        ? { thumbnail_url }
        : isEdit
          ? { thumbnail_url: null }
          : {}),
      tags: data.tags
        ? data.tags
            .split(",")
            .map((tag) => tag.trim())
            .filter(Boolean)
        : [],
    };

    try {
      if (isEdit) {
        await updateCourse.mutateAsync(payload);
        toast.success(t("courseForm.courseUpdated"));
      } else {
        await createCourse.mutateAsync(payload);
        toast.success(t("courseForm.courseCreated"));
      }
      navigate("/courses");
    } catch {
      toast.error(t("courseForm.saveError"));
    }
  }

  if (isEdit && courseLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  const thumbnailUrl = watch("thumbnail_url");
  const saving =
    isSubmitting || createCourse.isPending || updateCourse.isPending;

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6 pb-6 sm:pb-24">
      {/* ── Hero Header ────────────────────────────────────────────────── */}
      <div className="overflow-hidden rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-violet-600 p-6 text-white shadow-sm">
        <div className="flex items-start gap-4">
          <Link
            to="/courses"
            className="rounded-lg bg-white/10 p-2 text-white/90 transition hover:bg-white/20"
            aria-label={t("courseForm.backToCourses")}
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
              <BookOpen className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">
                {isEdit
                  ? t("courseForm.editTitle")
                  : t("courseForm.createTitle")}
              </h1>
              <p className="mt-0.5 text-sm text-indigo-100">
                {isEdit
                  ? t("courseForm.editSubtitle")
                  : t("courseForm.createSubtitle")}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Global error banner */}
      {Object.keys(errors).length > 0 && (
        <div className="flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 flex-shrink-0 text-red-500" />
          <div>
            <strong className="font-semibold">
              {t("courseForm.fixErrors")}
            </strong>
            <ul className="mt-1 list-disc pl-5">
              {Object.entries(errors).map(([field, err]: [string, any]) => (
                <li key={field}>
                  <span className="font-medium">{field}</span>:{" "}
                  {localizedError(err, t("courseForm.invalid"))}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* ── Form ──────────────────────────────────────────────────────── */}
      <form
        noValidate
        onSubmit={handleSubmit(onSubmit, (invalid) => {
          console.warn("[CourseFormPage] validation blocked submit", invalid);
        })}
        className="space-y-6"
      >
        {/* ── Section: Basic Information ─────────────────────────────── */}
        <section className="rounded-2xl border border-gray-100 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-gray-100 px-6 py-4">
            <div className="rounded-lg bg-indigo-100 p-1.5">
              <FileText className="h-4 w-4 text-indigo-600" />
            </div>
            <h2 className="text-sm font-semibold text-gray-900">
              {t("courseForm.sectionBasic")}
            </h2>
          </div>
          <div className="space-y-5 p-6">
            <Field
              label={t("courseForm.title")}
              error={errors.title?.message}
              required
            >
              <input
                aria-label={t("courseForm.title")}
                {...register("title")}
                className={inputCls}
                placeholder={t("courseForm.titlePlaceholder")}
              />
            </Field>
            <Field label={t("learnerExperience.skill")}>
              <input
                aria-label={t("learnerExperience.skill")}
                {...register("skills")}
                className={inputCls}
                placeholder={t("learnerExperience.commaSeparated")}
              />
            </Field>
            <Field label={t("learnerExperience.role")}>
              <input
                aria-label={t("learnerExperience.role")}
                {...register("roles")}
                className={inputCls}
                placeholder={t("learnerExperience.commaSeparated")}
              />
            </Field>
            <Field label={t("learnerExperience.language")}>
              <input
                aria-label={t("learnerExperience.language")}
                {...register("language")}
                className={inputCls}
                placeholder="en"
              />
            </Field>

            <Field
              label={t("courseForm.shortDescription")}
              error={errors.short_description?.message}
            >
              <input
                aria-label={t("courseForm.shortDescription")}
                {...register("short_description")}
                className={inputCls}
                placeholder={t("courseForm.shortDescriptionPlaceholder")}
                maxLength={300}
              />
            </Field>

            <Field
              label={t("courseForm.description")}
              error={errors.description?.message}
              required
            >
              <textarea
                aria-label={t("courseForm.description")}
                {...register("description")}
                rows={5}
                className={cn(inputCls, "resize-y")}
                placeholder={t("courseForm.descriptionPlaceholder")}
              />
            </Field>
          </div>
        </section>

        {/* ── Section: Course Details ────────────────────────────────── */}
        <section className="rounded-2xl border border-gray-100 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-gray-100 px-6 py-4">
            <div className="rounded-lg bg-sky-100 p-1.5">
              <Layers className="h-4 w-4 text-sky-600" />
            </div>
            <h2 className="text-sm font-semibold text-gray-900">
              {t("courseForm.sectionDetails")}
            </h2>
          </div>
          <div className="space-y-5 p-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                label={t("courseForm.category")}
                error={errors.category_id?.message}
                required
              >
                <select
                  aria-label={t("courseForm.category")}
                  {...register("category_id")}
                  className={inputCls}
                >
                  <option value="">{t("courseForm.selectCategory")}</option>
                  {categories
                    .filter((c: any) => c && typeof c === "object" && c.id)
                    .map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
                <p className="mt-1 text-xs text-gray-500">
                  {categories.length === 0
                    ? t("courseForm.noCategoriesYet")
                    : ""}
                  <Link
                    to="/settings"
                    className="font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    {t("courseForm.manageCategories")}
                  </Link>
                </p>
              </Field>

              <Field
                label={t("courseForm.difficultyLabel")}
                error={errors.difficulty?.message}
                required
              >
                <select
                  aria-label={t("courseForm.difficultyLabel")}
                  {...register("difficulty")}
                  className={inputCls}
                >
                  <option value="">{t("courseForm.selectDifficulty")}</option>
                  <option value="beginner">
                    {t("courseForm.difficulty.beginner")}
                  </option>
                  <option value="intermediate">
                    {t("courseForm.difficulty.intermediate")}
                  </option>
                  <option value="advanced">
                    {t("courseForm.difficulty.advanced")}
                  </option>
                </select>
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                label={t("courseForm.durationLabel")}
                error={errors.duration?.message}
                required
              >
                <div className="relative">
                  <Clock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    aria-label={t("courseForm.durationLabel")}
                    type="number"
                    {...register("duration")}
                    className={cn(inputCls, "pl-9")}
                    placeholder={t("courseForm.durationPlaceholder")}
                    min={1}
                  />
                </div>
              </Field>

              <Field
                label={t("courseForm.passingScoreLabel")}
                error={errors.passing_score?.message}
              >
                <div className="relative">
                  <Target className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    aria-label={t("courseForm.passingScoreLabel")}
                    type="number"
                    {...register("passing_score")}
                    className={cn(inputCls, "pl-9")}
                    placeholder={t("courseForm.passingScorePlaceholder")}
                    min={0}
                    max={100}
                  />
                </div>
              </Field>
            </div>
          </div>
        </section>

        {/* ── Section: Media & Tags ──────────────────────────────────── */}
        <section className="rounded-2xl border border-gray-100 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-gray-100 px-6 py-4">
            <div className="rounded-lg bg-amber-100 p-1.5">
              <ImageIcon className="h-4 w-4 text-amber-600" />
            </div>
            <h2 className="text-sm font-semibold text-gray-900">
              {t("courseForm.sectionMedia")}
            </h2>
          </div>
          <div className="space-y-5 p-6">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <Field
                  label={t("courseForm.thumbnailUrl")}
                  error={errors.thumbnail_url?.message}
                >
                  <input
                    aria-label={t("courseForm.thumbnailUrl")}
                    {...register("thumbnail_url")}
                    className={inputCls}
                    placeholder={t("courseForm.thumbnailUrlPlaceholder")}
                  />
                </Field>
                <p className="mt-1 text-xs text-gray-500">
                  {t("courseForm.thumbnailHint")}
                </p>
              </div>
              <div className="lg:col-span-1">
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  {t("courseForm.preview")}
                </label>
                <div className="flex aspect-video items-center justify-center overflow-hidden rounded-lg border border-dashed border-gray-200 bg-gray-50">
                  {thumbnailUrl ? (
                    <img
                      src={thumbnailUrl}
                      alt={t("courseForm.thumbnailPreviewAlt")}
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = "none";
                      }}
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-gray-400">
                      <ImageIcon className="h-6 w-6" />
                      <span className="text-xs">{t("courseForm.noImage")}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <Field label={t("courseForm.tags")} error={errors.tags?.message}>
              <div className="relative">
                <TagIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  aria-label={t("courseForm.tags")}
                  {...register("tags")}
                  className={cn(inputCls, "pl-9")}
                  placeholder={t("courseForm.tagsPlaceholder")}
                />
              </div>
            </Field>
          </div>
        </section>

        {/* ── Section: Options ───────────────────────────────────────── */}
        <section className="rounded-2xl border border-gray-100 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-gray-100 px-6 py-4">
            <div className="rounded-lg bg-emerald-100 p-1.5">
              <Settings2 className="h-4 w-4 text-emerald-600" />
            </div>
            <h2 className="text-sm font-semibold text-gray-900">
              {t("courseForm.sectionOptions")}
            </h2>
          </div>
          <div className="grid gap-3 p-6 sm:grid-cols-2">
            <Controller
              control={control}
              name="is_mandatory"
              render={({ field }) => (
                <label
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition",
                    field.value
                      ? "border-indigo-300 bg-indigo-50"
                      : "border-gray-200 bg-white hover:bg-gray-50",
                  )}
                >
                  <input
                    aria-label={t("courseForm.mandatoryCourse")}
                    type="checkbox"
                    checked={Boolean(field.value)}
                    onChange={(e) => field.onChange(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div>
                    <p className="text-sm font-medium text-gray-800">
                      {t("courseForm.mandatoryCourse")}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {t("courseForm.mandatoryCourseHint")}
                    </p>
                  </div>
                </label>
              )}
            />
            <Controller
              control={control}
              name="is_featured"
              render={({ field }) => (
                <label
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition",
                    field.value
                      ? "border-amber-300 bg-amber-50"
                      : "border-gray-200 bg-white hover:bg-gray-50",
                  )}
                >
                  <input
                    aria-label={t("courseForm.featuredCourse")}
                    type="checkbox"
                    checked={Boolean(field.value)}
                    onChange={(e) => field.onChange(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-gray-300 text-amber-500 focus:ring-amber-500"
                  />
                  <div>
                    <p className="flex items-center gap-1 text-sm font-medium text-gray-800">
                      {t("courseForm.featuredCourse")}{" "}
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    </p>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {t("courseForm.featuredCourseHint")}
                    </p>
                  </div>
                </label>
              )}
            />
          </div>
        </section>

        {/* ── Section: Compliance ────────────────────────────────────── */}
        <section className="rounded-2xl border border-gray-100 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-gray-100 px-6 py-4">
            <div className="rounded-lg bg-purple-100 p-1.5">
              <ShieldCheck className="h-4 w-4 text-purple-600" />
            </div>
            <h2 className="text-sm font-semibold text-gray-900">
              {t("courseForm.sectionCompliance")}
            </h2>
          </div>
          <div className="space-y-5 p-6">
            <Controller
              control={control}
              name="is_compliance"
              render={({ field }) => (
                <label
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition",
                    field.value
                      ? "border-purple-300 bg-purple-50"
                      : "border-gray-200 bg-white hover:bg-gray-50",
                  )}
                >
                  <input
                    aria-label={t("courseForm.isComplianceCourse")}
                    type="checkbox"
                    checked={Boolean(field.value)}
                    onChange={(e) => field.onChange(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                  />
                  <div>
                    <p className="text-sm font-medium text-gray-800">
                      {t("courseForm.isComplianceCourse")}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {t("courseForm.isComplianceCourseHint")}
                    </p>
                  </div>
                </label>
              )}
            />

            {watch("is_compliance") && (
              <div className="grid grid-cols-1 gap-4 rounded-lg border border-purple-100 bg-purple-50/40 p-4 sm:grid-cols-2">
                <Field
                  label={t("courseForm.complianceType")}
                  error={errors.compliance_type?.message}
                >
                  <select
                    aria-label={t("courseForm.complianceType")}
                    {...register("compliance_type")}
                    className={inputCls}
                  >
                    <option value="">{t("courseForm.selectType")}</option>
                    <option value="policy">
                      {t("courseForm.complianceTypes.policy")}
                    </option>
                    <option value="training">
                      {t("courseForm.complianceTypes.training")}
                    </option>
                    <option value="document_submission">
                      {t("courseForm.complianceTypes.document")}
                    </option>
                    <option value="quiz">
                      {t("courseForm.complianceTypes.quiz")}
                    </option>
                  </select>
                </Field>

                <Field
                  label={t("courseForm.complianceCode")}
                  error={errors.compliance_code?.message}
                >
                  <input
                    aria-label={t("courseForm.complianceCode")}
                    {...register("compliance_code")}
                    className={inputCls}
                    placeholder={t("courseForm.complianceCodePlaceholder")}
                    maxLength={50}
                  />
                </Field>
              </div>
            )}
          </div>
        </section>

        {/* ── Sticky Submit Bar ──────────────────────────────────────── */}
        <div className="-mx-6 border-t border-gray-100 bg-white/95 px-6 py-4 shadow-[0_-8px_24px_-16px_rgba(15,23,42,0.45)] backdrop-blur dark:border-slate-700 dark:bg-slate-950/90 dark:shadow-[0_-10px_30px_-14px_rgba(0,0,0,0.8)] sm:sticky sm:bottom-0 sm:z-20">
          <div className="mx-auto flex max-w-4xl items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate("/courses")}
              className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {t("common.cancel")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {isEdit
                ? t("courseForm.updateCourse")
                : t("courseForm.createCourse")}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
