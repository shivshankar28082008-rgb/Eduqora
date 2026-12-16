import React, { useState, useEffect } from 'react';
import {
  Users,
  FolderGit2,
  Search,
  Eye,
  CheckCircle2,
  Ban,
  ShieldAlert,
  Star,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  XCircle,
} from 'lucide-react';
import { adminFetch } from '../../services/cmsService';
import { useToast } from '../Toast';
import type { CmsProjectSubmissionRecord, StudentRecord } from '../../server/types/cms';

interface StudentsProjectsTabProps {
  mode: 'students' | 'projects';
  onDataChanged?: () => void;
}

interface StudentDetailData {
  student: StudentRecord;
  completedLessons: Array<{
    lessonId: string;
    courseId: string;
    xpEarned: number;
    completedAt: string;
  }>;
  projects: Array<{
    id: string;
    title: string;
    language: string;
    status: string;
    isFeatured: boolean;
    updatedAt: string;
  }>;
  quizAttempts: Array<{
    quizId: string;
    score: number;
    totalQuestions: number;
    correctCount: number;
    xpEarned: number;
    completedAt: string;
  }>;
}

export const StudentsProjectsTab: React.FC<StudentsProjectsTabProps> = ({
  mode,
  onDataChanged,
}) => {
  const { toast } = useToast();
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [totalStudents, setTotalStudents] = useState(0);
  const [page, setPage] = useState(1);
  const [studentSearch, setStudentSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [studentDetail, setStudentDetail] = useState<StudentDetailData | null>(null);

  const [projects, setProjects] = useState<CmsProjectSubmissionRecord[]>([]);
  const [projectSearch, setProjectSearch] = useState('');
  const [modFilter, setModFilter] = useState('');
  const [previewProject, setPreviewProject] = useState<CmsProjectSubmissionRecord | null>(null);
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [deleteTargetProject, setDeleteTargetProject] = useState<CmsProjectSubmissionRecord | null>(null);

  const [loading, setLoading] = useState(true);

  const loadStudents = async (p = page) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(p),
        limit: '15',
        ...(studentSearch.trim() ? { search: studentSearch.trim() } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      });
      const res = await adminFetch<{ items: StudentRecord[]; total: number }>(
        `/api/admin/students?${qs.toString()}`
      );
      setStudents(res.items || []);
      setTotalStudents(res.total || 0);
    } catch (err: any) {
      toast('Load Failed', err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadProjects = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        ...(projectSearch.trim() ? { search: projectSearch.trim() } : {}),
        ...(modFilter ? { moderationStatus: modFilter } : {}),
      });
      const res = await adminFetch<{ items: CmsProjectSubmissionRecord[] }>(
        `/api/admin/projects?${qs.toString()}`
      );
      setProjects(res.items || []);
    } catch (err: any) {
      toast('Load Failed', err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (mode === 'students') {
      void loadStudents(page);
    } else {
      void loadProjects();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, page, statusFilter, modFilter]);

  const handleInspectStudent = async (id: string) => {
    try {
      const res = await adminFetch<{ data: StudentDetailData }>(
        `/api/admin/students/${encodeURIComponent(id)}`
      );
      setStudentDetail(res.data);
    } catch (err: any) {
      toast('Inspection Failed', err.message, 'error');
    }
  };

  const handleUpdateStudentStatus = async (
    id: string,
    status: 'active' | 'deactivated' | 'restricted'
  ) => {
    try {
      await adminFetch(`/api/admin/students/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      toast('Student Updated', `Account status set to ${status}.`, 'success');
      if (studentDetail?.student.id === id) {
        setStudentDetail({
          ...studentDetail,
          student: { ...studentDetail.student, status },
        });
      }
      await loadStudents(page);
    } catch (err: any) {
      toast('Update Failed', err.message, 'error');
    }
  };

  const handleModerateProject = async (
    project: CmsProjectSubmissionRecord,
    moderationStatus: 'approved' | 'rejected' | 'pending',
    isFeatured: boolean,
    notes = ''
  ) => {
    try {
      await adminFetch(`/api/admin/projects/${encodeURIComponent(project.id)}/moderate`, {
        method: 'PATCH',
        body: JSON.stringify({
          moderationStatus,
          isFeatured,
          status: moderationStatus === 'rejected' ? 'removed' : 'published',
          reviewerNotes: notes,
        }),
      });
      toast('Project Updated', `${project.title} marked ${moderationStatus}.`, 'success');
      setPreviewProject(null);
      await loadProjects();
      onDataChanged?.();
    } catch (err: any) {
      toast('Moderation Failed', err.message, 'error');
    }
  };

  const handleConfirmDeleteProject = async () => {
    if (!deleteTargetProject) return;
    try {
      await adminFetch(`/api/admin/projects/${encodeURIComponent(deleteTargetProject.id)}`, {
        method: 'DELETE',
      });
      toast('Project Removed', `Deleted "${deleteTargetProject.title}".`, 'info');
      setDeleteTargetProject(null);
      setPreviewProject(null);
      await loadProjects();
      onDataChanged?.();
    } catch (err: any) {
      toast('Delete Failed', err.message, 'error');
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalStudents / 15));

  return (
    <div className="space-y-5">
      {/* Header & Filters */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {mode === 'students' ? (
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
              <Users className="w-4 h-4 text-indigo-500" />
              <span>Registered Students ({totalStudents})</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
              <FolderGit2 className="w-4 h-4 text-amber-500" />
              <span>Submitted Projects ({projects.length})</span>
            </div>
          )}
        </div>

        {mode === 'students' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              void loadStudents(1);
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search name or email..."
                className="pl-8 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="restricted">Restricted</option>
              <option value="deactivated">Deactivated</option>
            </select>
            <button
              type="submit"
              className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
            >
              Search
            </button>
          </form>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadProjects();
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={projectSearch}
                onChange={(e) => setProjectSearch(e.target.value)}
                placeholder="Search projects..."
                className="pl-8 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
            </div>
            <select
              value={modFilter}
              onChange={(e) => setModFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            >
              <option value="">All Moderation States</option>
              <option value="pending">Pending Review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
            <button
              type="submit"
              className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
            >
              Filter
            </button>
          </form>
        )}
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl bg-slate-200 dark:bg-slate-800/70 animate-pulse" />
      ) : mode === 'students' ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          {students.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-500">
              No synced student profiles match your query yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500">
                    <th className="py-3 px-4 font-semibold">Student</th>
                    <th className="py-3 px-4 font-semibold">Progress &amp; XP</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Joined</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {students.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-900 dark:text-white">{s.name}</p>
                        <p className="text-[11px] text-slate-500">{s.email}</p>
                      </td>
                      <td className="py-3 px-4 tabular-nums">
                        <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                          Lvl {s.level} · {s.xp} XP
                        </span>
                        <span className="text-slate-400"> · {s.coins} coins · {s.streak}d streak</span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-md font-semibold text-[11px] capitalize ${
                            s.status === 'active'
                              ? 'bg-emerald-500/10 text-emerald-600'
                              : s.status === 'restricted'
                              ? 'bg-amber-500/10 text-amber-600'
                              : 'bg-rose-500/10 text-rose-600'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-500 tabular-nums">
                        {new Date(s.joinedAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleInspectStudent(s.id)}
                            title="Inspect Profile"
                            className="p-1.5 rounded-lg hover:bg-indigo-500/10 text-indigo-600"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {s.status !== 'active' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateStudentStatus(s.id, 'active')}
                              title="Activate"
                              className="p-1.5 rounded-lg hover:bg-emerald-500/10 text-emerald-600"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {s.status !== 'restricted' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateStudentStatus(s.id, 'restricted')}
                              title="Restrict"
                              className="p-1.5 rounded-lg hover:bg-amber-500/10 text-amber-600"
                            >
                              <ShieldAlert className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {s.status !== 'deactivated' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateStudentStatus(s.id, 'deactivated')}
                              title="Deactivate"
                              className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-600"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Projects Moderation List */
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          {projects.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-500">
              No submitted student projects found.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500">
                    <th className="py-3 px-4 font-semibold">Project</th>
                    <th className="py-3 px-4 font-semibold">Author</th>
                    <th className="py-3 px-4 font-semibold">Language</th>
                    <th className="py-3 px-4 font-semibold">Moderation</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {projects.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 dark:text-white">{p.title}</span>
                          {p.isFeatured && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 text-[10px] font-bold">
                              <Star className="w-2.5 h-2.5 fill-amber-500" /> Featured
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 truncate max-w-md">{p.description}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-800 dark:text-slate-200">{p.authorName || 'Student'}</p>
                        <p className="text-[11px] text-slate-500">{p.authorEmail}</p>
                      </td>
                      <td className="py-3 px-4 uppercase font-semibold">{p.language}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-md font-semibold text-[11px] capitalize ${
                            p.moderationStatus === 'approved'
                              ? 'bg-emerald-500/10 text-emerald-600'
                              : p.moderationStatus === 'rejected'
                              ? 'bg-rose-500/10 text-rose-600'
                              : 'bg-amber-500/10 text-amber-600'
                          }`}
                        >
                          {p.moderationStatus}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewProject(p);
                              setReviewerNotes(p.reviewerNotes || '');
                            }}
                            title="Inspect Files"
                            className="p-1.5 rounded-lg hover:bg-indigo-500/10 text-indigo-600"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleModerateProject(p, 'approved', p.isFeatured)}
                            title="Approve"
                            className="p-1.5 rounded-lg hover:bg-emerald-500/10 text-emerald-600"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleModerateProject(p, 'rejected', false)}
                            title="Reject"
                            className="p-1.5 rounded-lg hover:bg-amber-500/10 text-amber-600"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleModerateProject(p, 'approved', !p.isFeatured)}
                            title={p.isFeatured ? 'Unfeature' : 'Feature'}
                            className="p-1.5 rounded-lg hover:bg-amber-500/10 text-amber-500"
                          >
                            <Star className={`w-3.5 h-3.5 ${p.isFeatured ? 'fill-amber-500' : ''}`} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTargetProject(p)}
                            title="Delete"
                            className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Student Detail Modal */}
      {studentDetail && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5 shadow-2xl text-xs">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {studentDetail.student.name}
                </h3>
                <p className="text-slate-500">{studentDetail.student.email}</p>
                <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                  Registered: {new Date(studentDetail.student.joinedAt).toLocaleString()} · Status:{' '}
                  <span className="capitalize font-semibold">{studentDetail.student.status}</span>
                </p>
              </div>
              <button type="button" onClick={() => setStudentDetail(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <span className="text-slate-500">Level &amp; XP</span>
                <p className="text-sm font-bold mt-0.5 tabular-nums">
                  Lvl {studentDetail.student.level} · {studentDetail.student.xp} XP
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <span className="text-slate-500">Lessons Completed</span>
                <p className="text-sm font-bold mt-0.5 tabular-nums">{studentDetail.completedLessons.length}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <span className="text-slate-500">Projects / Quizzes</span>
                <p className="text-sm font-bold mt-0.5 tabular-nums">
                  {studentDetail.projects.length} / {studentDetail.quizAttempts.length}
                </p>
              </div>
            </div>

            <div>
              <h4 className="font-bold text-slate-800 dark:text-slate-200 mb-2">Completed Lessons</h4>
              {studentDetail.completedLessons.length === 0 ? (
                <p className="text-slate-500">No completed lessons synced yet.</p>
              ) : (
                <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                  {studentDetail.completedLessons.map((l, i) => (
                    <div key={i} className="px-3 py-2 flex justify-between">
                      <span>{l.courseId.toUpperCase()} · {l.lessonId}</span>
                      <span className="font-semibold text-emerald-600">+{l.xpEarned} XP</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleUpdateStudentStatus(studentDetail.student.id, 'active')}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                >
                  Activate
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateStudentStatus(studentDetail.student.id, 'restricted')}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-semibold"
                >
                  Restrict
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateStudentStatus(studentDetail.student.id, 'deactivated')}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold"
                >
                  Deactivate
                </button>
              </div>
              <button
                type="button"
                onClick={() => setStudentDetail(null)}
                className="px-4 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Project Preview & Moderation Modal */}
      {previewProject && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[90dvh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl text-xs">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {previewProject.title}
                </h3>
                <p className="text-slate-500">
                  By {previewProject.authorName || 'Student'} ({previewProject.language})
                </p>
              </div>
              <button type="button" onClick={() => setPreviewProject(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {(previewProject.files || []).map((f) => (
                <div key={f.id} className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <div className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 font-mono font-semibold">
                    {f.name} ({f.language})
                  </div>
                  <pre className="p-3 bg-slate-950 text-slate-100 overflow-x-auto max-h-48 text-[11px]">
                    {f.content}
                  </pre>
                </div>
              ))}
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Reviewer Notes</label>
              <input
                type="text"
                value={reviewerNotes}
                onChange={(e) => setReviewerNotes(e.target.value)}
                placeholder="Optional moderation feedback..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>

            <div className="flex flex-wrap justify-between gap-2 pt-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleModerateProject(previewProject, 'approved', false, reviewerNotes)}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-semibold"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => handleModerateProject(previewProject, 'approved', true, reviewerNotes)}
                  className="px-3.5 py-2 rounded-xl bg-amber-600 text-white font-semibold"
                >
                  Approve &amp; Feature
                </button>
                <button
                  type="button"
                  onClick={() => handleModerateProject(previewProject, 'rejected', false, reviewerNotes)}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 text-white font-semibold"
                >
                  Reject
                </button>
              </div>
              <button
                type="button"
                onClick={() => setPreviewProject(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Project Delete Confirmation Modal */}
      {deleteTargetProject && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Confirm Project Deletion
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Delete project <strong>{deleteTargetProject.title}</strong> by{' '}
              {deleteTargetProject.authorName || 'Student'}? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTargetProject(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteProject}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
