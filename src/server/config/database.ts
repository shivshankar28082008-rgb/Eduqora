import mysql, { type Pool, type PoolConnection, type RowDataPacket, type ResultSetHeader } from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { LANGUAGES_DATA } from '../../data/languagesData';
import { LESSONS_DATA } from '../../data/lessonsData';
import { QUIZ_COURSES } from '../../data/quizData';
import { RESOURCES_DATA } from '../../data/resourcesData';
import {
  DEFAULT_FOOTER_CONTENT,
  DEFAULT_GAME_CONFIGS,
  DEFAULT_HOMEPAGE_CONTENT,
  DEFAULT_NAVIGATION_ITEMS,
  DEFAULT_SEO_OVERRIDES,
} from '../data/defaultCms';
import { ALL_COURSES, type CourseRegistryEntry } from '../data/courseRegistry';

let pool: Pool | null = null;
let mysqlConnected = false;
let mysqlInitError: string | null = null;
let initializedPromise: Promise<void> | null = null;

export interface DatabaseStatus {
  configured: boolean;
  connected: boolean;
  mode: 'mysql' | 'local-preview-store';
  hostConfigured: boolean;
  databaseName: string | null;
  lastError: string | null;
}

function sanitizeDbError(err: unknown): string {
  const code = String((err as any)?.code || '').toUpperCase();
  switch (code) {
    case 'ER_ACCESS_DENIED_ERROR':
    case 'ER_DBACCESS_DENIED_ERROR':
      return 'MySQL authentication failed (ER_ACCESS_DENIED_ERROR). Verify DB_USER/DB_PASSWORD and allow this server IP in Hostinger Remote MySQL.';
    case 'ER_BAD_DB_ERROR':
      return 'Configured MySQL database does not exist. Verify DB_NAME on Hostinger.';
    case 'ENOTFOUND':
    case 'EAI_AGAIN':
      return 'Unable to resolve MySQL host. Verify DB_HOST in server environment variables.';
    case 'ECONNREFUSED':
      return 'Connection refused by MySQL server. Verify DB_HOST, DB_PORT, and Hostinger Remote MySQL access.';
    case 'ETIMEDOUT':
    case 'PROTOCOL_CONNECTION_LOST':
      return 'MySQL connection timed out. Check Hostinger firewall/Remote MySQL allowlist.';
    default:
      if (code) {
        return `MySQL connection error (${code}). Check server configuration.`;
      }
      if (err instanceof Error && err.name && err.name !== 'Error') {
        return `Database initialization error (${err.name}). Check server configuration.`;
      }
      return 'Unable to connect to MySQL database.';
  }
}

