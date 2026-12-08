import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Award,
  AlertTriangle,
  XCircle,
  CheckCircle,
  Loader2,
  ShieldCheck,
  Search,
  X,
  User as UserIcon,
} from "lucide-react";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import {
  useMyCertificates,
  useAllCertificates,
  useVerifyCertificateByNumber,
} from "@/api/hooks";
import CertificateDownload from "@/components/lms/CertificateDownload";
import { useAuthStore, isAdminRole } from "@/lib/auth-store";
import { formatDate } from "@/lib/utils";
import PageQueryError from "@/components/PageQueryError";
import Pagination from "@/components/Pagination";

function StatusBadge({ status }: { status: string }) {
  const { t } = useTranslation();
  switch (status) {
    case "active":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-700">
          <ShieldCheck className="h-3 w-3" /> {t("certifications.status.active")}
        </span>
      );
    case "expired":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-700">
          <XCircle className="h-3 w-3" /> {t("certifications.status.expired")}
        </span>
      );
    case "revoked":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700">
          <XCircle className="h-3 w-3" /> {t("certifications.status.revoked")}
        </span>
      );
    default:
      return null;
  }
}

function isExpiringSoon(expiryDate: string | null) {
  if (!expiryDate) return false;
  return dayjs(expiryDate).diff(dayjs(), "day") <= 30 && dayjs(expiryDate).isAfter(dayjs());
}

