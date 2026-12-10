import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPut, apiPatch, apiDelete } from "./client";

// ── Auth ──────────────────────────────────────────────────────────────────
export function useLogin() {
  return useMutation({ mutationFn: (d: { email: string; password: string }) => apiPost<any>("/auth/login", d) });
}
export function useSSOLogin() {
  return useMutation({ mutationFn: (token: string) => apiPost<any>("/auth/sso", { token }) });
}

// ── Courses ───────────────────────────────────────────────────────────────
export function useCourses(params?: Record<string, any>) {
  return useQuery({
    queryKey: ["courses", params],
    queryFn: ({ signal }) => apiGet<any>("/courses", params, signal),
  });
}
export function useCourse(id: string) {
  return useQuery({ queryKey: ["courses", id], queryFn: () => apiGet<any>(`/courses/${id}`), enabled: !!id });
}
export function useCreateCourse() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (d: any) => apiPost<any>("/courses", d), onSuccess: () => qc.invalidateQueries({ queryKey: ["courses"] }) });
}
export function useUpdateCourse(id: string) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (d: any) => apiPut<any>(`/courses/${id}`, d), onSuccess: () => qc.invalidateQueries({ queryKey: ["courses"] }) });
}
export function useDeleteCourse() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => apiDelete<any>(`/courses/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ["courses"] }) });
}

// ── Enrollments ───────────────────────────────────────────────────────────
export function useMyEnrollments(params?: Record<string, any>) {
  return useQuery({ queryKey: ["enrollments", "my", params], queryFn: () => apiGet<any>("/enrollments/my", params) });
}
export function useMyLearningSummary() {
  return useQuery({ queryKey: ["enrollments", "summary"], queryFn: () => apiGet<any>("/enrollments/summary") });
}
export function useEnrollment(id: string) {
  return useQuery({ queryKey: ["enrollments", id], queryFn: () => apiGet<any>(`/enrollments/${id}`), enabled: !!id });
}
export function useEnroll() {
  const qc = useQueryClient();
  // BUG-12: after enrolling, also refresh the course queries so the detail
  // page's Enroll button / enrolled-count update immediately (previously only
  // ["enrollments"] was invalidated, so the course view was stale until reload).
  return useMutation({
    mutationFn: (d: any) => apiPost<any>("/enrollments", d),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["enrollments"] });
      qc.invalidateQueries({ queryKey: ["courses"] });
      qc.invalidateQueries({ queryKey: ["course"] });
    },
  });
}
export function useMarkLessonComplete(enrollmentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { lessonId: string; time_spent?: number }) =>
      apiPost<any>(`/enrollments/${enrollmentId}/lessons/${args.lessonId}/complete`, {
        time_spent: args.time_spent ?? 0,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["enrollments"] });
      qc.invalidateQueries({ queryKey: ["enrollments", enrollmentId] });
      // "courses" (plural) matches the useCourse query key so the detail
      // page + learner runtime refetch with the updated progress.
      qc.invalidateQueries({ queryKey: ["courses"] });
      qc.invalidateQueries({ queryKey: ["learning-paths"] });
    },
  });
}

// ── Quizzes ───────────────────────────────────────────────────────────────
export function useAllQuizzes(params?: Record<string, any>) {
  return useQuery({ queryKey: ["quizzes", "all", params], queryFn: () => apiGet<any>("/quizzes", params) });
}
export function useQuizzes(courseId: string) {
  return useQuery({ queryKey: ["quizzes", courseId], queryFn: () => apiGet<any>("/quizzes", { course_id: courseId }), enabled: !!courseId, refetchOnMount: "always" });
}
export function useQuiz(id: string) {
  return useQuery({ queryKey: ["quizzes", "detail", id], queryFn: () => apiGet<any>(`/quizzes/${id}`), enabled: !!id });
}
// Submit a quiz attempt. The server route is POST /quizzes/:id/submit and
// requires { enrollment_id, answers } — the previous "/quizzes/attempt" URL
// (with no id) 404'd, which made quizzes impossible to complete.
export function useSubmitQuiz() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ quizId, enrollment_id, answers }: { quizId: string; enrollment_id: string; answers: any[] }) =>
      apiPost<any>(`/quizzes/${quizId}/submit`, { enrollment_id, answers }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["quizzes"] });
      qc.invalidateQueries({ queryKey: ["enrollments"] });
      qc.invalidateQueries({ queryKey: ["analytics"] });
    },
  });
}

// ── Learning Paths ────────────────────────────────────────────────────────
export function useLearningPaths(params?: Record<string, any>) {
  return useQuery({ queryKey: ["learning-paths", params], queryFn: () => apiGet<any>("/learning-paths", params) });
}
export function useLearningPath(id: string) {
  return useQuery({ queryKey: ["learning-paths", id], queryFn: () => apiGet<any>(`/learning-paths/${id}`), enabled: !!id });
}
export function useMyPathEnrollments(params?: Record<string, any>) {
  return useQuery({ queryKey: ["learning-paths", "my", params], queryFn: () => apiGet<any>("/learning-paths/my/enrollments", params) });
}
export function useCreateLearningPath() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (d: any) => apiPost<any>("/learning-paths", d), onSuccess: () => qc.invalidateQueries({ queryKey: ["learning-paths"] }) });
}
export function useUpdateLearningPath(id: string) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (d: any) => apiPut<any>(`/learning-paths/${id}`, d), onSuccess: () => qc.invalidateQueries({ queryKey: ["learning-paths"] }) });
}
export function usePublishLearningPath() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => apiPost<any>(`/learning-paths/${id}/publish`), onSuccess: () => qc.invalidateQueries({ queryKey: ["learning-paths"] }) });
}
export function useDeleteLearningPath() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => apiDelete<any>(`/learning-paths/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ["learning-paths"] }) });
}