function cleanEnv(val?: string): string {
  if (!val) return '';
  const trimmed = val.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function isMysqlConfigured(): boolean {
  return Boolean(
    cleanEnv(process.env.DB_HOST) &&
      cleanEnv(process.env.DB_NAME) &&
      cleanEnv(process.env.DB_USER) &&
      process.env.DB_PASSWORD !== undefined
  );
}

export function getDatabaseStatus(): DatabaseStatus {
  const configured = isMysqlConfigured();
  return {
    configured,
    connected: configured && mysqlConnected,
    mode: configured && mysqlConnected ? 'mysql' : 'local-preview-store',
    hostConfigured: Boolean(cleanEnv(process.env.DB_HOST)),
    databaseName: configured ? 'Hostinger MySQL' : null,
    lastError: mysqlInitError,
  };
}

export function getMysqlPool(): Pool | null {
  if (!isMysqlConfigured()) return null;
  if (!pool) {
    const port = parseInt(cleanEnv(process.env.DB_PORT) || '3306', 10);
    const sslFlag = cleanEnv(process.env.DB_SSL);
    const useSsl = sslFlag === 'true' || sslFlag === '1';
    pool = mysql.createPool({
      host: cleanEnv(process.env.DB_HOST),
      port: Number.isFinite(port) ? port : 3306,
      database: cleanEnv(process.env.DB_NAME),
      user: cleanEnv(process.env.DB_USER),
      password: cleanEnv(process.env.DB_PASSWORD),
      waitForConnections: true,
      connectionLimit: parseInt(cleanEnv(process.env.DB_POOL_LIMIT) || '10', 10) || 10,
      queueLimit: 0,
      connectTimeout: 8000,
      enableKeepAlive: true,
      keepAliveInitialDelay: 10000,
      timezone: 'Z',
      charset: 'utf8mb4',
      ...(useSsl
        ? { ssl: { rejectUnauthorized: cleanEnv(process.env.DB_SSL_REJECT_UNAUTHORIZED) !== 'false' } }
        : {}),
    });
  }
  return pool;
}

export async function executeQuery<T extends RowDataPacket[]>(
  sql: string,
  params: unknown[] = []
): Promise<T> {
  const p = getMysqlPool();
  if (!p) {
    throw new Error('MySQL is not configured in environment variables.');
  }
  const [rows] = await p.execute<T>(sql, params as any[]);
  return rows;
}

export async function executeMutation(
  sql: string,
  params: unknown[] = []
): Promise<ResultSetHeader> {
  const p = getMysqlPool();
  if (!p) {
    throw new Error('MySQL is not configured in environment variables.');
  }
  const [result] = await p.execute<ResultSetHeader>(sql, params as any[]);
  return result;
}

export async function withMysqlTransaction<T>(
  fn: (conn: PoolConnection) => Promise<T>
): Promise<T> {
  const p = getMysqlPool();
  if (!p) {
    throw new Error('MySQL is not configured in environment variables.');
  }
  const conn = await p.getConnection();
  try {
    await conn.beginTransaction();
    const res = await fn(conn);
    await conn.commit();
    return res;
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  } finally {
    conn.release();
  }
}

async function executeSqlFile(p: Pool, fileName: string, required: boolean): Promise<void> {
  const candidatePaths = [
    path.join(process.cwd(), 'src', 'server', 'migrations', fileName),
    ...(typeof __dirname !== 'undefined'
      ? [path.join(__dirname, '..', 'migrations', fileName)]
      : []),
  ];
  const schemaPath = candidatePaths.find((candidate) => fs.existsSync(candidate));
  if (!schemaPath) {
    if (required) {
      throw new Error(`Migration SQL file ${fileName} not found.`);
    }
    return;
  }
  const rawSql = fs.readFileSync(schemaPath, 'utf-8');
  const statements = rawSql
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) =>
      s
        .split('\n')
        .filter((line) => !line.trim().startsWith('--'))
        .join('\n')
        .trim()
    )
    .filter(Boolean);

  for (const stmt of statements) {
    await p.query(stmt);
  }
}

async function ensureColumnExists(
  p: Pool,
  tableName: string,
  columnName: string,
  alterDefinition: string
): Promise<void> {
  const [rows] = await p.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS cnt
     FROM information_schema.columns
     WHERE table_schema = DATABASE()
       AND table_name = ?
       AND column_name = ?`,
    [tableName, columnName]
  );
  if (Number(rows[0]?.cnt || 0) === 0) {
    await p.query(`ALTER TABLE \`${tableName}\` ADD COLUMN ${alterDefinition}`);
  }
}