/* ── Verify Certificate Dialog ──────────────────────────────────────────── */
function VerifyCertificateDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const [certNumber, setCertNumber] = useState("");
  const [result, setResult] = useState<any | null>(null);
  const [notFound, setNotFound] = useState(false);
  const verifyMutation = useVerifyCertificateByNumber();

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!certNumber.trim()) {
      toast.error(t("certifications.enterCertNumber"));
      return;
    }
    setResult(null);
    setNotFound(false);
    try {
      const res = await verifyMutation.mutateAsync(certNumber.trim());
      if (res.success && res.data) {
        setResult(res.data);
      } else {
        setNotFound(true);
      }
    } catch {
      setNotFound(true);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        style={{ maxWidth: "480px" }}
        className="w-full rounded-2xl border border-gray-100 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-indigo-100 p-1.5">
              <ShieldCheck className="h-4 w-4 text-indigo-600" />
            </div>
            <h3 className="text-base font-semibold text-gray-900">{t("certifications.verifyCertificate")}</h3>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-6 py-5">
          <form onSubmit={handleVerify} className="space-y-3">
            <label className="block text-sm font-medium text-gray-700">
              {t("certifications.certificateNumber")}
            </label>
            <div className="flex gap-2">
              <input
                autoFocus
                value={certNumber}
                onChange={(e) => setCertNumber(e.target.value)}
                placeholder={t("certifications.certNumberPlaceholder")}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
              />
              <button
                type="submit"
                disabled={verifyMutation.isPending}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
              >
                {verifyMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                {t("certifications.verify")}
              </button>
            </div>
            <p className="text-xs text-gray-500">
              {t("certifications.verifyHint")}
            </p>
          </form>

          {notFound && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm">
              <XCircle className="h-5 w-5 text-red-600" />
              <span className="text-red-700 font-medium">{t("certifications.notFound")}</span>
            </div>
          )}

          {result && (
            <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50 p-4">
              <div className="mb-3 flex items-center gap-2">
                {result.is_valid ? (
                  <>
                    <CheckCircle className="h-5 w-5 text-green-600" />
                    <span className="text-sm font-semibold text-green-700">{t("certifications.isValid")}</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-5 w-5 text-red-600" />
                    <span className="text-sm font-semibold text-red-700">{t("certifications.isNotValid")}</span>
                  </>
                )}
              </div>
              <dl className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <dt className="text-gray-500">{t("certifications.number")}</dt>
                  <dd className="font-mono text-gray-800">{result.certificate_number}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-gray-500">{t("common.status")}</dt>
                  <dd className="capitalize text-gray-800">{t(`certifications.status.${result.status}`, { defaultValue: result.status })}</dd>
                </div>
                {result.course_title && (
                  <div className="flex justify-between">
                    <dt className="text-gray-500">{t("certifications.course")}</dt>
                    <dd className="text-gray-800">{result.course_title}</dd>
                  </div>
                )}
                {result.issued_at && (
                  <div className="flex justify-between">
                    <dt className="text-gray-500">{t("certifications.issued")}</dt>
                    <dd className="text-gray-800">{formatDate(result.issued_at)}</dd>
                  </div>
                )}
                {result.expires_at && (
                  <div className="flex justify-between">
                    <dt className="text-gray-500">{t("certifications.expires")}</dt>
                    <dd className="text-gray-800">{formatDate(result.expires_at)}</dd>
                  </div>
                )}
              </dl>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Certificate Card ───────────────────────────────────────────────────── */
function CertCard({ cert, showOwner, isAdmin }: { cert: any; showOwner?: boolean; isAdmin: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="relative flex flex-col rounded-lg border border-gray-200 bg-white p-5 shadow-sm transition hover:shadow-md">
      {isExpiringSoon(cert.expiryDate) && (
        <div className="absolute -top-2 -right-2 flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
          <AlertTriangle className="h-3 w-3" /> {t("certifications.expiringSoon")}
        </div>
      )}

      <div className="mb-3 flex items-start justify-between gap-2">
        <h3 className="text-sm font-semibold text-gray-900 line-clamp-2">
          {cert.courseName}
        </h3>
        <StatusBadge status={cert.status} />
      </div>

      {showOwner && cert.userName && (
        <div className="mb-3 flex items-center gap-1.5 text-xs text-gray-600">
          <UserIcon className="h-3.5 w-3.5 text-gray-400" />
          <span className="truncate">{cert.userName}</span>
          {cert.userEmail && <span className="text-gray-400">· {cert.userEmail}</span>}
        </div>
      )}

      <dl className="flex-1 space-y-1 text-sm text-gray-500">
        <div className="flex justify-between">
          <dt>{t("certifications.certificateHash")}</dt>
          <dd className="font-mono text-xs text-gray-700">{cert.certificateNumber}</dd>
        </div>
        <div className="flex justify-between">
          <dt>{t("certifications.issued")}</dt>
          <dd>{formatDate(cert.issuedDate)}</dd>
        </div>
        {cert.expiryDate && (
          <div className="flex justify-between">
            <dt>{t("certifications.expires")}</dt>
            <dd
              className={
                isExpiringSoon(cert.expiryDate)
                  ? "font-medium text-amber-600"
                  : dayjs(cert.expiryDate).isBefore(dayjs())
                    ? "font-medium text-red-600"
                    : ""
              }
            >
              {formatDate(cert.expiryDate)}
            </dd>
          </div>
        )}
      </dl>

      <div className="mt-4">
        <CertificateDownload certificateId={cert.id} showVerify={isAdmin} />
      </div>
    </div>
  );
}

/* ── Admin View: all org certificates + verify by number ────────────────── */
function AdminCertificationsView() {
  const { t } = useTranslation();
  const [showVerifyDialog, setShowVerifyDialog] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const { data, isLoading, isError, error, refetch } = useAllCertificates({ limit: 100 });

  const allCerts: any[] = data?.data?.data ?? data?.data ?? [];

  const filtered = allCerts.filter((c: any) => {
        const q = search.toLowerCase();
        const matchesSearch = !q.trim() || (
          c.certificateNumber?.toLowerCase().includes(q) ||
          c.courseName?.toLowerCase().includes(q) ||
          c.userName?.toLowerCase().includes(q) ||
          c.userEmail?.toLowerCase().includes(q)
        );
        return matchesSearch && (statusFilter === "all" || String(c.status ?? "active") === statusFilter);
      });
  const visibleCertificates = filtered.slice((page - 1) * pageSize, page * pageSize);

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    );
  }

  if (isError) {
    return <PageQueryError title={t("application.certificatesCouldNotBeLoaded")} error={error} onRetry={() => void refetch()} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Award className="h-7 w-7 text-brand-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t("certifications.title")}</h1>
            <p className="text-sm text-gray-500">
              {t("certifications.certsIssued", { count: allCerts.length })}
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowVerifyDialog(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 transition"
        >
          <ShieldCheck className="h-4 w-4" />
          {t("certifications.verifyCertificate")}
        </button>
      </div>

      {allCerts.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
          <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder={t("certifications.searchPlaceholder")}
            className="w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
          />
          </div>
          <select aria-label={t("application.filterCertificatesByStatus")} value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm"><option value="all">{t("compliance.statusFilter.all")}</option><option value="active">{t("common.active")}</option><option value="expired">{t("common.expired")}</option><option value="revoked">{t("certifications.status.revoked")}</option></select>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="flex min-h-80 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-gray-300 bg-gradient-to-br from-gray-50 to-amber-50/70 p-12 text-center dark:from-slate-900 dark:to-amber-950/20">
          <Award className="h-12 w-12 text-gray-400" />
          <h3 className="mt-4 text-lg font-medium text-gray-900">
            {allCerts.length === 0 ? t("certifications.noCertsIssued") : t("certifications.noMatches")}
          </h3>
          <p className="mt-1 text-sm text-gray-500">
            {allCerts.length === 0
              ? t("certifications.noCertsIssuedBody")
              : t("certifications.tryDifferentSearch")}
          </p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleCertificates.map((cert: any) => (
            <CertCard key={cert.id} cert={cert} showOwner isAdmin />
          ))}
        </div>
      )}

      <Pagination page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />

      {showVerifyDialog && <VerifyCertificateDialog onClose={() => setShowVerifyDialog(false)} />}
    </div>
  );
}

