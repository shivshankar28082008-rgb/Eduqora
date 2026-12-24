import { auth as firebaseAuth } from './firebase';
import { resolveSafeApiUrl } from '../config/siteConfig';

export interface WebDevModuleOutline {
  id: string;
  slug: string;
  title: string;
  description: string;
  sortOrder: number;
  topicCount: number;
  questionCount: number;
  topics: Array<{ id: string; slug: string; title: string }>;
}

export interface WebDevEnrollment {
  id: number;
  courseId: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
  country: string;
  state: string;
  city: string;
  collegeName: string | null;
  completedNoteIds: string[];
  status: 'enrolled' | 'in_progress' | 'completed';
  enrolledAt: string;
  completedAt: string | null;
}

export interface WebDevCertificate {
  certificateId: string;
  courseId: string;
  userId: string;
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

export interface WebDevAttemptSummary {
  id: string;
  attemptNumber: number;
  scorePercent: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  totalQuestions: number;
  passed: boolean;
  autoSubmitted: boolean;
  status: 'submitted' | 'expired';
  htmlCorrect: number;
  htmlTotal: number;
  cssCorrect: number;
  cssTotal: number;
  jsCorrect: number;
  jsTotal: number;
  startedAt: string;
  submittedAt: string;
}

export interface WebDevActiveAttemptSummary {
  attemptId: string;
  startedAt: string;
  deadlineAt: string;
  serverNow: string;
  remainingSeconds: number;
  answeredCount: number;
  totalQuestions: number;
  durationMinutes: number;
}

export interface WebDevProgress {
  enrolled: boolean;
  enrollment: WebDevEnrollment | null;
  overallProgressPercent: number;
  totalTopics: number;
  completedTopics: number;
  moduleProgress: Array<{
    id: string;
    slug: string;
    title: string;
    totalTopics: number;
    completedTopics: number;
    percent: number;
  }>;
  courseStatus: 'not_enrolled' | 'enrolled' | 'in_progress' | 'completed';
  examStatus: 'not_started' | 'in_progress' | 'failed' | 'passed';
  attemptsCount: number;
  bestScorePercent: number | null;
  latestAttempt: WebDevAttemptSummary | null;
  attemptsHistory: WebDevAttemptSummary[];
  activeAttempt: WebDevActiveAttemptSummary | null;
  certificate: WebDevCertificate | null;
  canEditEnrollment: boolean;
}

export interface WebDevCourseOverview {
  course: {
    id: string;
    slug: string;
    title: string;
    description: string;
    objectives: string[];
    requirements: string[];
    passingScore: number;
    totalQuestions: number;
    durationMinutes: number;
    examFeeInr?: number;
    examFeePaise?: number;
    currency?: string;
  };
  modules: WebDevModuleOutline[];
  totalTopics: number;
  questionBankCount: number;
  studentProgress: WebDevProgress | null;
}

export interface WebDevNote {
  id: string;
  moduleId: string;
  slug: string;
  title: string;
  explanation: string;
  syntax: string;
  codeExample: string;
  expectedOutput: string;
  importantPoints: string[];
  sortOrder: number;
  completed: boolean;
}

export interface WebDevModuleNotes {
  id: string;
  slug: string;
  title: string;
  description: string;
  sortOrder: number;
  totalNotes: number;
  completedNotes: number;
  progressPercent: number;
  notes: WebDevNote[];
}

export interface WebDevExamQuestion {
  id: string;
  moduleId: string;
  moduleSlug: string;
  moduleTitle: string;
  questionNumber: number;
  questionText: string;
  options: [string, string, string, string];
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface WebDevExamStartResponse {
  attemptId: string;
  courseId?: string;
  courseTitle: string;
  totalQuestions: number;
  passingScore: number;
  durationMinutes: number;
  startedAt: string;
  deadlineAt: string;
  serverNow: string;
  remainingSeconds: number;
  savedAnswers?: Record<string, number>;
  markedForReview?: string[];
  resumed?: boolean;
  questions: WebDevExamQuestion[];
}

export interface WebDevModuleScore {
  slug: string;
  label: string;
  correct: number;
  total: number;
}

export interface WebDevExamResult {
  attemptId: string;
  courseId?: string;
  courseTitle?: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  scorePercent: number;
  passingScore: number;
  passed: boolean;
  autoSubmitted: boolean;
  status: 'submitted' | 'expired';
  startedAt?: string;
  submittedAt?: string;
  moduleScores?: WebDevModuleScore[];
  sectionScores: {
    html: { correct: number; total: number };
    css: { correct: number; total: number };
    javascript: { correct: number; total: number };
  };
  certificate: WebDevCertificate | null;
}

export type WebDevActiveExamResponse =
  | { expired: true; result: WebDevExamResult }
  | { expired: false; exam: WebDevExamStartResponse }
  | null;

export type WebDevExamProgressSaveResponse =
  | { expired: true; result: WebDevExamResult }
  | {
      expired: false;
      savedAt: string;
      serverNow: string;
      remainingSeconds: number;
      answeredCount: number;
    };

export interface EnrollmentFormPayload {
  fullName: string;
  email: string;
  phone?: string;
  country: string;
  state: string;
  city: string;
  collegeName?: string;
}

export interface PublicVerificationData {
  valid: boolean;
  status: 'valid' | 'revoked' | 'not_found';
  certificateId: string;
  studentName?: string;
  courseTitle?: string;
  completionDate?: string;
  issuedAt?: string;
  verificationUrl?: string;
  revokedAt?: string | null;
  authenticityNote?: string;
}

async function getFirebaseBearerHeader(forceRefresh = false): Promise<Record<string, string>> {
  const user = firebaseAuth?.currentUser;
  if (!user) return {};
  try {
    const token = await user.getIdToken(forceRefresh);
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  requireAuth = true
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (requireAuth) {
    Object.assign(headers, await getFirebaseBearerHeader());
  } else if (firebaseAuth?.currentUser) {
    Object.assign(headers, await getFirebaseBearerHeader());
  }

  let res = await fetch(resolveSafeApiUrl(url), {
    ...options,
    credentials: 'same-origin',
    headers,
  });
  if (res.status === 401 && requireAuth && firebaseAuth?.currentUser) {
    Object.assign(headers, await getFirebaseBearerHeader(true));
    res = await fetch(resolveSafeApiUrl(url), {
      ...options,
      credentials: 'same-origin',
      headers,
    });
  }

  const contentType = res.headers.get('content-type') || '';
  const payload = contentType.includes('application/json') ? await res.json().catch(() => null) : null;
  if (!res.ok) {
    const err = new Error(payload?.error || `Request failed (${res.status}).`) as Error & {
      status?: number;
      code?: string;
      missingQuestions?: number[];
      existing?: unknown;
    };
    err.status = res.status;
    if (payload?.code) err.code = String(payload.code);
    if (payload?.missingQuestions) err.missingQuestions = payload.missingQuestions;
    if (payload?.data) err.existing = payload.data;
    throw err;
  }
  if (!payload || payload.success === false) {
    const err = new Error(payload?.error || 'Unexpected server response. Please try again.') as Error & {
      status?: number;
    };
    err.status = 502;
    throw err;
  }
  return payload.data as T;
}

function withCourseQuery(path: string, courseId?: string): string {
  const cleaned = courseId?.trim();
  if (!cleaned) return path;
  const sep = path.includes('?') ? '&' : '?';
  return `${path}${sep}courseId=${encodeURIComponent(cleaned)}`;
}

export const webdevService = {
  getCourse: (courseId?: string) =>
    requestJson<WebDevCourseOverview>(withCourseQuery('/api/webdev/course', courseId), {}, false),
  getProgress: (courseId?: string) =>
    requestJson<WebDevProgress>(withCourseQuery('/api/webdev/progress', courseId), {}, true),
  enroll: (payload: EnrollmentFormPayload, courseId?: string) =>
    requestJson<WebDevEnrollment>(
      '/api/webdev/enroll',
      {
        method: 'POST',
        body: JSON.stringify(courseId?.trim() ? { ...payload, courseId: courseId.trim() } : payload),
      },
      true
    ),
  updateEnrollment: (payload: EnrollmentFormPayload, courseId?: string) =>
    requestJson<WebDevEnrollment>(
      '/api/webdev/enrollment',
      {
        method: 'PUT',
        body: JSON.stringify(courseId?.trim() ? { ...payload, courseId: courseId.trim() } : payload),
      },
      true
    ),
  getNotes: (courseId?: string) =>
    requestJson<{ enrollment: WebDevEnrollment; modules: WebDevModuleNotes[] }>(
      withCourseQuery('/api/webdev/notes', courseId),
      {},
      true
    ),
  setNoteCompleted: (noteId: string, completed: boolean, courseId?: string) =>
    requestJson<WebDevProgress>(
      '/api/webdev/progress/note',
      {
        method: 'POST',
        body: JSON.stringify(
          courseId?.trim() ? { noteId, completed, courseId: courseId.trim() } : { noteId, completed }
        ),
      },
      true
    ),
  getActiveExam: (courseId?: string) =>
    requestJson<WebDevActiveExamResponse>(withCourseQuery('/api/webdev/exam/active', courseId), {}, true),
  startExam: (paymentOrderId?: string, courseId?: string) => {
    const body: Record<string, string> = {};
    if (paymentOrderId) body.paymentOrderId = paymentOrderId;
    if (courseId?.trim()) body.courseId = courseId.trim();
    return requestJson<WebDevExamStartResponse>(
      '/api/webdev/exam/start',
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
      true
    );
  },
  saveExamProgress: (
    attemptId: string,
    answers: Record<string, number>,
    markedForReview: string[]
  ) =>
    requestJson<WebDevExamProgressSaveResponse>(
      '/api/webdev/exam/progress',
      { method: 'PUT', body: JSON.stringify({ attemptId, answers, markedForReview }) },
      true
    ),
  submitExam: (
    attemptId: string,
    answers: Record<string, number>,
    autoSubmitted = false
  ) =>
    requestJson<WebDevExamResult>(
      '/api/webdev/exam/submit',
      { method: 'POST', body: JSON.stringify({ attemptId, answers, autoSubmitted }) },
      true
    ),
  getResult: (attemptId: string) =>
    requestJson<WebDevExamResult>(`/api/webdev/result/${encodeURIComponent(attemptId)}`, {}, true),
  getCertificate: (courseId?: string) =>
    requestJson<WebDevCertificate | null>(withCourseQuery('/api/webdev/certificate', courseId), {}, true),
  async downloadCertificate(suggestedId?: string, courseId?: string): Promise<void> {
    const authHeaders = await getFirebaseBearerHeader();
    const res = await fetch(
      resolveSafeApiUrl(withCourseQuery('/api/webdev/certificate/download', courseId)),
      {
        method: 'GET',
        credentials: 'same-origin',
        headers: authHeaders,
      }
    );
    if (!res.ok) {
      let message = `Unable to download certificate (${res.status}).`;
      try {
        const json = await res.json();
        if (json?.error) message = json.error;
      } catch {
        // Ignore parse error
      }
      throw new Error(message);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const fileLabel = courseId === 'java-developer-course' ? 'JavaDev' : 'WebDev';
    a.download = suggestedId
      ? `Codevaible-${fileLabel}-Certificate-${suggestedId}.pdf`
      : `Codevaible-${fileLabel}-Certificate.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  verifyPublic: (certificateId: string) =>
    requestJson<PublicVerificationData>(
      `/api/certificates/verify/${encodeURIComponent(certificateId)}`,
      {},
      false
    ),
};
