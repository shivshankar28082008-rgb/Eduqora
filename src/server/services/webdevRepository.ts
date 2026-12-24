import crypto from 'crypto';
import type { PoolConnection, RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import {
  executeMutation,
  executeQuery,
  getDatabaseStatus,
  withMysqlTransaction,
} from '../config/database';
import { WEBDEV_COURSE_ID } from '../data/webdevCourseData';
import {
  getCourseConfigByIdOrDefault,
  resolveCourseConfig,
  type CourseRegistryEntry,
} from '../data/courseRegistry';
import {
  buildVerificationUrl,
  deleteCachedCertificatePdf,
  formatCompletionDate,
  generateAndPersistCertificatePdf,
  generateUniqueCertificateId,
  getAuthoritativeCompletionDateYmd,
  loadOrRegenerateCertificatePdf,
  normalizeVerificationUrl,
} from './certificateService';

export interface EnrollmentInput {
  fullName: string;
  email: string;
  phone?: string;
  country: string;
  state: string;
  city: string;
  collegeName?: string;
}

export interface EnrollmentRecord {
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

export interface CertificateRecord {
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

export interface ExamQuestionPublic {
  id: string;
  moduleId: string;
  moduleSlug: string;
  moduleTitle: string;
  questionNumber: number;
  questionText: string;
  options: [string, string, string, string];
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface ModuleSectionScore {
  slug: string;
  label: string;
  correct: number;
  total: number;
}

export interface ExamResultPayload {
  attemptId: string;
  courseId: string;
  courseTitle: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  scorePercent: number;
  passingScore: number;
  passed: boolean;
  autoSubmitted: boolean;
  status: 'submitted' | 'expired';
  startedAt: string;
  submittedAt: string;
  sectionScores: {
    html: { correct: number; total: number };
    css: { correct: number; total: number };
    javascript: { correct: number; total: number };
  };
  moduleScores: ModuleSectionScore[];
  certificate: CertificateRecord | null;
}

export interface PublicVerificationResult {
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

type OptionMap = Record<string, [number, number, number, number]>;

function parseJsonArray<T = string>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function parseJsonObject<T = Record<string, unknown>>(raw: unknown): T {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as T;
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as T;
      }
    } catch {
      return {} as T;
    }
  }
  return {} as T;
}

function toIsoDate(val: unknown): string {
  if (!val) return '';
  if (val instanceof Date) {
    const y = val.getUTCFullYear();
    const m = String(val.getUTCMonth() + 1).padStart(2, '0');
    const d = String(val.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(val).slice(0, 10);
}

function toIsoString(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Date) return val.toISOString();
  const s = String(val);
  // MySQL DATETIME/TIMESTAMP string without timezone (pool uses UTC 'Z')
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(s)) {
    return `${s.replace(' ', 'T')}Z`;
  }
  return s;
}

function parseDeadlineDate(attempt: RowDataPacket, defaultDuration = 90): Date {
  const durationMinutes = Number(attempt.duration_minutes || defaultDuration);
  if (attempt.deadline_at) {
    const d = new Date(toIsoString(attempt.deadline_at));
    if (!Number.isNaN(d.getTime())) return d;
  }
  const started = new Date(toIsoString(attempt.started_at));
  const baseMs = Number.isNaN(started.getTime()) ? Date.now() : started.getTime();
  return new Date(baseMs + durationMinutes * 60_000);
}

function remainingSecondsUntil(deadline: Date, nowMs = Date.now()): number {
  return Math.max(0, Math.floor((deadline.getTime() - nowMs) / 1000));
}

function sanitizeAnswersMap(
  raw: Record<string, unknown> | undefined | null,
  allowedIds: Set<string>
): Record<string, number> {
  const clean: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return clean;
  for (const [k, v] of Object.entries(raw)) {
    if (!allowedIds.has(k)) continue;
    if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 3) {
      clean[k] = v;
    }
  }
  return clean;
}

function sanitizeMarkedList(
  raw: unknown,
  allowedIds: Set<string>
): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const id of raw) {
    if (typeof id === 'string' && allowedIds.has(id) && !seen.has(id)) {
      seen.add(id);
      clean.push(id);
    }
  }
  return clean;
}

function isValidOptionPermutation(perm: unknown): perm is [number, number, number, number] {
  if (!Array.isArray(perm) || perm.length !== 4) return false;
  const sorted = [...perm].sort((a, b) => Number(a) - Number(b));
  return sorted[0] === 0 && sorted[1] === 1 && sorted[2] === 2 && sorted[3] === 3;
}

