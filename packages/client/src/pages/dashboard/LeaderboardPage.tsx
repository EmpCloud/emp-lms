import { useState } from "react";
import { Trophy, Flame, Loader2, Star, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLeaderboard, useMyPoints } from "@/api/hooks";
import { useAuthStore } from "@/lib/auth-store";
import { formatNumber } from "@/lib/utils";
import PageQueryError from "@/components/PageQueryError";
import Pagination from "@/components/Pagination";

function initials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

const PODIUM_STYLES: Record<number, { ring: string; bg: string; text: string }> = {
  1: { ring: "ring-yellow-400", bg: "bg-yellow-400", text: "text-yellow-700" },
  2: { ring: "ring-gray-400", bg: "bg-gray-300", text: "text-gray-600" },
  3: { ring: "ring-amber-600", bg: "bg-amber-600", text: "text-amber-800" },
};

export default function LeaderboardPage() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [standingFilter, setStandingFilter] = useState("all");
  const { data: lbData, isLoading: lbLoading, isError: lbError, error: leaderboardError, refetch: refetchLeaderboard } = useLeaderboard();
  const { data: ptsData, isLoading: ptsLoading, isError: ptsError, error: pointsError, refetch: refetchPoints } = useMyPoints();

  const leaders: any[] = lbData?.data ?? [];
  const myPoints = ptsData?.data as any;

  if (lbLoading || ptsLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    );
  }

  if (lbError || ptsError) {
    return (
      <PageQueryError
        title={t("application.leaderboardCouldNotBeLoaded")}
        error={leaderboardError ?? pointsError}
        onRetry={() => { void refetchLeaderboard(); void refetchPoints(); }}
      />
    );
  }

  const top3 = leaders.slice(0, 3);
  const filteredLeaders = leaders.filter((entry) => {
    const matchesSearch = String(entry.name ?? "").toLowerCase().includes(search.trim().toLowerCase());
    const matchesStanding = standingFilter === "all" || (standingFilter === "top10" ? Number(entry.rank) <= 10 : Number(entry.streak ?? 0) > 0);
    return matchesSearch && matchesStanding;
  });
  const visibleLeaders = filteredLeaders.slice((page - 1) * pageSize, page * pageSize);
  const podiumOrder = [1, 0, 2]; // silver, gold, bronze visual order

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Trophy className="h-7 w-7 text-brand-600" />
        <h1 className="text-2xl font-bold text-gray-900">{t("leaderboard.title")}</h1>
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <label className="relative"><span className="sr-only">{t("application.searchLeaderboard")}</span><Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" /><input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder={t("application.searchLearners")} className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm" /></label>
        <select aria-label={t("application.filterLeaderboardStandings")} value={standingFilter} onChange={(e) => { setStandingFilter(e.target.value); setPage(1); }} className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"><option value="all">{t("application.allStandings")}</option><option value="top10">{t("application.top10")}</option><option value="active">{t("application.activeStreak")}</option></select>
      </div>

      {/* Current User Stats */}
      {myPoints && (
        <div className="flex flex-wrap gap-5 rounded-xl border border-brand-200 bg-brand-50 p-5 shadow-sm dark:border-indigo-800/70 dark:bg-gradient-to-r dark:from-slate-900 dark:to-indigo-950/80">
          <div className="flex items-center gap-2">
            <Star className="h-5 w-5 text-brand-600" />
            <span className="text-sm font-medium text-brand-900 dark:text-indigo-100">
              {t("leaderboard.yourPoints")} <span className="text-lg font-bold">{formatNumber(myPoints.totalPoints ?? 0)}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-brand-600" />
            <span className="text-sm font-medium text-brand-900 dark:text-indigo-100">
              {t("leaderboard.rankLabel")}{" "}
              <span className="text-lg font-bold">
                {myPoints.rank != null ? `#${myPoints.rank}` : t("leaderboard.unranked")}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-orange-500" />
            <span className="text-sm font-medium text-brand-900 dark:text-indigo-100">
              {t("leaderboard.streakLabel")} <span className="text-lg font-bold">{t("leaderboard.streakDays", { count: myPoints.streak ?? 0 })}</span>
            </span>
          </div>
        </div>
      )}

      {/* Podium */}
      {top3.length > 0 && (
        <div className="flex items-end justify-center gap-4 py-4">
          {podiumOrder.map((idx) => {
            const entry = top3[idx];
            if (!entry) return <div key={idx} className="w-28" />;
            // Podium slot (gold/silver/bronze) is by position; the displayed
            // number uses the entry's real rank so ties show the same #.
            const podiumPos = idx + 1;
            const rank = entry.rank ?? podiumPos; // BUG-08: server-computed rank
            const style = PODIUM_STYLES[podiumPos];
            const isMe = entry.userId === user?.empcloudUserId;
            return (
              <div
                key={`${entry.userId ?? "user"}-podium-${idx}`}
                className={`flex flex-col items-center ${podiumPos === 1 ? "mb-4" : ""}`}
              >
                <div
                  className={`flex h-16 w-16 items-center justify-center rounded-full ring-4 ${style.ring} ${
                    isMe ? "bg-brand-600 text-white" : "bg-gray-200 text-gray-700"
                  } text-lg font-bold`}
                >
                  {initials(entry.name ?? "?")}
                </div>
                <span className={`mt-2 rounded-full px-2 py-0.5 text-xs font-bold ${style.bg} ${style.text}`}>
                  #{rank}
                </span>
                <p className={`mt-1 text-sm font-semibold ${isMe ? "text-brand-600" : "text-gray-900"}`}>
                  {entry.name}
                </p>
                <p className="text-xs text-gray-500">{formatNumber(entry.points ?? 0)} {t("leaderboard.pts")}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Table */}
      {leaders.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 p-12 text-center">
          <Trophy className="h-12 w-12 text-gray-400" />
          <h3 className="mt-4 text-lg font-medium text-gray-900">{t("leaderboard.emptyTitle")}</h3>
          <p className="mt-1 text-sm text-gray-500">{t("leaderboard.emptyBody")}</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-slate-700">
            <thead className="bg-gray-50 dark:bg-slate-800/90">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("leaderboard.colRank")}
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("leaderboard.colLearner")}
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("leaderboard.colPoints")}
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("leaderboard.colCoursesCompleted")}
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("leaderboard.colStreak")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-slate-800">
              {visibleLeaders.map((entry: any, idx: number) => {
                const rank = entry.rank ?? (page - 1) * pageSize + idx + 1; // BUG-08: real rank (ties share)
                const isMe = entry.userId === user?.empcloudUserId;
                return (
                  <tr
                    key={`${entry.userId ?? "user"}-row-${idx}`}
                    className={isMe ? "bg-brand-50 dark:bg-indigo-950/60" : "hover:bg-gray-50 dark:bg-slate-900 dark:hover:bg-slate-800/80"}
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-sm font-bold text-gray-900">
                      {rank <= 3 ? (
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs text-white ${
                            rank === 1
                              ? "bg-yellow-400"
                              : rank === 2
                                ? "bg-gray-400"
                                : "bg-amber-600"
                          }`}
                        >
                          {rank}
                        </span>
                      ) : (
                        <span className="text-gray-500">{rank}</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                            isMe
                              ? "bg-brand-600 text-white"
                              : "bg-gray-200 text-gray-700"
                          }`}
                        >
                          {initials(entry.name ?? "?")}
                        </div>
                        <span className={`font-medium ${isMe ? "text-brand-600" : "text-gray-900"}`}>
                          {entry.name}
                          {isMe && (
                            <span className="ml-1.5 text-xs text-brand-500">{t("leaderboard.you")}</span>
                          )}
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm font-semibold text-gray-900">
                      {formatNumber(entry.points ?? 0)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500">
                      {entry.coursesCompleted ?? 0}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500">
                      <span className="flex items-center gap-1">
                        <Flame className="h-4 w-4 text-orange-500" />
                        {t("leaderboard.streakShort", { count: entry.streak ?? 0 })}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pageSize={pageSize} total={filteredLeaders.length} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />
    </div>
  );
}