async function ensureIndexExists(
  p: Pool,
  tableName: string,
  indexName: string,
  createSql: string
): Promise<void> {
  const [rows] = await p.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS cnt
     FROM information_schema.statistics
     WHERE table_schema = DATABASE()
       AND table_name = ?
       AND index_name = ?`,
    [tableName, indexName]
  );
  if (Number(rows[0]?.cnt || 0) === 0) {
    await p.query(createSql);
  }
}

async function runRandomizedExamSchemaUpgrades(p: Pool): Promise<void> {
  // 003_randomized_exam.sql applied idempotently (works on both MySQL 8 and MariaDB)
  await ensureColumnExists(
    p,
    'webdev_courses',
    'duration_minutes',
    '`duration_minutes` SMALLINT UNSIGNED NOT NULL DEFAULT 90 AFTER `total_questions`'
  );

  await ensureColumnExists(
    p,
    'webdev_exam_attempts',
    'duration_minutes',
    '`duration_minutes` SMALLINT UNSIGNED NOT NULL DEFAULT 90 AFTER `total_questions`'
  );
  await ensureColumnExists(
    p,
    'webdev_exam_attempts',
    'deadline_at',
    '`deadline_at` TIMESTAMP NULL AFTER `started_at`'
  );
  await ensureColumnExists(
    p,
    'webdev_exam_attempts',
    'option_map_json',
    '`option_map_json` JSON NULL AFTER `question_order_json`'
  );
  await ensureColumnExists(
    p,
    'webdev_exam_attempts',
    'marked_review_json',
    '`marked_review_json` JSON NULL AFTER `option_map_json`'
  );
  await ensureColumnExists(
    p,
    'webdev_exam_attempts',
    'draft_answers_json',
    '`draft_answers_json` JSON NULL AFTER `marked_review_json`'
  );
  await ensureColumnExists(
    p,
    'webdev_exam_attempts',
    'incorrect_count',
    '`incorrect_count` SMALLINT UNSIGNED NOT NULL DEFAULT 0 AFTER `correct_count`'
  );
  await ensureColumnExists(
    p,
    'webdev_exam_attempts',
    'unanswered_count',
    '`unanswered_count` SMALLINT UNSIGNED NOT NULL DEFAULT 0 AFTER `incorrect_count`'
  );
  await ensureColumnExists(
    p,
    'webdev_exam_attempts',
    'auto_submitted',
    '`auto_submitted` TINYINT(1) NOT NULL DEFAULT 0 AFTER `passed`'
  );

  await ensureIndexExists(
    p,
    'webdev_exam_attempts',
    'idx_webdev_attempts_user_status',
    'CREATE INDEX `idx_webdev_attempts_user_status` ON `webdev_exam_attempts` (`user_id`, `course_id`, `status`, `created_at`)'
  );

  // Backfill incorrect_count & unanswered_count for any legacy submitted attempts
  await p.query(
    `UPDATE webdev_exam_attempts
     SET incorrect_count = GREATEST(0, answered_count - correct_count),
         unanswered_count = GREATEST(0, total_questions - answered_count)
     WHERE status = 'submitted'
       AND incorrect_count = 0
       AND unanswered_count = 0
       AND answered_count > correct_count`
  );
}

async function runSqlSchemaStatements(p: Pool): Promise<void> {
  await executeSqlFile(p, '001_initial_schema.sql', true);
  await executeSqlFile(p, '002_webdev_course.sql', true);
  await runRandomizedExamSchemaUpgrades(p);
  await executeSqlFile(p, '004_razorpay_exam_payments.sql', true);
}

async function seedMysqlBaselineIfEmpty(p: Pool): Promise<void> {
  // 1. Homepage CMS baseline
  const [hpRows] = await p.execute<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM homepage_content');
  if (Number(hpRows[0]?.cnt || 0) === 0) {
    const nowJson = JSON.stringify(DEFAULT_HOMEPAGE_CONTENT);
    await p.execute(
      `INSERT INTO homepage_content (version, status, content_json, notes, created_by, published_by, published_at)
       VALUES (1, 'published', ?, 'Initial production homepage configuration', 'system', 'system', CURRENT_TIMESTAMP)`,
      [nowJson]
    );
  }

  // 2. Navigation items baseline
  const [navRows] = await p.execute<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM navigation_items');
  if (Number(navRows[0]?.cnt || 0) === 0) {
    for (const item of DEFAULT_NAVIGATION_ITEMS) {
      await p.execute(
        `INSERT INTO navigation_items (location, label, href, icon, highlight, sort_order, is_enabled, is_external)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          item.location,
          item.label,
          item.href,
          item.icon,
          item.highlight ? 1 : 0,
          item.sortOrder,
          item.isEnabled ? 1 : 0,
          item.isExternal ? 1 : 0,
        ]
      );
    }
  }

  // 3. Footer content baseline
  const [footerRows] = await p.execute<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM footer_content');
  if (Number(footerRows[0]?.cnt || 0) === 0) {
    await p.execute(
      `INSERT INTO footer_content (brand_tagline, edition_badge, motto_text, copyright_text, support_email, legal_note, social_links_json, status, version)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'published', 1)`,
      [
        DEFAULT_FOOTER_CONTENT.brandTagline,
        DEFAULT_FOOTER_CONTENT.editionBadge,
        DEFAULT_FOOTER_CONTENT.mottoText,
        DEFAULT_FOOTER_CONTENT.copyrightText,
        DEFAULT_FOOTER_CONTENT.supportEmail,
        DEFAULT_FOOTER_CONTENT.legalNote,
        JSON.stringify(DEFAULT_FOOTER_CONTENT.socialLinks),
      ]
    );
  }

  // 4. Site settings (SEO + Game Zone config)
  const [seoRows] = await p.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS cnt FROM site_settings WHERE setting_key = 'seo_overrides'`
  );
  if (Number(seoRows[0]?.cnt || 0) === 0) {
    await p.execute(
      `INSERT INTO site_settings (setting_key, setting_value, category, is_public, updated_by)
       VALUES ('seo_overrides', ?, 'seo', 1, 'system')`,
      [JSON.stringify(DEFAULT_SEO_OVERRIDES)]
    );
  }

  const [gameCfgRows] = await p.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS cnt FROM site_settings WHERE setting_key = 'game_zone_configs'`
  );
  if (Number(gameCfgRows[0]?.cnt || 0) === 0) {
    await p.execute(
      `INSERT INTO site_settings (setting_key, setting_value, category, is_public, updated_by)
       VALUES ('game_zone_configs', ?, 'games', 1, 'system')`,
      [JSON.stringify(DEFAULT_GAME_CONFIGS)]
    );
  }

  // 5. Courses baseline
  const [courseRows] = await p.execute<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM courses');
  if (Number(courseRows[0]?.cnt || 0) === 0) {
    for (let idx = 0; idx < LANGUAGES_DATA.length; idx++) {
      const lang = LANGUAGES_DATA[idx];
      await p.execute(
        `INSERT INTO courses (id, slug, name, short_desc, description, category, difficulty, thumbnail_url, color, badge_bg, icon_name, lesson_count, sort_order, is_published, is_popular, video_embed_url)
         VALUES (?, ?, ?, ?, ?, 'Programming', ?, '', ?, ?, ?, ?, ?, 1, ?, ?)
         ON DUPLICATE KEY UPDATE name = VALUES(name)`,
        [
          lang.id,
          lang.id,
          lang.name,
          lang.shortDesc,
          lang.description,
          lang.difficulty,
          lang.color,
          lang.badgeBg,
          lang.iconName,
          lang.lessonCount,
          idx + 1,
          lang.popular ? 1 : 0,
          lang.videoEmbedUrl || '',
        ]
      );
    }
  }

  // 6. Lessons baseline
  const [lessonRows] = await p.execute<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM lessons');
  if (Number(lessonRows[0]?.cnt || 0) === 0) {
    for (const lesson of LESSONS_DATA) {
      await p.execute(
        `INSERT INTO lessons (id, course_id, language_id, slug, order_index, title, description, difficulty, estimated_minutes, what_is_it, why_use_it, syntax, example_code, css_code, js_code, expected_output, explanation, important_notes_json, common_mistakes_json, practice_json, quiz_json, is_published)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 1)
         ON DUPLICATE KEY UPDATE title = VALUES(title)`,
        [
          lesson.id,
          lesson.languageId,
          lesson.languageId,
          lesson.slug,
          lesson.order,
          lesson.title,
          lesson.description,
          lesson.difficulty,
          lesson.estimatedMinutes,
          lesson.whatIsIt,
          lesson.whyUseIt,
          lesson.syntax,
          lesson.exampleCode,
          lesson.cssCode || '',
          lesson.jsCode || '',
          lesson.expectedOutput,
          lesson.explanation,
          JSON.stringify(lesson.importantNotes || []),
          JSON.stringify(lesson.commonMistakes || []),
          lesson.practice ? JSON.stringify(lesson.practice) : null,
        ]
      );
    }
  }

  // 7. Quizzes & Questions baseline
  const [quizRows] = await p.execute<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM quizzes');
  if (Number(quizRows[0]?.cnt || 0) === 0) {
    for (const qc of QUIZ_COURSES) {
      const quizId = `quiz-${qc.id}`;
      await p.execute(
        `INSERT INTO quizzes (id, course_id, lesson_id, title, slug, description, difficulty, time_limit_sec, total_marks, passing_marks, is_published)
         VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE title = VALUES(title)`,
        [
          quizId,
          qc.id,
          `${qc.name} Assessment`,
          qc.id,
          qc.subtitle,
          qc.difficulty,
          qc.secondsPerQuestion || 30,
          qc.questions.length,
          Math.ceil(qc.questions.length * 0.6),
        ]
      );

      for (let i = 0; i < qc.questions.length; i++) {
        const q = qc.questions[i];
        await p.execute(
          `INSERT INTO quiz_questions (id, quiz_id, question_text, options_json, correct_index, explanation, marks, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, 1, ?)
           ON DUPLICATE KEY UPDATE question_text = VALUES(question_text)`,
          [q.id, quizId, q.question, JSON.stringify(q.options), q.correctIndex, q.explanation, i + 1]
        );
      }
    }
  }

  // 8. Resources baseline
  const [resRows] = await p.execute<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM resources');
  if (Number(resRows[0]?.cnt || 0) === 0) {
    for (let i = 0; i < RESOURCES_DATA.length; i++) {
      const r = RESOURCES_DATA[i];
      await p.execute(
        `INSERT INTO resources (id, language_id, title, category, summary, sections_json, sort_order, is_published)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE title = VALUES(title)`,
        [r.id, r.languageId, r.title, r.category, r.summary, JSON.stringify(r.sections), i + 1]
      );
    }
  }

  // 9. Optional Env Admin Bootstrap/Sync
  const adminEmail = cleanEnv(process.env.ADMIN_EMAIL).toLowerCase();
  const adminPassword = cleanEnv(process.env.ADMIN_PASSWORD);
  const adminName = cleanEnv(process.env.ADMIN_NAME) || 'Platform Admin';
  if (adminEmail && adminPassword && adminPassword.length >= 8) {
    const hash = await bcrypt.hash(adminPassword, 12);
    await p.execute(
      `INSERT INTO admin_users (email, name, password_hash, role, is_active)
       VALUES (?, ?, ?, 'super_admin', 1)
       ON DUPLICATE KEY UPDATE
         password_hash = VALUES(password_hash),
         role = 'super_admin',
         is_active = 1`,
      [adminEmail, adminName, hash]
    );
  } else if (adminPassword && adminPassword.length >= 8) {
    const [activeAdmins] = await p.execute<RowDataPacket[]>(
      'SELECT id FROM admin_users WHERE is_active = 1 ORDER BY id ASC'
    );
    if (activeAdmins.length === 1) {
      const hash = await bcrypt.hash(adminPassword, 12);
      await p.execute('UPDATE admin_users SET password_hash = ? WHERE id = ?', [
        hash,
        activeAdmins[0].id,
      ]);
    }
  }

  // 10. Idempotent navigation update: point navbar & footer course links to Courses (#/courses)
  await p.execute(
    `UPDATE navigation_items
     SET label = 'Courses',
         href = '#/courses',
         icon = 'GraduationCap',
         updated_at = CURRENT_TIMESTAMP
     WHERE location IN ('navbar', 'footer_company')
       AND href IN ('#/projects', '#/web-development-course')`
  );

  // 11. Seed all registered official courses, modules, notes, and MCQ banks (idempotent)
  for (const entry of ALL_COURSES) {
    await seedCourseIfEmpty(p, entry);
  }

  // 12. Normalize any legacy certificate verification URLs (preview domains or missing HashRouter #/)
  await p.execute(
    `UPDATE webdev_certificates
     SET verification_url = CONCAT('https://codevaible.in/#/verify/', certificate_id)
     WHERE verification_url NOT LIKE 'https://codevaible.in/#/verify/%'
        OR verification_url LIKE '%ais-dev%'
        OR verification_url LIKE '%ais-pre%'
        OR verification_url LIKE '%.run.app%'
        OR verification_url LIKE '%localhost%'`
  );
}

