import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Braces,
  CheckCircle2,
  ClipboardCheck,
  Coffee,
  Cpu,
  Download,
  ExternalLink,
  FileCode2,
  GraduationCap,
  Layers,
  Loader2,
  Palette,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/Toast';
import {
  webdevService,
  type WebDevCourseOverview,
  type WebDevProgress,
} from '../services/webdevService';

interface CoursesPageProps {
  onNavigate: (route: string) => void;
}

export interface CourseCatalogItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  route: string;
  examFeeInr: number;
  defaultTopicsCount: number;
  notesHighlight: string;
  topics: Array<{
    key: string;
    label: string;
    detail: string;
  }>;
  learningNotesSummary: string;
  finalExamSummary: string;
  certificateSummary: string;
}

/**
 * Scalable course catalog registry.
 * Future Codevaible courses can be appended here without redesigning the page.
 */
const COURSES_CATALOG: CourseCatalogItem[] = [
  {
    id: 'web-development-course',
    slug: 'web-development-course',
    title: 'Web Development Course',
    description:
      'Learn HTML, CSS and JavaScript from beginner to practical development.',
    route: '#/web-development-course',
    examFeeInr: 0,
    defaultTopicsCount: 28,
    notesHighlight: 'structured HTML, CSS & JS notes',
    topics: [
      { key: 'html', label: 'HTML5', detail: 'Structure, semantic tags, tables, forms & practice' },
      { key: 'css', label: 'CSS3', detail: 'Selectors, box model, Flexbox, Grid & responsive design' },
      { key: 'javascript', label: 'JavaScript', detail: 'Logic, DOM events, arrays, objects & projects' },
    ],
    learningNotesSummary:
      'Structured topic-by-topic study notes with explanations, syntax blueprints, runnable code examples, expected output, and key takeaways.',
    finalExamSummary:
      '100-question final MCQ examination (35 HTML, 35 CSS, 30 JavaScript) graded securely on the server with a 70% passing score.',
    certificateSummary:
      'Earn an official verifiable A4 PDF completion certificate with your name, actual exam completion date, unique Certificate ID, and scannable QR code.',
  },
  {
    id: 'java-developer-course',
    slug: 'java-developer-course',
    title: 'The Complete Java Developer',
    description:
      'Master Core Java, OOP, Collections, Exception Handling, Multithreading, Streams, and JDBC from scratch to production-ready development.',
    route: '#/java-developer-course',
    examFeeInr: 9,
    defaultTopicsCount: 24,
    notesHighlight: 'structured Core, OOP & Advanced Java notes',
    topics: [
      { key: 'java-core', label: 'Core Java', detail: 'JVM, variables, types, control flow, arrays & strings' },
      { key: 'java-oop', label: 'OOP & Collections', detail: 'Classes, inheritance, polymorphism, List, Set & Map' },
      { key: 'java-advanced', label: 'Advanced Java', detail: 'Exceptions, generics, streams, threads & JDBC' },
    ],
    learningNotesSummary:
      'Structured topic-by-topic Java study notes with explanations, syntax blueprints, runnable code examples, expected output, and exam takeaways.',
    finalExamSummary:
      '100-question final MCQ examination (35 Core Java, 35 OOP & Collections, 30 Advanced Java) graded securely on the server with a 70% passing score.',
    certificateSummary:
      'Earn an official verifiable A4 PDF completion certificate (30 Hours) with your name, actual exam completion date, unique Certificate ID, and QR code.',
  },
];

const TOPIC_STYLE: Record<
  string,
  { icon: React.ComponentType<{ className?: string }>; iconClass: string; boxClass: string }