/* ── Employee View: own certificates ────────────────────────────────────── */
function EmployeeCertificationsView() {
  const { t } = useTranslation();
  const { data, isLoading, isError, error, refetch } = useMyCertificates();
  const certificates: any[] = data?.data ?? [];
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const visibleCertificates = certificates.slice((page - 1) * pageSize, page * pageSize);

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    );
  }

  if (isError) {
    return <PageQueryError title={t("application.certificatesCouldNotBeLoaded")} error={error} onRetry={() => void refetch()} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Award className="h-7 w-7 text-brand-600" />
        <h1 className="text-2xl font-bold text-gray-900">{t("certifications.myTitle")}</h1>
      </div>

      {certificates.length === 0 ? (
        <div className="flex min-h-80 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-gray-300 bg-gradient-to-br from-gray-50 to-amber-50/70 p-12 text-center dark:from-slate-900 dark:to-amber-950/20">
          <Award className="h-12 w-12 text-gray-400" />
          <h3 className="mt-4 text-lg font-medium text-gray-900">{t("certifications.noCertsYet")}</h3>
          <p className="mt-1 text-sm text-gray-500">
            {t("certifications.noCertsYetBody")}
          </p>
          <Link to="/courses" className="mt-5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
            {t("application.browseCourses")}</Link>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleCertificates.map((cert: any) => (
            <CertCard key={cert.id} cert={cert} isAdmin={false} />
          ))}
        </div>
      )}
      <Pagination page={page} pageSize={pageSize} total={certificates.length} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />
    </div>
  );
}

/* ── Main export ────────────────────────────────────────────────────────── */
export default function CertificationsPage() {
  const user = useAuthStore((s) => s.user);
  const isAdmin = isAdminRole(user?.role);
  const [searchParams] = useSearchParams();
  // ?view=my forces the personal view even for admins — used by the
  // "My Certifications" menu item in the sidebar.
  const viewMode = searchParams.get("view");

  if (isAdmin && viewMode !== "my") {
    return <AdminCertificationsView />;
  }
  return <EmployeeCertificationsView />;
}