async function seedCourseIfEmpty(p: Pool, entry: CourseRegistryEntry): Promise<void> {
  const { courseSeed, modulesSeed, notesSeed, questionsSeed } = entry;
  await p.execute(
    `INSERT INTO webdev_courses (id, slug, title, description, objectives_json, requirements_json, passing_score, total_questions, duration_minutes, is_published)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE
       title = VALUES(title),
       description = VALUES(description),
       objectives_json = VALUES(objectives_json),
       requirements_json = VALUES(requirements_json),
       passing_score = VALUES(passing_score),
       total_questions = VALUES(total_questions),
       duration_minutes = VALUES(duration_minutes)`,
    [
      courseSeed.id,
      courseSeed.slug,
      courseSeed.title,
      courseSeed.description,
      JSON.stringify(courseSeed.objectives),
      JSON.stringify(courseSeed.requirements),
      courseSeed.passingScore,
      courseSeed.totalQuestions,
      courseSeed.durationMinutes,
    ]
  );

  for (const mod of modulesSeed) {
    await p.execute(
      `INSERT INTO webdev_modules (id, course_id, slug, title, description, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         title = VALUES(title),
         description = VALUES(description),
         sort_order = VALUES(sort_order)`,
      [mod.id, courseSeed.id, mod.slug, mod.title, mod.description, mod.sortOrder]
    );
  }

  for (const note of notesSeed) {
    await p.execute(
      `INSERT INTO webdev_notes (id, course_id, module_id, slug, title, explanation, syntax, code_example, expected_output, important_points_json, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         title = VALUES(title),
         explanation = VALUES(explanation),
         syntax = VALUES(syntax),
         code_example = VALUES(code_example),
         expected_output = VALUES(expected_output),
         important_points_json = VALUES(important_points_json),
         sort_order = VALUES(sort_order)`,
      [
        note.id,
        courseSeed.id,
        note.moduleId,
        note.slug,
        note.title,
        note.explanation,
        note.syntax,
        note.codeExample,
        note.expectedOutput,
        JSON.stringify(note.importantPoints),
        note.sortOrder,
      ]
    );
  }

  const [qCntRows] = await p.execute<RowDataPacket[]>(
    'SELECT COUNT(*) AS cnt FROM webdev_questions WHERE course_id = ?',
    [courseSeed.id]
  );
  if (Number(qCntRows[0]?.cnt || 0) < questionsSeed.length) {
    for (const q of questionsSeed) {
      await p.execute(
        `INSERT INTO webdev_questions (id, course_id, module_id, question_number, question_text, options_json, correct_index, explanation, difficulty, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE
           question_text = VALUES(question_text),
           options_json = VALUES(options_json),
           correct_index = VALUES(correct_index),
           explanation = VALUES(explanation),
           difficulty = VALUES(difficulty),
           is_active = 1`,
        [
          q.id,
          courseSeed.id,
          q.moduleId,
          q.questionNumber,
          q.questionText,
          JSON.stringify(q.options),
          q.correctIndex,
          q.explanation,
          q.difficulty,
        ]
      );
    }
  }
}

