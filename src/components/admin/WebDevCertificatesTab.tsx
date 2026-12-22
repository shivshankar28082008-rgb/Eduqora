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
  Pencil,
  Trash2,
  X,
  AlertTriangle,
  Loader2,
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

interface AdminEnrollmentRow {
  id: number;
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
  country: string;
  state: string;
  city: string;
  collegeName: string | null;
  completedTopicsCount: number;
  attemptsCount: number;
  status: 'enrolled' | 'in_progress' | 'completed';
  certificateId: string | null;
  certificateStatus: 'valid' | 'revoked' | null;
  certificateScore: number | null;
  enrolledAt: string;
  completedAt: string | null;
}

export const WebDevCertificatesTab: React.FC<{ onDataChanged?: () => void }> = ({ onDataChanged }) => {
  const { toast } = useToast();
  const [overview, setOverview] = useState<AdminWebDevOverview | null>(null);
  const [certs, setCerts] = useState<AdminCertRow[]>([]);
  const [enrollments, setEnrollments] = useState<AdminEnrollmentRow[]>([]);
  const [search, setSearch] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Edit Certificate Name Modal
  const [editingCert, setEditingCert] = useState<AdminCertRow | null>(null);
  const [certNameInput, setCertNameInput] = useState('');
  const [syncCertToEnroll, setSyncCertToEnroll] = useState(true);
  const [savingCertName, setSavingCertName] = useState(false);

  // Edit Student Enrollment Modal
  const [editingStudent, setEditingStudent] = useState<AdminEnrollmentRow | null>(null);
  const [studentForm, setStudentForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    country: 'India',
    state: '',
    city: '',
    collegeName: '',
    syncCertificateName: true,
  });
  const [savingStudent, setSavingStudent] = useState(false);

  // Delete Student Confirmation Modal
  const [deletingStudent, setDeletingStudent] = useState<AdminEnrollmentRow | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const loadData = useCallback(async (certQuery = '', enrollQuery = '') => {
    setLoading(true);
    try {
      const [ovRes, certRes, enrollRes] = await Promise.all([
        adminFetch<{ data: AdminWebDevOverview }>('/api/admin/webdev/overview'),
        adminFetch<{ data: AdminCertRow[] }>(
          `/api/admin/webdev/certificates${certQuery ? `?q=${encodeURIComponent(certQuery)}` : ''}`
        ),
        adminFetch<{ data: AdminEnrollmentRow[] }>(
          `/api/admin/webdev/enrollments${enrollQuery ? `?q=${encodeURIComponent(enrollQuery)}` : ''}`
        ),
      ]);
      setOverview(ovRes.data);
      setCerts(certRes.data || []);
      setEnrollments(enrollRes.data || []);
    } catch (err: any) {
      toast('Load Error', err?.message || 'Unable to load Web Dev Course metrics.', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadData('', '');
  }, [loadData]);

  const handleCertSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void loadData(search.trim(), studentSearch.trim());
  };

  const handleStudentSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void loadData(search.trim(), studentSearch.trim());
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
      await loadData(search.trim(), studentSearch.trim());
      onDataChanged?.();
    } catch (err: any) {
      toast('Update Failed', err?.message || 'Unable to update certificate status.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const openEditCertModal = (cert: AdminCertRow) => {
    setEditingCert(cert);
    setCertNameInput(cert.studentName);
    setSyncCertToEnroll(true);
  };

  const handleSaveCertName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCert) return;
    if (certNameInput.trim().length < 2) {
      toast('Invalid Name', 'Student name must be at least 2 characters.', 'error');
      return;
    }
    setSavingCertName(true);
    try {
      await adminFetch(`/api/admin/webdev/certificates/${encodeURIComponent(editingCert.certificateId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          studentName: certNameInput.trim(),
          syncEnrollmentName: syncCertToEnroll,
        }),
      });
      toast(
        'Certificate Name Updated',
        `${editingCert.certificateId} updated to "${certNameInput.trim()}". PDF refreshed automatically.`,
        'success'
      );
      setEditingCert(null);
      await loadData(search.trim(), studentSearch.trim());
      onDataChanged?.();
    } catch (err: any) {
      toast('Update Failed', err?.message || 'Unable to update certificate name.', 'error');
    } finally {
      setSavingCertName(false);
    }
  };

  const openEditStudentModal = (student: AdminEnrollmentRow) => {
    setEditingStudent(student);
    setStudentForm({
      fullName: student.fullName,
      email: student.email,
      phone: student.phone || '',
      country: student.country || 'India',
      state: student.state || '',
      city: student.city || '',
      collegeName: student.collegeName || '',
      syncCertificateName: true,
    });
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    if (studentForm.fullName.trim().length < 2) {
      toast('Invalid Name', 'Student full name must be at least 2 characters.', 'error');
      return;
    }
    setSavingStudent(true);
    try {
      await adminFetch(`/api/admin/webdev/enrollments/${editingStudent.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: studentForm.fullName.trim(),
          email: studentForm.email.trim(),
          phone: studentForm.phone.trim(),
          country: studentForm.country.trim(),
          state: studentForm.state.trim(),
          city: studentForm.city.trim(),
          collegeName: studentForm.collegeName.trim(),
          syncCertificateName: studentForm.syncCertificateName,
        }),
      });
      toast(
        'Student Updated',
        `"${studentForm.fullName.trim()}" details saved${
          editingStudent.certificateId && studentForm.syncCertificateName ? ' and certificate PDF refreshed' : ''
        }.`,
        'success'
      );
      setEditingStudent(null);
      await loadData(search.trim(), studentSearch.trim());
      onDataChanged?.();
    } catch (err: any) {
      toast('Update Failed', err?.message || 'Unable to update student details.', 'error');
    } finally {
      setSavingStudent(false);
    }
  };

  const handleConfirmDeleteStudent = async () => {
    if (!deletingStudent) return;
    setDeletingBusy(true);
    try {
      await adminFetch(`/api/admin/webdev/enrollments/${deletingStudent.id}`, {
        method: 'DELETE',
      });
      toast(
        'Student Deleted',
        `Removed "${deletingStudent.fullName}" from Web Development Course enrollments.`,
        'success'
      );
      setDeletingStudent(null);
      await loadData(search.trim(), studentSearch.trim());
      onDataChanged?.();
    } catch (err: any) {
      toast('Delete Failed', err?.message || 'Unable to delete registered student.', 'error');
    } finally {
      setDeletingBusy(false);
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
            Enrollment metrics, registered student management (edit name/details or delete), exam completions, and certificate controls.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData(search.trim(), studentSearch.trim())}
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
          <form onSubmit={handleCertSearchSubmit} className="flex gap-2 w-full sm:w-auto">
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
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => openEditCertModal(cert)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-semibold hover:bg-indigo-500/20"
                        title="Fix student name on certificate"
                      >
                        <Pencil className="w-3 h-3" /> Edit Name
                      </button>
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

      {/* Registered Students (Enrollments) Management Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Registered Students ({enrollments.length})
            </h3>
            <p className="text-[11px] text-slate-500">
              Fix spelling mistakes in student names/details or delete enrolled student records.
            </p>
          </div>
          <form onSubmit={handleStudentSearchSubmit} className="flex gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search name, email, city..."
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
                <th className="px-4 py-3 font-bold">Student</th>
                <th className="px-4 py-3 font-bold">Location / College</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 font-bold">Attempts</th>
                <th className="px-4 py-3 font-bold">Certificate</th>
                <th className="px-4 py-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {enrollments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No registered students found.
                  </td>
                </tr>
              ) : (
                enrollments.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900 dark:text-white">{s.fullName}</p>
                      <p className="text-[11px] text-slate-500 truncate max-w-[200px]">{s.email}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                      <p>{[s.city, s.state, s.country].filter(Boolean).join(', ') || '—'}</p>
                      {s.collegeName && (
                        <p className="text-[11px] text-slate-500 truncate max-w-[180px]">{s.collegeName}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          s.status === 'completed'
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            : s.status === 'in_progress'
                            ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {s.status.replace('_', ' ')}
                      </span>
                      <span className="block text-[10px] text-slate-400 mt-0.5">
                        {new Date(s.enrolledAt).toLocaleDateString()}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700 dark:text-slate-300">
                      {s.attemptsCount}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {s.certificateId ? (
                        <span className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          {s.certificateId}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => openEditStudentModal(s)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-semibold hover:bg-indigo-500/20"
                      >
                        <Pencil className="w-3 h-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingStudent(s)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 font-semibold hover:bg-rose-500/20"
                      >
                        <Trash2 className="w-3 h-3" /> Delete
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

      {/* Modal: Fix Certificate Student Name */}
      {editingCert && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveCertName}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Correct Certificate Name
                </h3>
                <p className="text-xs text-slate-500 font-mono mt-0.5">{editingCert.certificateId}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCert(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Corrected Student Full Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={certNameInput}
                onChange={(e) => setCertNameInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={syncCertToEnroll}
                onChange={(e) => setSyncCertToEnroll(e.target.checked)}
                className="rounded border-slate-300"
              />
              Also update student&apos;s enrollment record name
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingCert(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingCertName}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-60"
              >
                {savingCertName && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save &amp; Refresh PDF
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Edit Registered Student Details */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveStudent}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-xl max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Edit Registered Student
                </h3>
                <p className="text-xs text-slate-500">Fix name spelling mistakes or contact details.</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Full Name</label>
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  value={studentForm.fullName}
                  onChange={(e) => setStudentForm((prev) => ({ ...prev, fullName: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={studentForm.email}
                  onChange={(e) => setStudentForm((prev) => ({ ...prev, email: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Phone</label>
                <input
                  value={studentForm.phone}
                  onChange={(e) => setStudentForm((prev) => ({ ...prev, phone: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">City</label>
                <input
                  value={studentForm.city}
                  onChange={(e) => setStudentForm((prev) => ({ ...prev, city: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">State</label>
                <input
                  value={studentForm.state}
                  onChange={(e) => setStudentForm((prev) => ({ ...prev, state: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Country</label>
                <input
                  value={studentForm.country}
                  onChange={(e) => setStudentForm((prev) => ({ ...prev, country: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">College / School</label>
                <input
                  value={studentForm.collegeName}
                  onChange={(e) => setStudentForm((prev) => ({ ...prev, collegeName: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {editingStudent.certificateId && (
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={studentForm.syncCertificateName}
                  onChange={(e) => setStudentForm((prev) => ({ ...prev, syncCertificateName: e.target.checked }))}
                  className="rounded border-slate-300"
                />
                Also update name on issued certificate <span className="font-mono font-bold">{editingStudent.certificateId}</span> &amp; regenerate PDF
              </label>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingStudent}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-60"
              >
                {savingStudent && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Confirm Delete Student */}
      {deletingStudent && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900 p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Delete Registered Student?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  Are you sure you want to permanently remove <strong>{deletingStudent.fullName}</strong> ({deletingStudent.email})?
                  This will delete their Web Development Course enrollment, {deletingStudent.attemptsCount} exam attempt(s)
                  {deletingStudent.certificateId ? `, and certificate ${deletingStudent.certificateId}` : ''}.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingStudent(null)}
                disabled={deletingBusy}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteStudent()}
                disabled={deletingBusy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-60"
              >
                {deletingBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Delete Student
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
