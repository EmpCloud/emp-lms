import { localizedError } from "@/lib/localized-error";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation, Trans } from "react-i18next";
import { Users, Search, Loader2, Info, AlertCircle, RefreshCw } from "lucide-react";
import { apiGet } from "@/api/client";
import { useAuthStore, isAdminRole } from "@/lib/auth-store";
import Pagination from "@/components/Pagination";

interface OrgUser {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  designation: string | null;
  role: string;
}

interface PaginatedUsers {
  items: OrgUser[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  org_admin: "Org Admin",
  hr_admin: "HR Admin",
  hr_manager: "HR Manager",
  manager: "Manager",
  employee: "Employee",
};

const ROLE_STYLES: Record<string, string> = {
  super_admin: "bg-purple-50 text-purple-700 border-purple-200",
  org_admin: "bg-indigo-50 text-indigo-700 border-indigo-200",
  hr_admin: "bg-blue-50 text-blue-700 border-blue-200",
  hr_manager: "bg-cyan-50 text-cyan-700 border-cyan-200",
  manager: "bg-teal-50 text-teal-700 border-teal-200",
  employee: "bg-gray-50 text-gray-600 border-gray-200",
};

export default function UsersPage() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const isAdmin = isAdminRole(user?.role);

  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => setPage(1), [debounced]);

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["org-users", debounced, page, pageSize],
    queryFn: () =>
      apiGet<PaginatedUsers | OrgUser[]>("/users/search", {
        q: debounced,
        page,
        page_size: pageSize,
        limit: 200,
        includeSelf: 1,
      }),
    enabled: isAdmin,
  });
  const { data: countData } = useQuery({
    queryKey: ["org-users-count", debounced],
    queryFn: () => apiGet<{ total: number }>("/users/count", { q: debounced, includeSelf: 1 }),
    enabled: isAdmin,
  });
  const responseData = data?.data;
  const legacyUsers: OrgUser[] | null = Array.isArray(responseData) ? responseData : null;
  const users: OrgUser[] = legacyUsers
    ? legacyUsers.length > pageSize
      ? legacyUsers.slice((page - 1) * pageSize, page * pageSize)
      : legacyUsers
    : (responseData as PaginatedUsers | undefined)?.items ?? [];
  const total = countData?.data?.total ?? (Array.isArray(responseData)
    ? data?.meta?.total ?? responseData.length
    : responseData?.total ?? data?.meta?.total ?? 0);

  if (!isAdmin) {
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-12 text-center">
        <Users className="mx-auto h-12 w-12 text-gray-300" />
        <p className="mt-3 text-sm text-gray-500">
          {t("users.notAdminAccess")}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{t("users.title")}</h1>
        <p className="mt-1 text-sm text-gray-500">
          {t("users.subtitle")}
        </p>
      </div>

      {/* Where accounts/roles are managed */}
      <div className="flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800 dark:border-blue-800/70 dark:bg-blue-950/70 dark:text-blue-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          <Trans
            i18nKey="users.managedCentrally"
            components={{
              admin: <span className="font-medium" />,
              live: <span className="font-medium" />,
            }}
          />
        </p>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-[11px] h-4 w-4 text-gray-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("users.searchPlaceholder")}
          className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-4 text-sm placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
        </div>
      ) : isError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-8 text-center" role="alert">
          <AlertCircle className="mx-auto h-10 w-10 text-red-500" />
          <p className="mt-3 font-medium text-red-800">{t("application.usersCouldNotBeLoaded")}</p>
          <p className="mt-1 text-sm text-red-600">{localizedError(error, t("application.pleaseTryAgain"))}</p>
          <button type="button" onClick={() => void refetch()} disabled={isFetching} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} /> {t("common.retry")}</button>
        </div>
      ) : users.length === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-white p-12 text-center">
          <Users className="mx-auto h-12 w-12 text-gray-300" />
          <p className="mt-3 text-sm text-gray-500">
            {debounced ? t("users.noMatch") : t("users.noUsers")}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
          <p className="px-4 pt-3 text-xs text-gray-500 sm:hidden">{t("application.swipeToViewMoreColumns")}</p>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t("application.usersTableScrollHorizontallyToViewMoreColumns")}>
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    {t("common.name")}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    {t("common.designation")}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    {t("common.role")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {users.map((u, index) => (
                  <tr key={`${u.id}-${u.email ?? index}`} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700">
                          {(u.first_name?.[0] ?? "") + (u.last_name?.[0] ?? "")}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-900">
                            {u.first_name} {u.last_name}
                            {u.id === user?.empcloudUserId && (
                              <span className="ml-1.5 text-xs font-normal text-gray-400">{t("users.you")}</span>
                            )}
                          </p>
                          <p className="truncate text-xs text-gray-500">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {u.designation || "—"}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          ROLE_STYLES[u.role] || ROLE_STYLES.employee
                        }`}
                      >
                        {t(`roles.${u.role}`, { defaultValue: ROLE_LABELS[u.role] || u.role })}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={setPage}
        onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
      />
    </div>
  );
}