function assertMysqlAvailable(): void {
  const status = getDatabaseStatus();
  if (!status.connected) {
    const err = new Error(
      'Database connection is currently unavailable. Please try again shortly.'
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }
}

function mapEnrollmentRow(row: RowDataPacket): EnrollmentRecord {
  return {
    id: Number(row.id),
    courseId: String(row.course_id),
    userId: String(row.user_id),
    fullName: String(row.full_name),
    email: String(row.email),
    phone: row.phone ? String(row.phone) : null,
    country: String(row.country),
    state: String(row.state),
    city: String(row.city),
    collegeName: row.college_name ? String(row.college_name) : null,
    completedNoteIds: parseJsonArray<string>(row.completed_note_ids_json),
    status: (row.status as EnrollmentRecord['status']) || 'enrolled',
    enrolledAt: toIsoString(row.enrolled_at),
    completedAt: row.completed_at ? toIsoString(row.completed_at) : null,
  };
}

function mapCertificateRow(row: RowDataPacket): CertificateRecord {
  const certId = String(row.certificate_id);
  return {
    certificateId: certId,
    courseId: String(row.course_id),
    userId: String(row.user_id),
    studentName: String(row.student_name),
    courseTitle: String(row.course_title),
    scorePercent: Number(row.score_percent),
    completionDate: toIsoDate(row.completion_date),
    issuedAt: toIsoString(row.issued_at),
    verificationUrl: normalizeVerificationUrl(row.verification_url ? String(row.verification_url) : '', certId),
    status: row.status === 'revoked' ? 'revoked' : 'valid',
    revokedAt: row.revoked_at ? toIsoString(row.revoked_at) : null,
    revokedReason: row.revoked_reason ? String(row.revoked_reason) : null,
  };
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildPublicQuestions(
  qRows: RowDataPacket[],
  orderedIds: string[],
  optionMap: OptionMap
): ExamQuestionPublic[] {
  const byId = new Map<string, RowDataPacket>();
  for (const r of qRows) byId.set(String(r.id), r);

  const questions: ExamQuestionPublic[] = [];
  for (let idx = 0; idx < orderedIds.length; idx++) {
    const qId = orderedIds[idx];
    const r = byId.get(qId);
    if (!r) continue;
    const origOpts = parseJsonArray<string>(r.options_json);
    const perm = optionMap[qId];
    const displayOpts: [string, string, string, string] = isValidOptionPermutation(perm)
      ? [
          origOpts[perm[0]] || '',
          origOpts[perm[1]] || '',
          origOpts[perm[2]] || '',
          origOpts[perm[3]] || '',
        ]
      : [origOpts[0] || '', origOpts[1] || '', origOpts[2] || '', origOpts[3] || ''];

    questions.push({
      id: String(r.id),
      moduleId: String(r.module_id),
      moduleSlug: String(r.module_slug),
      moduleTitle: String(r.module_title),
      questionNumber: idx + 1,
      questionText: String(r.question_text),
      options: displayOpts,
      difficulty: (r.difficulty as ExamQuestionPublic['difficulty']) || 'medium',
    });
  }
  return questions;
}

function buildModuleScoresFromAttempt(
  courseCfg: CourseRegistryEntry,
  counts: { s0c: number; s0t: number; s1c: number; s1t: number; s2c: number; s2t: number }
): ModuleSectionScore[] {
  return [
    { slug: courseCfg.modulesSpec[0].slug, label: courseCfg.modulesSpec[0].label, correct: counts.s0c, total: counts.s0t },
    { slug: courseCfg.modulesSpec[1].slug, label: courseCfg.modulesSpec[1].label, correct: counts.s1c, total: counts.s1t },
    { slug: courseCfg.modulesSpec[2].slug, label: courseCfg.modulesSpec[2].label, correct: counts.s2c, total: counts.s2t },
  ];
}

function mapAttemptHistoryItem(row: RowDataPacket, attemptNumber: number, fallbackTotal = 100) {
  const totalQ = Number(row.total_questions || fallbackTotal);
  const correctCount = Number(row.correct_count || 0);
  const answeredCount = Number(row.answered_count || 0);
  const incorrectCount =
    row.incorrect_count !== undefined && row.incorrect_count !== null
      ? Number(row.incorrect_count)
      : Math.max(0, answeredCount - correctCount);
  const unansweredCount =
    row.unanswered_count !== undefined && row.unanswered_count !== null
      ? Number(row.unanswered_count)
      : Math.max(0, totalQ - answeredCount);

  return {
    id: String(row.id),
    attemptNumber,
    scorePercent: Number(row.score_percent),
    correctCount,
    incorrectCount,
    unansweredCount,
    totalQuestions: totalQ,
    passed: Number(row.passed) === 1,
    autoSubmitted: Number(row.auto_submitted || 0) === 1,
    status: (String(row.status) === 'expired' ? 'expired' : 'submitted') as 'submitted' | 'expired',
    htmlCorrect: Number(row.html_correct),
    htmlTotal: Number(row.html_total),
    cssCorrect: Number(row.css_correct),
    cssTotal: Number(row.css_total),
    jsCorrect: Number(row.js_correct),
    jsTotal: Number(row.js_total),
    startedAt: toIsoString(row.started_at),
    submittedAt: toIsoString(row.submitted_at),
  };
}

class WebDevRepository {
  /**
   * Transactional helper: grades a locked `in_progress` attempt against the
   * authoritative database answer key using the immutable `option_map_json`.
   */
  private async finalizeAttemptLocked(
    conn: PoolConnection,
    attempt: RowDataPacket,
    answersDisplay: Record<string, number>,
    options: { autoSubmitted: boolean }
  ): Promise<{ result: ExamResultPayload; newlyIssued: boolean }> {
    const attemptId = String(attempt.id);
    const userId = String(attempt.user_id);
    const courseCfg = getCourseConfigByIdOrDefault(String(attempt.course_id || WEBDEV_COURSE_ID));
    const expectedIds = parseJsonArray<string>(attempt.question_order_json);
    if (expectedIds.length === 0) {
      const err = new Error('Exam attempt question list is corrupted.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 500;
      throw err;
    }

    const allowedSet = new Set(expectedIds);
    const sanitizedAnswers = sanitizeAnswersMap(answersDisplay, allowedSet);
    const rawOptionMap = parseJsonObject<Record<string, unknown>>(attempt.option_map_json);

    // Fetch authoritative answer key strictly from MySQL
    const [keyRows] = await conn.execute<RowDataPacket[]>(
      `SELECT q.id, q.correct_index, m.slug AS module_slug
       FROM webdev_questions q
       JOIN webdev_modules m ON m.id = q.module_id
       WHERE q.course_id = ?`,
      [courseCfg.id]
    );
    const keyMap = new Map<string, { correctIndex: number; moduleSlug: string }>();
    for (const r of keyRows) {
      keyMap.set(String(r.id), {
        correctIndex: Number(r.correct_index),
        moduleSlug: String(r.module_slug),
      });
    }

    const [mod0Slug, mod1Slug] = [courseCfg.modulesSpec[0].slug, courseCfg.modulesSpec[1].slug];

    let correctCount = 0;
    let incorrectCount = 0;
    let unansweredCount = 0;
    let answeredCount = 0;
    let s0Correct = 0;
    let s0Total = 0;
    let s1Correct = 0;
    let s1Total = 0;
    let s2Correct = 0;
    let s2Total = 0;

    for (const qId of expectedIds) {
      const key = keyMap.get(qId);
      if (!key) continue;

      if (key.moduleSlug === mod0Slug) s0Total++;
      else if (key.moduleSlug === mod1Slug) s1Total++;
      else s2Total++;

      const displaySelected = sanitizedAnswers[qId];
      if (typeof displaySelected !== 'number') {
        unansweredCount++;
        continue;
      }

      answeredCount++;
      const perm = rawOptionMap[qId];
      const originalSelected = isValidOptionPermutation(perm)
        ? perm[displaySelected]
        : displaySelected;
      const isCorrect = originalSelected === key.correctIndex ? 1 : 0;

      if (isCorrect) {
        correctCount++;
        if (key.moduleSlug === mod0Slug) s0Correct++;
        else if (key.moduleSlug === mod1Slug) s1Correct++;
        else s2Correct++;
      } else {
        incorrectCount++;
      }

      await conn.execute(
        `INSERT INTO webdev_exam_answers (attempt_id, question_id, selected_index, is_correct)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE selected_index = VALUES(selected_index), is_correct = VALUES(is_correct)`,
        [attemptId, qId, originalSelected, isCorrect]
      );
    }

    const totalQuestions = expectedIds.length;
    const passingScore = Number(attempt.passing_score ?? courseCfg.passingScore);
    const scorePercent = Number(((correctCount / totalQuestions) * 100).toFixed(2));
    const passed = scorePercent >= passingScore;
    const finalStatus: 'submitted' | 'expired' = options.autoSubmitted ? 'expired' : 'submitted';
    const submittedAtDate = new Date();

    await conn.execute(
      `UPDATE webdev_exam_attempts
       SET status = ?,
           answered_count = ?,
           correct_count = ?,
           incorrect_count = ?,
           unanswered_count = ?,
           html_correct = ?,
           html_total = ?,
           css_correct = ?,
           css_total = ?,
           js_correct = ?,
           js_total = ?,
           score_percent = ?,
           passed = ?,
           auto_submitted = ?,
           draft_answers_json = ?,
           submitted_at = ?
       WHERE id = ?`,
      [
        finalStatus,
        answeredCount,
        correctCount,
        incorrectCount,
        unansweredCount,
        s0Correct,
        s0Total,
        s1Correct,
        s1Total,
        s2Correct,
        s2Total,
        scorePercent,
        passed ? 1 : 0,
        options.autoSubmitted ? 1 : 0,
        JSON.stringify(sanitizedAnswers),
        submittedAtDate,
        attemptId,
      ]
    );

    let issuedCert: CertificateRecord | null = null;
    let newlyIssued = false;

    if (passed) {
      const [enrollRows] = await conn.execute<RowDataPacket[]>(
        'SELECT * FROM webdev_enrollments WHERE user_id = ? AND course_id = ? LIMIT 1',
        [userId, courseCfg.id]
      );
      const enrollmentRow = enrollRows[0];

      if (enrollmentRow) {
        await conn.execute(
          `UPDATE webdev_enrollments
           SET status = 'completed',
               completed_at = COALESCE(completed_at, CURRENT_TIMESTAMP)
           WHERE id = ?`,
          [enrollmentRow.id]
        );
      }

      // Prevent duplicate certificates per student+course
      const [existingCerts] = await conn.execute<RowDataPacket[]>(
        'SELECT * FROM webdev_certificates WHERE user_id = ? AND course_id = ? FOR UPDATE',
        [userId, courseCfg.id]
      );

      if (existingCerts[0]) {
        issuedCert = mapCertificateRow(existingCerts[0]);
      } else {
        let certId = generateUniqueCertificateId(courseCfg.certificatePrefix);
        for (let tries = 0; tries < 5; tries++) {
          const [dup] = await conn.execute<RowDataPacket[]>(
            'SELECT id FROM webdev_certificates WHERE certificate_id = ? LIMIT 1',
            [certId]
          );
          if (!dup[0]) break;
          certId = generateUniqueCertificateId(courseCfg.certificatePrefix);
        }

        const studentName = enrollmentRow
          ? String(enrollmentRow.full_name)
          : 'Codevaible Student';
        const completionDateStr = getAuthoritativeCompletionDateYmd(submittedAtDate);
        const verificationUrl = buildVerificationUrl(certId);

        const [insRes] = await conn.execute<ResultSetHeader>(
          `INSERT INTO webdev_certificates
             (certificate_id, course_id, user_id, enrollment_id, attempt_id,
              student_name, course_title, score_percent, completion_date, verification_url, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'valid')`,
          [
            certId,
            courseCfg.id,
            userId,
            enrollmentRow ? Number(enrollmentRow.id) : null,
            attemptId,
            studentName,
            courseCfg.title,
            scorePercent,
            completionDateStr,
            verificationUrl,
          ]
        );

        const [newCertRows] = await conn.execute<RowDataPacket[]>(
          'SELECT * FROM webdev_certificates WHERE id = ? LIMIT 1',
          [insRes.insertId]
        );
        issuedCert = mapCertificateRow(newCertRows[0]);
        newlyIssued = true;
      }
    }

    return {
      newlyIssued,
      result: {
        attemptId,
        courseId: courseCfg.id,
        courseTitle: courseCfg.title,
        totalQuestions,
        correctCount,
        incorrectCount,
        unansweredCount,
        scorePercent,
        passingScore,
        passed,
        autoSubmitted: options.autoSubmitted,
        status: finalStatus,
        startedAt: toIsoString(attempt.started_at),
        submittedAt: submittedAtDate.toISOString(),
        sectionScores: {
          html: { correct: s0Correct, total: s0Total },
          css: { correct: s1Correct, total: s1Total },
          javascript: { correct: s2Correct, total: s2Total },
        },
        moduleScores: buildModuleScoresFromAttempt(courseCfg, {
          s0c: s0Correct,
          s0t: s0Total,
          s1c: s1Correct,
          s1t: s1Total,
          s2c: s2Correct,
          s2t: s2Total,
        }),
        certificate: issuedCert,
      },
    };
  }

  private async persistPdfOutsideTx(certificate: CertificateRecord | null, newlyIssued: boolean): Promise<void> {
    if (!certificate || !newlyIssued) return;
    const courseCfg = getCourseConfigByIdOrDefault(certificate.courseId);
    try {
      const { filePath } = await generateAndPersistCertificatePdf({
        certificateId: certificate.certificateId,
        studentName: certificate.studentName,
        completionDate: certificate.completionDate,
        verificationUrl: certificate.verificationUrl,
        courseTitle: courseCfg.title,
        durationLabel: courseCfg.durationLabel,
      });
      await executeMutation(
        'UPDATE webdev_certificates SET pdf_file_path = ? WHERE certificate_id = ?',
        [filePath, certificate.certificateId]
      );
    } catch (pdfErr) {
      console.error('[Certificate PDF] Generation deferred until download:', pdfErr);
    }
  }

  async getCourseInfo(userId?: string, courseIdInput?: string) {
    const courseCfg = resolveCourseConfig(courseIdInput);
    const dbReady = getDatabaseStatus().connected;
    let course = {
      id: courseCfg.courseSeed.id,
      slug: courseCfg.courseSeed.slug,
      title: courseCfg.courseSeed.title,
      description: courseCfg.courseSeed.description,
      objectives: courseCfg.courseSeed.objectives,
      requirements: courseCfg.courseSeed.requirements,
      passingScore: courseCfg.courseSeed.passingScore,
      totalQuestions: courseCfg.courseSeed.totalQuestions,
      durationMinutes: courseCfg.courseSeed.durationMinutes,
      examFeeInr: courseCfg.examFeeInr,
      examFeePaise: courseCfg.examFeePaise,
      currency: courseCfg.currency,
    };

    let modules = courseCfg.modulesSeed.map((m) => {
      const topicRows = courseCfg.notesSeed
        .filter((n) => n.moduleId === m.id)
        .sort((a, b) => a.sortOrder - b.sortOrder);
      const qCount = courseCfg.questionsSeed.filter((q) => q.moduleId === m.id).length;
      return {
        id: m.id,
        slug: m.slug,
        title: m.title,
        description: m.description,
        sortOrder: m.sortOrder,
        topicCount: topicRows.length,
        questionCount: qCount,
        topics: topicRows.map((n) => ({ id: n.id, slug: n.slug, title: n.title })),
      };
    });

    let questionBankCount = courseCfg.questionsSeed.length;

    if (dbReady) {
      const courseRows = await executeQuery<RowDataPacket[]>(
        'SELECT * FROM webdev_courses WHERE id = ? LIMIT 1',
        [courseCfg.id]
      );
      if (courseRows[0]) {
        const row = courseRows[0];
        course = {
          id: String(row.id),
          slug: String(row.slug),
          title: String(row.title),
          description: String(row.description),
          objectives: parseJsonArray<string>(row.objectives_json),
          requirements: parseJsonArray<string>(row.requirements_json),
          passingScore: Number(row.passing_score),
          totalQuestions: Number(row.total_questions),
          durationMinutes: Number(row.duration_minutes || courseCfg.durationMinutes),
          examFeeInr: courseCfg.examFeeInr,
          examFeePaise: courseCfg.examFeePaise,
          currency: courseCfg.currency,
        };
      }

      const modRows = await executeQuery<RowDataPacket[]>(
        'SELECT * FROM webdev_modules WHERE course_id = ? ORDER BY sort_order ASC',
        [courseCfg.id]
      );
      const noteRows = await executeQuery<RowDataPacket[]>(
        'SELECT id, module_id, slug, title, sort_order FROM webdev_notes WHERE course_id = ? ORDER BY sort_order ASC',
        [courseCfg.id]
      );
      const qCntRows = await executeQuery<RowDataPacket[]>(
        'SELECT module_id, COUNT(*) AS cnt FROM webdev_questions WHERE course_id = ? AND is_active = 1 GROUP BY module_id',
        [courseCfg.id]
      );
      const qCntMap = new Map(qCntRows.map((r) => [String(r.module_id), Number(r.cnt)]));
      const dbQCount = qCntRows.reduce((acc, r) => acc + Number(r.cnt || 0), 0);
      if (dbQCount > 0) questionBankCount = dbQCount;

      if (modRows.length > 0) {
        modules = modRows.map((m) => {
          const mId = String(m.id);
          const mTopics = noteRows
            .filter((n) => String(n.module_id) === mId)
            .map((n) => ({ id: String(n.id), slug: String(n.slug), title: String(n.title) }));
          return {
            id: mId,
            slug: String(m.slug),
            title: String(m.title),
            description: String(m.description),
            sortOrder: Number(m.sort_order),
            topicCount: mTopics.length,
            questionCount: qCntMap.get(mId) || 0,
            topics: mTopics,
          };
        });
      }
    }

    const progress = userId && dbReady ? await this.getStudentProgress(userId, courseCfg.id) : null;
    return {
      course,
      modules,
      totalTopics: modules.reduce((acc, m) => acc + m.topicCount, 0),
      questionBankCount,
      studentProgress: progress,
    };
  }

  async getEnrollment(userId: string, courseIdInput?: string): Promise<EnrollmentRecord | null> {
    assertMysqlAvailable();
    const courseCfg = resolveCourseConfig(courseIdInput);
    const rows = await executeQuery<RowDataPacket[]>(
      'SELECT * FROM webdev_enrollments WHERE user_id = ? AND course_id = ? LIMIT 1',
      [userId, courseCfg.id]
    );
    return rows[0] ? mapEnrollmentRow(rows[0]) : null;
  }

  async enrollStudent(userId: string, input: EnrollmentInput, courseIdInput?: string): Promise<EnrollmentRecord> {
    assertMysqlAvailable();
    const courseCfg = resolveCourseConfig(courseIdInput);
    const existing = await this.getEnrollment(userId, courseCfg.id);
    if (existing) {
      const err = new Error(`You are already enrolled in ${courseCfg.title}.`) as Error & {
        statusCode?: number;
        existing?: EnrollmentRecord;
      };
      err.statusCode = 409;
      err.existing = existing;
      throw err;
    }

    try {
      const result = await executeMutation(
        `INSERT INTO webdev_enrollments
           (course_id, user_id, full_name, email, phone, country, state, city, college_name, completed_note_ids_json, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'enrolled')`,
        [
          courseCfg.id,
          userId,
          input.fullName.trim(),
          input.email.trim().toLowerCase(),
          input.phone?.trim() || null,
          input.country.trim(),
          input.state.trim(),
          input.city.trim(),
          input.collegeName?.trim() || null,
          JSON.stringify([]),
        ]
      );

      const rows = await executeQuery<RowDataPacket[]>(
        'SELECT * FROM webdev_enrollments WHERE id = ? LIMIT 1',
        [result.insertId]
      );
      return mapEnrollmentRow(rows[0]);
    } catch (insertErr: any) {
      if (insertErr?.code === 'ER_DUP_ENTRY' || insertErr?.errno === 1062) {
        const dupExisting = await this.getEnrollment(userId, courseCfg.id);
        if (dupExisting) {
          const err = new Error(`You are already enrolled in ${courseCfg.title}.`) as Error & {
            statusCode?: number;
            existing?: EnrollmentRecord;
          };
          err.statusCode = 409;
          err.existing = dupExisting;
          throw err;
        }
      }
      throw insertErr;
    }
  }

  async updateEnrollment(userId: string, _input: EnrollmentInput, courseIdInput?: string): Promise<EnrollmentRecord> {
    assertMysqlAvailable();
    const courseCfg = resolveCourseConfig(courseIdInput);
    const existing = await this.getEnrollment(userId, courseCfg.id);
    if (!existing) {
      const err = new Error('Enrollment record not found. Please enroll first.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 404;
      throw err;
    }

    const err = new Error(
      'Your course enrollment is already saved and cannot be submitted again. Please contact an administrator if you need a name correction.'
    ) as Error & { statusCode?: number };
    err.statusCode = 403;
    throw err;
  }

  async getCourseNotes(userId: string, courseIdInput?: string) {
    assertMysqlAvailable();
    const courseCfg = resolveCourseConfig(courseIdInput);
    const enrollment = await this.getEnrollment(userId, courseCfg.id);
    if (!enrollment) {
      const err = new Error(`Please enroll in ${courseCfg.title} to access study notes.`) as Error & {
        statusCode?: number;
      };
      err.statusCode = 403;
      throw err;
    }

    const modRows = await executeQuery<RowDataPacket[]>(
      'SELECT * FROM webdev_modules WHERE course_id = ? ORDER BY sort_order ASC',
      [courseCfg.id]
    );
    const noteRows = await executeQuery<RowDataPacket[]>(
      'SELECT * FROM webdev_notes WHERE course_id = ? ORDER BY sort_order ASC',
      [courseCfg.id]
    );

    const completedSet = new Set(enrollment.completedNoteIds);
    const modules = modRows.map((m) => {
      const mId = String(m.id);
      const notes = noteRows
        .filter((n) => String(n.module_id) === mId)
        .map((n) => ({
          id: String(n.id),
          moduleId: mId,
          slug: String(n.slug),
          title: String(n.title),
          explanation: String(n.explanation),
          syntax: String(n.syntax),
          codeExample: String(n.code_example),
          expectedOutput: String(n.expected_output),
          importantPoints: parseJsonArray<string>(n.important_points_json),
          sortOrder: Number(n.sort_order),
          completed: completedSet.has(String(n.id)),
        }));
      const completedCount = notes.filter((n) => n.completed).length;
      return {
        id: mId,
        slug: String(m.slug),
        title: String(m.title),
        description: String(m.description),
        sortOrder: Number(m.sort_order),
        totalNotes: notes.length,
        completedNotes: completedCount,
        progressPercent: notes.length > 0 ? Math.round((completedCount / notes.length) * 100) : 0,
        notes,
      };
    });

    return {
      enrollment,
      modules,
    };
  }

  async setNoteCompletion(userId: string, noteId: string, completed: boolean, courseIdInput?: string) {
    assertMysqlAvailable();
    const courseCfg = resolveCourseConfig(courseIdInput);
    const enrollment = await this.getEnrollment(userId, courseCfg.id);
    if (!enrollment) {
      const err = new Error('Please enroll first.') as Error & { statusCode?: number };
      err.statusCode = 403;
      throw err;
    }

    const noteRows = await executeQuery<RowDataPacket[]>(
      'SELECT id FROM webdev_notes WHERE id = ? AND course_id = ? LIMIT 1',
      [noteId, courseCfg.id]
    );
    if (!noteRows[0]) {
      const err = new Error('Study topic not found.') as Error & { statusCode?: number };
      err.statusCode = 404;
      throw err;
    }

    const set = new Set(enrollment.completedNoteIds);
    if (completed) set.add(noteId);
    else set.delete(noteId);

    const updatedIds = Array.from(set);
    const nextStatus: EnrollmentRecord['status'] =
      enrollment.status === 'completed'
        ? 'completed'
        : updatedIds.length > 0
        ? 'in_progress'
        : 'enrolled';

    await executeMutation(
      `UPDATE webdev_enrollments
       SET completed_note_ids_json = ?, status = ?, updated_at = CURRENT_TIMESTAMP
       WHERE user_id = ? AND course_id = ?`,
      [JSON.stringify(updatedIds), nextStatus, userId, courseCfg.id]
    );

    return this.getStudentProgress(userId, courseCfg.id);
  }

  private async autoFinalizeExpiredForUser(userId: string, courseId: string): Promise<void> {
    const expiredCheck = await executeQuery<RowDataPacket[]>(
      `SELECT id, started_at, deadline_at, duration_minutes
       FROM webdev_exam_attempts
       WHERE user_id = ? AND course_id = ? AND status = 'in_progress'
       ORDER BY created_at DESC LIMIT 1`,
      [userId, courseId]
    );
    if (!expiredCheck[0]) return;
    const deadline = parseDeadlineDate(expiredCheck[0]);
    if (Date.now() <= deadline.getTime()) return;

    const finalized = await withMysqlTransaction(async (conn) => {
      const [rows] = await conn.execute<RowDataPacket[]>(
        'SELECT * FROM webdev_exam_attempts WHERE id = ? FOR UPDATE',
        [expiredCheck[0].id]
      );
      const attempt = rows[0];
      if (!attempt || String(attempt.status) !== 'in_progress') return null;
      const d = parseDeadlineDate(attempt);
      if (Date.now() <= d.getTime()) return null;
      const draft = parseJsonObject<Record<string, number>>(attempt.draft_answers_json);
      return this.finalizeAttemptLocked(conn, attempt, draft, { autoSubmitted: true });
    });

    if (finalized) {
      await this.persistPdfOutsideTx(finalized.result.certificate, finalized.newlyIssued);
    }
  }

  async getStudentProgress(userId: string, courseIdInput?: string) {
    assertMysqlAvailable();
    const courseCfg = resolveCourseConfig(courseIdInput);

    // Automatically finalize any expired in-progress attempt so progress & history are always accurate
    await this.autoFinalizeExpiredForUser(userId, courseCfg.id);

    const enrollment = await this.getEnrollment(userId, courseCfg.id);
    const modRows = await executeQuery<RowDataPacket[]>(
      'SELECT id, slug, title, sort_order FROM webdev_modules WHERE course_id = ? ORDER BY sort_order ASC',
      [courseCfg.id]
    );
    const noteRows = await executeQuery<RowDataPacket[]>(
      'SELECT id, module_id FROM webdev_notes WHERE course_id = ?',
      [courseCfg.id]
    );
    const completedSet = new Set(enrollment?.completedNoteIds || []);

    const moduleProgress = modRows.map((m) => {
      const mId = String(m.id);
      const mNotes = noteRows.filter((n) => String(n.module_id) === mId);
      const done = mNotes.filter((n) => completedSet.has(String(n.id))).length;
      return {
        id: mId,
        slug: String(m.slug),
        title: String(m.title),
        totalTopics: mNotes.length,
        completedTopics: done,
        percent: mNotes.length > 0 ? Math.round((done / mNotes.length) * 100) : 0,
      };
    });

    const totalTopics = noteRows.length;
    const completedTopics = noteRows.filter((n) => completedSet.has(String(n.id))).length;
    const overallProgressPercent =
      totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

    const attemptRows = await executeQuery<RowDataPacket[]>(
      `SELECT * FROM webdev_exam_attempts
       WHERE user_id = ? AND course_id = ?
       ORDER BY created_at DESC`,
      [userId, courseCfg.id]
    );
    const finalizedAttempts = attemptRows.filter(
      (a) => a.status === 'submitted' || a.status === 'expired'
    );
    const openAttemptRow = attemptRows.find((a) => a.status === 'in_progress') || null;
    const now = new Date();

    const activeAttempt = openAttemptRow
      ? (() => {
          const deadline = parseDeadlineDate(openAttemptRow, courseCfg.durationMinutes);
          return {
            attemptId: String(openAttemptRow.id),
            startedAt: toIsoString(openAttemptRow.started_at),
            deadlineAt: deadline.toISOString(),
            serverNow: now.toISOString(),
            remainingSeconds: remainingSecondsUntil(deadline, now.getTime()),
            answeredCount: Number(openAttemptRow.answered_count || 0),
            totalQuestions: Number(openAttemptRow.total_questions || courseCfg.totalQuestions),
            durationMinutes: Number(openAttemptRow.duration_minutes || courseCfg.durationMinutes),
          };
        })()
      : null;

    const attemptsHistory = finalizedAttempts.map((row, idx) =>
      mapAttemptHistoryItem(row, finalizedAttempts.length - idx, courseCfg.totalQuestions)
    );
    const latestSubmitted = attemptsHistory[0] || null;
    const bestScorePercent =
      finalizedAttempts.length > 0
        ? Math.max(...finalizedAttempts.map((a) => Number(a.score_percent)))
        : null;
    const hasPassed = finalizedAttempts.some((a) => Number(a.passed) === 1);

    const cert = await this.getCertificate(userId, courseCfg.id);
    const examStatus = hasPassed
      ? 'passed'
      : activeAttempt
      ? 'in_progress'
      : finalizedAttempts.length > 0
      ? 'failed'
      : 'not_started';

    const courseStatus = !enrollment
      ? 'not_enrolled'
      : cert || hasPassed
      ? 'completed'
      : completedTopics > 0 || attemptRows.length > 0
      ? 'in_progress'
      : 'enrolled';

    return {
      enrolled: Boolean(enrollment),
      enrollment,
      overallProgressPercent,
      totalTopics,
      completedTopics,
      moduleProgress,
      courseStatus,
      examStatus,
      attemptsCount: finalizedAttempts.length,
      bestScorePercent,
      latestAttempt: latestSubmitted,
      attemptsHistory,
      activeAttempt,
      certificate: cert,
      canEditEnrollment: false,
    };
  }

  async getActiveExam(userId: string, courseIdInput?: string) {
    assertMysqlAvailable();
    const courseCfg = resolveCourseConfig(courseIdInput);

    const txResult = await withMysqlTransaction(async (conn) => {
      const [openRows] = await conn.execute<RowDataPacket[]>(
        `SELECT * FROM webdev_exam_attempts
         WHERE user_id = ? AND course_id = ? AND status = 'in_progress'
         ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
        [userId, courseCfg.id]
      );
      const attempt = openRows[0];
      if (!attempt) return { kind: 'none' as const };

      const now = new Date();
      const deadline = parseDeadlineDate(attempt, courseCfg.durationMinutes);
      if (now.getTime() > deadline.getTime()) {
        const draft = parseJsonObject<Record<string, number>>(attempt.draft_answers_json);
        const finalized = await this.finalizeAttemptLocked(conn, attempt, draft, {
          autoSubmitted: true,
        });
        return { kind: 'expired' as const, finalized };
      }

      const [qRows] = await conn.execute<RowDataPacket[]>(
        `SELECT q.id, q.module_id, q.question_number, q.question_text, q.options_json, q.difficulty,
                m.slug AS module_slug, m.title AS module_title
         FROM webdev_questions q
         JOIN webdev_modules m ON m.id = q.module_id
         WHERE q.course_id = ?`,
        [courseCfg.id]
      );

      const orderedIds = parseJsonArray<string>(attempt.question_order_json);
      const allowedSet = new Set(orderedIds);
      const optionMap = parseJsonObject<OptionMap>(attempt.option_map_json);
      const savedAnswers = sanitizeAnswersMap(
        parseJsonObject<Record<string, unknown>>(attempt.draft_answers_json),
        allowedSet
      );
      const markedForReview = sanitizeMarkedList(
        parseJsonArray<string>(attempt.marked_review_json),
        allowedSet
      );

      const questions = buildPublicQuestions(qRows, orderedIds, optionMap);
      return {
        kind: 'active' as const,
        exam: {
          attemptId: String(attempt.id),
          courseId: courseCfg.id,
          courseTitle: courseCfg.title,
          totalQuestions: questions.length,
          passingScore: Number(attempt.passing_score ?? courseCfg.passingScore),
          durationMinutes: Number(attempt.duration_minutes || courseCfg.durationMinutes),
          startedAt: toIsoString(attempt.started_at),
          deadlineAt: deadline.toISOString(),
          serverNow: now.toISOString(),
          remainingSeconds: remainingSecondsUntil(deadline, now.getTime()),
          savedAnswers,
          markedForReview,
          resumed: true,
          questions,
        },
      };
    });

    if (txResult.kind === 'none') return null;
    if (txResult.kind === 'expired') {
      await this.persistPdfOutsideTx(
        txResult.finalized.result.certificate,
        txResult.finalized.newlyIssued
      );
      return { expired: true as const, result: txResult.finalized.result };
    }
    return { expired: false as const, exam: txResult.exam };
  }

  async saveExamProgress(
    userId: string,
    attemptId: string,
    answersInput: Record<string, number>,
    markedForReviewInput?: string[]
  ) {
    assertMysqlAvailable();

    const txResult = await withMysqlTransaction(async (conn) => {
      const [rows] = await conn.execute<RowDataPacket[]>(
        'SELECT * FROM webdev_exam_attempts WHERE id = ? FOR UPDATE',
        [attemptId]
      );
      const attempt = rows[0];
      if (!attempt) {
        const err = new Error('Exam attempt not found.') as Error & { statusCode?: number };
        err.statusCode = 404;
        throw err;
      }
      if (String(attempt.user_id) !== userId) {
        const err = new Error('You do not have permission to update this exam attempt.') as Error & {
          statusCode?: number;
        };
        err.statusCode = 403;
        throw err;
      }
      if (String(attempt.status) !== 'in_progress') {
        const err = new Error('This exam attempt has already been finalized.') as Error & {
          statusCode?: number;
        };
        err.statusCode = 409;
        throw err;
      }

      const orderedIds = parseJsonArray<string>(attempt.question_order_json);
      const allowedSet = new Set(orderedIds);
      const cleanAnswers = sanitizeAnswersMap(answersInput, allowedSet);
      const existingMarked = parseJsonArray<string>(attempt.marked_review_json);
      const cleanMarked = Array.isArray(markedForReviewInput)
        ? sanitizeMarkedList(markedForReviewInput, allowedSet)
        : sanitizeMarkedList(existingMarked, allowedSet);

      const now = new Date();
      const deadline = parseDeadlineDate(attempt);
      if (now.getTime() > deadline.getTime()) {
        const previousDraft = sanitizeAnswersMap(
          parseJsonObject<Record<string, unknown>>(attempt.draft_answers_json),
          allowedSet
        );
        const mergedAnswers = { ...previousDraft, ...cleanAnswers };
        const finalized = await this.finalizeAttemptLocked(conn, attempt, mergedAnswers, {
          autoSubmitted: true,
        });
        return { kind: 'expired' as const, finalized };
      }

      const answeredCount = Object.keys(cleanAnswers).length;
      await conn.execute(
        `UPDATE webdev_exam_attempts
         SET draft_answers_json = ?,
             marked_review_json = ?,
             answered_count = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [JSON.stringify(cleanAnswers), JSON.stringify(cleanMarked), answeredCount, attemptId]
      );

      return {
        kind: 'saved' as const,
        savedAt: now.toISOString(),
        serverNow: now.toISOString(),
        remainingSeconds: remainingSecondsUntil(deadline, now.getTime()),
        answeredCount,
      };
    });

    if (txResult.kind === 'expired') {
      await this.persistPdfOutsideTx(
        txResult.finalized.result.certificate,
        txResult.finalized.newlyIssued
      );
      return { expired: true as const, result: txResult.finalized.result };
    }
    return {
      expired: false as const,
      savedAt: txResult.savedAt,
      serverNow: txResult.serverNow,
      remainingSeconds: txResult.remainingSeconds,
      answeredCount: txResult.answeredCount,
    };
  }

  async startExam(userId: string, paymentOrderId?: string, courseIdInput?: string) {
    assertMysqlAvailable();
    const courseCfg = resolveCourseConfig(courseIdInput);
    const [mod0, mod1, mod2] = courseCfg.modulesSpec;

    const txResult = await withMysqlTransaction(async (conn) => {
      // Lock enrollment row to prevent concurrent duplicate active attempts
      const [enrollRows] = await conn.execute<RowDataPacket[]>(
        'SELECT * FROM webdev_enrollments WHERE user_id = ? AND course_id = ? FOR UPDATE',
        [userId, courseCfg.id]
      );
      const enrollment = enrollRows[0];
      if (!enrollment) {
        const err = new Error(`Please enroll in ${courseCfg.title} before starting the exam.`) as Error & {
          statusCode?: number;
        };
        err.statusCode = 403;
        throw err;
      }

      const [courseRows] = await conn.execute<RowDataPacket[]>(
        'SELECT passing_score, total_questions, duration_minutes FROM webdev_courses WHERE id = ? LIMIT 1',
        [courseCfg.id]
      );
      const passingScore = Number(courseRows[0]?.passing_score ?? courseCfg.passingScore);
      const durationMinutes = Number(courseRows[0]?.duration_minutes ?? courseCfg.durationMinutes);

      // Fetch active questions WITHOUT correct_index or explanation!
      const [qRows] = await conn.execute<RowDataPacket[]>(
        `SELECT q.id, q.module_id, q.question_number, q.question_text, q.options_json, q.difficulty,
                m.slug AS module_slug, m.title AS module_title
         FROM webdev_questions q
         JOIN webdev_modules m ON m.id = q.module_id
         WHERE q.course_id = ? AND q.is_active = 1
         ORDER BY q.question_number ASC`,
        [courseCfg.id]
      );

      const pool0 = qRows.filter((r) => String(r.module_slug) === mod0.slug);
      const pool1 = qRows.filter((r) => String(r.module_slug) === mod1.slug);
      const pool2 = qRows.filter((r) => String(r.module_slug) === mod2.slug);

      if (
        pool0.length < mod0.examCount ||
        pool1.length < mod1.examCount ||
        pool2.length < mod2.examCount
      ) {
        const err = new Error(
          `Exam question bank is not ready (${mod0.label}: ${pool0.length}/${mod0.examCount}, ${mod1.label}: ${pool1.length}/${mod1.examCount}, ${mod2.label}: ${pool2.length}/${mod2.examCount}).`
        ) as Error & { statusCode?: number };
        err.statusCode = 500;
        throw err;
      }

      // Check for existing in_progress attempt (resuming if still valid, auto-finalizing if expired)
      const [openAttempts] = await conn.execute<RowDataPacket[]>(
        `SELECT * FROM webdev_exam_attempts
         WHERE user_id = ? AND course_id = ? AND status = 'in_progress'
         ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
        [userId, courseCfg.id]
      );

      let expiredFinalized: { result: ExamResultPayload; newlyIssued: boolean } | null = null;
      const now = new Date();

      if (openAttempts[0]) {
        const existing = openAttempts[0];
        const existingDeadline = parseDeadlineDate(existing, courseCfg.durationMinutes);
        if (now.getTime() <= existingDeadline.getTime()) {
          const orderedIds = parseJsonArray<string>(existing.question_order_json);
          const allowedSet = new Set(orderedIds);
          const optionMap = parseJsonObject<OptionMap>(existing.option_map_json);
          const savedAnswers = sanitizeAnswersMap(
            parseJsonObject<Record<string, unknown>>(existing.draft_answers_json),
            allowedSet
          );
          const markedForReview = sanitizeMarkedList(
            parseJsonArray<string>(existing.marked_review_json),
            allowedSet
          );

          if (orderedIds.length === courseCfg.totalQuestions) {
            const questions = buildPublicQuestions(qRows, orderedIds, optionMap);
            return {
              expiredFinalized: null,
              exam: {
                attemptId: String(existing.id),
                courseId: courseCfg.id,
                courseTitle: courseCfg.title,
                totalQuestions: questions.length,
                passingScore: Number(existing.passing_score ?? passingScore),
                durationMinutes: Number(existing.duration_minutes || durationMinutes),
                startedAt: toIsoString(existing.started_at),
                deadlineAt: existingDeadline.toISOString(),
                serverNow: now.toISOString(),
                remainingSeconds: remainingSecondsUntil(existingDeadline, now.getTime()),
                savedAnswers,
                markedForReview,
                resumed: true,
                questions,
              },
            };
          }
        } else {
          // Expired active attempt: finalize cleanly with its saved draft before issuing a fresh paper
          const draft = parseJsonObject<Record<string, number>>(existing.draft_answers_json);
          expiredFinalized = await this.finalizeAttemptLocked(conn, existing, draft, {
            autoSubmitted: true,
          });
        }
      }

      // STRICT PAYMENT GATE: Required for paid courses (e.g. Java ₹9). Free courses (examFeePaise <= 0) start directly.
      const isFreeExam = courseCfg.examFeePaise <= 0;
      let paymentRow: RowDataPacket | undefined;
      if (!isFreeExam && paymentOrderId && paymentOrderId.trim()) {
        const [specificPayRows] = await conn.execute<RowDataPacket[]>(
          `SELECT * FROM webdev_exam_payments
           WHERE razorpay_order_id = ?
           LIMIT 1 FOR UPDATE`,
          [paymentOrderId.trim()]
        );
        paymentRow = specificPayRows[0];
        if (!paymentRow) {
          const err = new Error(
            `Examination payment record not found. Please pay ₹${courseCfg.examFeeInr} to start the exam.`
          ) as Error & { statusCode?: number; code?: string };
          err.statusCode = 402;
          err.code = 'PAYMENT_REQUIRED';
          throw err;
        }
        if (String(paymentRow.user_id) !== userId || String(paymentRow.course_id) !== courseCfg.id) {
          const err = new Error('This payment does not belong to your account or selected course.') as Error & {
            statusCode?: number;
            code?: string;
          };
          err.statusCode = 403;
          err.code = 'PAYMENT_OWNERSHIP_MISMATCH';
          throw err;
        }
        if (paymentRow.exam_attempt_id || String(paymentRow.payment_status) === 'consumed') {
          const err = new Error(
            `This payment has already been used for an examination attempt. Please pay ₹${courseCfg.examFeeInr} for a new attempt.`
          ) as Error & { statusCode?: number; code?: string };
          err.statusCode = 402;
          err.code = 'PAYMENT_ALREADY_USED';
          throw err;
        }
        if (
          String(paymentRow.payment_status) !== 'verified' ||
          Number(paymentRow.amount_paise) !== courseCfg.examFeePaise ||
          String(paymentRow.currency).toUpperCase() !== courseCfg.currency
        ) {
          const err = new Error(
            `Payment is not verified for ₹${courseCfg.examFeeInr} ${courseCfg.currency}. Please complete payment verification before starting.`
          ) as Error & { statusCode?: number; code?: string };
          err.statusCode = 402;
          err.code = 'PAYMENT_NOT_VERIFIED';
          throw err;
        }
      } else if (!isFreeExam) {
        const [availablePayRows] = await conn.execute<RowDataPacket[]>(
          `SELECT * FROM webdev_exam_payments
           WHERE user_id = ?
             AND course_id = ?
             AND payment_status = 'verified'
             AND exam_attempt_id IS NULL
             AND amount_paise = ?
             AND currency = ?
           ORDER BY verified_at ASC, id ASC
           LIMIT 1 FOR UPDATE`,
          [userId, courseCfg.id, courseCfg.examFeePaise, courseCfg.currency]
        );
        paymentRow = availablePayRows[0];
        if (!paymentRow) {
          const err = new Error(
            `A verified ₹${courseCfg.examFeeInr} examination payment is required before starting a new final examination attempt.`
          ) as Error & { statusCode?: number; code?: string };
          err.statusCode = 402;
          err.code = 'PAYMENT_REQUIRED';
          throw err;
        }
      }

      // Generate brand-new randomized paper using course-specific module split
      const selected0 = shuffleArray(pool0).slice(0, mod0.examCount).map((r) => String(r.id));
      const selected1 = shuffleArray(pool1).slice(0, mod1.examCount).map((r) => String(r.id));
      const selected2 = shuffleArray(pool2).slice(0, mod2.examCount).map((r) => String(r.id));

      // Deduplicate safety guard + shuffle overall question order
      const uniqueSelected = Array.from(new Set([...selected0, ...selected1, ...selected2]));
      if (uniqueSelected.length !== courseCfg.totalQuestions) {
        const err = new Error(`Unable to assemble ${courseCfg.totalQuestions} unique exam questions.`) as Error & {
          statusCode?: number;
        };
        err.statusCode = 500;
        throw err;
      }

      const orderedIds = shuffleArray(uniqueSelected);
      const optionMap: OptionMap = {};
      for (const qId of orderedIds) {
        optionMap[qId] = shuffleArray([0, 1, 2, 3]) as [number, number, number, number];
      }

      const attemptId = `att_${crypto.randomBytes(12).toString('hex')}`;
      const startedAt = now;
      const deadlineAt = new Date(now.getTime() + durationMinutes * 60_000);

      await conn.execute(
        `INSERT INTO webdev_exam_attempts
           (id, course_id, user_id, enrollment_id, question_order_json, option_map_json,
            marked_review_json, draft_answers_json, status, total_questions, duration_minutes,
            answered_count, html_total, css_total, js_total, passing_score, started_at, deadline_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'in_progress', ?, ?, 0, ?, ?, ?, ?, ?, ?)`,
        [
          attemptId,
          courseCfg.id,
          userId,
          Number(enrollment.id),
          JSON.stringify(orderedIds),
          JSON.stringify(optionMap),
          JSON.stringify([]),
          JSON.stringify({}),
          courseCfg.totalQuestions,
          durationMinutes,
          mod0.examCount,
          mod1.examCount,
          mod2.examCount,
          passingScore,
          startedAt,
          deadlineAt,
        ]
      );

      // Atomically bind verified payment to the newly created exam attempt for paid courses (one payment = one attempt!)
      if (!isFreeExam && paymentRow) {
        const [bindRes] = await conn.execute<ResultSetHeader>(
          `UPDATE webdev_exam_payments
           SET exam_attempt_id = ?,
               payment_status = 'consumed',
               consumed_at = CURRENT_TIMESTAMP,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = ?
             AND payment_status = 'verified'
             AND exam_attempt_id IS NULL`,
          [attemptId, paymentRow.id]
        );
        if (bindRes.affectedRows !== 1) {
          const err = new Error('This payment was already consumed by another examination attempt.') as Error & {
            statusCode?: number;
            code?: string;
          };
          err.statusCode = 409;
          err.code = 'PAYMENT_ALREADY_USED';
          throw err;
        }
      }

      const questions = buildPublicQuestions(qRows, orderedIds, optionMap);

      return {
        expiredFinalized,
        exam: {
          attemptId,
          courseId: courseCfg.id,
          courseTitle: courseCfg.title,
          totalQuestions: questions.length,
          passingScore,
          durationMinutes,
          startedAt: startedAt.toISOString(),
          deadlineAt: deadlineAt.toISOString(),
          serverNow: now.toISOString(),
          remainingSeconds: remainingSecondsUntil(deadlineAt, now.getTime()),
          savedAnswers: {} as Record<string, number>,
          markedForReview: [] as string[],
          resumed: false,
          questions,
        },
      };
    });

    if (txResult.expiredFinalized) {
      await this.persistPdfOutsideTx(
        txResult.expiredFinalized.result.certificate,
        txResult.expiredFinalized.newlyIssued
      );
    }

    return txResult.exam;
  }

  async submitExam(
    userId: string,
    attemptId: string,
    answersInput: Record<string, number>,
    options: { autoSubmitted?: boolean } = {}
  ): Promise<ExamResultPayload> {
    assertMysqlAvailable();

    const txResult = await withMysqlTransaction(async (conn) => {
      // Lock the attempt row to prevent concurrent duplicate submissions
      const [attemptRows] = await conn.execute<RowDataPacket[]>(
        'SELECT * FROM webdev_exam_attempts WHERE id = ? FOR UPDATE',
        [attemptId]
      );
      const attempt = attemptRows[0];
      if (!attempt) {
        const err = new Error('Exam attempt not found.') as Error & { statusCode?: number };
        err.statusCode = 404;
        throw err;
      }
      if (String(attempt.user_id) !== userId) {
        const err = new Error('You do not have permission to submit this exam attempt.') as Error & {
          statusCode?: number;
        };
        err.statusCode = 403;
        throw err;
      }
      if (String(attempt.status) !== 'in_progress') {
        const err = new Error('This exam attempt has already been submitted.') as Error & {
          statusCode?: number;
        };
        err.statusCode = 409;
        throw err;
      }

      const orderedIds = parseJsonArray<string>(attempt.question_order_json);
      const allowedSet = new Set(orderedIds);
      const deadline = parseDeadlineDate(attempt);
      const expiredByDeadline = Date.now() > deadline.getTime();
      const autoSubmitted = Boolean(options.autoSubmitted || expiredByDeadline);

      const cleanIncoming = sanitizeAnswersMap(answersInput, allowedSet);
      const answersToGrade = autoSubmitted
        ? {
            ...sanitizeAnswersMap(
              parseJsonObject<Record<string, unknown>>(attempt.draft_answers_json),
              allowedSet
            ),
            ...cleanIncoming,
          }
        : cleanIncoming;

      return this.finalizeAttemptLocked(conn, attempt, answersToGrade, { autoSubmitted });
    });

    await this.persistPdfOutsideTx(txResult.result.certificate, txResult.newlyIssued);
    return txResult.result;
  }

  async getAttemptResult(userId: string, attemptId: string): Promise<ExamResultPayload> {
    assertMysqlAvailable();
    const rows = await executeQuery<RowDataPacket[]>(
      'SELECT * FROM webdev_exam_attempts WHERE id = ? LIMIT 1',
      [attemptId]
    );
    const attempt = rows[0];
    if (!attempt) {
      const err = new Error('Exam result not found.') as Error & { statusCode?: number };
      err.statusCode = 404;
      throw err;
    }
    if (String(attempt.user_id) !== userId) {
      const err = new Error('You do not have permission to view this result.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 403;
      throw err;
    }
    const status = String(attempt.status);
    if (status !== 'submitted' && status !== 'expired') {
      const err = new Error('This exam attempt has not been submitted yet.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 400;
      throw err;
    }

    const courseCfg = getCourseConfigByIdOrDefault(String(attempt.course_id || WEBDEV_COURSE_ID));
    const totalQuestions = Number(attempt.total_questions || courseCfg.totalQuestions);
    const correctCount = Number(attempt.correct_count || 0);
    const answeredCount = Number(attempt.answered_count || 0);
    const incorrectCount =
      attempt.incorrect_count !== undefined && attempt.incorrect_count !== null
        ? Number(attempt.incorrect_count)
        : Math.max(0, answeredCount - correctCount);
    const unansweredCount =
      attempt.unanswered_count !== undefined && attempt.unanswered_count !== null
        ? Number(attempt.unanswered_count)
        : Math.max(0, totalQuestions - answeredCount);

    const certificate =
      Number(attempt.passed) === 1 ? await this.getCertificate(userId, courseCfg.id) : null;
    const s0c = Number(attempt.html_correct);
    const s0t = Number(attempt.html_total);
    const s1c = Number(attempt.css_correct);
    const s1t = Number(attempt.css_total);
    const s2c = Number(attempt.js_correct);
    const s2t = Number(attempt.js_total);
    return {
      attemptId: String(attempt.id),
      courseId: courseCfg.id,
      courseTitle: courseCfg.title,
      totalQuestions,
      correctCount,
      incorrectCount,
      unansweredCount,
      scorePercent: Number(attempt.score_percent),
      passingScore: Number(attempt.passing_score),
      passed: Number(attempt.passed) === 1,
      autoSubmitted: Number(attempt.auto_submitted || 0) === 1,
      status: status === 'expired' ? 'expired' : 'submitted',
      startedAt: toIsoString(attempt.started_at),
      submittedAt: toIsoString(attempt.submitted_at),
      sectionScores: {
        html: { correct: s0c, total: s0t },
        css: { correct: s1c, total: s1t },
        javascript: { correct: s2c, total: s2t },
      },
      moduleScores: buildModuleScoresFromAttempt(courseCfg, {
        s0c,
        s0t,
        s1c,
        s1t,
        s2c,
        s2t,
      }),
      certificate,
    };
  }

  async getCertificate(userId: string, courseIdInput?: string): Promise<CertificateRecord | null> {
    assertMysqlAvailable();
    const courseCfg = resolveCourseConfig(courseIdInput);
    const rows = await executeQuery<RowDataPacket[]>(
      'SELECT * FROM webdev_certificates WHERE user_id = ? AND course_id = ? LIMIT 1',
      [userId, courseCfg.id]
    );
    return rows[0] ? mapCertificateRow(rows[0]) : null;
  }

  async getCertificatePdfBuffer(userId: string, courseIdInput?: string): Promise<{ filename: string; buffer: Buffer }> {
    const courseCfg = resolveCourseConfig(courseIdInput);
    const cert = await this.getCertificate(userId, courseCfg.id);
    if (!cert) {
      const err = new Error('Certificate is not yet available. Pass the final exam to unlock it.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 404;
      throw err;
    }
    if (cert.status === 'revoked') {
      const err = new Error('This certificate has been revoked and cannot be downloaded.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 403;
      throw err;
    }

    const canonicalUrl = buildVerificationUrl(cert.certificateId);
    const buffer = await loadOrRegenerateCertificatePdf({
      certificateId: cert.certificateId,
      studentName: cert.studentName,
      completionDate: cert.completionDate,
      verificationUrl: canonicalUrl,
      courseTitle: courseCfg.title,
      durationLabel: courseCfg.durationLabel,
    });
    return {
      filename: `Codevaible-${courseCfg.shortFileLabel}-Certificate-${cert.certificateId}.pdf`,
      buffer,
    };
  }

  async verifyCertificatePublic(certificateIdRaw: string): Promise<PublicVerificationResult> {
    assertMysqlAvailable();
    const certificateId = certificateIdRaw.trim().toUpperCase();
    if (!certificateId || !/^CV-(?:WD|JD)-[A-Z0-9]{4,24}$/.test(certificateId)) {
      return { valid: false, status: 'not_found', certificateId: certificateIdRaw.trim() };
    }

    // Select ONLY strictly non-PII fields!
    const rows = await executeQuery<RowDataPacket[]>(
      `SELECT certificate_id, course_id, student_name, course_title, completion_date,
              issued_at, verification_url, status, revoked_at
       FROM webdev_certificates
       WHERE certificate_id = ?
       LIMIT 1`,
      [certificateId]
    );
    if (!rows[0]) {
      return { valid: false, status: 'not_found', certificateId };
    }
    const r = rows[0];
    const isRevoked = r.status === 'revoked';
    const certId = String(r.certificate_id);
    const courseTitle = String(r.course_title);
    const courseCfg = getCourseConfigByIdOrDefault(r.course_id ? String(r.course_id) : WEBDEV_COURSE_ID);
    return {
      valid: !isRevoked,
      status: isRevoked ? 'revoked' : 'valid',
      certificateId: certId,
      studentName: String(r.student_name),
      courseTitle,
      completionDate: formatCompletionDate(toIsoDate(r.completion_date)),
      issuedAt: formatCompletionDate(toIsoString(r.issued_at)),
      verificationUrl: normalizeVerificationUrl(r.verification_url ? String(r.verification_url) : '', certId),
      revokedAt: r.revoked_at ? formatCompletionDate(toIsoString(r.revoked_at)) : null,
      authenticityNote: isRevoked
        ? 'This certificate record has been revoked by Codevaible and is no longer valid.'
        : `This certificate was officially issued by Codevaible upon passing the ${courseCfg.totalQuestions}-question ${courseTitle} final examination.`,
    };
  }

  // ---------- Simple Admin Visibility & Revocation ----------
  async getAdminOverview() {
    assertMysqlAvailable();
    const [enrollAgg] = await executeQuery<RowDataPacket[]>(
      `SELECT
         COUNT(*) AS total_enrollments,
         SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS total_completions
       FROM webdev_enrollments WHERE course_id = ?`,
      [WEBDEV_COURSE_ID]
    );
    const [attemptAgg] = await executeQuery<RowDataPacket[]>(
      `SELECT
         COUNT(*) AS total_attempts,
         SUM(CASE WHEN passed = 1 THEN 1 ELSE 0 END) AS passed_attempts
       FROM webdev_exam_attempts WHERE course_id = ? AND status IN ('submitted', 'expired')`,
      [WEBDEV_COURSE_ID]
    );
    const [certAgg] = await executeQuery<RowDataPacket[]>(
      `SELECT
         COUNT(*) AS total_certificates,
         SUM(CASE WHEN status = 'valid' THEN 1 ELSE 0 END) AS valid_certificates,
         SUM(CASE WHEN status = 'revoked' THEN 1 ELSE 0 END) AS revoked_certificates
       FROM webdev_certificates WHERE course_id = ?`,
      [WEBDEV_COURSE_ID]
    );

    const recentEnrollments = await executeQuery<RowDataPacket[]>(
      `SELECT id, full_name, status, enrolled_at, completed_at
       FROM webdev_enrollments
       WHERE course_id = ?
       ORDER BY enrolled_at DESC LIMIT 8`,
      [WEBDEV_COURSE_ID]
    );
    const recentAttempts = await executeQuery<RowDataPacket[]>(
      `SELECT a.id, e.full_name, a.score_percent, a.passed, a.auto_submitted, a.submitted_at
       FROM webdev_exam_attempts a
       LEFT JOIN webdev_enrollments e ON e.id = a.enrollment_id
       WHERE a.course_id = ? AND a.status IN ('submitted', 'expired')
       ORDER BY a.submitted_at DESC LIMIT 8`,
      [WEBDEV_COURSE_ID]
    );

    return {
      metrics: {
        totalEnrollments: Number(enrollAgg?.total_enrollments || 0),
        totalAttempts: Number(attemptAgg?.total_attempts || 0),
        passedAttempts: Number(attemptAgg?.passed_attempts || 0),
        totalCompletions: Number(enrollAgg?.total_completions || 0),
        totalCertificates: Number(certAgg?.total_certificates || 0),
        validCertificates: Number(certAgg?.valid_certificates || 0),
        revokedCertificates: Number(certAgg?.revoked_certificates || 0),
      },
      recentEnrollments: recentEnrollments.map((r) => ({
        id: Number(r.id),
        studentName: String(r.full_name),
        status: String(r.status),
        enrolledAt: toIsoString(r.enrolled_at),
        completedAt: r.completed_at ? toIsoString(r.completed_at) : null,
      })),
      recentAttempts: recentAttempts.map((r) => ({
        attemptId: String(r.id),
        studentName: String(r.full_name || 'Student'),
        scorePercent: Number(r.score_percent),
        passed: Number(r.passed) === 1,
        autoSubmitted: Number(r.auto_submitted || 0) === 1,
        submittedAt: toIsoString(r.submitted_at),
      })),
    };
  }

  async listAdminCertificates(search?: string) {
    assertMysqlAvailable();
    const q = (search || '').trim();
    const params: unknown[] = [WEBDEV_COURSE_ID];
    let sql = `
      SELECT certificate_id, student_name, course_title, score_percent,
             completion_date, issued_at, verification_url, status, revoked_at, revoked_reason
      FROM webdev_certificates
      WHERE course_id = ?`;
    if (q) {
      sql += ' AND (certificate_id LIKE ? OR student_name LIKE ?)';
      params.push(`%${q}%`, `%${q}%`);
    }
    sql += ' ORDER BY issued_at DESC LIMIT 100';

    const rows = await executeQuery<RowDataPacket[]>(sql, params);
    return rows.map((r) => {
      const certId = String(r.certificate_id);
      return {
        certificateId: certId,
        studentName: String(r.student_name),
        courseTitle: String(r.course_title),
        scorePercent: Number(r.score_percent),
        completionDate: toIsoDate(r.completion_date),
        issuedAt: toIsoString(r.issued_at),
        verificationUrl: normalizeVerificationUrl(r.verification_url ? String(r.verification_url) : '', certId),
        status: r.status === 'revoked' ? 'revoked' : 'valid',
        revokedAt: r.revoked_at ? toIsoString(r.revoked_at) : null,
        revokedReason: r.revoked_reason ? String(r.revoked_reason) : null,
      };
    });
  }

  async setCertificateStatus(
    certificateIdRaw: string,
    status: 'valid' | 'revoked',
    reason?: string
  ) {
    assertMysqlAvailable();
    const certificateId = certificateIdRaw.trim().toUpperCase();
    const existing = await executeQuery<RowDataPacket[]>(
      'SELECT id, status FROM webdev_certificates WHERE certificate_id = ? LIMIT 1',
      [certificateId]
    );
    if (!existing[0]) {
      const err = new Error('Certificate not found.') as Error & { statusCode?: number };
      err.statusCode = 404;
      throw err;
    }

    if (status === 'revoked') {
      await executeMutation(
        `UPDATE webdev_certificates
         SET status = 'revoked',
             revoked_at = CURRENT_TIMESTAMP,
             revoked_reason = ?
         WHERE certificate_id = ?`,
        [(reason || 'Revoked by administrator').slice(0, 255), certificateId]
      );
    } else {
      await executeMutation(
        `UPDATE webdev_certificates
         SET status = 'valid',
             revoked_at = NULL,
             revoked_reason = NULL
         WHERE certificate_id = ?`,
        [certificateId]
      );
    }

    const updated = await executeQuery<RowDataPacket[]>(
      `SELECT certificate_id, student_name, course_title, score_percent,
              completion_date, issued_at, verification_url, status, revoked_at, revoked_reason
       FROM webdev_certificates WHERE certificate_id = ? LIMIT 1`,
      [certificateId]
    );
    const r = updated[0];
    const certId = String(r.certificate_id);
    return {
      certificateId: certId,
      studentName: String(r.student_name),
      courseTitle: String(r.course_title),
      scorePercent: Number(r.score_percent),
      completionDate: toIsoDate(r.completion_date),
      issuedAt: toIsoString(r.issued_at),
      verificationUrl: normalizeVerificationUrl(r.verification_url ? String(r.verification_url) : '', certId),
      status: r.status === 'revoked' ? 'revoked' : 'valid',
      revokedAt: r.revoked_at ? toIsoString(r.revoked_at) : null,
      revokedReason: r.revoked_reason ? String(r.revoked_reason) : null,
    };
  }

  async listAdminEnrollments(search?: string) {
    assertMysqlAvailable();
    const q = (search || '').trim();
    const params: unknown[] = [WEBDEV_COURSE_ID];
    let sql = `
      SELECT
        e.id,
        e.user_id,
        e.full_name,
        e.email,
        e.phone,
        e.country,
        e.state,
        e.city,
        e.college_name,
        e.completed_note_ids_json,
        e.status,
        e.enrolled_at,
        e.completed_at,
        (
          SELECT COUNT(*)
          FROM webdev_exam_attempts a
          WHERE a.enrollment_id = e.id OR (a.user_id = e.user_id AND a.course_id = e.course_id)
        ) AS attempts_count,
        c.certificate_id,
        c.status AS certificate_status,
        c.score_percent AS certificate_score
      FROM webdev_enrollments e
      LEFT JOIN webdev_certificates c
        ON c.user_id = e.user_id AND c.course_id = e.course_id
      WHERE e.course_id = ?`;
    if (q) {
      sql += ` AND (e.full_name LIKE ? OR e.email LIKE ? OR e.city LIKE ? OR COALESCE(e.college_name, '') LIKE ? OR COALESCE(c.certificate_id, '') LIKE ?)`;
      const like = `%${q}%`;
      params.push(like, like, like, like, like);
    }
    sql += ' ORDER BY e.enrolled_at DESC LIMIT 200';

    const rows = await executeQuery<RowDataPacket[]>(sql, params);
    return rows.map((r) => {
      const completedNotes = parseJsonArray<string>(r.completed_note_ids_json);
      return {
        id: Number(r.id),
        userId: String(r.user_id),
        fullName: String(r.full_name),
        email: String(r.email),
        phone: r.phone ? String(r.phone) : null,
        country: String(r.country || ''),
        state: String(r.state || ''),
        city: String(r.city || ''),
        collegeName: r.college_name ? String(r.college_name) : null,
        completedTopicsCount: completedNotes.length,
        attemptsCount: Number(r.attempts_count || 0),
        status: String(r.status) as 'enrolled' | 'in_progress' | 'completed',
        certificateId: r.certificate_id ? String(r.certificate_id) : null,
        certificateStatus: r.certificate_status ? (String(r.certificate_status) as 'valid' | 'revoked') : null,
        certificateScore: r.certificate_score !== null && r.certificate_score !== undefined ? Number(r.certificate_score) : null,
        enrolledAt: toIsoString(r.enrolled_at),
        completedAt: r.completed_at ? toIsoString(r.completed_at) : null,
      };
    });
  }

  async updateAdminEnrollment(
    enrollmentId: number,
    input: {
      fullName: string;
      email?: string;
      phone?: string;
      country?: string;
      state?: string;
      city?: string;
      collegeName?: string;
      syncCertificateName?: boolean;
    }
  ) {
    assertMysqlAvailable();
    const cleanName = input.fullName.trim();
    if (cleanName.length < 2) {
      const err = new Error('Student full name must be at least 2 characters.') as Error & { statusCode?: number };
      err.statusCode = 400;
      throw err;
    }

    const txResult = await withMysqlTransaction(async (conn) => {
      const [rows] = await conn.execute<RowDataPacket[]>(
        'SELECT * FROM webdev_enrollments WHERE id = ? AND course_id = ? LIMIT 1 FOR UPDATE',
        [enrollmentId, WEBDEV_COURSE_ID]
      );
      const current = rows[0];
      if (!current) {
        const err = new Error('Registered student enrollment not found.') as Error & { statusCode?: number };
        err.statusCode = 404;
        throw err;
      }

      const nextEmail = input.email !== undefined ? input.email.trim().toLowerCase() : String(current.email);
      const nextPhone = input.phone !== undefined ? (input.phone.trim() || null) : (current.phone ? String(current.phone) : null);
      const nextCountry = input.country !== undefined ? (input.country.trim() || String(current.country)) : String(current.country);
      const nextState = input.state !== undefined ? (input.state.trim() || String(current.state)) : String(current.state);
      const nextCity = input.city !== undefined ? (input.city.trim() || String(current.city)) : String(current.city);
      const nextCollege =
        input.collegeName !== undefined ? (input.collegeName.trim() || null) : (current.college_name ? String(current.college_name) : null);

      await conn.execute(
        `UPDATE webdev_enrollments
         SET full_name = ?,
             email = ?,
             phone = ?,
             country = ?,
             state = ?,
             city = ?,
             college_name = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [cleanName, nextEmail, nextPhone, nextCountry, nextState, nextCity, nextCollege, enrollmentId]
      );

      let updatedCert: RowDataPacket | null = null;
      if (input.syncCertificateName !== false) {
        const [certRows] = await conn.execute<RowDataPacket[]>(
          'SELECT certificate_id, completion_date FROM webdev_certificates WHERE user_id = ? AND course_id = ? LIMIT 1 FOR UPDATE',
          [current.user_id, WEBDEV_COURSE_ID]
        );
        if (certRows[0]) {
          await conn.execute(
            `UPDATE webdev_certificates
             SET student_name = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE certificate_id = ?`,
            [cleanName, certRows[0].certificate_id]
          );
          updatedCert = certRows[0];
        }
      }

      return {
        enrollmentId,
        userId: String(current.user_id),
        fullName: cleanName,
        email: nextEmail,
        phone: nextPhone,
        country: nextCountry,
        state: nextState,
        city: nextCity,
        collegeName: nextCollege,
        updatedCertificateId: updatedCert ? String(updatedCert.certificate_id) : null,
        completionDate: updatedCert ? toIsoDate(updatedCert.completion_date) : null,
      };
    });

    if (txResult.updatedCertificateId && txResult.completionDate) {
      try {
        await generateAndPersistCertificatePdf({
          certificateId: txResult.updatedCertificateId,
          studentName: txResult.fullName,
          completionDate: txResult.completionDate,
          verificationUrl: buildVerificationUrl(txResult.updatedCertificateId),
        });
      } catch {
        deleteCachedCertificatePdf(txResult.updatedCertificateId);
      }
    }

    return txResult;
  }

  async deleteAdminEnrollment(enrollmentId: number) {
    assertMysqlAvailable();
    const removed = await withMysqlTransaction(async (conn) => {
      const [rows] = await conn.execute<RowDataPacket[]>(
        'SELECT id, user_id, full_name, email FROM webdev_enrollments WHERE id = ? AND course_id = ? LIMIT 1 FOR UPDATE',
        [enrollmentId, WEBDEV_COURSE_ID]
      );
      const current = rows[0];
      if (!current) {
        const err = new Error('Registered student enrollment not found.') as Error & { statusCode?: number };
        err.statusCode = 404;
        throw err;
      }

      const [certs] = await conn.execute<RowDataPacket[]>(
        'SELECT certificate_id FROM webdev_certificates WHERE enrollment_id = ? OR (user_id = ? AND course_id = ?)',
        [enrollmentId, current.user_id, WEBDEV_COURSE_ID]
      );
      const certIds = certs.map((c) => String(c.certificate_id));

      // Remove certificates first
      if (certIds.length > 0) {
        await conn.execute(
          'DELETE FROM webdev_certificates WHERE enrollment_id = ? OR (user_id = ? AND course_id = ?)',
          [enrollmentId, current.user_id, WEBDEV_COURSE_ID]
        );
      }

      // Remove exam attempts (cascades exam answers; webdev_exam_payments.exam_attempt_id is ON DELETE SET NULL)
      await conn.execute(
        'DELETE FROM webdev_exam_attempts WHERE enrollment_id = ? OR (user_id = ? AND course_id = ?)',
        [enrollmentId, current.user_id, WEBDEV_COURSE_ID]
      );

      // Remove enrollment record
      await conn.execute(
        'DELETE FROM webdev_enrollments WHERE id = ? AND course_id = ?',
        [enrollmentId, WEBDEV_COURSE_ID]
      );

      return {
        id: Number(current.id),
        userId: String(current.user_id),
        fullName: String(current.full_name),
        email: String(current.email),
        deletedCertificates: certIds,
      };
    });

    for (const certId of removed.deletedCertificates) {
      deleteCachedCertificatePdf(certId);
    }

    return removed;
  }

  async updateCertificateStudentName(
    certificateIdRaw: string,
    studentNameRaw: string,
    syncEnrollmentName = true
  ) {
    assertMysqlAvailable();
    const certificateId = certificateIdRaw.trim().toUpperCase();
    const cleanName = studentNameRaw.trim();
    if (cleanName.length < 2) {
      const err = new Error('Student name must be at least 2 characters.') as Error & { statusCode?: number };
      err.statusCode = 400;
      throw err;
    }

    const updated = await withMysqlTransaction(async (conn) => {
      const [rows] = await conn.execute<RowDataPacket[]>(
        'SELECT * FROM webdev_certificates WHERE certificate_id = ? LIMIT 1 FOR UPDATE',
        [certificateId]
      );
      const cert = rows[0];
      if (!cert) {
        const err = new Error('Certificate not found.') as Error & { statusCode?: number };
        err.statusCode = 404;
        throw err;
      }

      await conn.execute(
        `UPDATE webdev_certificates
         SET student_name = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE certificate_id = ?`,
        [cleanName, certificateId]
      );

      if (syncEnrollmentName) {
        await conn.execute(
          `UPDATE webdev_enrollments
           SET full_name = ?,
               updated_at = CURRENT_TIMESTAMP
           WHERE (id = ? OR (user_id = ? AND course_id = ?))`,
          [cleanName, cert.enrollment_id || 0, cert.user_id, WEBDEV_COURSE_ID]
        );
      }

      return {
        certificateId,
        courseId: String(cert.course_id || WEBDEV_COURSE_ID),
        studentName: cleanName,
        courseTitle: String(cert.course_title),
        scorePercent: Number(cert.score_percent),
        completionDate: toIsoDate(cert.completion_date),
        issuedAt: toIsoString(cert.issued_at),
        verificationUrl: normalizeVerificationUrl(
          cert.verification_url ? String(cert.verification_url) : '',
          certificateId
        ),
        status: cert.status === 'revoked' ? ('revoked' as const) : ('valid' as const),
        revokedAt: cert.revoked_at ? toIsoString(cert.revoked_at) : null,
        revokedReason: cert.revoked_reason ? String(cert.revoked_reason) : null,
      };
    });

    const certCourseCfg = getCourseConfigByIdOrDefault(updated.courseId);
    try {
      await generateAndPersistCertificatePdf({
        certificateId: updated.certificateId,
        studentName: updated.studentName,
        completionDate: updated.completionDate,
        verificationUrl: buildVerificationUrl(updated.certificateId),
        courseTitle: certCourseCfg.title,
        durationLabel: certCourseCfg.durationLabel,
      });
    } catch {
      deleteCachedCertificatePdf(updated.certificateId);
    }

    return updated;
  }
}

export const webdevRepository = new WebDevRepository();