export async function initializeDatabase(): Promise<DatabaseStatus> {
  if (initializedPromise) {
    await initializedPromise;
    return getDatabaseStatus();
  }

  initializedPromise = (async () => {
    if (!isMysqlConfigured()) {
      mysqlConnected = false;
      mysqlInitError = null;
      return;
    }

    try {
      const p = getMysqlPool()!;
      const conn = await p.getConnection();
      try {
        await conn.ping();
        const [selectOneRows] = await conn.query<RowDataPacket[]>('SELECT 1 AS ok');
        if (Number(selectOneRows[0]?.ok) !== 1) {
          throw new Error('SELECT 1 health query returned unexpected result.');
        }
      } finally {
        conn.release();
      }
      await runSqlSchemaStatements(p);
      await seedMysqlBaselineIfEmpty(p);
      mysqlConnected = true;
      mysqlInitError = null;
      console.log('[Codevaible DB] Hostinger MySQL connected (SELECT 1 OK) and schema verified.');
    } catch (err: unknown) {
      mysqlConnected = false;
      mysqlInitError = sanitizeDbError(err);
      initializedPromise = null;
      console.warn('[Codevaible DB] MySQL connection skipped/failed; preview fallback active:', mysqlInitError);
    }
  })();

  await initializedPromise;
  return getDatabaseStatus();
}