> = {
  html: {
    icon: FileCode2,
    iconClass: 'text-orange-600 dark:text-orange-400',
    boxClass: 'bg-orange-50 dark:bg-orange-950/40 border-orange-200/80 dark:border-orange-800/70',
  },
  css: {
    icon: Palette,
    iconClass: 'text-sky-600 dark:text-sky-400',
    boxClass: 'bg-sky-50 dark:bg-sky-950/40 border-sky-200/80 dark:border-sky-800/70',
  },
  javascript: {
    icon: Braces,
    iconClass: 'text-amber-600 dark:text-amber-400',
    boxClass: 'bg-amber-50 dark:bg-amber-950/40 border-amber-200/80 dark:border-amber-800/70',
  },
  'java-core': {
    icon: Coffee,
    iconClass: 'text-rose-600 dark:text-rose-400',
    boxClass: 'bg-rose-50 dark:bg-rose-950/40 border-rose-200/80 dark:border-rose-800/70',
  },
  'java-oop': {
    icon: Layers,
    iconClass: 'text-indigo-600 dark:text-indigo-400',
    boxClass: 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200/80 dark:border-indigo-800/70',
  },
  'java-advanced': {
    icon: Cpu,
    iconClass: 'text-emerald-600 dark:text-emerald-400',
    boxClass: 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200/80 dark:border-emerald-800/70',
  },
};

