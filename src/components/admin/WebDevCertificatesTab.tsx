import React, { useState, useEffect, useCallback } from 'react';
import {
  Award,
  Users,
  ClipboardCheck,
  CheckCircle2,
  Search,
  ExternalLink,
  ShieldX,
  RotateCcw,
  RefreshCw,
} from 'lucide-react';
import { adminFetch } from '../../services/cmsService';
import { useToast } from '../Toast';

interface AdminWebDevOverview {
  metrics: {
    totalEnrollments: number;
    totalAttempts: number;
    passedAttempts: number;
    totalCompletions: number;
    totalCertificates: number;
    validCertificates: number;
    revokedCertificates: number;
  };
  recentEnrollments: Array<{
    id: number;
    studentName: string;
    status: string;
    enrolledAt: string;
    completedAt: string | null;
  }>;
  recentAttempts: Array<{
    attemptId: string;
    studentName: string;
    scorePercent: number;
    passed: boolean;
    submittedAt: string;
  }>;
}

interface AdminCertRow {
  certificateId: string;
  studentName: string;
  courseTitle: string;
  scorePercent: number;
  completionDate: string;
  issuedAt: string;
  verificationUrl: string;
  status: 'valid' | 'revoked';
  revokedAt: string | null;
  revokedReason: string | null;
}

export const WebDevCertificatesTab: React.FC<{ onDataChanged?: () => void }> = ({ onDataChanged }) => {
  const { toast } = useToast();
  const [overview, setOverview] = useState<AdminWebDevOverview | null>(null);
  const [certs, setCerts] = useState<AdminCertRow[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadData = useCallback(async (q = '') => {
    setLoading(true);
    try {
      const [ovRes, certRes] = await Promise.all([
        adminFetch<{ data: AdminWebDevOverview }>('/api/admin/webdev/overview'),
        adminFetch<{ data: AdminCertRow[] }>(
          `/api/admin/webdev/certificates${q ? `?q=${encodeURIComponent(q)}` : ''}`
        ),
      ]);
      setOverview(ovRes.data);
      setCerts(certRes.data || []);
    } catch (err: any) {
      toast('Load Error', err?.message || 'Unable to load Web Dev Course metrics.', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadData('');
  }, [loadData]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void loadData(search.trim());
  };

  const handleToggleStatus = async (cert: AdminCertRow) => {
    const nextStatus = cert.status === 'valid' ? 'revoked' : 'valid';
    setUpdatingId(cert.certificateId);
    try {
      await adminFetch(`/api/admin/webdev/certificates/${encodeURIComponent(cert.certificateId)}/revoke`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus,
          reason: nextStatus === 'revoked' ? 'Revoked by administrator' : undefined,
        }),
      });
      toast(
        nextStatus === 'revoked' ? 'Certificate Revoked' : 'Certificate Restored',
        `${cert.certificateId} is now marked as ${nextStatus}.`,
        'success'
      );
      await loadData(search.trim());
      onDataChanged?.();
    } catch (err: any) {
      toast('Update Failed', err?.message || 'Unable to update certificate status.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const metrics = overview?.metrics;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
            Web Development Course &amp; Certificates
          </h2>
          <p className="text-xs text-slate-500">
            Enrollment metrics, exam completions, recent activity, and certificate revocation controls.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData(search.trim())}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Summary Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Enrollments</span>
            <Users className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="text-2xl font-black font-mono text-slate-900 dark:text-white">
            {metrics?.totalEnrollments ?? 0}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Exam Attempts</span>
            <ClipboardCheck className="w-4 h-4 text-sky-500" />
          </div>
          <p className="text-2xl font-black font-mono text-slate-900 dark:text-white">
            {metrics?.totalAttempts ?? 0}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Completions</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-black font-mono text-slate-900 dark:text-white">
            {metrics?.totalCompletions ?? 0}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Certificates</span>
            <Award className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black font-mono text-slate-900 dark:text-white">
            {metrics?.validCertificates ?? 0}
            <span className="text-xs font-normal text-slate-500 ml-1.5">
              ({metrics?.revokedCertificates ?? 0} revoked)
            </span>
          </p>
        </div>
      </div>

      {/* Certificates Registry Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            Issued Certificates
          </h3>
          <form onSubmit={handleSearchSubmit} className="flex gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID or student name..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none focus:border-indigo-500"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold"
            >
              Search
            </button>
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-4 py-3 font-bold">Certificate ID</th>
                <th className="px-4 py-3 font-bold">Student Name</th>
                <th className="px-4 py-3 font-bold">Score</th>
                <th className="px-4 py-3 font-bold">Completion Date</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {certs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No certificates have been issued yet.
                  </td>
                </tr>
              ) : (
                certs.map((cert) => (
                  <tr key={cert.certificateId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      {cert.certificateId}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">
                      {cert.studentName}
                    </td>
                    <td className="px-4 py-3 font-mono">{cert.scorePercent}%</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {cert.completionDate}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          cert.status === 'valid'
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {cert.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                      <a
                        href={`/#/verify/${cert.certificateId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold hover:bg-slate-200"
                      >
                        <ExternalLink className="w-3 h-3" /> Verify
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleToggleStatus(cert)}
                        disabled={updatingId === cert.certificateId}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold ${
                          cert.status === 'valid'
                            ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20'
                            : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20'
                        }`}
                      >
                        {cert.status === 'valid' ? (
                          <>
                            <ShieldX className="w-3 h-3" /> Revoke
                          </>
                        ) : (
                          <>
                            <RotateCcw className="w-3 h-3" /> Restore
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Course Activity */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            Recent Enrollments
          </h3>
          {(overview?.recentEnrollments || []).length === 0 ? (
            <p className="text-xs text-slate-500">No enrollments yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {overview!.recentEnrollments.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {item.studentName}
                  </span>
                  <span className="text-[11px] text-slate-500 capitalize shrink-0">
                    {item.status.replace('_', ' ')} · {new Date(item.enrolledAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            Recent Exam Attempts
          </h3>
          {(overview?.recentAttempts || []).length === 0 ? (
            <p className="text-xs text-slate-500">No exam attempts submitted yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {overview!.recentAttempts.map((item) => (
                <div key={item.attemptId} className="py-2.5 flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {item.studentName}
                  </span>
                  <span
                    className={`font-mono font-bold shrink-0 ${
                      item.passed ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {item.scorePercent}% ({item.passed ? 'Pass' : 'Retake'})
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