export async function testMysqlConnectionLive(): Promise<{
  ok: boolean;
  message: string;
  selectOneOk?: boolean;
  readWriteOk?: boolean;
  serverVersion?: string;
  tablesCount?: number;
}> {
  if (!isMysqlConfigured()) {
    return {
      ok: false,
      selectOneOk: false,
      readWriteOk: false,
      message: 'MySQL environment variables (DB_HOST, DB_NAME, DB_USER, DB_PASSWORD) are not configured yet.',
    };
  }
  try {
    const p = getMysqlPool()!;
    const [selectOneRows] = await p.query<RowDataPacket[]>('SELECT 1 AS ok');
    const selectOneOk = Number(selectOneRows[0]?.ok) === 1;
    const [verRows] = await p.query<RowDataPacket[]>('SELECT VERSION() AS version');

    // Ensure schema migrations & baseline seed are applied if connecting for the first time
    await runSqlSchemaStatements(p);
    await seedMysqlBaselineIfEmpty(p);

    const [tblRows] = await p.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS cnt FROM information_schema.tables WHERE table_schema = ?',
      [cleanEnv(process.env.DB_NAME)]
    );

    // Verify transactional read & write capability without leaving test artifacts
    let readWriteOk = false;
    const conn = await p.getConnection();
    try {
      await conn.beginTransaction();
      await conn.execute(
        `INSERT INTO site_settings (setting_key, setting_value, category, is_public, updated_by)
         VALUES ('__rw_probe__', 'ok', 'system', 0, 'healthcheck')
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`
      );
      const [probeRows] = await conn.execute<RowDataPacket[]>(
        `SELECT setting_value FROM site_settings WHERE setting_key = '__rw_probe__' LIMIT 1`
      );
      readWriteOk = probeRows[0]?.setting_value === 'ok';
      await conn.rollback();
    } finally {
      conn.release();
    }

    mysqlConnected = true;
    mysqlInitError = null;
    return {
      ok: selectOneOk && readWriteOk,
      selectOneOk,
      readWriteOk,
      message: 'Connected to MySQL successfully (SELECT 1 and transactional read/write verified).',
      serverVersion: String(verRows[0]?.version || 'unknown'),
      tablesCount: Number(tblRows[0]?.cnt || 0),
    };
  } catch (err: unknown) {
    mysqlConnected = false;
    mysqlInitError = sanitizeDbError(err);
    return {
      ok: false,
      selectOneOk: false,
      readWriteOk: false,
      message: mysqlInitError,
    };
  }
}
