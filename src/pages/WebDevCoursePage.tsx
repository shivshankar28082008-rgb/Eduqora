import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Code2,
  Download,
  ExternalLink,
  GraduationCap,
  Loader2,
  Copy,
  Check,
  Award,
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FileCode2,
  Palette,
  Braces,
  Sparkles,
  RotateCcw,
  Clock,
  Coffee,
  Layers,
  Cpu,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/Toast';
import {
  webdevService,
  type WebDevCourseOverview,
  type WebDevModuleNotes,
  type WebDevProgress,
  type WebDevExamStartResponse,
  type WebDevExamResult,
  type WebDevEnrollment,
  type EnrollmentFormPayload,
} from '../services/webdevService';
import { buildPublicVerifyUrl } from '../config/siteConfig';
import { WebDevEnrollmentModal } from '../components/webdev/WebDevEnrollmentModal';
import { WebDevExamView, clearExamBackup } from '../components/webdev/WebDevExamView';
import { WebDevPaymentView } from '../components/webdev/WebDevPaymentView';

interface WebDevCoursePageProps {
  courseId?: string;
  onNavigate: (route: string) => void;
}

type PageView = 'landing' | 'learn' | 'payment' | 'exam' | 'result';

interface ModuleMeta {
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  bg: string;
  badge: string;
  shortLabel: string;
}

const MODULE_META: Record<string, ModuleMeta> = {
  html: {
    icon: FileCode2,
    color: 'text-orange-600 dark:text-orange-400',
    bg: 'bg-orange-50 dark:bg-orange-950/40 border-orange-200/80 dark:border-orange-800/70',
    badge: 'HTML5 · 35 Exam Qs',
    shortLabel: 'HTML',
  },
  css: {
    icon: Palette,
    color: 'text-sky-600 dark:text-sky-400',
    bg: 'bg-sky-50 dark:bg-sky-950/40 border-sky-200/80 dark:border-sky-800/70',
    badge: 'CSS3 · 35 Exam Qs',
    shortLabel: 'CSS',
  },
  javascript: {
    icon: Braces,
    color: 'text-amber-600 dark:text-amber-400',
    bg: 'bg-amber-50 dark:bg-amber-950/40 border-amber-200/80 dark:border-amber-800/70',
    badge: 'JavaScript · 30 Exam Qs',
    shortLabel: 'JavaScript',
  },
  'java-core': {
    icon: Coffee,
    color: 'text-rose-600 dark:text-rose-400',
    bg: 'bg-rose-50 dark:bg-rose-950/40 border-rose-200/80 dark:border-rose-800/70',
    badge: 'Core Java · 35 Exam Qs',
    shortLabel: 'Core Java',
  },
  'java-oop': {
    icon: Layers,
    color: 'text-indigo-600 dark:text-indigo-400',
    bg: 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200/80 dark:border-indigo-800/70',
    badge: 'OOP & Collections · 35 Exam Qs',
    shortLabel: 'OOP & Collections',
  },
  'java-advanced': {
    icon: Cpu,
    color: 'text-emerald-600 dark:text-emerald-400',
    bg: 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200/80 dark:border-emerald-800/70',
    badge: 'Advanced Java · 30 Exam Qs',
    shortLabel: 'Advanced Java',
  },
};

function getModuleMeta(slug: string, fallbackTitle?: string): ModuleMeta {
  return (
    MODULE_META[slug] || {
      icon: BookOpen,
      color: 'text-indigo-600 dark:text-indigo-400',
      bg: 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200/80 dark:border-indigo-800/70',
      badge: fallbackTitle || slug,
      shortLabel: fallbackTitle || slug.toUpperCase(),
    }
  );
}

const SCORE_CARD_COLORS = [
  'text-orange-600 dark:text-orange-400',
  'text-sky-600 dark:text-sky-400',
  'text-amber-600 dark:text-amber-400',
];

