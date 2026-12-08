import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";

const ROUTE_TITLES: Array<[RegExp, string]> = [
  [/^\/dashboard$/, "dashboard.title"],
  [/^\/courses\/new$/, "misc.createCourseTitle"],
  [/^\/courses\/[^/]+\/edit$/, "misc.editCourseTitle"],
  [/^\/courses\/[^/]+\/builder$/, "courseBuilder.courseBuilderTitle"],
  [/^\/courses\/[^/]+\/learn$/, "application.courseLearning"],
  [/^\/courses\/[^/]+$/, "courseForm.sectionDetails"],
  [/^\/courses$/, "courseList.title"],
  [/^\/my-learning$/, "myLearning.title"],
  [/^\/learning-paths\/[^/]+$/, "application.routeLearningPath"],
  [/^\/learning-paths$/, "auth.features.paths"],
  [/^\/quizzes\/manage$/, "quizzes.title"],
  [/^\/quizzes\/[^/]+/, "compliance.type.quiz"],
  [/^\/certifications$/, "auth.features.certifications"],
  [/^\/compliance$/, "nav.compliance"],
  [/^\/ilt\/[^/]+$/, "application.liveTrainingSession"],
  [/^\/ilt$/, "nav.liveTraining"],
  [/^\/analytics$/, "auth.features.analytics"],
  [/^\/marketplace$/, "nav.marketplace"],
  [/^\/discussions$/, "discussions.title"],
  [/^\/bulk-enroll$/, "bulkEnroll.title"],
  [/^\/settings$/, "settings.title"],
  [/^\/users$/, "users.title"],
  [/^\/leaderboard$/, "leaderboard.title"],
  [/^\/login$/, "auth.signIn"],
];

export default function RouteTitle() {
  const { t, i18n } = useTranslation();
  const { pathname } = useLocation();
  useEffect(() => {
    const page = ROUTE_TITLES.find(([pattern]) => pattern.test(pathname))?.[1];
    document.title = page ? `${t(page)} — EMP LMS` : `EMP LMS — ${t("application.productTitle")}`;
  }, [pathname, t, i18n.language]);
  return null;
}

