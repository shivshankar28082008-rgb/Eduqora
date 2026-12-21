import crypto from 'crypto';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import {
  executeMutation,
  executeQuery,
  getDatabaseStatus,
  withMysqlTransaction,
} from '../config/database';
import {
  WEBDEV_COURSE,
  WEBDEV_COURSE_ID,
  WEBDEV_MODULES,
  WEBDEV_NOTES,
  WEBDEV_QUESTIONS,
} from '../data/webdevCourseData';
import {
  buildVerificationUrl,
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
  return String(val);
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

class WebDevRepository {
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
        bestScorePercent: null,
        certificate: null,
        canEditEnrollment: false,
      };
    }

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
    const submittedAttempts = attemptRows.filter((a) => a.status === 'submitted');
    const latestSubmitted = submittedAttempts[0] || null;
    const bestScorePercent =
      submittedAttempts.length > 0
        ? Math.max(...submittedAttempts.map((a) => Number(a.score_percent)))
        : null;
    const hasPassed = submittedAttempts.some((a) => Number(a.passed) === 1);

    const cert = await this.getCertificate(userId);
    const examStatus = hasPassed
      ? 'passed'
      : submittedAttempts.length > 0
      ? 'failed'
      : attemptRows.some((a) => a.status === 'in_progress')
      ? 'in_progress'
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
      attemptsCount: submittedAttempts.length,
      bestScorePercent,
      latestAttempt: latestSubmitted
        ? {
            id: String(latestSubmitted.id),
            scorePercent: Number(latestSubmitted.score_percent),
            correctCount: Number(latestSubmitted.correct_count),
            totalQuestions: Number(latestSubmitted.total_questions),
            passed: Number(latestSubmitted.passed) === 1,
            htmlCorrect: Number(latestSubmitted.html_correct),
            htmlTotal: Number(latestSubmitted.html_total),
            cssCorrect: Number(latestSubmitted.css_correct),
            cssTotal: Number(latestSubmitted.css_total),
            jsCorrect: Number(latestSubmitted.js_correct),
            jsTotal: Number(latestSubmitted.js_total),
            submittedAt: toIsoString(latestSubmitted.submitted_at),
          }
        : null,
      certificate: cert,
      canEditEnrollment: Boolean(enrollment && !cert),
    };
  }

  async startExam(userId: string) {
    assertMysqlAvailable();
    const enrollment = await this.getEnrollment(userId);
    if (!enrollment) {
      const err = new Error('Please enroll in the Web Development Course before starting the exam.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 403;
      throw err;
    }

    const courseRows = await executeQuery<RowDataPacket[]>(
      'SELECT passing_score, total_questions FROM webdev_courses WHERE id = ? LIMIT 1',
      [WEBDEV_COURSE_ID]
    );
    const passingScore = Number(courseRows[0]?.passing_score ?? WEBDEV_COURSE.passingScore);

    // Fetch active questions WITHOUT correct_index or explanation!
    const qRows = await executeQuery<RowDataPacket[]>(
      `SELECT q.id, q.module_id, q.question_number, q.question_text, q.options_json, q.difficulty,
              m.slug AS module_slug, m.title AS module_title
       FROM webdev_questions q
       JOIN webdev_modules m ON m.id = q.module_id
       WHERE q.course_id = ? AND q.is_active = 1
       ORDER BY q.question_number ASC`,
      [WEBDEV_COURSE_ID]
    );

    if (qRows.length !== 100) {
      const err = new Error(
        `Exam question bank is not ready (found ${qRows.length} active questions; expected 100).`
      ) as Error & { statusCode?: number };
      err.statusCode = 500;
      throw err;
    }

    // Reuse an existing in_progress attempt for this student to avoid orphan spamming
    const openAttempts = await executeQuery<RowDataPacket[]>(
      `SELECT * FROM webdev_exam_attempts
       WHERE user_id = ? AND course_id = ? AND status = 'in_progress'
       ORDER BY created_at DESC LIMIT 1`,
      [userId, WEBDEV_COURSE_ID]
    );

    let attemptId: string;
    let orderedIds: string[];
    let startedAt: string;

    if (openAttempts[0]) {
      attemptId = String(openAttempts[0].id);
      orderedIds = parseJsonArray<string>(openAttempts[0].question_order_json);
      startedAt = toIsoString(openAttempts[0].started_at);
      if (orderedIds.length !== 100) {
        orderedIds = shuffleArray(qRows.map((r) => String(r.id)));
        await executeMutation(
          'UPDATE webdev_exam_attempts SET question_order_json = ? WHERE id = ?',
          [JSON.stringify(orderedIds), attemptId]
        );
      }
    } else {
      attemptId = `att_${crypto.randomBytes(12).toString('hex')}`;
      // Shuffle within each module so HTML (1-35), CSS (36-70), JS (71-100) stay nicely grouped or shuffled
      const htmlIds = shuffleArray(
        qRows.filter((r) => String(r.module_slug) === 'html').map((r) => String(r.id))
      );
      const cssIds = shuffleArray(
        qRows.filter((r) => String(r.module_slug) === 'css').map((r) => String(r.id))
      );
      const jsIds = shuffleArray(
        qRows.filter((r) => String(r.module_slug) === 'javascript').map((r) => String(r.id))
      );
      orderedIds = [...htmlIds, ...cssIds, ...jsIds];
      startedAt = new Date().toISOString();

      await executeMutation(
        `INSERT INTO webdev_exam_attempts
           (id, course_id, user_id, enrollment_id, question_order_json, status, total_questions,
            html_total, css_total, js_total, passing_score)
         VALUES (?, ?, ?, ?, ?, 'in_progress', 100, ?, ?, ?, ?)`,
        [
          attemptId,
          WEBDEV_COURSE_ID,
          userId,
          enrollment.id,
          JSON.stringify(orderedIds),
          htmlIds.length,
          cssIds.length,
          jsIds.length,
          passingScore,
        ]
      );
    }

    const byId = new Map<string, RowDataPacket>();
    for (const r of qRows) byId.set(String(r.id), r);

    const questions: ExamQuestionPublic[] = orderedIds.map((qId, idx) => {
      const r = byId.get(qId)!;
      const opts = parseJsonArray<string>(r.options_json);
      return {
        id: String(r.id),
        moduleId: String(r.module_id),
        moduleSlug: String(r.module_slug) as 'html' | 'css' | 'javascript',
        moduleTitle: String(r.module_title),
        questionNumber: idx + 1,
        questionText: String(r.question_text),
        options: [opts[0] || '', opts[1] || '', opts[2] || '', opts[3] || ''],
        difficulty: (r.difficulty as ExamQuestionPublic['difficulty']) || 'medium',
      };
    });

    return {
      attemptId,
      courseTitle: WEBDEV_COURSE.title,
      totalQuestions: questions.length,
      passingScore,
      startedAt,
      questions,
    };
  }

  async submitExam(
    userId: string,
    attemptId: string,
    answersInput: Record<string, number>
  ) {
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

      const expectedIds = parseJsonArray<string>(attempt.question_order_json);
      if (expectedIds.length !== 100) {
        const err = new Error('Exam attempt question list is corrupted.') as Error & {
          statusCode?: number;
        };
        err.statusCode = 500;
        throw err;
      }

      // Ensure ALL 100 questions are answered with valid indices (0..3)
      const missing: number[] = [];
      for (let i = 0; i < expectedIds.length; i++) {
        const qId = expectedIds[i];
        const sel = answersInput[qId];
        if (typeof sel !== 'number' || !Number.isInteger(sel) || sel < 0 || sel > 3) {
          missing.push(i + 1);
        }
      }
      if (missing.length > 0) {
        const err = new Error(
          `Please answer all 100 questions before submitting. Unanswered: ${missing.length} question(s).`
        ) as Error & { statusCode?: number; missingQuestions?: number[] };
        err.statusCode = 400;
        err.missingQuestions = missing;
        throw err;
      }

      // Fetch authoritative answer key from DB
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
      let htmlCorrect = 0;
      let htmlTotal = 0;
      let cssCorrect = 0;
      let cssTotal = 0;
      let jsCorrect = 0;
      let jsTotal = 0;

      for (const qId of expectedIds) {
        const selected = answersInput[qId];
        const key = keyMap.get(qId);
        if (!key) continue;
        const isCorrect = selected === key.correctIndex ? 1 : 0;
        if (isCorrect) correctCount++;

        if (key.moduleSlug === 'html') {
          htmlTotal++;
          if (isCorrect) htmlCorrect++;
        } else if (key.moduleSlug === 'css') {
          cssTotal++;
          if (isCorrect) cssCorrect++;
        } else {
          jsTotal++;
          if (isCorrect) jsCorrect++;
        }

        await conn.execute(
          `INSERT INTO webdev_exam_answers (attempt_id, question_id, selected_index, is_correct)
           VALUES (?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE selected_index = VALUES(selected_index), is_correct = VALUES(is_correct)`,
          [attemptId, qId, selected, isCorrect]
        );
      }

      const passingScore = Number(attempt.passing_score ?? WEBDEV_COURSE.passingScore);
      const scorePercent = Number(((correctCount / expectedIds.length) * 100).toFixed(2));
      const passed = scorePercent >= passingScore;

      await conn.execute(
        `UPDATE webdev_exam_attempts
         SET status = 'submitted',
             answered_count = ?,
             correct_count = ?,
             html_correct = ?,
             html_total = ?,
             css_correct = ?,
             css_total = ?,
             js_correct = ?,
             js_total = ?,
             score_percent = ?,
             passed = ?,
             submitted_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          expectedIds.length,
          correctCount,
          htmlCorrect,
          htmlTotal,
          cssCorrect,
          cssTotal,
          jsCorrect,
          jsTotal,
          scorePercent,
          passed ? 1 : 0,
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
          // Ensure truly unique certificate_id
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
          const completionDateStr = getAuthoritativeCompletionDateYmd(new Date());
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
        attemptId,
        totalQuestions: expectedIds.length,
        correctCount,
        scorePercent,
        passingScore,
        passed,
        sectionScores: {
          html: { correct: htmlCorrect, total: htmlTotal },
          css: { correct: cssCorrect, total: cssTotal },
          javascript: { correct: jsCorrect, total: jsTotal },
        },
        certificate: issuedCert,
        newlyIssued,
      };
    });

    // Generate & save the PDF outside the DB transaction so I/O never holds DB locks
    if (txResult.certificate && txResult.newlyIssued) {
      try {
        const { filePath } = await generateAndPersistCertificatePdf({
          certificateId: txResult.certificate.certificateId,
          studentName: txResult.certificate.studentName,
          completionDate: txResult.certificate.completionDate,
          verificationUrl: txResult.certificate.verificationUrl,
        });
        await executeMutation(
          'UPDATE webdev_certificates SET pdf_file_path = ? WHERE certificate_id = ?',
          [filePath, txResult.certificate.certificateId]
        );
      } catch (pdfErr) {
        console.error('[WebDev Certificate PDF] Generation deferred until download:', pdfErr);
      }
    }

    return {
      attemptId: txResult.attemptId,
      totalQuestions: txResult.totalQuestions,
      correctCount: txResult.correctCount,
      scorePercent: txResult.scorePercent,
      passingScore: txResult.passingScore,
      passed: txResult.passed,
      sectionScores: txResult.sectionScores,
      certificate: txResult.certificate,
    };
  }

  async getAttemptResult(userId: string, attemptId: string) {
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
    if (String(attempt.status) !== 'submitted') {
      const err = new Error('This exam attempt has not been submitted yet.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 400;
      throw err;
    }

    const certificate = Number(attempt.passed) === 1 ? await this.getCertificate(userId) : null;
    return {
      attemptId: String(attempt.id),
      totalQuestions: Number(attempt.total_questions),
      correctCount: Number(attempt.correct_count),
      scorePercent: Number(attempt.score_percent),
      passingScore: Number(attempt.passing_score),
      passed: Number(attempt.passed) === 1,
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
       FROM webdev_exam_attempts WHERE course_id = ? AND status = 'submitted'`,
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
      `SELECT a.id, e.full_name, a.score_percent, a.passed, a.submitted_at
       FROM webdev_exam_attempts a
       LEFT JOIN webdev_enrollments e ON e.id = a.enrollment_id
       WHERE a.course_id = ? AND a.status = 'submitted'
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
}

export const webdevRepository = new WebDevRepository();