export const WebDevCoursePage: React.FC<WebDevCoursePageProps> = ({
  courseId = 'web-development-course',
  onNavigate,
}) => {
  const { isAuthenticated, firebaseUser, profile } = useAuth();
  const { toast } = useToast();

  const defaultFeeInr = courseId === 'java-developer-course' ? 9 : 0;
  const defaultCourseTitle =
    courseId === 'java-developer-course' ? 'The Complete Java Developer' : 'Web Development Course';
  const defaultModuleSlug = courseId === 'java-developer-course' ? 'java-core' : 'html';

  const [view, setView] = useState<PageView>('landing');
  const [loading, setLoading] = useState(true);
  const [courseOverview, setCourseOverview] = useState<WebDevCourseOverview | null>(null);
  const [progress, setProgress] = useState<WebDevProgress | null>(null);
  const [modulesNotes, setModulesNotes] = useState<WebDevModuleNotes[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);

  const [activeModuleSlug, setActiveModuleSlug] = useState<string>(defaultModuleSlug);
  const [activeNoteId, setActiveNoteId] = useState<string>('');
  const [markingNoteId, setMarkingNoteId] = useState<string | null>(null);

  const [enrollModalOpen, setEnrollModalOpen] = useState(false);

  const [examData, setExamData] = useState<WebDevExamStartResponse | null>(null);
  const [examLoading, setExamLoading] = useState(false);
  const [examSubmitting, setExamSubmitting] = useState(false);
  const [examError, setExamError] = useState('');
  const [examResult, setExamResult] = useState<WebDevExamResult | null>(null);

  const [downloadingCert, setDownloadingCert] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [pageError, setPageError] = useState('');

  const canUseBackendAuth = Boolean(firebaseUser);
  const currentUid = firebaseUser?.uid || null;

  const progressReqIdRef = useRef(0);
  const enrolledUidRef = useRef<string | null>(null);
  const prevUidRef = useRef<string | null>(currentUid);

  // Reset enrollment state strictly when the signed-in account changes (or signs out)
  useEffect(() => {
    if (prevUidRef.current !== currentUid) {
      prevUidRef.current = currentUid;
      progressReqIdRef.current += 1;
      enrolledUidRef.current = null;
      setProgress(null);
      setModulesNotes([]);
      setEnrollModalOpen(false);
    }
  }, [currentUid]);

  const buildFallbackProgress = useCallback(
    (enrollment: WebDevEnrollment): WebDevProgress => ({
      enrolled: true,
      enrollment,
      overallProgressPercent: courseOverview?.totalTopics
        ? Math.round(((enrollment.completedNoteIds?.length || 0) / courseOverview.totalTopics) * 100)
        : 0,
      totalTopics: courseOverview?.totalTopics || 28,
      completedTopics: enrollment.completedNoteIds?.length || 0,
      moduleProgress: [],
      courseStatus: enrollment.status || 'enrolled',
      examStatus: 'not_started',
      attemptsCount: 0,
      bestScorePercent: null,
      latestAttempt: null,
      attemptsHistory: [],
      activeAttempt: null,
      certificate: null,
      canEditEnrollment: false,
    }),
    [courseOverview?.totalTopics]
  );

  const loadCourseAndProgress = useCallback(async () => {
    const reqId = ++progressReqIdRef.current;
    const reqUid = currentUid;
    setLoading(true);
    setPageError('');
    try {
      const overview = await webdevService.getCourse(courseId);
      if (reqId !== progressReqIdRef.current) return;
      setCourseOverview(overview);
      if (canUseBackendAuth && reqUid) {
        if (overview.studentProgress?.enrolled) {
          enrolledUidRef.current = reqUid;
          setProgress(overview.studentProgress);
        }
        try {
          const prog = await webdevService.getProgress(courseId);
          if (reqId !== progressReqIdRef.current) return;
          if (prog?.enrolled) {
            enrolledUidRef.current = reqUid;
            setProgress(prog);
          } else if (enrolledUidRef.current === reqUid) {
            // Preserve already-confirmed enrollment in this session against transient stale reads
            setProgress((prev) => prev || prog);
          } else {
            setProgress(prog);
          }
        } catch (progErr: any) {
          if (reqId !== progressReqIdRef.current) return;
          if (overview.studentProgress?.enrolled) {
            enrolledUidRef.current = reqUid;
            setProgress(overview.studentProgress);
          } else if (enrolledUidRef.current !== reqUid) {
            setPageError(progErr?.message || 'Unable to verify your enrollment status.');
          }
        }
      } else {
        setProgress(overview.studentProgress || null);
      }
    } catch (err: any) {
      if (reqId !== progressReqIdRef.current) return;
      setPageError(err?.message || `Unable to load ${defaultCourseTitle}.`);
    } finally {
      if (reqId === progressReqIdRef.current) {
        setLoading(false);
      }
    }
  }, [canUseBackendAuth, courseId, currentUid, defaultCourseTitle]);

  useEffect(() => {
    void loadCourseAndProgress();
  }, [loadCourseAndProgress]);

  const loadNotes = useCallback(async (preferredSlug?: string) => {
    setNotesLoading(true);
    setPageError('');
    try {
      const res = await webdevService.getNotes(courseId);
      setModulesNotes(res.modules);
      if (res.enrollment) {
        if (currentUid) enrolledUidRef.current = currentUid;
        setProgress((prev) =>
          prev
            ? { ...prev, enrolled: true, enrollment: res.enrollment }
            : buildFallbackProgress(res.enrollment)
        );
      }
      const targetMod =
        res.modules.find((m) => m.slug === (preferredSlug || activeModuleSlug)) || res.modules[0];
      if (targetMod) {
        setActiveModuleSlug(targetMod.slug);
        if (!activeNoteId || !targetMod.notes.some((n) => n.id === activeNoteId)) {
          setActiveNoteId(targetMod.notes[0]?.id || '');
        }
      }
    } catch (err: any) {
      setPageError(err?.message || 'Failed to load study notes.');
    } finally {
      setNotesLoading(false);
    }
  }, [activeModuleSlug, activeNoteId, buildFallbackProgress, courseId, currentUid]);

  /**
   * Always double-checks enrollment directly from Hostinger MySQL before
   * ever showing the enrollment modal — guarantees a student only enrolls once
   * and prevents false re-enrollment prompts on slow hydration, reloads, or exam clicks.
   */
  const ensureEnrolledFromServer = useCallback(async (): Promise<WebDevProgress | null | 'error'> => {
    if (currentUid && (progress?.enrolled || enrolledUidRef.current === currentUid)) {
      return progress || ({ enrolled: true } as WebDevProgress);
    }
    const reqId = ++progressReqIdRef.current;
    try {
      const fresh = await webdevService.getProgress(courseId);
      if (reqId === progressReqIdRef.current) {
        if (fresh?.enrolled && currentUid) {
          enrolledUidRef.current = currentUid;
        }
        setProgress(fresh);
      }
      return fresh;
    } catch (err: any) {
      toast('Connection Issue', err?.message || 'Could not verify your enrollment status. Please try again.', 'error');
      return 'error';
    }
  }, [courseId, currentUid, progress, toast]);

  const handleStartLearningClick = async (moduleSlug?: string) => {
    if (!isAuthenticated || !firebaseUser) {
      toast('Sign In Required', 'Please sign in with your Codevaible account to enroll and save progress.', 'info');
      onNavigate('#/login');
      return;
    }
    const verifiedProgress = await ensureEnrolledFromServer();
    if (verifiedProgress === 'error') return;
    if (!verifiedProgress?.enrolled) {
      setEnrollModalOpen(true);
      return;
    }
    if (moduleSlug) setActiveModuleSlug(moduleSlug);
    await loadNotes(moduleSlug);
    setView('learn');
    window.scrollTo(0, 0);
  };

  const handleSaveEnrollment = async (payload: EnrollmentFormPayload) => {
    try {
      return await webdevService.enroll(payload, courseId);
    } catch (err: any) {
      // If student is already enrolled in DB (409), return existing enrollment cleanly
      if (err?.status === 409) {
        if (err?.existing && typeof err.existing === 'object' && 'userId' in err.existing) {
          return err.existing as WebDevEnrollment;
        }
        const fresh = await webdevService.getProgress(courseId);
        if (fresh?.enrolled && currentUid) {
          enrolledUidRef.current = currentUid;
        }
        setProgress(fresh);
        if (fresh.enrollment) {
          return fresh.enrollment;
        }
      }
      throw err;
    }
  };

  const handleEnrollmentSuccess = async (savedEnrollment?: WebDevEnrollment) => {
    setEnrollModalOpen(false);
    if (savedEnrollment) {
      if (currentUid) enrolledUidRef.current = currentUid;
      setProgress((prev) =>
        prev
          ? {
              ...prev,
              enrolled: true,
              enrollment: savedEnrollment,
              courseStatus: prev.courseStatus === 'not_enrolled' ? 'enrolled' : prev.courseStatus,
              canEditEnrollment: false,
            }
          : buildFallbackProgress(savedEnrollment)
      );
    }
    toast(
      'Enrollment Confirmed',
      `Your details are saved permanently. You now have full access to all ${courseOverview?.course?.title || defaultCourseTitle} study notes.`,
      'success'
    );
    await loadNotes(courseOverview?.modules?.[0]?.slug || defaultModuleSlug);
    setView('learn');
    window.scrollTo(0, 0);
    await loadCourseAndProgress();
  };

  const handleToggleNoteComplete = async (noteId: string, currentlyCompleted: boolean) => {
    setMarkingNoteId(noteId);
    try {
      const updatedProgress = await webdevService.setNoteCompleted(noteId, !currentlyCompleted, courseId);
      setProgress(updatedProgress);
      setModulesNotes((prev) =>
        prev.map((mod) => {
          const updatedNotes = mod.notes.map((n) =>
            n.id === noteId ? { ...n, completed: !currentlyCompleted } : n
          );
          const done = updatedNotes.filter((n) => n.completed).length;
          return {
            ...mod,
            notes: updatedNotes,
            completedNotes: done,
            progressPercent:
              updatedNotes.length > 0 ? Math.round((done / updatedNotes.length) * 100) : 0,
          };
        })
      );
    } catch (err: any) {
      toast('Error', err?.message || 'Could not update progress.', 'error');
    } finally {
      setMarkingNoteId(null);
    }
  };

  const handleOpenExamPayment = async () => {
    if (!isAuthenticated || !firebaseUser) {
      toast('Sign In Required', 'Please sign in with your Codevaible account before taking the examination.', 'info');
      onNavigate('#/login');
      return;
    }
    const verifiedProgress = await ensureEnrolledFromServer();
    if (verifiedProgress === 'error') return;
    if (!verifiedProgress?.enrolled) {
      setEnrollModalOpen(true);
      return;
    }
    if (verifiedProgress.activeAttempt) {
      void handleResumeExam();
      return;
    }
    const fee = courseOverview?.course?.examFeeInr ?? defaultFeeInr;
    if (fee <= 0) {
      await handleStartExam().catch(() => {});
      return;
    }
    setExamError('');
    setView('payment');
    window.scrollTo(0, 0);
  };

  const handleStartExam = async (paymentOrderId?: string) => {
    if (!isAuthenticated || !firebaseUser) {
      onNavigate('#/login');
      return;
    }
    const verifiedProgress = await ensureEnrolledFromServer();
    if (verifiedProgress === 'error') return;
    if (!verifiedProgress?.enrolled) {
      setEnrollModalOpen(true);
      return;
    }
    setExamLoading(true);
    setExamError('');
    try {
      const started = await webdevService.startExam(paymentOrderId, courseId);
      setExamData(started);
      setView('exam');
      window.scrollTo(0, 0);
    } catch (err: any) {
      if (
        err?.status === 402 ||
        err?.code === 'PAYMENT_REQUIRED' ||
        err?.code === 'PAYMENT_ALREADY_USED' ||
        err?.code === 'PAYMENT_NOT_VERIFIED'
      ) {
        setView('payment');
        window.scrollTo(0, 0);
        const fee = courseOverview?.course?.examFeeInr ?? defaultFeeInr;
        toast(
          'Examination Fee Required',
          err?.message || `Please complete the ₹${fee} examination payment to begin.`,
          'info'
        );
        throw err;
      }
      toast('Exam Error', err?.message || 'Unable to start final examination.', 'error');
      throw err;
    } finally {
      setExamLoading(false);
    }
  };

  const handleResumeExam = async () => {
    if (!isAuthenticated || !firebaseUser) {
      onNavigate('#/login');
      return;
    }
    setExamLoading(true);
    setExamError('');
    try {
      const res = await webdevService.getActiveExam(courseId);
      if (!res) {
        await loadCourseAndProgress();
        toast('No Active Exam', 'Your previous attempt is no longer active. You can start a new attempt.', 'info');
        return;
      }
      if (res.expired === true && 'result' in res) {
        setExamResult(res.result);
        setExamData(null);
        await loadCourseAndProgress();
        setView('result');
        toast('Exam Time Expired', 'Your active exam time elapsed and was automatically submitted.', 'info');
        return;
      }
      if ('exam' in res && res.exam) {
        setExamData(res.exam);
        setView('exam');
        window.scrollTo(0, 0);
      }
    } catch (err: any) {
      toast('Resume Error', err?.message || 'Unable to resume active examination.', 'error');
    } finally {
      setExamLoading(false);
    }
  };

  const handleAutoExpired = async (result: WebDevExamResult) => {
    setExamResult(result);
    setExamData(null);
    await loadCourseAndProgress();
    setView('result');
    window.scrollTo(0, 0);
    toast('Exam Auto-Submitted', 'Your 90-minute exam timer expired and your saved answers were graded.', 'info');
  };

  const handleSubmitExam = async (answers: Record<string, number>, autoSubmitted = false) => {
    if (!examData) return;
    setExamSubmitting(true);
    setExamError('');
    try {
      const result = await webdevService.submitExam(examData.attemptId, answers, autoSubmitted);
      clearExamBackup(examData.attemptId);
      setExamResult(result);
      setExamData(null);
      await loadCourseAndProgress();
      setView('result');
      window.scrollTo(0, 0);
      if (result.passed) {
        toast('Congratulations!', 'You passed the exam and unlocked your certificate.', 'success');
      } else if (result.autoSubmitted) {
        toast('Exam Auto-Submitted', 'Time expired and your answers have been evaluated.', 'info');
      }
      return result;
    } catch (err: any) {
      setExamError(err?.message || 'Failed to submit examination.');
    } finally {
      setExamSubmitting(false);
    }
  };

  const handleDownloadCertificate = async (certId?: string) => {
    setDownloadingCert(true);
    try {
      await webdevService.downloadCertificate(
        certId || progress?.certificate?.certificateId,
        courseId
      );
      toast('Download Started', 'Your A4 PDF certificate is downloading.', 'success');
    } catch (err: any) {
      toast('Download Error', err?.message || 'Unable to download certificate.', 'error');
    } finally {
      setDownloadingCert(false);
    }
  };

  const handleCopyVerifyUrl = (url: string) => {
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  if (loading && !courseOverview) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 flex flex-col items-center gap-3 text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        <p className="text-sm font-medium">Loading {defaultCourseTitle}...</p>
      </div>
    );
  }

  const course = courseOverview?.course;
  const activeFeeInr = course?.examFeeInr ?? defaultFeeInr;
  const isFreeExam = activeFeeInr <= 0;
  const outlineModules = courseOverview?.modules || [];
  const activeModIdx = Math.max(
    0,
    modulesNotes.findIndex((m) => m.slug === activeModuleSlug)
  );
  const activeMod = modulesNotes[activeModIdx] || modulesNotes[0];
  const nextModule = activeMod ? modulesNotes[activeModIdx + 1] : undefined;
  const activeNoteIdx = activeMod
    ? Math.max(0, activeMod.notes.findIndex((n) => n.id === activeNoteId))
    : 0;
  const activeNote = activeMod?.notes[activeNoteIdx];

  const statusLabel = !progress?.enrolled
    ? 'Not Enrolled'
    : progress.courseStatus === 'completed'
    ? 'Completed'
    : progress.courseStatus === 'in_progress'
    ? 'In Progress'
    : 'Enrolled';

  const statusBadgeClass =
    progress?.courseStatus === 'completed'
      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
      : progress?.enrolled
      ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';

  const enrollmentInitialValues = {
    fullName: profile?.full_name || firebaseUser?.displayName || '',
    email: firebaseUser?.email || '',
    phone: '',
    country: 'India',
    state: '',
    city: '',
    collegeName: '',
  };

  const isConfirmedEnrolled = Boolean(
    progress?.enrolled || (currentUid !== null && enrolledUidRef.current === currentUid)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {pageError && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs sm:text-sm text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{pageError}</span>
        </div>
      )}

      {/* ================= VIEW 1: COURSE LANDING PAGE ================= */}
      {view === 'landing' && course && (
        <>
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => onNavigate('#/courses')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
            >
              <ChevronLeft className="w-4 h-4" />
              Back to Courses
            </button>
          </div>

          {/* Hero Card */}
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-8 space-y-5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold">
                    <GraduationCap className="w-3.5 h-3.5" /> Official Certificate Course
                  </span>
                  {isFreeExam ? (
                    <span className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                      100% FREE Course, Exam &amp; Certificate
                    </span>
                  ) : (
                    <>
                      <span className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                        FREE Course &amp; Certificate
                      </span>
                      <span className="px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold">
                        Exam Fee: ₹{activeFeeInr} / Attempt
                      </span>
                    </>
                  )}
                  <span className={`px-3 py-1 rounded-full border text-xs font-bold ${statusBadgeClass}`}>
                    {statusLabel}
                  </span>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-slate-900 dark:text-white tracking-tight">
                  {course.title}
                </h1>
                <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                  {course.description}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleStartLearningClick()}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-md shadow-indigo-500/20 transition"
                  >
                    <BookOpen className="w-4 h-4" />
                    {progress?.enrolled ? 'Continue Learning' : 'Start Learning'}
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  {progress?.enrolled && progress.activeAttempt ? (
                    <button
                      type="button"
                      onClick={() => void handleResumeExam()}
                      disabled={examLoading}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-sm font-bold transition"
                    >
                      {examLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Clock className="w-4 h-4" />}
                      Resume Active Exam ({Math.max(1, Math.ceil(progress.activeAttempt.remainingSeconds / 60))}m left)
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleOpenExamPayment}
                      disabled={examLoading}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-sm font-bold transition"
                    >
                      {examLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                      {isFreeExam
                        ? `Final Exam (FREE · ${course.durationMinutes || 90} min)`
                        : `Final Exam (₹${activeFeeInr} · ${course.durationMinutes || 90} min)`}
                    </button>
                  )}

                  {progress?.certificate && (
                    <button
                      type="button"
                      onClick={() => void handleDownloadCertificate(progress.certificate!.certificateId)}
                      disabled={downloadingCert}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition"
                    >
                      <Download className="w-4 h-4" />
                      Download Certificate
                    </button>
                  )}
                </div>
              </div>

              {/* Progress Snapshot Box */}
              <div className="lg:col-span-4 p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Your Progress
                  </span>
                  <span className="text-lg font-black font-mono text-indigo-600 dark:text-indigo-400">
                    {progress?.overallProgressPercent || 0}%
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      progress?.courseStatus === 'completed' ? 'bg-emerald-500' : 'bg-indigo-600'
                    }`}
                    style={{ width: `${progress?.overallProgressPercent || 0}%` }}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700">
                    <span className="text-slate-500 block">Topics Done</span>
                    <span className="text-base font-extrabold text-slate-900 dark:text-white font-mono">
                      {progress?.completedTopics || 0}/{courseOverview?.totalTopics || 28}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700">
                    <span className="text-slate-500 block">Best Exam</span>
                    <span className="text-base font-extrabold text-slate-900 dark:text-white font-mono">
                      {progress?.bestScorePercent !== null && progress?.bestScorePercent !== undefined
                        ? `${progress.bestScorePercent}%`
                        : '—'}
                    </span>
                  </div>
                </div>

                {progress?.enrolled && progress.enrollment && (
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 text-xs space-y-0.5">
                    <div className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Enrollment Saved
                    </div>
                    <p className="text-slate-800 dark:text-slate-100 font-semibold truncate">
                      {progress.enrollment.fullName}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      One-time enrollment completed. Contact admin for any name correction.
                    </p>
                  </div>
                )}

                {progress?.certificate && (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 space-y-1">
                    <div className="font-bold flex items-center gap-1.5">
                      <Award className="w-4 h-4 shrink-0" /> Certificate Issued
                    </div>
                    <p className="font-mono text-[11px]">{progress.certificate.certificateId}</p>
                    <button
                      type="button"
                      onClick={() => onNavigate(`#/verify/${progress.certificate!.certificateId}`)}
                      className="inline-flex items-center gap-1 font-semibold underline hover:no-underline"
                    >
                      Verify Online <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 3 Modules Cards */}
          <section className="space-y-4">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
              Course Curriculum (3 Modules)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {outlineModules.map((mod) => {
                const meta = getModuleMeta(mod.slug, mod.title);
                const Icon = meta.icon;
                const mp = progress?.moduleProgress.find((p) => p.slug === mod.slug);
                return (
                  <div
                    key={mod.id}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between gap-5 shadow-xs"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className={`w-11 h-11 rounded-xl border flex items-center justify-center ${meta.bg}`}>
                          <Icon className={`w-5 h-5 ${meta.color}`} />
                        </div>
                        <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {meta.badge}
                        </span>
                      </div>

                      <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">{mod.title}</h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {mod.description}
                      </p>

                      <ul className="space-y-1.5 pt-2">
                        {mod.topics.map((t) => {
                          const isDone = progress?.enrollment?.completedNoteIds?.includes(t.id);
                          return (
                            <li
                              key={t.id}
                              className="text-xs text-slate-700 dark:text-slate-300 flex items-center gap-2"
                            >
                              {isDone ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              ) : (
                                <Circle className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 shrink-0" />
                              )}
                              <span className="truncate">{t.title}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                      {progress?.enrolled && (
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] font-semibold">
                            <span className="text-slate-500">Progress</span>
                            <span className="font-mono text-slate-700 dark:text-slate-200">
                              {mp?.percent || 0}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-indigo-600 transition-all"
                              style={{ width: `${mp?.percent || 0}%` }}
                            />
                          </div>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleStartLearningClick(mod.slug)}
                        className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-indigo-600 hover:text-white text-slate-800 dark:text-slate-200 text-xs font-bold transition"
                      >
                        {progress?.enrolled
                          ? `Open ${getModuleMeta(mod.slug, mod.title).shortLabel} Notes`
                          : 'Enroll & Study'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Learning Objectives & Completion Requirements */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Code2 className="w-4 h-4 text-indigo-500" /> What You Will Learn
              </h2>
              <ul className="space-y-2.5">
                {course.objectives.map((obj, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-600 dark:text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-500" /> Course Completion &amp; Certificate Requirements
              </h2>
              <ul className="space-y-2.5">
                {course.requirements.map((req, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-600 dark:text-slate-300">
                    <span className="w-5 h-5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </>
      )}

      {/* ================= VIEW 2: LEARNING NOTES VIEWER ================= */}
      {view === 'learn' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setView('landing')}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 shrink-0"
                aria-label="Back to course overview"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg font-extrabold text-slate-900 dark:text-white truncate">
                  {course?.title || defaultCourseTitle} — Study Notes
                </h1>
                <p className="text-xs text-slate-500">
                  Overall Progress: <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">{progress?.overallProgressPercent || 0}%</span> ({progress?.completedTopics || 0}/{progress?.totalTopics || courseOverview?.totalTopics || 0} topics completed)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {progress?.enrolled && progress.enrollment && (
                <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Enrolled: {progress.enrollment.fullName}
                </span>
              )}
              {progress?.activeAttempt ? (
                <button
                  type="button"
                  onClick={() => void handleResumeExam()}
                  disabled={examLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold"
                >
                  {examLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Clock className="w-3.5 h-3.5" />}
                  Resume Exam ({Math.max(1, Math.ceil(progress.activeAttempt.remainingSeconds / 60))}m left)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleOpenExamPayment}
                  disabled={examLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                >
                  {examLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  {isFreeExam
                    ? `Final Exam (FREE · ${course?.totalQuestions || 100} MCQs)`
                    : `Final Exam (₹${activeFeeInr} · ${course?.totalQuestions || 100} MCQs)`}
                </button>
              )}
            </div>
          </div>

          {/* Module Tabs */}
          <div className="flex flex-wrap gap-2">
            {modulesNotes.map((mod) => {
              const active = mod.slug === activeMod?.slug;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => {
                    setActiveModuleSlug(mod.slug);
                    setActiveNoteId(mod.notes[0]?.id || '');
                  }}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 border ${
                    active
                      ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-400'
                  }`}
                >
                  <span>{mod.title}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {mod.completedNotes}/{mod.totalNotes}
                  </span>
                </button>
              );
            })}
          </div>

          {notesLoading ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
            </div>
          ) : activeMod && activeNote ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Topic Sidebar */}
              <aside className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2 lg:sticky lg:top-20">
                <div className="flex items-center justify-between px-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    {getModuleMeta(activeMod.slug, activeMod.title).shortLabel} Topics
                  </span>
                  <span className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400">
                    {activeMod.progressPercent}%
                  </span>
                </div>
                <div className="space-y-1 max-h-[60dvh] overflow-y-auto">
                  {activeMod.notes.map((n, i) => {
                    const isSelected = n.id === activeNote.id;
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => setActiveNoteId(n.id)}
                        className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition ${
                          isSelected
                            ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        {n.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        ) : (
                          <span className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-600 text-[9px] flex items-center justify-center shrink-0">
                            {i + 1}
                          </span>
                        )}
                        <span className="truncate">{n.title}</span>
                      </button>
                    );
                  })}
                </div>
              </aside>

              {/* Active Note Reader */}
              <article className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                      {activeMod.title} · Topic {activeNoteIdx + 1} of {activeMod.notes.length}
                    </span>
                    <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                      {activeNote.title}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleToggleNoteComplete(activeNote.id, activeNote.completed)}
                    disabled={markingNoteId === activeNote.id}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition shrink-0 ${
                      activeNote.completed
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-400'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {activeNote.completed ? 'Completed' : 'Mark as Complete'}
                  </button>
                </div>

                {/* Explanation */}
                <section className="space-y-2">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Explanation
                  </h3>
                  <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-300">
                    {activeNote.explanation}
                  </p>
                </section>

                {/* Syntax */}
                <section className="space-y-2">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Syntax
                  </h3>
                  <pre className="p-4 rounded-xl bg-slate-900 text-sky-300 text-xs sm:text-sm font-mono overflow-x-auto leading-relaxed">
                    <code>{activeNote.syntax}</code>
                  </pre>
                </section>

                {/* Code Example */}
                <section className="space-y-2">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Code Example
                  </h3>
                  <pre className="p-4 rounded-xl bg-slate-950 text-emerald-300 text-xs sm:text-sm font-mono overflow-x-auto leading-relaxed border border-slate-800">
                    <code>{activeNote.codeExample}</code>
                  </pre>
                </section>

                {/* Expected Output */}
                <section className="p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/70 space-y-1.5">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                    Expected Output
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line">
                    {activeNote.expectedOutput}
                  </p>
                </section>

                {/* Important Points */}
                <section className="space-y-2.5">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Important Points
                  </h3>
                  <ul className="space-y-2">
                    {activeNote.importantPoints.map((pt, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300"
                      >
                        <CheckCircle2 className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                {/* Topic Footer Navigation */}
                <div className="pt-5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={activeNoteIdx === 0}
                    onClick={() => setActiveNoteId(activeMod.notes[activeNoteIdx - 1]?.id || '')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" /> Previous Topic
                  </button>

                  {activeNoteIdx < activeMod.notes.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setActiveNoteId(activeMod.notes[activeNoteIdx + 1]?.id || '')}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                    >
                      Next Topic <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : nextModule ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveModuleSlug(nextModule.slug);
                        setActiveNoteId(nextModule.notes[0]?.id || '');
                      }}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                    >
                      Next: Module {activeModIdx + 2} ({getModuleMeta(nextModule.slug, nextModule.title).shortLabel}) <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleOpenExamPayment}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    >
                      {isFreeExam ? 'Final Exam (FREE)' : `Final Exam (₹${activeFeeInr})`} <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </article>
            </div>
          ) : null}
        </div>
      )}

      {/* ================= VIEW 2.5: EXAMINATION PAYMENT ================= */}
      {view === 'payment' && course && !isFreeExam && (
        <WebDevPaymentView
          courseId={courseId}
          courseTitle={course.title}
          feeInr={activeFeeInr}
          durationMinutes={course.durationMinutes || 90}
          totalQuestions={course.totalQuestions || 100}
          passingScore={course.passingScore || 70}
          hasActiveExam={Boolean(progress?.activeAttempt)}
          activeExamRemainingMinutes={
            progress?.activeAttempt
              ? Math.max(1, Math.ceil(progress.activeAttempt.remainingSeconds / 60))
              : undefined
          }
          studentName={progress?.enrollment?.fullName || profile?.full_name || firebaseUser?.displayName || ''}
          studentEmail={progress?.enrollment?.email || firebaseUser?.email || ''}
          onBack={() => {
            void loadCourseAndProgress();
            setView('landing');
          }}
          onResumeActiveExam={() => void handleResumeExam()}
          onPaymentVerifiedAndStart={async (orderId) => {
            await handleStartExam(orderId);
          }}
        />
      )}

      {/* ================= VIEW 3: 100-QUESTION FINAL EXAM ================= */}
      {view === 'exam' && examData && (
        <WebDevExamView
          exam={examData}
          submitting={examSubmitting}
          error={examError}
          onExit={() => {
            void loadCourseAndProgress();
            setView('learn');
          }}
          onSubmit={handleSubmitExam}
          onAutoExpired={handleAutoExpired}
        />
      )}

      {/* ================= VIEW 4: EXAM RESULT & CERTIFICATE ================= */}
      {view === 'result' && examResult && (
        <section className="max-w-3xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-10 shadow-sm space-y-8 text-center">
          <div
            className={`w-20 h-20 rounded-2xl mx-auto flex items-center justify-center ${
              examResult.passed
                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                : 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
            }`}
          >
            {examResult.passed ? <Award className="w-10 h-10" /> : <RotateCcw className="w-9 h-9" />}
          </div>

          <div className="space-y-2">
            {examResult.autoSubmitted && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-xs font-bold">
                <Clock className="w-3.5 h-3.5" /> Auto-Submitted When Time Expired
              </span>
            )}
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {examResult.passed
                ? 'Congratulations! You Passed!'
                : 'Keep Practicing — Almost There!'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
              {examResult.passed
                ? `Congratulations! You have successfully completed ${examResult.courseTitle || course?.title || defaultCourseTitle}. Your official A4 certificate is ready to download and verify online.`
                : `You scored ${examResult.scorePercent}%, which is below the ${examResult.passingScore}% passing requirement. Review the study notes and retake the exam with a fresh randomized paper whenever you are ready.`}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700">
              <span className="text-[11px] font-bold uppercase text-slate-500">Total Score</span>
              <p className={`text-2xl font-black font-mono ${examResult.passed ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                {examResult.scorePercent}%
              </p>
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                {examResult.passed ? 'PASS' : 'FAIL'} · {examResult.correctCount}/{examResult.totalQuestions}
              </span>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800">
              <span className="text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-400">Correct</span>
              <p className="text-2xl font-black font-mono text-emerald-700 dark:text-emerald-300">
                {examResult.correctCount}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-800">
              <span className="text-[11px] font-bold uppercase text-rose-700 dark:text-rose-400">Incorrect</span>
              <p className="text-2xl font-black font-mono text-rose-700 dark:text-rose-300">
                {examResult.incorrectCount}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700">
              <span className="text-[11px] font-bold uppercase text-slate-500">Unanswered</span>
              <p className="text-2xl font-black font-mono text-slate-700 dark:text-slate-200">
                {examResult.unansweredCount}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-left">
            {(examResult.moduleScores && examResult.moduleScores.length > 0
              ? examResult.moduleScores
              : [
                  { slug: 'html', label: 'HTML', ...examResult.sectionScores.html },
                  { slug: 'css', label: 'CSS', ...examResult.sectionScores.css },
                  { slug: 'javascript', label: 'JavaScript', ...examResult.sectionScores.javascript },
                ]
            ).map((ms, idx) => (
              <div
                key={ms.slug}
                className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700"
              >
                <span
                  className={`text-[11px] font-bold uppercase ${
                    SCORE_CARD_COLORS[idx % SCORE_CARD_COLORS.length]
                  }`}
                >
                  {ms.label}
                </span>
                <p className="text-xl font-black font-mono text-slate-900 dark:text-white">
                  {ms.correct}/{ms.total}
                </p>
              </div>
            ))}
          </div>

          {examResult.passed && examResult.certificate ? (
            <div className="p-5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-4">
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  Official Certificate Ready
                </p>
                <p className="text-base font-mono font-bold text-slate-900 dark:text-white">
                  {examResult.certificate.certificateId}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Issued to <strong>{examResult.certificate.studentName}</strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleDownloadCertificate(examResult.certificate!.certificateId)}
                  disabled={downloadingCert}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm transition"
                >
                  {downloadingCert ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  Download Certificate (PDF)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyVerifyUrl(buildPublicVerifyUrl(examResult.certificate!.certificateId))
                  }
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 text-xs font-bold text-emerald-700 dark:text-emerald-300"
                >
                  {copiedUrl ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copiedUrl ? 'Copied Link' : 'Copy Verify URL'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate(`#/verify/${examResult.certificate!.certificateId}`)}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  <ExternalLink className="w-4 h-4" /> Open Verification Page
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={async () => {
                  await loadNotes(courseOverview?.modules?.[0]?.slug || defaultModuleSlug);
                  setView('learn');
                }}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold"
              >
                <BookOpen className="w-4 h-4" /> Study Notes Again
              </button>
              <button
                type="button"
                onClick={handleOpenExamPayment}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-sm font-bold"
              >
                <RotateCcw className="w-4 h-4" />{' '}
                {isFreeExam ? 'Retake Final Exam (FREE)' : `Retake Final Exam (₹${activeFeeInr})`}
              </button>
            </div>
          )}
        </section>
      )}

      {/* One-Time Enrollment Modal — strictly cannot open once enrolled */}
      <WebDevEnrollmentModal
        open={enrollModalOpen && !isConfirmedEnrolled}
        mode="enroll"
        initialValues={enrollmentInitialValues}
        onClose={() => setEnrollModalOpen(false)}
        onSave={handleSaveEnrollment}
        onSubmitted={(saved) => void handleEnrollmentSuccess(saved)}
      />
    </div>
  );
};