export function usePermanentlyDeleteLearningPath() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete<any>(`/learning-paths/${id}/permanent`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["learning-paths"] }),
  });
}
export function useAddCourseToPath(pathId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: { course_id: string; sort_order?: number; is_mandatory?: boolean }) => apiPost<any>(`/learning-paths/${pathId}/courses`, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["learning-paths", pathId] }); qc.invalidateQueries({ queryKey: ["learning-paths"] }); },
  });
}
export function useRemoveCourseFromPath(pathId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (courseId: string) => apiDelete<any>(`/learning-paths/${pathId}/courses/${courseId}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["learning-paths", pathId] }); qc.invalidateQueries({ queryKey: ["learning-paths"] }); },
  });
}
export function useReorderPathCourses(pathId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (courseIds: string[]) => apiPost<any>(`/learning-paths/${pathId}/courses/reorder`, { course_ids: courseIds }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["learning-paths", pathId] }),
  });
}
export function useEnrollInPath() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (pathId: string) => apiPost<any>(`/learning-paths/${pathId}/enroll`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["learning-paths"] }); qc.invalidateQueries({ queryKey: ["enrollments"] }); },
  });
}

// ── Certifications ────────────────────────────────────────────────────────
export function useMyCertificates(params?: Record<string, any>) {
  return useQuery({ queryKey: ["certificates", "my", params], queryFn: () => apiGet<any>("/certificates/my", params) });
}
export function useAllCertificates(params?: Record<string, any>) {
  return useQuery({ queryKey: ["certificates", "all", params], queryFn: () => apiGet<any>("/certificates/admin/all", params) });
}
export function useVerifyCertificateByNumber() {
  return useMutation({
    mutationFn: (certNumber: string) => apiGet<any>(`/certificates/verify/${encodeURIComponent(certNumber)}`),
  });
}

// ── Compliance ────────────────────────────────────────────────────────────
export function useMyCompliance(params?: Record<string, any>) {
  return useQuery({ queryKey: ["compliance", "my", params], queryFn: () => apiGet<any>("/compliance/my", params), refetchOnMount: "always" });
}
export function useComplianceDashboard() {
  return useQuery({ queryKey: ["compliance", "dashboard"], queryFn: () => apiGet<any>("/compliance/dashboard"), refetchOnMount: "always" });
}
export function useComplianceRecords(params?: Record<string, any>) {
  return useQuery({ queryKey: ["compliance", "records", params], queryFn: () => apiGet<any>("/compliance/records", params), refetchOnMount: "always" });
}
export function useComplianceAssignments(params?: Record<string, any>) {
  return useQuery({ queryKey: ["compliance", "assignments", params], queryFn: () => apiGet<any>("/compliance/assignments", params) });
}
export function useCreateComplianceAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: any) => apiPost<any>("/compliance/assignments", d),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["compliance"] });
    },
  });
}
export function useUpdateComplianceAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...d }: { id: string; [k: string]: any }) =>
      apiPut<any>(`/compliance/assignments/${id}`, d),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["compliance"] });
    },
  });
}
export function useDeactivateComplianceAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiPost<any>(`/compliance/assignments/${id}/deactivate`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["compliance"] });
    },
  });
}
export function useAcceptPolicy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: { course_id: string; enrollment_id?: string; policy_version?: number }) =>
      apiPost<any>("/compliance/policy-accept", d),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["compliance"] });
    },
  });
}
export function usePolicyAcceptances(courseId?: string) {
  return useQuery({
    queryKey: ["compliance", "policy-acceptances", courseId],
    queryFn: () => apiGet<any>("/compliance/policy-acceptances", courseId ? { course_id: courseId } : undefined),
  });
}

// ── ILT Sessions ──────────────────────────────────────────────────────────
export function useILTSessions(params?: Record<string, any>) {
  return useQuery({ queryKey: ["ilt", params], queryFn: () => apiGet<any>("/ilt", params) });
}

// ── Analytics ─────────────────────────────────────────────────────────────
export function useOverviewAnalytics(enabled = true) {
  return useQuery({
    queryKey: ["analytics", "overview"],
    queryFn: () => apiGet<any>("/analytics/overview"),
    refetchOnMount: "always",
    enabled,
  });
}
export function useCourseAnalytics(courseId: string) {
  return useQuery({ queryKey: ["analytics", "course", courseId], queryFn: () => apiGet<any>(`/analytics/courses/${courseId}`), enabled: !!courseId });
}

// ── Notifications ─────────────────────────────────────────────────────────
export function useNotifications(params?: Record<string, any>) {
  return useQuery({ queryKey: ["notifications", params], queryFn: () => apiGet<any>("/notifications", params) });
}
export function useUnreadCount() {
  return useQuery({ queryKey: ["notifications", "unread"], queryFn: () => apiGet<any>("/notifications/unread-count") });
}
export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => apiPatch<any>(`/notifications/${id}/read`), onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }) });
}

// ── Discussions ───────────────────────────────────────────────────────────
export function useDiscussions(courseId: string) {
  return useQuery({ queryKey: ["discussions", courseId], queryFn: () => apiGet<any>("/discussions", { course_id: courseId }), enabled: !!courseId });
}

// ── Ratings ───────────────────────────────────────────────────────────────
export function useRatings(courseId: string) {
  return useQuery({ queryKey: ["ratings", courseId], queryFn: () => apiGet<any>("/ratings", { course_id: courseId }), enabled: !!courseId });
}
export function useSubmitRating() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (d: any) => apiPost<any>("/ratings", d), onSuccess: () => qc.invalidateQueries({ queryKey: ["ratings"] }) });
}

// ── Gamification ──────────────────────────────────────────────────────────
export function useLeaderboard() {
  return useQuery({ queryKey: ["gamification", "leaderboard"], queryFn: () => apiGet<any>("/gamification/leaderboard") });
}
export function useMyPoints() {
  return useQuery({ queryKey: ["gamification", "points"], queryFn: () => apiGet<any>("/gamification/my/points") });
}
export function useMyStreak() {
  return useQuery({ queryKey: ["gamification", "streak"], queryFn: () => apiGet<any>("/gamification/my/streak") });
}

// ── Marketplace ───────────────────────────────────────────────────────────
export function useMarketplace(params?: Record<string, any>) {
  return useQuery({ queryKey: ["marketplace", params], queryFn: () => apiGet<any>("/marketplace", params) });
}
export function useImportMarketplaceItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { itemId: string; courseId: string; moduleId: string }) =>
      apiPost<any>(`/marketplace/${args.itemId}/import`, {
        courseId: args.courseId,
        moduleId: args.moduleId,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["courses"] });
    },
  });
}

// ── Categories ────────────────────────────────────────────────────────────
export function useCategories() {
  return useQuery({ queryKey: ["categories"], queryFn: () => apiGet<any>("/courses/categories") });
}