export const CoursesPage: React.FC<CoursesPageProps> = ({ onNavigate }) => {
  const { firebaseUser } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [overviews, setOverviews] = useState<Record<string, WebDevCourseOverview | null>>({});
  const [progressMap, setProgressMap] = useState<Record<string, WebDevProgress | null>>({});
  const [downloadingCourseId, setDownloadingCourseId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all(
      COURSES_CATALOG.map(async (item) => {
        try {
          const data = await webdevService.getCourse(item.id);
          let prog: WebDevProgress | null = data.studentProgress || null;
          if (firebaseUser) {
            try {
              prog = await webdevService.getProgress(item.id);
            } catch {
              prog = data.studentProgress || null;
            }
          }
          return { id: item.id, data, prog };
        } catch {
          return { id: item.id, data: null, prog: null };
        }
      })
    )
      .then((results) => {
        if (!active) return;
        const nextOverviews: Record<string, WebDevCourseOverview | null> = {};
        const nextProgress: Record<string, WebDevProgress | null> = {};
        for (const r of results) {
          nextOverviews[r.id] = r.data;
          nextProgress[r.id] = r.prog;
        }
        setOverviews(nextOverviews);
        setProgressMap(nextProgress);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [firebaseUser]);

  const handleDownloadCert = async (certId: string, courseId: string) => {
    setDownloadingCourseId(courseId);
    try {
      await webdevService.downloadCertificate(certId, courseId);
      toast('Download Started', 'Your official A4 PDF certificate is downloading.', 'success');
    } catch (err: any) {
      toast('Download Error', err?.message || 'Unable to download certificate.', 'error');
    } finally {
      setDownloadingCourseId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      {/* Page Header */}
      <header className="space-y-3 max-w-3xl">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold uppercase tracking-wider">
          <GraduationCap className="w-3.5 h-3.5" /> Codevaible Courses
        </div>
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-slate-900 dark:text-white tracking-tight">
          Structured Courses with Verifiable Certificates
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
          Master practical development step by step with complete study notes, progress tracking,
          server-graded final examinations, and official Codevaible certificates.
        </p>
      </header>

      {/* Course Cards Grid (scalable list — renders only live official courses) */}
      <section className="space-y-6" aria-label="Available Courses">
        {COURSES_CATALOG.map((catalogCourse) => {
          const courseOverview = overviews[catalogCourse.id] || null;
          const courseProgress = progressMap[catalogCourse.id] || null;
          const totalTopics = courseOverview?.totalTopics || catalogCourse.defaultTopicsCount;
          const totalQuestions = courseOverview?.course?.totalQuestions || 100;
          const passingScore = courseOverview?.course?.passingScore || 70;
          const examFeeInr = courseOverview?.course?.examFeeInr ?? catalogCourse.examFeeInr;
          const enrolled = Boolean(courseProgress?.enrolled);
          const completed = courseProgress?.courseStatus === 'completed';
          const isDownloadingThis = downloadingCourseId === catalogCourse.id;

          const statusLabel = completed
            ? 'Completed'
            : courseProgress?.courseStatus === 'in_progress'
            ? 'In Progress'
            : enrolled
            ? 'Enrolled'
            : 'Open for Enrollment';

          const statusClass = completed
            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
            : enrolled
            ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';

          return (
            <article
              key={catalogCourse.id}
              className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden"
            >
              <div className="p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Left: Course Overview & Curriculum */}
                <div className="lg:col-span-8 space-y-6">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold">
                      <Award className="w-3.5 h-3.5" /> Official Certificate Course
                    </span>
                    {examFeeInr <= 0 ? (
                      <span className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                        100% FREE Course, Exam &amp; Certificate
                      </span>
                    ) : (
                      <>
                        <span className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                          FREE Course &amp; Certificate
                        </span>
                        <span className="px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold">
                          Exam Fee: ₹{examFeeInr}
                        </span>
                      </>
                    )}
                    <span className={`px-3 py-1 rounded-full border text-xs font-bold ${statusClass}`}>
                      {statusLabel}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                      {courseOverview?.course?.title || catalogCourse.title}
                    </h2>
                    <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                      {courseOverview?.course?.description || catalogCourse.description}
                    </p>
                  </div>

                  {/* Course Topics */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {catalogCourse.topics.map((topic) => {
                      const style = TOPIC_STYLE[topic.key] || TOPIC_STYLE.html;
                      const Icon = style.icon;
                      const modOutline = courseOverview?.modules?.find((m) => m.slug === topic.key);
                      return (
                        <div
                          key={topic.key}
                          className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div
                              className={`w-9 h-9 rounded-xl border flex items-center justify-center ${style.boxClass}`}
                            >
                              <Icon className={`w-4 h-4 ${style.iconClass}`} />
                            </div>
                            {modOutline && (
                              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                {modOutline.topicCount} notes
                              </span>
                            )}
                          </div>
                          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                            {topic.label}
                          </h3>
                          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                            {topic.detail}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Notes, Exam & Certificate Eligibility Info */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <BookOpen className="w-3.5 h-3.5 text-indigo-500" /> Learning Notes
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {catalogCourse.learningNotesSummary}
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <ClipboardCheck className="w-3.5 h-3.5 text-sky-500" /> Final Examination
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {catalogCourse.finalExamSummary}
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> Certificate Eligibility
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {catalogCourse.certificateSummary}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Right: Progress, Requirements & Action Panel */}
                <div className="lg:col-span-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 p-5 sm:p-6 space-y-5">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-600 dark:text-slate-300">Course Progress</span>
                      <span className="font-mono text-indigo-600 dark:text-indigo-400">
                        {loading && !courseOverview ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin inline" />
                        ) : (
                          `${courseProgress?.overallProgressPercent ?? 0}%`
                        )}
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                        style={{ width: `${courseProgress?.overallProgressPercent ?? 0}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {enrolled
                        ? `${courseProgress?.completedTopics ?? 0} of ${courseProgress?.totalTopics ?? totalTopics} study notes completed`
                        : `${totalTopics} practical notes · Free enrollment with your Codevaible account`}
                    </p>
                  </div>

                  <div className="space-y-2 pt-3 border-t border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-600 dark:text-slate-300">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>{totalTopics} {catalogCourse.notesHighlight}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>
                        {totalQuestions}-question final MCQ exam ({examFeeInr <= 0 ? 'FREE' : `₹${examFeeInr}`})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>Pass with {passingScore}%+ for free certificate</span>
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => onNavigate(catalogCourse.route)}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm transition"
                    >
                      <span>
                        {completed
                          ? 'Review Course & Certificate'
                          : enrolled
                          ? 'Continue Learning'
                          : 'Enroll & Start Learning'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    {courseProgress?.certificate && (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void handleDownloadCert(
                              courseProgress.certificate!.certificateId,
                              catalogCourse.id
                            )
                          }
                          disabled={isDownloadingThis}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold transition"
                        >
                          {isDownloadingThis ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Download className="w-3.5 h-3.5" />
                          )}
                          Certificate
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate(`#/verify/${encodeURIComponent(courseProgress.certificate!.certificateId)}`)
                          }
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold transition"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> Verify
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Public Certificate Verification Callout */}
      <section className="rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
              Verify a Codevaible Certificate
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Already have a Certificate ID? Confirm its authenticity anytime in the official registry.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('#/verify')}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-indigo-400 text-xs font-bold text-slate-800 dark:text-slate-200 transition shrink-0"
        >
          <span>Open Verification</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
      </section>
    </div>
  );
};
