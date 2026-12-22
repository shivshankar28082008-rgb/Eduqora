import crypto from 'crypto';
import type { PoolConnection, RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import {
  executeMutation,
  executeQuery,
  getDatabaseStatus,
  withMysqlTransaction,
} from '../config/database';
import {
  WEBDEV_COURSE,
  WEBDEV_COURSE_ID,
  WEBDEV_EXAM_CONFIG,
  WEBDEV_MODULES,
  WEBDEV_NOTES,
  WEBDEV_QUESTIONS,
} from '../data/webdevCourseData';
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
  moduleSlug: 'html' | 'css' | 'javascript';
  moduleTitle: string;
  questionNumber: number;
  questionText: string;
  options: [string, string, string, string];
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface ExamResultPayload {
  attemptId: string;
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

function parseDeadlineDate(attempt: RowDataPacket): Date {
  const durationMinutes = Number(attempt.duration_minutes || WEBDEV_EXAM_CONFIG.durationMinutes);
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
      moduleSlug: String(r.module_slug) as 'html' | 'css' | 'javascript',
      moduleTitle: String(r.module_title),
      questionNumber: idx + 1,
      questionText: String(r.question_text),
      options: displayOpts,
      difficulty: (r.difficulty as ExamQuestionPublic['difficulty']) || 'medium',
    });
  }
  return questions;
}

function mapAttemptHistoryItem(row: RowDataPacket, attemptNumber: number) {
  const totalQ = Number(row.total_questions || WEBDEV_EXAM_CONFIG.totalQuestions);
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
      [WEBDEV_COURSE_ID]
    );
    const keyMap = new Map<string, { correctIndex: number; moduleSlug: string }>();
    for (const r of keyRows) {
      keyMap.set(String(r.id), {
        correctIndex: Number(r.correct_index),
        moduleSlug: String(r.module_slug),
      });
    }

    let correctCount = 0;
    let incorrectCount = 0;
    let unansweredCount = 0;
    let answeredCount = 0;
    let htmlCorrect = 0;
    let htmlTotal = 0;
    let cssCorrect = 0;
    let cssTotal = 0;
    let jsCorrect = 0;
    let jsTotal = 0;

    for (const qId of expectedIds) {
      const key = keyMap.get(qId);
      if (!key) continue;

      if (key.moduleSlug === 'html') htmlTotal++;
      else if (key.moduleSlug === 'css') cssTotal++;
      else jsTotal++;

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
        if (key.moduleSlug === 'html') htmlCorrect++;
        else if (key.moduleSlug === 'css') cssCorrect++;
        else jsCorrect++;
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
    const passingScore = Number(attempt.passing_score ?? WEBDEV_EXAM_CONFIG.passingScore);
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
        htmlCorrect,
        htmlTotal,
        cssCorrect,
        cssTotal,
        jsCorrect,
        jsTotal,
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
        [userId, WEBDEV_COURSE_ID]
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
        [userId, WEBDEV_COURSE_ID]
      );

      if (existingCerts[0]) {
        issuedCert = mapCertificateRow(existingCerts[0]);
      } else {
        let certId = generateUniqueCertificateId();
        for (let tries = 0; tries < 5; tries++) {
          const [dup] = await conn.execute<RowDataPacket[]>(
            'SELECT id FROM webdev_certificates WHERE certificate_id = ? LIMIT 1',
            [certId]
          );
          if (!dup[0]) break;
          certId = generateUniqueCertificateId();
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
            WEBDEV_COURSE_ID,
            userId,
            enrollmentRow ? Number(enrollmentRow.id) : null,
            attemptId,
            studentName,
            WEBDEV_COURSE.title,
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
          html: { correct: htmlCorrect, total: htmlTotal },
          css: { correct: cssCorrect, total: cssTotal },
          javascript: { correct: jsCorrect, total: jsTotal },
        },
        certificate: issuedCert,
      },
    };
  }

  private async persistPdfOutsideTx(certificate: CertificateRecord | null, newlyIssued: boolean): Promise<void> {
    if (!certificate || !newlyIssued) return;
    try {
      const { filePath } = await generateAndPersistCertificatePdf({
        certificateId: certificate.certificateId,
        studentName: certificate.studentName,
        completionDate: certificate.completionDate,
        verificationUrl: certificate.verificationUrl,
      });
      await executeMutation(
        'UPDATE webdev_certificates SET pdf_file_path = ? WHERE certificate_id = ?',
        [filePath, certificate.certificateId]
      );
    } catch (pdfErr) {
      console.error('[WebDev Certificate PDF] Generation deferred until download:', pdfErr);
    }
  }

  async getCourseInfo(userId?: string) {
    const dbReady = getDatabaseStatus().connected;
    let course = {
      id: WEBDEV_COURSE.id,
      slug: WEBDEV_COURSE.slug,
      title: WEBDEV_COURSE.title,
      description: WEBDEV_COURSE.description,
      objectives: WEBDEV_COURSE.objectives,
      requirements: WEBDEV_COURSE.requirements,
      passingScore: WEBDEV_COURSE.passingScore,
      totalQuestions: WEBDEV_COURSE.totalQuestions,
      durationMinutes: WEBDEV_COURSE.durationMinutes,
      examFeeInr: WEBDEV_EXAM_CONFIG.examFeeInr,
      examFeePaise: WEBDEV_EXAM_CONFIG.examFeePaise,
      currency: WEBDEV_EXAM_CONFIG.currency,
    };

    let modules = WEBDEV_MODULES.map((m) => {
      const topicRows = WEBDEV_NOTES.filter((n) => n.moduleId === m.id).sort((a, b) => a.sortOrder - b.sortOrder);
      const qCount = WEBDEV_QUESTIONS.filter((q) => q.moduleId === m.id).length;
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

    let questionBankCount = WEBDEV_QUESTIONS.length;

    if (dbReady) {
      const courseRows = await executeQuery<RowDataPacket[]>(
        'SELECT * FROM webdev_courses WHERE id = ? LIMIT 1',
        [WEBDEV_COURSE_ID]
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
          durationMinutes: Number(row.duration_minutes || WEBDEV_EXAM_CONFIG.durationMinutes),
          examFeeInr: WEBDEV_EXAM_CONFIG.examFeeInr,
          examFeePaise: WEBDEV_EXAM_CONFIG.examFeePaise,
          currency: WEBDEV_EXAM_CONFIG.currency,
        };
      }

      const modRows = await executeQuery<RowDataPacket[]>(
        'SELECT * FROM webdev_modules WHERE course_id = ? ORDER BY sort_order ASC',
        [WEBDEV_COURSE_ID]
      );
      const noteRows = await executeQuery<RowDataPacket[]>(
        'SELECT id, module_id, slug, title, sort_order FROM webdev_notes WHERE course_id = ? ORDER BY sort_order ASC',
        [WEBDEV_COURSE_ID]
      );
      const qCntRows = await executeQuery<RowDataPacket[]>(
        'SELECT module_id, COUNT(*) AS cnt FROM webdev_questions WHERE course_id = ? AND is_active = 1 GROUP BY module_id',
        [WEBDEV_COURSE_ID]
      );
      const qCntMap = new Map(qCntRows.map((r) => [String(r.module_id), Number(r.cnt)]));
      questionBankCount = qCntRows.reduce((acc, r) => acc + Number(r.cnt || 0), 0);

      if (modRows.length > 0) {
        modules = modRows.map((m) => {
          const mId = String(m.id);
          const mTopics = noteRows
            .filter((n) => String(n.module_id) === mId)
            .map((n) => ({ id: String(n.id), slug: String(n.slug), title: String(n.title) }));
          return {
            id: mId,
            slug: String(m.slug) as 'html' | 'css' | 'javascript',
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

    const progress = userId && dbReady ? await this.getStudentProgress(userId) : null;
    return {
      course,
      modules,
      totalTopics: modules.reduce((acc, m) => acc + m.topicCount, 0),
      questionBankCount,
      studentProgress: progress,
    };
  }

  async getEnrollment(userId: string): Promise<EnrollmentRecord | null> {
    assertMysqlAvailable();
    const rows = await executeQuery<RowDataPacket[]>(
      'SELECT * FROM webdev_enrollments WHERE user_id = ? AND course_id = ? LIMIT 1',
      [userId, WEBDEV_COURSE_ID]
    );
    return rows[0] ? mapEnrollmentRow(rows[0]) : null;
  }

  async enrollStudent(userId: string, input: EnrollmentInput): Promise<EnrollmentRecord> {
    assertMysqlAvailable();
    const existing = await this.getEnrollment(userId);
    if (existing) {
      const err = new Error('You are already enrolled in the Web Development Course.') as Error & {
        statusCode?: number;
        existing?: EnrollmentRecord;
      };
      err.statusCode = 409;
      err.existing = existing;
      throw err;
    }

    const result = await executeMutation(
      `INSERT INTO webdev_enrollments
         (course_id, user_id, full_name, email, phone, country, state, city, college_name, completed_note_ids_json, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'enrolled')`,
      [
        WEBDEV_COURSE_ID,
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
  }

  async updateEnrollment(userId: string, input: EnrollmentInput): Promise<EnrollmentRecord> {
    assertMysqlAvailable();
    const existing = await this.getEnrollment(userId);
    if (!existing) {
      const err = new Error('Enrollment record not found. Please enroll first.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 404;
      throw err;
    }

    const cert = await this.getCertificate(userId);
    if (cert) {
      const err = new Error(
        'Enrollment details cannot be changed after your certificate has been issued.'
      ) as Error & { statusCode?: number };
      err.statusCode = 403;
      throw err;
    }

    await executeMutation(
      `UPDATE webdev_enrollments
       SET full_name = ?,
           email = ?,
           phone = ?,
           country = ?,
           state = ?,
           city = ?,
           college_name = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE user_id = ? AND course_id = ?`,
      [
        input.fullName.trim(),
        input.email.trim().toLowerCase(),
        input.phone?.trim() || null,
        input.country.trim(),
        input.state.trim(),
        input.city.trim(),
        input.collegeName?.trim() || null,
        userId,
        WEBDEV_COURSE_ID,
      ]
    );

    return (await this.getEnrollment(userId))!;
  }

  async getCourseNotes(userId: string) {
    assertMysqlAvailable();
    const enrollment = await this.getEnrollment(userId);
    if (!enrollment) {
      const err = new Error('Please enroll in the Web Development Course to access study notes.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 403;
      throw err;
    }

    const modRows = await executeQuery<RowDataPacket[]>(
      'SELECT * FROM webdev_modules WHERE course_id = ? ORDER BY sort_order ASC',
      [WEBDEV_COURSE_ID]
    );
    const noteRows = await executeQuery<RowDataPacket[]>(
      'SELECT * FROM webdev_notes WHERE course_id = ? ORDER BY sort_order ASC',
      [WEBDEV_COURSE_ID]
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
        slug: String(m.slug) as 'html' | 'css' | 'javascript',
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

  async setNoteCompletion(userId: string, noteId: string, completed: boolean) {
    assertMysqlAvailable();
    const enrollment = await this.getEnrollment(userId);
    if (!enrollment) {
      const err = new Error('Please enroll first.') as Error & { statusCode?: number };
      err.statusCode = 403;
      throw err;
    }

    const noteRows = await executeQuery<RowDataPacket[]>(
      'SELECT id FROM webdev_notes WHERE id = ? AND course_id = ? LIMIT 1',
      [noteId, WEBDEV_COURSE_ID]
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
      [JSON.stringify(updatedIds), nextStatus, userId, WEBDEV_COURSE_ID]
    );

    return this.getStudentProgress(userId);
  }

  private async autoFinalizeExpiredForUser(userId: string): Promise<void> {
    const expiredCheck = await executeQuery<RowDataPacket[]>(
      `SELECT id, started_at, deadline_at, duration_minutes
       FROM webdev_exam_attempts
       WHERE user_id = ? AND course_id = ? AND status = 'in_progress'
       ORDER BY created_at DESC LIMIT 1`,
      [userId, WEBDEV_COURSE_ID]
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

  async getStudentProgress(userId: string) {
    if (!getDatabaseStatus().connected) {
      return {
        enrolled: false,
        enrollment: null,
        overallProgressPercent: 0,
        totalTopics: WEBDEV_NOTES.length,
        completedTopics: 0,
        moduleProgress: WEBDEV_MODULES.map((m) => ({
          id: m.id,
          slug: m.slug,
          title: m.title,
          totalTopics: WEBDEV_NOTES.filter((n) => n.moduleId === m.id).length,
          completedTopics: 0,
          percent: 0,
        })),
        courseStatus: 'not_enrolled' as const,
        examStatus: 'not_started' as const,
        attemptsCount: 0,
        latestAttempt: null,
        attemptsHistory: [],
        activeAttempt: null,
        bestScorePercent: null,
        certificate: null,
        canEditEnrollment: false,
      };
    }

    // Automatically finalize any expired in-progress attempt so progress & history are always accurate
    await this.autoFinalizeExpiredForUser(userId);

    const enrollment = await this.getEnrollment(userId);
    const modRows = await executeQuery<RowDataPacket[]>(
      'SELECT id, slug, title, sort_order FROM webdev_modules WHERE course_id = ? ORDER BY sort_order ASC',
      [WEBDEV_COURSE_ID]
    );
    const noteRows = await executeQuery<RowDataPacket[]>(
      'SELECT id, module_id FROM webdev_notes WHERE course_id = ?',
      [WEBDEV_COURSE_ID]
    );
    const completedSet = new Set(enrollment?.completedNoteIds || []);

    const moduleProgress = modRows.map((m) => {
      const mId = String(m.id);
      const mNotes = noteRows.filter((n) => String(n.module_id) === mId);
      const done = mNotes.filter((n) => completedSet.has(String(n.id))).length;
      return {
        id: mId,
        slug: String(m.slug) as 'html' | 'css' | 'javascript',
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
      [userId, WEBDEV_COURSE_ID]
    );
    const finalizedAttempts = attemptRows.filter(
      (a) => a.status === 'submitted' || a.status === 'expired'
    );
    const openAttemptRow = attemptRows.find((a) => a.status === 'in_progress') || null;
    const now = new Date();

    const activeAttempt = openAttemptRow
      ? (() => {
          const deadline = parseDeadlineDate(openAttemptRow);
          return {
            attemptId: String(openAttemptRow.id),
            startedAt: toIsoString(openAttemptRow.started_at),
            deadlineAt: deadline.toISOString(),
            serverNow: now.toISOString(),
            remainingSeconds: remainingSecondsUntil(deadline, now.getTime()),
            answeredCount: Number(openAttemptRow.answered_count || 0),
            totalQuestions: Number(openAttemptRow.total_questions || WEBDEV_EXAM_CONFIG.totalQuestions),
            durationMinutes: Number(openAttemptRow.duration_minutes || WEBDEV_EXAM_CONFIG.durationMinutes),
          };
        })()
      : null;

    const attemptsHistory = finalizedAttempts.map((row, idx) =>
      mapAttemptHistoryItem(row, finalizedAttempts.length - idx)
    );
    const latestSubmitted = attemptsHistory[0] || null;
    const bestScorePercent =
      finalizedAttempts.length > 0
        ? Math.max(...finalizedAttempts.map((a) => Number(a.score_percent)))
        : null;
    const hasPassed = finalizedAttempts.some((a) => Number(a.passed) === 1);

    const cert = await this.getCertificate(userId);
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
      canEditEnrollment: Boolean(enrollment && !cert),
    };
  }

  async getActiveExam(userId: string) {
    assertMysqlAvailable();

    const txResult = await withMysqlTransaction(async (conn) => {
      const [openRows] = await conn.execute<RowDataPacket[]>(
        `SELECT * FROM webdev_exam_attempts
         WHERE user_id = ? AND course_id = ? AND status = 'in_progress'
         ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
        [userId, WEBDEV_COURSE_ID]
      );
      const attempt = openRows[0];
      if (!attempt) return { kind: 'none' as const };

      const now = new Date();
      const deadline = parseDeadlineDate(attempt);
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
        [WEBDEV_COURSE_ID]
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
          courseTitle: WEBDEV_COURSE.title,
          totalQuestions: questions.length,
          passingScore: Number(attempt.passing_score ?? WEBDEV_EXAM_CONFIG.passingScore),
          durationMinutes: Number(attempt.duration_minutes || WEBDEV_EXAM_CONFIG.durationMinutes),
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

  async startExam(userId: string, paymentOrderId?: string) {
    assertMysqlAvailable();

    const txResult = await withMysqlTransaction(async (conn) => {
      // Lock enrollment row to prevent concurrent duplicate active attempts
      const [enrollRows] = await conn.execute<RowDataPacket[]>(
        'SELECT * FROM webdev_enrollments WHERE user_id = ? AND course_id = ? FOR UPDATE',
        [userId, WEBDEV_COURSE_ID]
      );
      const enrollment = enrollRows[0];
      if (!enrollment) {
        const err = new Error('Please enroll in the Web Development Course before starting the exam.') as Error & {
          statusCode?: number;
        };
        err.statusCode = 403;
        throw err;
      }

      const [courseRows] = await conn.execute<RowDataPacket[]>(
        'SELECT passing_score, total_questions, duration_minutes FROM webdev_courses WHERE id = ? LIMIT 1',
        [WEBDEV_COURSE_ID]
      );
      const passingScore = Number(courseRows[0]?.passing_score ?? WEBDEV_EXAM_CONFIG.passingScore);
      const durationMinutes = Number(courseRows[0]?.duration_minutes ?? WEBDEV_EXAM_CONFIG.durationMinutes);

      // Fetch active questions WITHOUT correct_index or explanation!
      const [qRows] = await conn.execute<RowDataPacket[]>(
        `SELECT q.id, q.module_id, q.question_number, q.question_text, q.options_json, q.difficulty,
                m.slug AS module_slug, m.title AS module_title
         FROM webdev_questions q
         JOIN webdev_modules m ON m.id = q.module_id
         WHERE q.course_id = ? AND q.is_active = 1
         ORDER BY q.question_number ASC`,
        [WEBDEV_COURSE_ID]
      );

      const htmlPool = qRows.filter((r) => String(r.module_slug) === 'html');
      const cssPool = qRows.filter((r) => String(r.module_slug) === 'css');
      const jsPool = qRows.filter((r) => String(r.module_slug) === 'javascript');

      if (
        htmlPool.length < WEBDEV_EXAM_CONFIG.htmlCount ||
        cssPool.length < WEBDEV_EXAM_CONFIG.cssCount ||
        jsPool.length < WEBDEV_EXAM_CONFIG.jsCount
      ) {
        const err = new Error(
          `Exam question bank is not ready (HTML: ${htmlPool.length}/${WEBDEV_EXAM_CONFIG.htmlCount}, CSS: ${cssPool.length}/${WEBDEV_EXAM_CONFIG.cssCount}, JS: ${jsPool.length}/${WEBDEV_EXAM_CONFIG.jsCount}).`
        ) as Error & { statusCode?: number };
        err.statusCode = 500;
        throw err;
      }

      // Check for existing in_progress attempt (resuming if still valid, auto-finalizing if expired)
      const [openAttempts] = await conn.execute<RowDataPacket[]>(
        `SELECT * FROM webdev_exam_attempts
         WHERE user_id = ? AND course_id = ? AND status = 'in_progress'
         ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
        [userId, WEBDEV_COURSE_ID]
      );

      let expiredFinalized: { result: ExamResultPayload; newlyIssued: boolean } | null = null;
      const now = new Date();

      if (openAttempts[0]) {
        const existing = openAttempts[0];
        const existingDeadline = parseDeadlineDate(existing);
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

          if (orderedIds.length === WEBDEV_EXAM_CONFIG.totalQuestions) {
            const questions = buildPublicQuestions(qRows, orderedIds, optionMap);
            return {
              expiredFinalized: null,
              exam: {
                attemptId: String(existing.id),
                courseTitle: WEBDEV_COURSE.title,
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

      // STRICT PAYMENT GATE: A new examination attempt ALWAYS requires an unused verified ₹49 payment
      let paymentRow: RowDataPacket | undefined;
      if (paymentOrderId && paymentOrderId.trim()) {
        const [specificPayRows] = await conn.execute<RowDataPacket[]>(
          `SELECT * FROM webdev_exam_payments
           WHERE razorpay_order_id = ?
           LIMIT 1 FOR UPDATE`,
          [paymentOrderId.trim()]
        );
        paymentRow = specificPayRows[0];
        if (!paymentRow) {
          const err = new Error('Examination payment record not found. Please pay ₹49 to start the exam.') as Error & {
            statusCode?: number;
            code?: string;
          };
          err.statusCode = 402;
          err.code = 'PAYMENT_REQUIRED';
          throw err;
        }
        if (String(paymentRow.user_id) !== userId || String(paymentRow.course_id) !== WEBDEV_COURSE_ID) {
          const err = new Error('This payment does not belong to your account.') as Error & {
            statusCode?: number;
            code?: string;
          };
          err.statusCode = 403;
          err.code = 'PAYMENT_OWNERSHIP_MISMATCH';
          throw err;
        }
        if (paymentRow.exam_attempt_id || String(paymentRow.payment_status) === 'consumed') {
          const err = new Error('This payment has already been used for an examination attempt. Please pay ₹49 for a new attempt.') as Error & {
            statusCode?: number;
            code?: string;
          };
          err.statusCode = 402;
          err.code = 'PAYMENT_ALREADY_USED';
          throw err;
        }
        if (
          String(paymentRow.payment_status) !== 'verified' ||
          Number(paymentRow.amount_paise) !== WEBDEV_EXAM_CONFIG.examFeePaise ||
          String(paymentRow.currency).toUpperCase() !== WEBDEV_EXAM_CONFIG.currency
        ) {
          const err = new Error('Payment is not verified for ₹49 INR. Please complete payment verification before starting.') as Error & {
            statusCode?: number;
            code?: string;
          };
          err.statusCode = 402;
          err.code = 'PAYMENT_NOT_VERIFIED';
          throw err;
        }
      } else {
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
          [userId, WEBDEV_COURSE_ID, WEBDEV_EXAM_CONFIG.examFeePaise, WEBDEV_EXAM_CONFIG.currency]
        );
        paymentRow = availablePayRows[0];
        if (!paymentRow) {
          const err = new Error(
            'A verified ₹49 examination payment is required before starting a new final examination attempt.'
          ) as Error & { statusCode?: number; code?: string };
          err.statusCode = 402;
          err.code = 'PAYMENT_REQUIRED';
          throw err;
        }
      }

      // Generate brand-new randomized paper: 35 HTML + 35 CSS + 30 JS, shuffled order + shuffled options
      const selectedHtml = shuffleArray(htmlPool)
        .slice(0, WEBDEV_EXAM_CONFIG.htmlCount)
        .map((r) => String(r.id));
      const selectedCss = shuffleArray(cssPool)
        .slice(0, WEBDEV_EXAM_CONFIG.cssCount)
        .map((r) => String(r.id));
      const selectedJs = shuffleArray(jsPool)
        .slice(0, WEBDEV_EXAM_CONFIG.jsCount)
        .map((r) => String(r.id));

      // Deduplicate safety guard + shuffle overall question order
      const uniqueSelected = Array.from(new Set([...selectedHtml, ...selectedCss, ...selectedJs]));
      if (uniqueSelected.length !== WEBDEV_EXAM_CONFIG.totalQuestions) {
        const err = new Error('Unable to assemble 100 unique exam questions.') as Error & {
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
          WEBDEV_COURSE_ID,
          userId,
          Number(enrollment.id),
          JSON.stringify(orderedIds),
          JSON.stringify(optionMap),
          JSON.stringify([]),
          JSON.stringify({}),
          WEBDEV_EXAM_CONFIG.totalQuestions,
          durationMinutes,
          WEBDEV_EXAM_CONFIG.htmlCount,
          WEBDEV_EXAM_CONFIG.cssCount,
          WEBDEV_EXAM_CONFIG.jsCount,
          passingScore,
          startedAt,
          deadlineAt,
        ]
      );

      // Atomically bind this single verified payment to the newly created exam attempt (one payment = one attempt!)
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

      const questions = buildPublicQuestions(qRows, orderedIds, optionMap);

      return {
        expiredFinalized,
        exam: {
          attemptId,
          courseTitle: WEBDEV_COURSE.title,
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

    const totalQuestions = Number(attempt.total_questions || WEBDEV_EXAM_CONFIG.totalQuestions);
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

    const certificate = Number(attempt.passed) === 1 ? await this.getCertificate(userId) : null;
    return {
      attemptId: String(attempt.id),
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
        html: { correct: Number(attempt.html_correct), total: Number(attempt.html_total) },
        css: { correct: Number(attempt.css_correct), total: Number(attempt.css_total) },
        javascript: { correct: Number(attempt.js_correct), total: Number(attempt.js_total) },
      },
      certificate,
    };
  }

  async getCertificate(userId: string): Promise<CertificateRecord | null> {
    assertMysqlAvailable();
    const rows = await executeQuery<RowDataPacket[]>(
      'SELECT * FROM webdev_certificates WHERE user_id = ? AND course_id = ? LIMIT 1',
      [userId, WEBDEV_COURSE_ID]
    );
    return rows[0] ? mapCertificateRow(rows[0]) : null;
  }

  async getCertificatePdfBuffer(userId: string): Promise<{ filename: string; buffer: Buffer }> {
    const cert = await this.getCertificate(userId);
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
    });
    return {
      filename: `Codevaible-WebDev-Certificate-${cert.certificateId}.pdf`,
      buffer,
    };
  }

  async verifyCertificatePublic(certificateIdRaw: string): Promise<PublicVerificationResult> {
    assertMysqlAvailable();
    const certificateId = certificateIdRaw.trim().toUpperCase();
    if (!certificateId || !/^CV-WD-[A-Z0-9]{4,24}$/.test(certificateId)) {
      return { valid: false, status: 'not_found', certificateId: certificateIdRaw.trim() };
    }

    // Select ONLY strictly non-PII fields!
    const rows = await executeQuery<RowDataPacket[]>(
      `SELECT certificate_id, student_name, course_title, completion_date,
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
    return {
      valid: !isRevoked,
      status: isRevoked ? 'revoked' : 'valid',
      certificateId: certId,
      studentName: String(r.student_name),
      courseTitle: String(r.course_title),
      completionDate: formatCompletionDate(toIsoDate(r.completion_date)),
      issuedAt: formatCompletionDate(toIsoString(r.issued_at)),
      verificationUrl: normalizeVerificationUrl(r.verification_url ? String(r.verification_url) : '', certId),
      revokedAt: r.revoked_at ? formatCompletionDate(toIsoString(r.revoked_at)) : null,
      authenticityNote: isRevoked
        ? 'This certificate record has been revoked by Codevaible and is no longer valid.'
        : 'This certificate was officially issued by Codevaible upon passing the 100-question Web Development final examination.',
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

    try {
      await generateAndPersistCertificatePdf({
        certificateId: updated.certificateId,
        studentName: updated.studentName,
        completionDate: updated.completionDate,
        verificationUrl: buildVerificationUrl(updated.certificateId),
      });
    } catch {
      deleteCachedCertificatePdf(updated.certificateId);
    }

    return updated;
  }
}

export const webdevRepository = new WebDevRepository();
