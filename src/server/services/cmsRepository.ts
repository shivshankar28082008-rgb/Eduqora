import type { RowDataPacket } from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import {
  executeMutation,
  executeQuery,
  getDatabaseStatus,
  withMysqlTransaction,
} from '../config/database';
import {
  DEFAULT_FOOTER_CONTENT,
  DEFAULT_GAME_CONFIGS,
  DEFAULT_HOMEPAGE_CONTENT,
  DEFAULT_SEO_OVERRIDES,
} from '../data/defaultCms';
import {
  readLocalPreviewStore,
  writeLocalPreviewStore,
} from './localPreviewStore';
import type {
  AdminActivityLogRecord,
  AdminRole,
  AdminUserRecord,
  AnnouncementRecord,
  CmsCourseRecord,
  CmsLessonRecord,
  CmsProjectSubmissionRecord,
  CmsQuizQuestionRecord,
  CmsQuizRecord,
  FooterContentRecord,
  GameConfigOverride,
  HomepageContentData,
  HomepageVersionRecord,
  NavigationItemRecord,
  NavigationLocation,
  SeoOverrideRecord,
  StudentRecord,
} from '../types/cms';

function useMysql(): boolean {
  const st = getDatabaseStatus();
  return st.configured && st.connected;
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw === 'object') return raw as T;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function toIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

function toNullableIso(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

export const cmsRepository = {
  // ---------------------------------------------------------------------------
  // ADMIN AUTH & SESSIONS
  // ---------------------------------------------------------------------------
  async countAdmins(): Promise<number> {
    if (useMysql()) {
      const rows = await executeQuery<RowDataPacket[]>(
        'SELECT COUNT(*) AS cnt FROM admin_users WHERE is_active = 1'
      );
      return Number(rows[0]?.cnt || 0);
    }
    const store = readLocalPreviewStore();
    return store.admins.filter((a) => a.isActive).length;
  },

  async createFirstAdminAtomic(params: {
    email: string;
    name: string;
    password: string;
  }): Promise<AdminUserRecord> {
    const cleanEmail = params.email.trim().toLowerCase();
    const cleanName = params.name.trim() || 'Platform Admin';
    const hash = await bcrypt.hash(params.password, 12);

    if (useMysql()) {
      return withMysqlTransaction(async (conn) => {
        const [cntRows] = await conn.execute<RowDataPacket[]>(
          'SELECT COUNT(*) AS cnt FROM admin_users FOR UPDATE'
        );
        if (Number(cntRows[0]?.cnt || 0) > 0) {
          throw new Error('An admin account already exists.');
        }
        const [res] = await conn.execute<any>(
          `INSERT INTO admin_users (email, name, password_hash, role, is_active)
           VALUES (?, ?, ?, 'super_admin', 1)`,
          [cleanEmail, cleanName, hash]
        );
        return {
          id: Number(res.insertId),
          email: cleanEmail,
          name: cleanName,
          role: 'super_admin' as AdminRole,
          isActive: true,
          lastLoginAt: null,
          createdAt: new Date().toISOString(),
        };
      });
    }

    const store = readLocalPreviewStore();
    if (store.admins.length > 0) {
      throw new Error('An admin account already exists.');
    }
    const createdAt = new Date().toISOString();
    const newAdmin = {
      id: 1,
      email: cleanEmail,
      name: cleanName,
      passwordHash: hash,
      role: 'super_admin' as AdminRole,
      isActive: true,
      lastLoginAt: null,
      createdAt,
    };
    store.admins.push(newAdmin);
    writeLocalPreviewStore(store);
    return {
      id: newAdmin.id,
      email: newAdmin.email,
      name: newAdmin.name,
      role: newAdmin.role,
      isActive: newAdmin.isActive,
      lastLoginAt: newAdmin.lastLoginAt,
      createdAt: newAdmin.createdAt,
    };
  },

  async verifyAdminCredentials(
    email: string,
    password: string
  ): Promise<AdminUserRecord | null> {
    const cleanEmail = email.trim().toLowerCase();
    if (useMysql()) {
      const rows = await executeQuery<RowDataPacket[]>(
        `SELECT id, email, name, password_hash, role, is_active, last_login_at, created_at
         FROM admin_users WHERE email = ? LIMIT 1`,
        [cleanEmail]
      );
      const row = rows[0];
      if (!row || !row.is_active) return null;
      const valid = await bcrypt.compare(password, String(row.password_hash || ''));
      if (!valid) return null;
      await executeMutation(
        'UPDATE admin_users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?',
        [row.id]
      );
      return {
        id: Number(row.id),
        email: String(row.email),
        name: String(row.name),
        role: row.role as AdminRole,
        isActive: Boolean(row.is_active),
        lastLoginAt: new Date().toISOString(),
        createdAt: toIso(row.created_at),
      };
    }

    const store = readLocalPreviewStore();
    const found = store.admins.find((a) => a.email.toLowerCase() === cleanEmail && a.isActive);
    if (!found) return null;
    const valid = await bcrypt.compare(password, found.passwordHash);
    if (!valid) return null;
    found.lastLoginAt = new Date().toISOString();
    writeLocalPreviewStore(store);
    return {
      id: found.id,
      email: found.email,
      name: found.name,
      role: found.role,
      isActive: found.isActive,
      lastLoginAt: found.lastLoginAt,
      createdAt: found.createdAt,
    };
  },

  async createAdminSession(params: {
    adminId: number;
    tokenHash: string;
    ipAddress: string | null;
    userAgent: string | null;
    expiresAt: Date;
  }): Promise<void> {
    if (useMysql()) {
      await executeMutation(
        `INSERT INTO admin_sessions (admin_id, token_hash, ip_address, user_agent, expires_at)
         VALUES (?, ?, ?, ?, ?)`,
        [
          params.adminId,
          params.tokenHash,
          params.ipAddress,
          (params.userAgent || '').slice(0, 250),
          params.expiresAt,
        ]
      );
      return;
    }

    const store = readLocalPreviewStore();
    const now = new Date().toISOString();
    store.sessions = store.sessions.filter((s) => new Date(s.expiresAt).getTime() > Date.now());
    store.sessions.push({
      id: store.sessions.reduce((m, s) => Math.max(m, s.id), 0) + 1,
      adminId: params.adminId,
      tokenHash: params.tokenHash,
      ipAddress: params.ipAddress,
      userAgent: (params.userAgent || '').slice(0, 250),
      expiresAt: params.expiresAt.toISOString(),
      createdAt: now,
    });
    writeLocalPreviewStore(store);
  },

  async findAdminBySessionHash(tokenHash: string): Promise<AdminUserRecord | null> {
    if (useMysql()) {
      const rows = await executeQuery<RowDataPacket[]>(
        `SELECT a.id, a.email, a.name, a.role, a.is_active, a.last_login_at, a.created_at
         FROM admin_sessions s
         INNER JOIN admin_users a ON a.id = s.admin_id
         WHERE s.token_hash = ? AND s.expires_at > CURRENT_TIMESTAMP AND a.is_active = 1
         LIMIT 1`,
        [tokenHash]
      );
      const row = rows[0];
      if (!row) return null;
      return {
        id: Number(row.id),
        email: String(row.email),
        name: String(row.name),
        role: row.role as AdminRole,
        isActive: Boolean(row.is_active),
        lastLoginAt: toNullableIso(row.last_login_at),
        createdAt: toIso(row.created_at),
      };
    }

    const store = readLocalPreviewStore();
    const nowMs = Date.now();
    const sess = store.sessions.find(
      (s) => s.tokenHash === tokenHash && new Date(s.expiresAt).getTime() > nowMs
    );
    if (!sess) return null;
    const admin = store.admins.find((a) => a.id === sess.adminId && a.isActive);
    if (!admin) return null;
    return {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
      isActive: admin.isActive,
      lastLoginAt: admin.lastLoginAt,
      createdAt: admin.createdAt,
    };
  },

  async deleteAdminSession(tokenHash: string): Promise<void> {
    if (useMysql()) {
      await executeMutation('DELETE FROM admin_sessions WHERE token_hash = ?', [tokenHash]);
      return;
    }
    const store = readLocalPreviewStore();
    store.sessions = store.sessions.filter((s) => s.tokenHash !== tokenHash);
    writeLocalPreviewStore(store);
  },

  async updateAdminPassword(params: {
    adminId: number;
    currentPassword: string;
    newPassword: string;
    preserveSessionHash?: string | null;
  }): Promise<void> {
    if (useMysql()) {
      const rows = await executeQuery<RowDataPacket[]>(
        'SELECT id, password_hash, is_active FROM admin_users WHERE id = ? LIMIT 1',
        [params.adminId]
      );
      const row = rows[0];
      if (!row || !row.is_active) {
        throw new Error('Admin account not found or inactive.');
      }
      const valid = await bcrypt.compare(params.currentPassword, String(row.password_hash || ''));
      if (!valid) {
        throw new Error('Current password is incorrect.');
      }
      const nextHash = await bcrypt.hash(params.newPassword, 12);
      await executeMutation('UPDATE admin_users SET password_hash = ? WHERE id = ?', [
        nextHash,
        params.adminId,
      ]);
      if (params.preserveSessionHash) {
        await executeMutation(
          'DELETE FROM admin_sessions WHERE admin_id = ? AND token_hash <> ?',
          [params.adminId, params.preserveSessionHash]
        );
      } else {
        await executeMutation('DELETE FROM admin_sessions WHERE admin_id = ?', [params.adminId]);
      }
      return;
    }

    const store = readLocalPreviewStore();
    const admin = store.admins.find((a) => a.id === params.adminId && a.isActive);
    if (!admin) {
      throw new Error('Admin account not found or inactive.');
    }
    const valid = await bcrypt.compare(params.currentPassword, admin.passwordHash);
    if (!valid) {
      throw new Error('Current password is incorrect.');
    }
    admin.passwordHash = await bcrypt.hash(params.newPassword, 12);
    store.sessions = store.sessions.filter(
      (s) => s.adminId !== params.adminId || (params.preserveSessionHash && s.tokenHash === params.preserveSessionHash)
    );
    writeLocalPreviewStore(store);
  },

  async listAdminAccounts(): Promise<AdminUserRecord[]> {
    if (useMysql()) {
      const rows = await executeQuery<RowDataPacket[]>(
        `SELECT id, email, name, role, is_active, last_login_at, created_at
         FROM admin_users
         ORDER BY created_at ASC, id ASC`
      );
      return rows.map((row) => ({
        id: Number(row.id),
        email: String(row.email),
        name: String(row.name),
        role: row.role as AdminRole,
        isActive: Boolean(row.is_active),
        lastLoginAt: row.last_login_at ? new Date(row.last_login_at).toISOString() : null,
        createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
      }));
    }

    const store = readLocalPreviewStore();
    return store.admins.map((a) => ({
      id: a.id,
      email: a.email,
      name: a.name,
      role: a.role,
      isActive: a.isActive,
      lastLoginAt: a.lastLoginAt,
      createdAt: a.createdAt,
    }));
  },

  async createAdminAccount(params: {
    name: string;
    email: string;
    password: string;
    role: AdminRole;
  }): Promise<AdminUserRecord> {
    const cleanEmail = params.email.trim().toLowerCase();
    const cleanName = params.name.trim();
    const hash = await bcrypt.hash(params.password, 12);

    if (useMysql()) {
      const existing = await executeQuery<RowDataPacket[]>(
        'SELECT id FROM admin_users WHERE email = ? LIMIT 1',
        [cleanEmail]
      );
      if (existing[0]) {
        const err = new Error('An admin account with this email already exists.') as Error & { statusCode?: number };
        err.statusCode = 409;
        throw err;
      }

      const res = await executeMutation(
        `INSERT INTO admin_users (email, name, password_hash, role, is_active)
         VALUES (?, ?, ?, ?, 1)`,
        [cleanEmail, cleanName, hash, params.role]
      );
      return {
        id: Number(res.insertId),
        email: cleanEmail,
        name: cleanName,
        role: params.role,
        isActive: true,
        lastLoginAt: null,
        createdAt: new Date().toISOString(),
      };
    }

    const store = readLocalPreviewStore();
    if (store.admins.some((a) => a.email === cleanEmail)) {
      const err = new Error('An admin account with this email already exists.') as Error & { statusCode?: number };
      err.statusCode = 409;
      throw err;
    }
    const nextId = store.admins.reduce((max, a) => Math.max(max, a.id), 0) + 1;
    const createdAt = new Date().toISOString();
    const newAdmin = {
      id: nextId,
      email: cleanEmail,
      name: cleanName,
      passwordHash: hash,
      role: params.role,
      isActive: true,
      lastLoginAt: null,
      createdAt,
    };
    store.admins.push(newAdmin);
    writeLocalPreviewStore(store);
    return {
      id: newAdmin.id,
      email: newAdmin.email,
      name: newAdmin.name,
      role: newAdmin.role,
      isActive: newAdmin.isActive,
      lastLoginAt: newAdmin.lastLoginAt,
      createdAt: newAdmin.createdAt,
    };
  },

  async updateAdminAccount(params: {
    targetAdminId: number;
    actorAdminId: number;
    name?: string;
    role?: AdminRole;
    isActive?: boolean;
    newPassword?: string;
  }): Promise<AdminUserRecord> {
    if (params.targetAdminId === params.actorAdminId) {
      if (params.isActive === false) {
        const err = new Error('You cannot deactivate your own active Super Admin account.') as Error & { statusCode?: number };
        err.statusCode = 400;
        throw err;
      }
      if (params.role && params.role !== 'super_admin') {
        const err = new Error('You cannot remove your own Super Admin role.') as Error & { statusCode?: number };
        err.statusCode = 400;
        throw err;
      }
    }

    if (useMysql()) {
      const rows = await executeQuery<RowDataPacket[]>(
        'SELECT id, email, name, role, is_active, last_login_at, created_at FROM admin_users WHERE id = ? LIMIT 1',
        [params.targetAdminId]
      );
      const current = rows[0];
      if (!current) {
        const err = new Error('Admin account not found.') as Error & { statusCode?: number };
        err.statusCode = 404;
        throw err;
      }

      const nextRole = params.role || (current.role as AdminRole);
      const nextActive = params.isActive !== undefined ? params.isActive : Boolean(current.is_active);
      const nextName = params.name !== undefined ? params.name.trim() : String(current.name);

      if (current.role === 'super_admin' && Boolean(current.is_active) && (nextRole !== 'super_admin' || !nextActive)) {
        const [cntRows] = await executeQuery<RowDataPacket[]>(
          "SELECT COUNT(*) AS cnt FROM admin_users WHERE role = 'super_admin' AND is_active = 1"
        );
        if (Number(cntRows?.cnt || 0) <= 1) {
          const err = new Error('Cannot deactivate or demote the last active Super Admin.') as Error & { statusCode?: number };
          err.statusCode = 400;
          throw err;
        }
      }

      if (params.newPassword) {
        const nextHash = await bcrypt.hash(params.newPassword, 12);
        await executeMutation(
          `UPDATE admin_users
           SET name = ?, role = ?, is_active = ?, password_hash = ?, updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [nextName, nextRole, nextActive ? 1 : 0, nextHash, params.targetAdminId]
        );
      } else {
        await executeMutation(
          `UPDATE admin_users
           SET name = ?, role = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [nextName, nextRole, nextActive ? 1 : 0, params.targetAdminId]
        );
      }

      if (!nextActive || params.newPassword) {
        await executeMutation('DELETE FROM admin_sessions WHERE admin_id = ?', [params.targetAdminId]);
      }

      return {
        id: Number(current.id),
        email: String(current.email),
        name: nextName,
        role: nextRole,
        isActive: nextActive,
        lastLoginAt: current.last_login_at ? new Date(current.last_login_at).toISOString() : null,
        createdAt: current.created_at ? new Date(current.created_at).toISOString() : new Date().toISOString(),
      };
    }

    const store = readLocalPreviewStore();
    const target = store.admins.find((a) => a.id === params.targetAdminId);
    if (!target) {
      const err = new Error('Admin account not found.') as Error & { statusCode?: number };
      err.statusCode = 404;
      throw err;
    }
    if (params.name !== undefined) target.name = params.name.trim();
    if (params.role !== undefined) target.role = params.role;
    if (params.isActive !== undefined) target.isActive = params.isActive;
    if (params.newPassword) target.passwordHash = await bcrypt.hash(params.newPassword, 12);
    if (!target.isActive || params.newPassword) {
      store.sessions = store.sessions.filter((s) => s.adminId !== target.id);
    }
    writeLocalPreviewStore(store);
    return {
      id: target.id,
      email: target.email,
      name: target.name,
      role: target.role,
      isActive: target.isActive,
      lastLoginAt: target.lastLoginAt,
      createdAt: target.createdAt,
    };
  },

  async deleteAdminAccount(params: { targetAdminId: number; actorAdminId: number }): Promise<{ id: number; email: string }> {
    if (params.targetAdminId === params.actorAdminId) {
      const err = new Error('You cannot delete your own currently signed-in admin account.') as Error & { statusCode?: number };
      err.statusCode = 400;
      throw err;
    }

    if (useMysql()) {
      const rows = await executeQuery<RowDataPacket[]>(
        'SELECT id, email, role, is_active FROM admin_users WHERE id = ? LIMIT 1',
        [params.targetAdminId]
      );
      const current = rows[0];
      if (!current) {
        const err = new Error('Admin account not found.') as Error & { statusCode?: number };
        err.statusCode = 404;
        throw err;
      }

      if (current.role === 'super_admin' && Boolean(current.is_active)) {
        const [cntRows] = await executeQuery<RowDataPacket[]>(
          "SELECT COUNT(*) AS cnt FROM admin_users WHERE role = 'super_admin' AND is_active = 1"
        );
        if (Number(cntRows?.cnt || 0) <= 1) {
          const err = new Error('Cannot delete the last active Super Admin account.') as Error & { statusCode?: number };
          err.statusCode = 400;
          throw err;
        }
      }

      await executeMutation('DELETE FROM admin_users WHERE id = ?', [params.targetAdminId]);
      return { id: Number(current.id), email: String(current.email) };
    }

    const store = readLocalPreviewStore();
    const target = store.admins.find((a) => a.id === params.targetAdminId);
    if (!target) {
      const err = new Error('Admin account not found.') as Error & { statusCode?: number };
      err.statusCode = 404;
      throw err;
    }
    store.admins = store.admins.filter((a) => a.id !== params.targetAdminId);
    store.sessions = store.sessions.filter((s) => s.adminId !== params.targetAdminId);
    writeLocalPreviewStore(store);
    return { id: target.id, email: target.email };
  },

  async logAdminActivity(params: {
    adminId: number | null;
    adminEmail: string;
    action: string;
    entityType: string;
    entityId?: string | null;
    details?: Record<string, unknown>;
    ipAddress?: string | null;
  }): Promise<void> {
    if (useMysql()) {
      await executeMutation(
        `INSERT INTO admin_activity_logs (admin_id, admin_email, action, entity_type, entity_id, details_json, ip_address)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          params.adminId,
          params.adminEmail,
          params.action,
          params.entityType,
          params.entityId || null,
          JSON.stringify(params.details || {}),
          params.ipAddress || null,
        ]
      );
      return;
    }

    const store = readLocalPreviewStore();
    store.activityLogs.unshift({
      id: store.activityLogs.reduce((m, l) => Math.max(m, l.id), 0) + 1,
      adminId: params.adminId,
      adminEmail: params.adminEmail,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId || null,
      details: params.details || {},
      ipAddress: params.ipAddress || null,
      createdAt: new Date().toISOString(),
    });
    store.activityLogs = store.activityLogs.slice(0, 200);
    writeLocalPreviewStore(store);
  },

  async listAdminActivityLogs(limitCount = 40): Promise<AdminActivityLogRecord[]> {
    const safeLimit = Math.max(1, Math.min(200, Math.floor(limitCount)));
    if (useMysql()) {
      const rows = await executeQuery<RowDataPacket[]>(
        `SELECT id, admin_id, admin_email, action, entity_type, entity_id, details_json, ip_address, created_at
         FROM admin_activity_logs ORDER BY created_at DESC LIMIT ?`,
        [safeLimit]
      );
      return rows.map((r) => ({
        id: Number(r.id),
        adminId: r.admin_id ? Number(r.admin_id) : null,
        adminEmail: String(r.admin_email),
        action: String(r.action),
        entityType: String(r.entity_type),
        entityId: r.entity_id ? String(r.entity_id) : null,
        details: safeJsonParse<Record<string, unknown>>(r.details_json, {}),
        ipAddress: r.ip_address ? String(r.ip_address) : null,
        createdAt: toIso(r.created_at),
      }));
    }
    return readLocalPreviewStore().activityLogs.slice(0, safeLimit);
  },

  // ---------------------------------------------------------------------------
  // ADMIN OVERVIEW METRICS (100% Real Data)
  // ---------------------------------------------------------------------------
  async getOverviewStats() {
    if (useMysql()) {
      const [userCounts] = await executeQuery<RowDataPacket[]>(
        `SELECT
           COUNT(*) AS totalUsers,
           SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS activeUsers
         FROM users`
      );
      const [courseCounts] = await executeQuery<RowDataPacket[]>(
        `SELECT
           COUNT(*) AS totalCourses,
           SUM(CASE WHEN is_published = 1 THEN 1 ELSE 0 END) AS publishedCourses
         FROM courses`
      );
      const [lessonCounts] = await executeQuery<RowDataPacket[]>(
        `SELECT
           COUNT(*) AS totalLessons,
           SUM(CASE WHEN is_published = 1 THEN 1 ELSE 0 END) AS publishedLessons
         FROM lessons`
      );
      const [projectCounts] = await executeQuery<RowDataPacket[]>(
        `SELECT
           COUNT(*) AS totalProjects,
           SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS publishedProjects
         FROM projects`
      );
      const [quizCounts] = await executeQuery<RowDataPacket[]>(
        `SELECT
           (SELECT COUNT(*) FROM quizzes WHERE is_published = 1) AS publishedQuizzes,
           (SELECT COUNT(*) FROM quiz_attempts) AS totalQuizAttempts`
      );
      const [announcementCounts] = await executeQuery<RowDataPacket[]>(
        `SELECT COUNT(*) AS activeAnnouncements FROM announcements WHERE status = 'published'`
      );
      const [messageCounts] = await executeQuery<RowDataPacket[]>(
        `SELECT COUNT(*) AS unreadMessages FROM contact_messages WHERE status = 'new'`
      );
      const recentStudents = await executeQuery<RowDataPacket[]>(
        `SELECT id, name, email, status, xp, coins, level, streak, joined_at
         FROM users ORDER BY joined_at DESC LIMIT 6`
      );
      const recentProjectRows = await executeQuery<RowDataPacket[]>(
        `SELECT p.id, p.title, p.language, p.status, p.is_featured, p.updated_at,
                COALESCE(u.name, 'Student') AS authorName,
                COALESCE(ps.moderation_status, 'approved') AS moderationStatus
         FROM projects p
         LEFT JOIN users u ON u.id = p.user_id
         LEFT JOIN project_submissions ps ON ps.project_id = p.id
         ORDER BY p.updated_at DESC LIMIT 6`
      );
      const recentMessageRows = await executeQuery<RowDataPacket[]>(
        `SELECT id, name, email, topic, message, status, created_at
         FROM contact_messages ORDER BY created_at DESC LIMIT 6`
      );
      const recentLogs = await this.listAdminActivityLogs(12);
      const hpVersions = await this.listHomepageVersions();
      const publishedHp = hpVersions.find((v) => v.status === 'published');
      const draftHp = hpVersions.find((v) => v.status === 'draft');

      return {
        metrics: {
          totalStudents: Number(userCounts?.totalUsers || 0),
          activeStudents: Number(userCounts?.activeUsers || 0),
          totalCourses: Number(courseCounts?.totalCourses || 0),
          publishedCourses: Number(courseCounts?.publishedCourses || 0),
          totalLessons: Number(lessonCounts?.totalLessons || 0),
          publishedLessons: Number(lessonCounts?.publishedLessons || 0),
          totalProjects: Number(projectCounts?.totalProjects || 0),
          publishedProjects: Number(projectCounts?.publishedProjects || 0),
          publishedQuizzes: Number(quizCounts?.publishedQuizzes || 0),
          totalQuizAttempts: Number(quizCounts?.totalQuizAttempts || 0),
          activeAnnouncements: Number(announcementCounts?.activeAnnouncements || 0),
          unreadMessages: Number(messageCounts?.unreadMessages || 0),
        },
        contentStatus: {
          homepagePublishedVersion: publishedHp?.version || null,
          homepageHasDraft: Boolean(draftHp),
          homepageUpdatedAt: publishedHp?.publishedAt || publishedHp?.updatedAt || null,
        },
        recentRegistrations: recentStudents.map((s) => ({
          id: String(s.id),
          name: String(s.name),
          email: String(s.email),
          status: String(s.status),
          xp: Number(s.xp || 0),
          coins: Number(s.coins || 0),
          level: Number(s.level || 1),
          joinedAt: toIso(s.joined_at),
        })),
        recentProjects: recentProjectRows.map((p) => ({
          id: String(p.id),
          title: String(p.title),
          language: String(p.language || 'html'),
          authorName: String(p.authorName || 'Student'),
          status: String(p.status || 'published'),
          moderationStatus: String(p.moderationStatus || 'approved'),
          isFeatured: Boolean(p.is_featured),
          updatedAt: toIso(p.updated_at),
        })),
        recentMessages: recentMessageRows.map((m) => ({
          id: Number(m.id),
          name: String(m.name),
          email: String(m.email),
          topic: String(m.topic),
          message: String(m.message),
          status: String(m.status),
          createdAt: toIso(m.created_at),
        })),
        recentActivities: recentLogs,
        database: getDatabaseStatus(),
      };
    }

    const store = readLocalPreviewStore();
    const publishedHp = store.homepageVersions.find((v) => v.status === 'published');
    const draftHp = store.homepageVersions.find((v) => v.status === 'draft');

    return {
      metrics: {
        totalStudents: store.students.length,
        activeStudents: store.students.filter((s) => s.status === 'active').length,
        totalCourses: store.courses.length,
        publishedCourses: store.courses.filter((c) => c.isPublished).length,
        totalLessons: store.lessons.length,
        publishedLessons: store.lessons.filter((l) => l.isPublished).length,
        totalProjects: store.projects.length,
        publishedProjects: store.projects.filter((p) => p.status === 'published').length,
        publishedQuizzes: store.quizzes.filter((q) => q.isPublished).length,
        totalQuizAttempts: store.quizAttempts.length,
        activeAnnouncements: store.announcements.filter((a) => a.status === 'published').length,
        unreadMessages: store.contactMessages.filter((m) => m.status === 'new').length,
      },
      contentStatus: {
        homepagePublishedVersion: publishedHp?.version || null,
        homepageHasDraft: Boolean(draftHp),
        homepageUpdatedAt: publishedHp?.publishedAt || publishedHp?.updatedAt || null,
      },
      recentRegistrations: [...store.students]
        .sort((a, b) => new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime())
        .slice(0, 6),
      recentProjects: [...store.projects]
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .slice(0, 6)
        .map((p) => ({
          id: p.id,
          title: p.title,
          language: p.language,
          authorName: p.authorName || 'Student',
          status: p.status,
          moderationStatus: p.moderationStatus,
          isFeatured: p.isFeatured,
          updatedAt: p.updatedAt,
        })),
      recentMessages: [...store.contactMessages]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 6)
        .map((m) => ({
          id: m.id,
          name: m.name,
          email: m.email,
          topic: m.topic,
          message: m.message,
          status: m.status,
          createdAt: m.createdAt,
        })),
      recentActivities: store.activityLogs.slice(0, 12),
      database: getDatabaseStatus(),
    };
  },

  // ---------------------------------------------------------------------------
  // HOMEPAGE CMS (DRAFT / PREVIEW / PUBLISH / UNPUBLISH / VERSION RESTORE)
  // ---------------------------------------------------------------------------
  async getPublishedHomepage(): Promise<HomepageContentData> {
    if (useMysql()) {
      const rows = await executeQuery<RowDataPacket[]>(
        `SELECT content_json FROM homepage_content
         WHERE status = 'published' ORDER BY version DESC LIMIT 1`
      );
      if (rows[0]?.content_json) {
        return safeJsonParse<HomepageContentData>(rows[0].content_json, DEFAULT_HOMEPAGE_CONTENT);
      }
      return DEFAULT_HOMEPAGE_CONTENT;
    }

    const store = readLocalPreviewStore();
    const published = store.homepageVersions
      .filter((v) => v.status === 'published')
      .sort((a, b) => b.version - a.version)[0];
    return published ? published.content : DEFAULT_HOMEPAGE_CONTENT;
  },

  async listHomepageVersions(): Promise<HomepageVersionRecord[]> {
    if (useMysql()) {
      const rows = await executeQuery<RowDataPacket[]>(
        `SELECT id, version, status, content_json, notes, created_by, published_by, published_at, created_at, updated_at
         FROM homepage_content ORDER BY version DESC LIMIT 30`
      );
      return rows.map((r) => ({
        id: Number(r.id),
        version: Number(r.version),
        status: r.status as HomepageVersionRecord['status'],
        content: safeJsonParse<HomepageContentData>(r.content_json, DEFAULT_HOMEPAGE_CONTENT),
        notes: String(r.notes || ''),
        createdBy: r.created_by ? String(r.created_by) : null,
        publishedBy: r.published_by ? String(r.published_by) : null,
        publishedAt: toNullableIso(r.published_at),
        createdAt: toIso(r.created_at),
        updatedAt: toIso(r.updated_at),
      }));
    }

    return [...readLocalPreviewStore().homepageVersions].sort((a, b) => b.version - a.version);
  },

  async getHomepageVersionById(versionId: number): Promise<HomepageVersionRecord | null> {
    const versions = await this.listHomepageVersions();
    return versions.find((v) => v.id === versionId) || null;
  },

  async saveHomepageDraft(params: {
    content: HomepageContentData;
    notes: string;
    adminEmail: string;
  }): Promise<HomepageVersionRecord> {
    if (useMysql()) {
      return withMysqlTransaction(async (conn) => {
        const [draftRows] = await conn.execute<RowDataPacket[]>(
          `SELECT id, version FROM homepage_content WHERE status = 'draft' ORDER BY version DESC LIMIT 1`
        );
        if (draftRows[0]) {
          await conn.execute(
            `UPDATE homepage_content SET content_json = ?, notes = ?, created_by = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
            [JSON.stringify(params.content), params.notes, params.adminEmail, draftRows[0].id]
          );
          const [updated] = await conn.execute<RowDataPacket[]>(
            `SELECT * FROM homepage_content WHERE id = ?`,
            [draftRows[0].id]
          );
          const r = updated[0];
          return {
            id: Number(r.id),
            version: Number(r.version),
            status: 'draft',
            content: params.content,
            notes: params.notes,
            createdBy: params.adminEmail,
            publishedBy: null,
            publishedAt: null,
            createdAt: toIso(r.created_at),
            updatedAt: toIso(r.updated_at),
          };
        }

        const [maxVerRows] = await conn.execute<RowDataPacket[]>(
          `SELECT COALESCE(MAX(version), 0) AS maxVer FROM homepage_content`
        );
        const nextVer = Number(maxVerRows[0]?.maxVer || 0) + 1;
        const [ins] = await conn.execute<any>(
          `INSERT INTO homepage_content (version, status, content_json, notes, created_by)
           VALUES (?, 'draft', ?, ?, ?)`,
          [nextVer, JSON.stringify(params.content), params.notes, params.adminEmail]
        );
        const now = new Date().toISOString();
        return {
          id: Number(ins.insertId),
          version: nextVer,
          status: 'draft',
          content: params.content,
          notes: params.notes,
          createdBy: params.adminEmail,
          publishedBy: null,
          publishedAt: null,
          createdAt: now,
          updatedAt: now,
        };
      });
    }

    const store = readLocalPreviewStore();
    const now = new Date().toISOString();
    const existingDraft = store.homepageVersions.find((v) => v.status === 'draft');
    if (existingDraft) {
      existingDraft.content = params.content;
      existingDraft.notes = params.notes;
      existingDraft.createdBy = params.adminEmail;
      existingDraft.updatedAt = now;
      writeLocalPreviewStore(store);
      return existingDraft;
    }

    const nextVer = store.homepageVersions.reduce((m, v) => Math.max(m, v.version), 0) + 1;
    const nextId = store.homepageVersions.reduce((m, v) => Math.max(m, v.id), 0) + 1;
    const created: HomepageVersionRecord = {
      id: nextId,
      version: nextVer,
      status: 'draft',
      content: params.content,
      notes: params.notes,
      createdBy: params.adminEmail,
      publishedBy: null,
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    store.homepageVersions.push(created);
    writeLocalPreviewStore(store);
    return created;
  },

  async publishHomepageVersion(params: {
    versionId?: number;
    content?: HomepageContentData;
    notes?: string;
    adminEmail: string;
  }): Promise<HomepageVersionRecord> {
    let targetId = params.versionId;
    if (!targetId && params.content) {
      const savedDraft = await this.saveHomepageDraft({
        content: params.content,
        notes: params.notes || 'Published from Admin CMS',
        adminEmail: params.adminEmail,
      });
      targetId = savedDraft.id;
    }

    if (useMysql()) {
      return withMysqlTransaction(async (conn) => {
        if (!targetId) {
          const [draftRows] = await conn.execute<RowDataPacket[]>(
            `SELECT id FROM homepage_content WHERE status = 'draft' ORDER BY version DESC LIMIT 1`
          );
          if (!draftRows[0]) {
            throw new Error('No draft version available to publish.');
          }
          targetId = Number(draftRows[0].id);
        }

        await conn.execute(
          `UPDATE homepage_content SET status = 'archived' WHERE status = 'published'`
        );
        if (params.content) {
          await conn.execute(
            `UPDATE homepage_content
             SET status = 'published', content_json = ?, notes = ?, published_by = ?, published_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
              JSON.stringify(params.content),
              params.notes || 'Published version',
              params.adminEmail,
              targetId,
            ]
          );
        } else {
          await conn.execute(
            `UPDATE homepage_content
             SET status = 'published', published_by = ?, published_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [params.adminEmail, targetId]
          );
        }

        const [rows] = await conn.execute<RowDataPacket[]>(
          `SELECT * FROM homepage_content WHERE id = ?`,
          [targetId]
        );
        const r = rows[0];
        if (!r) throw new Error('Homepage version not found.');
        return {
          id: Number(r.id),
          version: Number(r.version),
          status: 'published',
          content: safeJsonParse<HomepageContentData>(r.content_json, DEFAULT_HOMEPAGE_CONTENT),
          notes: String(r.notes || ''),
          createdBy: r.created_by ? String(r.created_by) : null,
          publishedBy: r.published_by ? String(r.published_by) : null,
          publishedAt: toNullableIso(r.published_at),
          createdAt: toIso(r.created_at),
          updatedAt: toIso(r.updated_at),
        };
      });
    }

    const store = readLocalPreviewStore();
    const now = new Date().toISOString();
    const target = targetId
      ? store.homepageVersions.find((v) => v.id === targetId)
      : store.homepageVersions.find((v) => v.status === 'draft');
    if (!target) {
      throw new Error('Homepage version not found.');
    }
    store.homepageVersions.forEach((v) => {
      if (v.status === 'published') v.status = 'archived';
    });
    if (params.content) target.content = params.content;
    if (params.notes) target.notes = params.notes;
    target.status = 'published';
    target.publishedBy = params.adminEmail;
    target.publishedAt = now;
    target.updatedAt = now;
    writeLocalPreviewStore(store);
    return target;
  },

  async unpublishHomepage(): Promise<void> {
    if (useMysql()) {
      await executeMutation(
        `UPDATE homepage_content SET status = 'archived' WHERE status = 'published'`
      );
      return;
    }
    const store = readLocalPreviewStore();
    store.homepageVersions.forEach((v) => {
      if (v.status === 'published') v.status = 'archived';
    });
    writeLocalPreviewStore(store);
  },

  async restoreHomepageVersion(versionId: number, adminEmail: string): Promise<HomepageVersionRecord> {
    const target = await this.getHomepageVersionById(versionId);
    if (!target) {
      throw new Error('Requested version does not exist.');
    }
    return this.saveHomepageDraft({
      content: target.content,
      notes: `Restored from v${target.version}`,
      adminEmail,
    });
  },

  // ---------------------------------------------------------------------------
  // NAVIGATION & FOOTER
  // ---------------------------------------------------------------------------
  async listNavigationItems(onlyEnabled = false): Promise<NavigationItemRecord[]> {
    if (useMysql()) {
      const sql = onlyEnabled
        ? `SELECT * FROM navigation_items WHERE is_enabled = 1 ORDER BY location ASC, sort_order ASC, id ASC`
        : `SELECT * FROM navigation_items ORDER BY location ASC, sort_order ASC, id ASC`;
      const rows = await executeQuery<RowDataPacket[]>(sql);
      return rows.map((r) => ({
        id: Number(r.id),
        location: r.location as NavigationLocation,
        label: String(r.label),
        href: String(r.href),
        icon: String(r.icon || 'Link'),
        highlight: Boolean(r.highlight),
        sortOrder: Number(r.sort_order || 0),
        isEnabled: Boolean(r.is_enabled),
        isExternal: Boolean(r.is_external),
      }));
    }

    const items = readLocalPreviewStore().navigationItems;
    const filtered = onlyEnabled ? items.filter((i) => i.isEnabled) : items;
    return [...filtered].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  },

  async upsertNavigationItem(item: Partial<NavigationItemRecord> & {
    location: NavigationLocation;
    label: string;
    href: string;
  }): Promise<NavigationItemRecord> {
    if (useMysql()) {
      if (item.id) {
        await executeMutation(
          `UPDATE navigation_items
           SET location = ?, label = ?, href = ?, icon = ?, highlight = ?, sort_order = ?, is_enabled = ?, is_external = ?
           WHERE id = ?`,
          [
            item.location,
            item.label,
            item.href,
            item.icon || 'Link',
            item.highlight ? 1 : 0,
            item.sortOrder ?? 0,
            item.isEnabled !== false ? 1 : 0,
            item.isExternal ? 1 : 0,
            item.id,
          ]
        );
        return {
          id: item.id,
          location: item.location,
          label: item.label,
          href: item.href,
          icon: item.icon || 'Link',
          highlight: Boolean(item.highlight),
          sortOrder: item.sortOrder ?? 0,
          isEnabled: item.isEnabled !== false,
          isExternal: Boolean(item.isExternal),
        };
      }

      const res = await executeMutation(
        `INSERT INTO navigation_items (location, label, href, icon, highlight, sort_order, is_enabled, is_external)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          item.location,
          item.label,
          item.href,
          item.icon || 'Link',
          item.highlight ? 1 : 0,
          item.sortOrder ?? 99,
          item.isEnabled !== false ? 1 : 0,
          item.isExternal ? 1 : 0,
        ]
      );
      return {
        id: Number(res.insertId),
        location: item.location,
        label: item.label,
        href: item.href,
        icon: item.icon || 'Link',
        highlight: Boolean(item.highlight),
        sortOrder: item.sortOrder ?? 99,
        isEnabled: item.isEnabled !== false,
        isExternal: Boolean(item.isExternal),
      };
    }

    const store = readLocalPreviewStore();
    if (item.id) {
      const idx = store.navigationItems.findIndex((n) => n.id === item.id);
      if (idx >= 0) {
        store.navigationItems[idx] = {
          ...store.navigationItems[idx],
          ...item,
          id: item.id,
        };
        writeLocalPreviewStore(store);
        return store.navigationItems[idx];
      }
    }
    const nextId = store.navigationItems.reduce((m, n) => Math.max(m, n.id), 0) + 1;
    const created: NavigationItemRecord = {
      id: nextId,
      location: item.location,
      label: item.label,
      href: item.href,
      icon: item.icon || 'Link',
      highlight: Boolean(item.highlight),
      sortOrder: item.sortOrder ?? nextId,
      isEnabled: item.isEnabled !== false,
      isExternal: Boolean(item.isExternal),
    };
    store.navigationItems.push(created);
    writeLocalPreviewStore(store);
    return created;
  },

  async deleteNavigationItem(id: number): Promise<void> {
    if (useMysql()) {
      await executeMutation('DELETE FROM navigation_items WHERE id = ?', [id]);
      return;
    }
    const store = readLocalPreviewStore();
    store.navigationItems = store.navigationItems.filter((n) => n.id !== id);
    writeLocalPreviewStore(store);
  },

  async reorderNavigationItems(orderedIds: number[]): Promise<void> {
    if (useMysql()) {
      await withMysqlTransaction(async (conn) => {
        for (let i = 0; i < orderedIds.length; i++) {
          await conn.execute('UPDATE navigation_items SET sort_order = ? WHERE id = ?', [
            i + 1,
            orderedIds[i],
          ]);
        }
      });
      return;
    }
    const store = readLocalPreviewStore();
    orderedIds.forEach((id, idx) => {
      const item = store.navigationItems.find((n) => n.id === id);
      if (item) item.sortOrder = idx + 1;
    });
    writeLocalPreviewStore(store);
  },

  async getFooterContent(): Promise<FooterContentRecord> {
    if (useMysql()) {
      const rows = await executeQuery<RowDataPacket[]>(
        `SELECT * FROM footer_content WHERE status = 'published' ORDER BY version DESC LIMIT 1`
      );
      const r = rows[0];
      if (!r) return DEFAULT_FOOTER_CONTENT;
      return {
        brandTagline: String(r.brand_tagline),
        editionBadge: String(r.edition_badge),
        mottoText: String(r.motto_text),
        copyrightText: String(r.copyright_text),
        supportEmail: String(r.support_email),
        legalNote: String(r.legal_note),
        socialLinks: safeJsonParse(r.social_links_json, []),
      };
    }
    return readLocalPreviewStore().footer;
  },

  async updateFooterContent(footer: FooterContentRecord): Promise<FooterContentRecord> {
    if (useMysql()) {
      const rows = await executeQuery<RowDataPacket[]>(
        `SELECT id FROM footer_content ORDER BY id DESC LIMIT 1`
      );
      if (rows[0]) {
        await executeMutation(
          `UPDATE footer_content
           SET brand_tagline = ?, edition_badge = ?, motto_text = ?, copyright_text = ?, support_email = ?, legal_note = ?, social_links_json = ?, status = 'published'
           WHERE id = ?`,
          [
            footer.brandTagline,
            footer.editionBadge,
            footer.mottoText,
            footer.copyrightText,
            footer.supportEmail,
            footer.legalNote,
            JSON.stringify(footer.socialLinks || []),
            rows[0].id,
          ]
        );
      } else {
        await executeMutation(
          `INSERT INTO footer_content (brand_tagline, edition_badge, motto_text, copyright_text, support_email, legal_note, social_links_json, status, version)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'published', 1)`,
          [
            footer.brandTagline,
            footer.editionBadge,
            footer.mottoText,
            footer.copyrightText,
            footer.supportEmail,
            footer.legalNote,
            JSON.stringify(footer.socialLinks || []),
          ]
        );
      }
      return footer;
    }

    const store = readLocalPreviewStore();
    store.footer = footer;
    writeLocalPreviewStore(store);
    return footer;
  },

  // ---------------------------------------------------------------------------
  // COURSES
  // ---------------------------------------------------------------------------
  async listCourses(onlyPublished = false): Promise<CmsCourseRecord[]> {
    if (useMysql()) {
      const sql = onlyPublished
        ? `SELECT * FROM courses WHERE is_published = 1 ORDER BY sort_order ASC, name ASC`
        : `SELECT * FROM courses ORDER BY sort_order ASC, name ASC`;
      const rows = await executeQuery<RowDataPacket[]>(sql);
      return rows.map((r) => ({
        id: String(r.id),
        slug: String(r.slug),
        name: String(r.name),
        shortDesc: String(r.short_desc),
        description: String(r.description),
        category: String(r.category || 'Programming'),
        difficulty: r.difficulty as CmsCourseRecord['difficulty'],
        thumbnailUrl: String(r.thumbnail_url || ''),
        color: String(r.color || '#4f46e5'),
        badgeBg: String(r.badge_bg || ''),
        iconName: String(r.icon_name || 'Code'),
        lessonCount: Number(r.lesson_count || 0),
        sortOrder: Number(r.sort_order || 0),
        isPublished: Boolean(r.is_published),
        isPopular: Boolean(r.is_popular),
        videoEmbedUrl: String(r.video_embed_url || ''),
      }));
    }

    const courses = readLocalPreviewStore().courses;
    const filtered = onlyPublished ? courses.filter((c) => c.isPublished) : courses;
    return [...filtered].sort((a, b) => a.sortOrder - b.sortOrder);
  },

  async upsertCourse(course: CmsCourseRecord): Promise<CmsCourseRecord> {
    if (useMysql()) {
      await executeMutation(
        `INSERT INTO courses (id, slug, name, short_desc, description, category, difficulty, thumbnail_url, color, badge_bg, icon_name, lesson_count, sort_order, is_published, is_popular, video_embed_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           slug = VALUES(slug), name = VALUES(name), short_desc = VALUES(short_desc),
           description = VALUES(description), category = VALUES(category), difficulty = VALUES(difficulty),
           thumbnail_url = VALUES(thumbnail_url), color = VALUES(color), badge_bg = VALUES(badge_bg),
           icon_name = VALUES(icon_name), lesson_count = VALUES(lesson_count), sort_order = VALUES(sort_order),
           is_published = VALUES(is_published), is_popular = VALUES(is_popular), video_embed_url = VALUES(video_embed_url)`,
        [
          course.id,
          course.slug || course.id,
          course.name,
          course.shortDesc,
          course.description,
          course.category || 'Programming',
          course.difficulty,
          course.thumbnailUrl || '',
          course.color || '#4f46e5',
          course.badgeBg || 'bg-indigo-500/10 text-indigo-600 border-indigo-500/20',
          course.iconName || 'Code',
          course.lessonCount ?? 0,
          course.sortOrder ?? 99,
          course.isPublished ? 1 : 0,
          course.isPopular ? 1 : 0,
          course.videoEmbedUrl || '',
        ]
      );
      return course;
    }

    const store = readLocalPreviewStore();
    const idx = store.courses.findIndex((c) => c.id === course.id);
    if (idx >= 0) {
      store.courses[idx] = course;
    } else {
      store.courses.push(course);
    }
    writeLocalPreviewStore(store);
    return course;
  },

  async deleteCourse(courseId: string): Promise<void> {
    if (useMysql()) {
      await executeMutation('DELETE FROM courses WHERE id = ?', [courseId]);
      return;
    }
    const store = readLocalPreviewStore();
    store.courses = store.courses.filter((c) => c.id !== courseId);
    store.lessons = store.lessons.filter((l) => l.courseId !== courseId);
    writeLocalPreviewStore(store);
  },

  async reorderCourses(orderedIds: string[]): Promise<void> {
    if (useMysql()) {
      await withMysqlTransaction(async (conn) => {
        for (let i = 0; i < orderedIds.length; i++) {
          await conn.execute('UPDATE courses SET sort_order = ? WHERE id = ?', [
            i + 1,
            orderedIds[i],
          ]);
        }
      });
      return;
    }
    const store = readLocalPreviewStore();
    orderedIds.forEach((id, idx) => {
      const c = store.courses.find((item) => item.id === id);
      if (c) c.sortOrder = idx + 1;
    });
    writeLocalPreviewStore(store);
  },

  // ---------------------------------------------------------------------------
  // LESSONS
  // ---------------------------------------------------------------------------
  async listLessons(filters?: {
    courseId?: string;
    onlyPublished?: boolean;
  }): Promise<CmsLessonRecord[]> {
    if (useMysql()) {
      const clauses: string[] = [];
      const params: unknown[] = [];
      if (filters?.courseId) {
        clauses.push('course_id = ?');
        params.push(filters.courseId);
      }
      if (filters?.onlyPublished) {
        clauses.push('is_published = 1');
      }
      const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
      const rows = await executeQuery<RowDataPacket[]>(
        `SELECT * FROM lessons ${whereSql} ORDER BY language_id ASC, order_index ASC`,
        params
      );
      return rows.map((r) => ({
        id: String(r.id),
        courseId: String(r.course_id),
        languageId: String(r.language_id),
        slug: String(r.slug),
        orderIndex: Number(r.order_index || 1),
        title: String(r.title),
        description: String(r.description),
        difficulty: r.difficulty as CmsLessonRecord['difficulty'],
        estimatedMinutes: Number(r.estimated_minutes || 10),
        whatIsIt: String(r.what_is_it),
        whyUseIt: String(r.why_use_it),
        syntax: String(r.syntax),
        exampleCode: String(r.example_code),
        cssCode: String(r.css_code || ''),
        jsCode: String(r.js_code || ''),
        expectedOutput: String(r.expected_output),
        explanation: String(r.explanation),
        importantNotes: safeJsonParse<string[]>(r.important_notes_json, []),
        commonMistakes: safeJsonParse<string[]>(r.common_mistakes_json, []),
        practice: safeJsonParse<Record<string, unknown> | null>(r.practice_json, null),
        quiz: safeJsonParse<Record<string, unknown> | null>(r.quiz_json, null),
        isPublished: Boolean(r.is_published),
      }));
    }

    let lessons = readLocalPreviewStore().lessons;
    if (filters?.courseId) {
      lessons = lessons.filter((l) => l.courseId === filters.courseId || l.languageId === filters.courseId);
    }
    if (filters?.onlyPublished) {
      lessons = lessons.filter((l) => l.isPublished);
    }
    return [...lessons].sort((a, b) => a.orderIndex - b.orderIndex);
  },

  async upsertLesson(lesson: CmsLessonRecord): Promise<CmsLessonRecord> {
    if (useMysql()) {
      await executeMutation(
        `INSERT INTO lessons (id, course_id, language_id, slug, order_index, title, description, difficulty, estimated_minutes, what_is_it, why_use_it, syntax, example_code, css_code, js_code, expected_output, explanation, important_notes_json, common_mistakes_json, practice_json, quiz_json, is_published)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           course_id = VALUES(course_id), language_id = VALUES(language_id), slug = VALUES(slug),
           order_index = VALUES(order_index), title = VALUES(title), description = VALUES(description),
           difficulty = VALUES(difficulty), estimated_minutes = VALUES(estimated_minutes),
           what_is_it = VALUES(what_is_it), why_use_it = VALUES(why_use_it), syntax = VALUES(syntax),
           example_code = VALUES(example_code), css_code = VALUES(css_code), js_code = VALUES(js_code),
           expected_output = VALUES(expected_output), explanation = VALUES(explanation),
           important_notes_json = VALUES(important_notes_json), common_mistakes_json = VALUES(common_mistakes_json),
           practice_json = VALUES(practice_json), quiz_json = VALUES(quiz_json), is_published = VALUES(is_published)`,
        [
          lesson.id,
          lesson.courseId || lesson.languageId,
          lesson.languageId,
          lesson.slug,
          lesson.orderIndex,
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
          lesson.quiz ? JSON.stringify(lesson.quiz) : null,
          lesson.isPublished ? 1 : 0,
        ]
      );
      return lesson;
    }

    const store = readLocalPreviewStore();
    const idx = store.lessons.findIndex((l) => l.id === lesson.id);
    if (idx >= 0) {
      store.lessons[idx] = lesson;
    } else {
      store.lessons.push(lesson);
    }
    writeLocalPreviewStore(store);
    return lesson;
  },

  async deleteLesson(lessonId: string): Promise<void> {
    if (useMysql()) {
      await executeMutation('DELETE FROM lessons WHERE id = ?', [lessonId]);
      return;
    }
    const store = readLocalPreviewStore();
    store.lessons = store.lessons.filter((l) => l.id !== lessonId);
    writeLocalPreviewStore(store);
  },

  async reorderLessons(orderedIds: string[]): Promise<void> {
    if (useMysql()) {
      await withMysqlTransaction(async (conn) => {
        for (let i = 0; i < orderedIds.length; i++) {
          await conn.execute('UPDATE lessons SET order_index = ? WHERE id = ?', [
            i + 1,
            orderedIds[i],
          ]);
        }
      });
      return;
    }
    const store = readLocalPreviewStore();
    orderedIds.forEach((id, idx) => {
      const l = store.lessons.find((item) => item.id === id);
      if (l) l.orderIndex = idx + 1;
    });
    writeLocalPreviewStore(store);
  },

  // ---------------------------------------------------------------------------
  // QUIZZES & QUESTIONS
  // ---------------------------------------------------------------------------
  async listQuizzes(onlyPublished = false): Promise<CmsQuizRecord[]> {
    if (useMysql()) {
      const whereSql = onlyPublished ? 'WHERE q.is_published = 1' : '';
      const rows = await executeQuery<RowDataPacket[]>(
        `SELECT q.*, COUNT(qq.id) AS questionCount
         FROM quizzes q
         LEFT JOIN quiz_questions qq ON qq.quiz_id = q.id
         ${whereSql}
         GROUP BY q.id
         ORDER BY q.title ASC`
      );
      return rows.map((r) => ({
        id: String(r.id),
        courseId: String(r.course_id),
        lessonId: r.lesson_id ? String(r.lesson_id) : null,
        title: String(r.title),
        slug: String(r.slug),
        description: String(r.description),
        difficulty: r.difficulty as CmsQuizRecord['difficulty'],
        timeLimitSec: Number(r.time_limit_sec || 30),
        totalMarks: Number(r.total_marks || 100),
        passingMarks: Number(r.passing_marks || 60),
        isPublished: Boolean(r.is_published),
        questionCount: Number(r.questionCount || 0),
      }));
    }

    const store = readLocalPreviewStore();
    const list = onlyPublished ? store.quizzes.filter((q) => q.isPublished) : store.quizzes;
    return list.map((q) => ({
      ...q,
      questionCount: store.quizQuestions.filter((qq) => qq.quizId === q.id).length,
    }));
  },

  async upsertQuiz(quiz: CmsQuizRecord): Promise<CmsQuizRecord> {
    if (useMysql()) {
      await executeMutation(
        `INSERT INTO quizzes (id, course_id, lesson_id, title, slug, description, difficulty, time_limit_sec, total_marks, passing_marks, is_published)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           course_id = VALUES(course_id), lesson_id = VALUES(lesson_id), title = VALUES(title),
           slug = VALUES(slug), description = VALUES(description), difficulty = VALUES(difficulty),
           time_limit_sec = VALUES(time_limit_sec), total_marks = VALUES(total_marks),
           passing_marks = VALUES(passing_marks), is_published = VALUES(is_published)`,
        [
          quiz.id,
          quiz.courseId,
          quiz.lessonId || null,
          quiz.title,
          quiz.slug || quiz.id,
          quiz.description,
          quiz.difficulty,
          quiz.timeLimitSec,
          quiz.totalMarks,
          quiz.passingMarks,
          quiz.isPublished ? 1 : 0,
        ]
      );
      return quiz;
    }

    const store = readLocalPreviewStore();
    const idx = store.quizzes.findIndex((q) => q.id === quiz.id);
    if (idx >= 0) store.quizzes[idx] = quiz;
    else store.quizzes.push(quiz);
    writeLocalPreviewStore(store);
    return quiz;
  },

  async deleteQuiz(quizId: string): Promise<void> {
    if (useMysql()) {
      await executeMutation('DELETE FROM quizzes WHERE id = ?', [quizId]);
      return;
    }
    const store = readLocalPreviewStore();
    store.quizzes = store.quizzes.filter((q) => q.id !== quizId);
    store.quizQuestions = store.quizQuestions.filter((qq) => qq.quizId !== quizId);
    writeLocalPreviewStore(store);
  },

  async listQuizQuestions(quizId: string): Promise<CmsQuizQuestionRecord[]> {
    if (useMysql()) {
      const rows = await executeQuery<RowDataPacket[]>(
        `SELECT * FROM quiz_questions WHERE quiz_id = ? ORDER BY sort_order ASC, id ASC`,
        [quizId]
      );
      return rows.map((r) => ({
        id: String(r.id),
        quizId: String(r.quiz_id),
        questionText: String(r.question_text),
        options: safeJsonParse<string[]>(r.options_json, []),
        correctIndex: Number(r.correct_index || 0),
        explanation: String(r.explanation || ''),
        marks: Number(r.marks || 1),
        sortOrder: Number(r.sort_order || 0),
      }));
    }
    return readLocalPreviewStore()
      .quizQuestions.filter((qq) => qq.quizId === quizId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  },

  async upsertQuizQuestion(q: CmsQuizQuestionRecord): Promise<CmsQuizQuestionRecord> {
    if (useMysql()) {
      await executeMutation(
        `INSERT INTO quiz_questions (id, quiz_id, question_text, options_json, correct_index, explanation, marks, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           question_text = VALUES(question_text), options_json = VALUES(options_json),
           correct_index = VALUES(correct_index), explanation = VALUES(explanation),
           marks = VALUES(marks), sort_order = VALUES(sort_order)`,
        [
          q.id,
          q.quizId,
          q.questionText,
          JSON.stringify(q.options),
          q.correctIndex,
          q.explanation,
          q.marks ?? 1,
          q.sortOrder ?? 0,
        ]
      );
      return q;
    }

    const store = readLocalPreviewStore();
    const idx = store.quizQuestions.findIndex((item) => item.id === q.id);
    if (idx >= 0) store.quizQuestions[idx] = q;
    else store.quizQuestions.push(q);
    writeLocalPreviewStore(store);
    return q;
  },

  async deleteQuizQuestion(questionId: string): Promise<void> {
    if (useMysql()) {
      await executeMutation('DELETE FROM quiz_questions WHERE id = ?', [questionId]);
      return;
    }
    const store = readLocalPreviewStore();
    store.quizQuestions = store.quizQuestions.filter((q) => q.id !== questionId);
    writeLocalPreviewStore(store);
  },

  async recordQuizAttempt(params: {
    quizId: string;
    userId: string | null;
    score: number;
    totalQuestions: number;
    correctCount: number;
    xpEarned: number;
    answers?: Record<string, unknown>;
  }): Promise<void> {
    if (useMysql()) {
      await executeMutation(
        `INSERT INTO quiz_attempts (quiz_id, user_id, score, total_questions, correct_count, xp_earned, answers_json)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          params.quizId,
          params.userId,
          params.score,
          params.totalQuestions,
          params.correctCount,
          params.xpEarned,
          JSON.stringify(params.answers || {}),
        ]
      );
      return;
    }

    const store = readLocalPreviewStore();
    store.quizAttempts.unshift({
      id: store.quizAttempts.reduce((m, a) => Math.max(m, a.id), 0) + 1,
      quizId: params.quizId,
      userId: params.userId,
      score: params.score,
      totalQuestions: params.totalQuestions,
      correctCount: params.correctCount,
      xpEarned: params.xpEarned,
      completedAt: new Date().toISOString(),
    });
    writeLocalPreviewStore(store);
  },

  // ---------------------------------------------------------------------------
  // STUDENTS & PROGRESS SYNC
  // ---------------------------------------------------------------------------
  async listStudents(params?: {
    search?: string;
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<{ items: StudentRecord[]; total: number }> {
    const page = Math.max(1, params?.page || 1);
    const limit = Math.max(1, Math.min(100, params?.limit || 20));
    const offset = (page - 1) * limit;
    const search = (params?.search || '').trim();
    const status = (params?.status || '').trim();

    if (useMysql()) {
      const clauses: string[] = [];
      const args: unknown[] = [];
      if (search) {
        clauses.push('(u.name LIKE ? OR u.email LIKE ? OR u.id LIKE ?)');
        args.push(`%${search}%`, `%${search}%`, `%${search}%`);
      }
      if (status && ['active', 'deactivated', 'restricted'].includes(status)) {
        clauses.push('u.status = ?');
        args.push(status);
      }
      const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
      const countRows = await executeQuery<RowDataPacket[]>(
        `SELECT COUNT(*) AS total FROM users u ${whereSql}`,
        args
      );
      const total = Number(countRows[0]?.total || 0);
      const rows = await executeQuery<RowDataPacket[]>(
        `SELECT u.id, u.firebase_uid, u.name, u.email, u.avatar, u.role, u.status,
                u.xp, u.coins, u.level, u.streak, u.last_active_date, u.joined_at,
                (SELECT COUNT(*) FROM user_progress up WHERE up.user_id = u.id AND up.status = 'completed') AS completedLessonsCount,
                (SELECT COUNT(*) FROM projects p WHERE p.user_id = u.id AND p.status != 'removed') AS projectsCount,
                (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.user_id = u.id) AS quizAttemptsCount
         FROM users u ${whereSql}
         ORDER BY u.joined_at DESC
         LIMIT ? OFFSET ?`,
        [...args, limit, offset]
      );
      return {
        total,
        items: rows.map((r) => ({
          id: String(r.id),
          firebaseUid: r.firebase_uid ? String(r.firebase_uid) : null,
          name: String(r.name),
          email: String(r.email),
          avatar: r.avatar ? String(r.avatar) : null,
          role: String(r.role || 'student'),
          status: (r.status || 'active') as StudentRecord['status'],
          xp: Number(r.xp || 0),
          coins: Number(r.coins || 0),
          level: Number(r.level || 1),
          streak: Number(r.streak || 0),
          lastActiveDate: r.last_active_date ? String(r.last_active_date) : null,
          joinedAt: toIso(r.joined_at),
          completedLessonsCount: Number(r.completedLessonsCount || 0),
          projectsCount: Number(r.projectsCount || 0),
          quizAttemptsCount: Number(r.quizAttemptsCount || 0),
        })),
      };
    }

    const store = readLocalPreviewStore();
    let list = store.students.map((s) => ({
      ...s,
      completedLessonsCount: store.userProgress.filter(
        (up) => up.userId === s.id && up.status === 'completed'
      ).length,
      projectsCount: store.projects.filter(
        (p) => p.userId === s.id && p.status !== 'removed'
      ).length,
      quizAttemptsCount: store.quizAttempts.filter((qa) => qa.userId === s.id).length,
    }));

    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q) ||
          s.id.toLowerCase().includes(q)
      );
    }
    if (status && ['active', 'deactivated', 'restricted'].includes(status)) {
      list = list.filter((s) => s.status === status);
    }
    list.sort((a, b) => new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime());
    return {
      total: list.length,
      items: list.slice(offset, offset + limit),
    };
  },

  async getStudentDetail(userId: string) {
    if (useMysql()) {
      const rows = await executeQuery<RowDataPacket[]>(
        `SELECT id, firebase_uid, name, email, avatar, role, status, xp, coins, level, streak, last_active_date, joined_at
         FROM users WHERE id = ? LIMIT 1`,
        [userId]
      );
      const s = rows[0];
      if (!s) return null;
      const progress = await executeQuery<RowDataPacket[]>(
        `SELECT lesson_id, course_id, status, xp_earned, completed_at
         FROM user_progress WHERE user_id = ? ORDER BY completed_at DESC LIMIT 100`,
        [userId]
      );
      const projects = await executeQuery<RowDataPacket[]>(
        `SELECT id, title, language, status, is_featured, updated_at
         FROM projects WHERE user_id = ? ORDER BY updated_at DESC LIMIT 50`,
        [userId]
      );
      const attempts = await executeQuery<RowDataPacket[]>(
        `SELECT quiz_id, score, total_questions, correct_count, xp_earned, completed_at
         FROM quiz_attempts WHERE user_id = ? ORDER BY completed_at DESC LIMIT 50`,
        [userId]
      );
      return {
        student: {
          id: String(s.id),
          firebaseUid: s.firebase_uid ? String(s.firebase_uid) : null,
          name: String(s.name),
          email: String(s.email),
          avatar: s.avatar ? String(s.avatar) : null,
          role: String(s.role || 'student'),
          status: s.status as StudentRecord['status'],
          xp: Number(s.xp || 0),
          coins: Number(s.coins || 0),
          level: Number(s.level || 1),
          streak: Number(s.streak || 0),
          lastActiveDate: s.last_active_date ? String(s.last_active_date) : null,
          joinedAt: toIso(s.joined_at),
        },
        completedLessons: progress.map((p) => ({
          lessonId: String(p.lesson_id),
          courseId: String(p.course_id),
          xpEarned: Number(p.xp_earned || 0),
          completedAt: toIso(p.completed_at),
        })),
        projects: projects.map((p) => ({
          id: String(p.id),
          title: String(p.title),
          language: String(p.language),
          status: String(p.status),
          isFeatured: Boolean(p.is_featured),
          updatedAt: toIso(p.updated_at),
        })),
        quizAttempts: attempts.map((a) => ({
          quizId: String(a.quiz_id),
          score: Number(a.score || 0),
          totalQuestions: Number(a.total_questions || 0),
          correctCount: Number(a.correct_count || 0),
          xpEarned: Number(a.xp_earned || 0),
          completedAt: toIso(a.completed_at),
        })),
      };
    }

    const store = readLocalPreviewStore();
    const s = store.students.find((u) => u.id === userId);
    if (!s) return null;
    return {
      student: s,
      completedLessons: store.userProgress.filter((up) => up.userId === userId),
      projects: store.projects.filter((p) => p.userId === userId),
      quizAttempts: store.quizAttempts.filter((qa) => qa.userId === userId),
    };
  },

  async updateStudentStatus(
    userId: string,
    status: 'active' | 'deactivated' | 'restricted'
  ): Promise<void> {
    if (useMysql()) {
      await executeMutation('UPDATE users SET status = ? WHERE id = ?', [status, userId]);
      return;
    }
    const store = readLocalPreviewStore();
    const target = store.students.find((s) => s.id === userId);
    if (target) {
      target.status = status;
      writeLocalPreviewStore(store);
    }
  },

  async syncStudentProfile(student: {
    id: string;
    firebaseUid?: string | null;
    name: string;
    email: string;
    avatar?: string | null;
    xp?: number;
    coins?: number;
    level?: number;
    streak?: number;
    lastActiveDate?: string | null;
  }): Promise<void> {
    if (!student.id || !student.email) return;
    if (useMysql()) {
      await executeMutation(
        `INSERT INTO users (id, firebase_uid, name, email, avatar, role, status, xp, coins, level, streak, last_active_date)
         VALUES (?, ?, ?, ?, ?, 'student', 'active', ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           firebase_uid = COALESCE(VALUES(firebase_uid), firebase_uid),
           name = VALUES(name),
           avatar = COALESCE(VALUES(avatar), avatar),
           xp = GREATEST(xp, VALUES(xp)),
           coins = GREATEST(coins, VALUES(coins)),
           level = GREATEST(level, VALUES(level)),
           streak = GREATEST(streak, VALUES(streak)),
           last_active_date = COALESCE(VALUES(last_active_date), last_active_date)`,
        [
          student.id,
          student.firebaseUid || student.id,
          student.name.slice(0, 120),
          student.email.toLowerCase().slice(0, 190),
          student.avatar || null,
          Math.max(0, Math.floor(student.xp || 0)),
          Math.max(0, Math.floor(student.coins || 0)),
          Math.max(1, Math.floor(student.level || 1)),
          Math.max(0, Math.floor(student.streak || 0)),
          student.lastActiveDate || null,
        ]
      );
      return;
    }

    const store = readLocalPreviewStore();
    const existing = store.students.find(
      (s) => s.id === student.id || s.email.toLowerCase() === student.email.toLowerCase()
    );
    const now = new Date().toISOString();
    if (existing) {
      existing.name = student.name;
      existing.avatar = student.avatar || existing.avatar;
      existing.xp = Math.max(existing.xp, student.xp || 0);
      existing.coins = Math.max(existing.coins, student.coins || 0);
      existing.level = Math.max(existing.level, student.level || 1);
      existing.streak = Math.max(existing.streak, student.streak || 0);
      existing.lastActiveDate = student.lastActiveDate || existing.lastActiveDate;
    } else {
      store.students.push({
        id: student.id,
        firebaseUid: student.firebaseUid || student.id,
        name: student.name,
        email: student.email.toLowerCase(),
        avatar: student.avatar || null,
        role: 'student',
        status: 'active',
        xp: student.xp || 0,
        coins: student.coins || 0,
        level: student.level || 1,
        streak: student.streak || 0,
        lastActiveDate: student.lastActiveDate || null,
        joinedAt: now,
      });
    }
    writeLocalPreviewStore(store);
  },

  async syncLessonProgress(params: {
    userId: string;
    lessonId: string;
    courseId: string;
    xpEarned: number;
  }): Promise<void> {
    if (useMysql()) {
      await executeMutation(
        `INSERT INTO user_progress (user_id, lesson_id, course_id, status, xp_earned, completed_at)
         VALUES (?, ?, ?, 'completed', ?, CURRENT_TIMESTAMP)
         ON DUPLICATE KEY UPDATE status = 'completed'`,
        [params.userId, params.lessonId, params.courseId, params.xpEarned]
      );
      return;
    }

    const store = readLocalPreviewStore();
    const exists = store.userProgress.some(
      (up) => up.userId === params.userId && up.lessonId === params.lessonId
    );
    if (!exists) {
      store.userProgress.push({
        userId: params.userId,
        lessonId: params.lessonId,
        courseId: params.courseId,
        status: 'completed',
        xpEarned: params.xpEarned,
        completedAt: new Date().toISOString(),
      });
      writeLocalPreviewStore(store);
    }
  },

  // ---------------------------------------------------------------------------
  // PROJECTS MODERATION & SYNC
  // ---------------------------------------------------------------------------
  async listProjects(params?: {
    search?: string;
    moderationStatus?: string;
  }): Promise<CmsProjectSubmissionRecord[]> {
    const search = (params?.search || '').trim();
    const mod = (params?.moderationStatus || '').trim();

    if (useMysql()) {
      const clauses: string[] = [];
      const args: unknown[] = [];
      if (search) {
        clauses.push('(p.title LIKE ? OR p.language LIKE ? OR COALESCE(u.name, \'\') LIKE ?)');
        args.push(`%${search}%`, `%${search}%`, `%${search}%`);
      }
      if (mod && ['pending', 'approved', 'rejected'].includes(mod)) {
        clauses.push('COALESCE(ps.moderation_status, \'approved\') = ?');
        args.push(mod);
      }
      const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
      const rows = await executeQuery<RowDataPacket[]>(
        `SELECT p.*, COALESCE(u.name, 'Student') AS authorName, COALESCE(u.email, '') AS authorEmail,
                COALESCE(ps.moderation_status, 'approved') AS moderationStatus,
                COALESCE(ps.reviewer_notes, '') AS reviewerNotes
         FROM projects p
         LEFT JOIN users u ON u.id = p.user_id
         LEFT JOIN project_submissions ps ON ps.project_id = p.id
         ${whereSql}
         ORDER BY p.is_featured DESC, p.updated_at DESC
         LIMIT 200`,
        args
      );
      return rows.map((r) => ({
        id: String(r.id),
        userId: String(r.user_id || ''),
        authorName: String(r.authorName || 'Student'),
        authorEmail: String(r.authorEmail || ''),
        title: String(r.title),
        description: String(r.description || ''),
        language: String(r.language || 'html'),
        files: safeJsonParse(r.files_json, []),
        status: r.status as CmsProjectSubmissionRecord['status'],
        moderationStatus: r.moderationStatus as CmsProjectSubmissionRecord['moderationStatus'],
        isFeatured: Boolean(r.is_featured),
        reviewerNotes: String(r.reviewerNotes || ''),
        createdAt: toIso(r.created_at),
        updatedAt: toIso(r.updated_at),
      }));
    }

    let list = readLocalPreviewStore().projects;
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.language.toLowerCase().includes(q) ||
          p.authorName.toLowerCase().includes(q)
      );
    }
    if (mod && ['pending', 'approved', 'rejected'].includes(mod)) {
      list = list.filter((p) => p.moderationStatus === mod);
    }
    return [...list].sort(
      (a, b) => Number(b.isFeatured) - Number(a.isFeatured) || new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  },

  async moderateProject(params: {
    projectId: string;
    moderationStatus: 'pending' | 'approved' | 'rejected';
    isFeatured: boolean;
    status?: 'draft' | 'published' | 'archived' | 'removed';
    reviewerId?: number | null;
    reviewerNotes?: string;
  }): Promise<void> {
    if (useMysql()) {
      await withMysqlTransaction(async (conn) => {
        const nextProjectStatus =
          params.status ||
          (params.moderationStatus === 'rejected' ? 'removed' : 'published');
        await conn.execute(
          `UPDATE projects SET status = ?, is_featured = ? WHERE id = ?`,
          [nextProjectStatus, params.isFeatured ? 1 : 0, params.projectId]
        );
        await conn.execute(
          `INSERT INTO project_submissions (id, project_id, moderation_status, reviewer_id, reviewer_notes, is_featured, reviewed_at)
           VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
           ON DUPLICATE KEY UPDATE
             moderation_status = VALUES(moderation_status),
             reviewer_id = VALUES(reviewer_id),
             reviewer_notes = VALUES(reviewer_notes),
             is_featured = VALUES(is_featured),
             reviewed_at = CURRENT_TIMESTAMP`,
          [
            `sub-${params.projectId}`,
            params.projectId,
            params.moderationStatus,
            params.reviewerId || null,
            params.reviewerNotes || '',
            params.isFeatured ? 1 : 0,
          ]
        );
      });
      return;
    }

    const store = readLocalPreviewStore();
    const p = store.projects.find((item) => item.id === params.projectId);
    if (p) {
      p.moderationStatus = params.moderationStatus;
      p.isFeatured = params.isFeatured;
      p.status =
        params.status ||
        (params.moderationStatus === 'rejected' ? 'removed' : 'published');
      p.reviewerNotes = params.reviewerNotes || '';
      p.updatedAt = new Date().toISOString();
      writeLocalPreviewStore(store);
    }
  },

  async syncStudentProject(params: {
    id: string;
    userId: string | null;
    authorName?: string;
    authorEmail?: string;
    title: string;
    description: string;
    language: string;
    files: Array<{ id: string; name: string; language: string; content: string; isEntry?: boolean }>;
  }): Promise<void> {
    if (useMysql()) {
      await executeMutation(
        `INSERT INTO projects (id, user_id, title, description, language, files_json, status, is_featured)
         VALUES (?, ?, ?, ?, ?, ?, 'published', 0)
         ON DUPLICATE KEY UPDATE
           title = VALUES(title), description = VALUES(description),
           language = VALUES(language), files_json = VALUES(files_json)`,
        [
          params.id,
          params.userId,
          params.title.slice(0, 200),
          params.description,
          params.language.slice(0, 32),
          JSON.stringify(params.files || []),
        ]
      );
      return;
    }

    const store = readLocalPreviewStore();
    const now = new Date().toISOString();
    const idx = store.projects.findIndex((p) => p.id === params.id);
    if (idx >= 0) {
      store.projects[idx] = {
        ...store.projects[idx],
        title: params.title,
        description: params.description,
        language: params.language,
        files: params.files,
        updatedAt: now,
      };
    } else {
      store.projects.unshift({
        id: params.id,
        userId: params.userId || '',
        authorName: params.authorName || 'Student',
        authorEmail: params.authorEmail || '',
        title: params.title,
        description: params.description,
        language: params.language,
        files: params.files,
        status: 'published',
        moderationStatus: 'approved',
        isFeatured: false,
        reviewerNotes: '',
        createdAt: now,
        updatedAt: now,
      });
    }
    writeLocalPreviewStore(store);
  },

  async deleteProject(projectId: string): Promise<void> {
    if (useMysql()) {
      await executeMutation('DELETE FROM projects WHERE id = ?', [projectId]);
      return;
    }
    const store = readLocalPreviewStore();
    store.projects = store.projects.filter((p) => p.id !== projectId);
    writeLocalPreviewStore(store);
  },

  // ---------------------------------------------------------------------------
  // GAME ZONE CONFIG & LEADERBOARDS
  // ---------------------------------------------------------------------------
  async getGameConfigs(): Promise<GameConfigOverride[]> {
    if (useMysql()) {
      const rows = await executeQuery<RowDataPacket[]>(
        `SELECT setting_value FROM site_settings WHERE setting_key = 'game_zone_configs' LIMIT 1`
      );
      if (rows[0]?.setting_value) {
        return safeJsonParse<GameConfigOverride[]>(rows[0].setting_value, DEFAULT_GAME_CONFIGS);
      }
      return DEFAULT_GAME_CONFIGS;
    }
    return readLocalPreviewStore().gameConfigs;
  },

  async saveGameConfigs(configs: GameConfigOverride[], adminEmail: string): Promise<GameConfigOverride[]> {
    if (useMysql()) {
      await executeMutation(
        `INSERT INTO site_settings (setting_key, setting_value, category, is_public, updated_by)
         VALUES ('game_zone_configs', ?, 'games', 1, ?)
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)`,
        [JSON.stringify(configs), adminEmail]
      );
      return configs;
    }
    const store = readLocalPreviewStore();
    store.gameConfigs = configs;
    writeLocalPreviewStore(store);
    return configs;
  },

  async getGameLeaderboard(limitCount = 30) {
    const safeLimit = Math.max(1, Math.min(100, limitCount));
    if (useMysql()) {
      const rows = await executeQuery<RowDataPacket[]>(
        `SELECT user_id, display_name, xp, coins, level, unlocked_level, games_played, games_won, weekly_xp, week_key, best_score, updated_at
         FROM game_profiles ORDER BY xp DESC LIMIT ?`,
        [safeLimit]
      );
      return rows.map((r) => ({
        userId: String(r.user_id),
        displayName: String(r.display_name),
        xp: Number(r.xp || 0),
        coins: Number(r.coins || 0),
        level: Number(r.level || 1),
        unlockedLevel: Number(r.unlocked_level || 1),
        gamesPlayed: Number(r.games_played || 0),
        gamesWon: Number(r.games_won || 0),
        weeklyXp: Number(r.weekly_xp || 0),
        weekKey: String(r.week_key || ''),
        bestScore: Number(r.best_score || 0),
        updatedAt: toIso(r.updated_at),
      }));
    }
    return [...readLocalPreviewStore().gameProfiles]
      .sort((a, b) => b.xp - a.xp)
      .slice(0, safeLimit);
  },

  // ---------------------------------------------------------------------------
  // ANNOUNCEMENTS
  // ---------------------------------------------------------------------------
  async listAnnouncements(): Promise<AnnouncementRecord[]> {
    if (useMysql()) {
      const rows = await executeQuery<RowDataPacket[]>(
        `SELECT * FROM announcements ORDER BY created_at DESC`
      );
      return rows.map((r) => ({
        id: Number(r.id),
        title: String(r.title),
        message: String(r.message),
        badgeText: String(r.badge_text || 'Update'),
        ctaLabel: String(r.cta_label || ''),
        ctaUrl: String(r.cta_url || ''),
        placement: r.placement as AnnouncementRecord['placement'],
        status: r.status as AnnouncementRecord['status'],
        scheduledAt: toNullableIso(r.scheduled_at),
        expiresAt: toNullableIso(r.expires_at),
        createdAt: toIso(r.created_at),
        updatedAt: toIso(r.updated_at),
      }));
    }
    return [...readLocalPreviewStore().announcements].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  async getActiveAnnouncements(placement?: 'homepage' | 'dashboard'): Promise<AnnouncementRecord[]> {
    const all = await this.listAnnouncements();
    const now = Date.now();
    return all.filter((a) => {
      const isPublishedOrDueScheduled =
        a.status === 'published' ||
        (a.status === 'scheduled' && a.scheduledAt && new Date(a.scheduledAt).getTime() <= now);
      if (!isPublishedOrDueScheduled) return false;
      if (a.expiresAt && new Date(a.expiresAt).getTime() < now) return false;
      if (placement && a.placement !== 'both' && a.placement !== placement) return false;
      return true;
    });
  },

  async upsertAnnouncement(
    item: Omit<AnnouncementRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: number },
    adminEmail: string
  ): Promise<AnnouncementRecord> {
    if (useMysql()) {
      if (item.id) {
        await executeMutation(
          `UPDATE announcements
           SET title = ?, message = ?, badge_text = ?, cta_label = ?, cta_url = ?, placement = ?, status = ?, scheduled_at = ?, expires_at = ?
           WHERE id = ?`,
          [
            item.title,
            item.message,
            item.badgeText || 'Update',
            item.ctaLabel || null,
            item.ctaUrl || null,
            item.placement,
            item.status,
            item.scheduledAt ? new Date(item.scheduledAt) : null,
            item.expiresAt ? new Date(item.expiresAt) : null,
            item.id,
          ]
        );
        const list = await this.listAnnouncements();
        return list.find((a) => a.id === item.id)!;
      }

      const res = await executeMutation(
        `INSERT INTO announcements (title, message, badge_text, cta_label, cta_url, placement, status, scheduled_at, expires_at, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          item.title,
          item.message,
          item.badgeText || 'Update',
          item.ctaLabel || null,
          item.ctaUrl || null,
          item.placement,
          item.status,
          item.scheduledAt ? new Date(item.scheduledAt) : null,
          item.expiresAt ? new Date(item.expiresAt) : null,
          adminEmail,
        ]
      );
      const list = await this.listAnnouncements();
      return list.find((a) => a.id === Number(res.insertId))!;
    }

    const store = readLocalPreviewStore();
    const now = new Date().toISOString();
    if (item.id) {
      const idx = store.announcements.findIndex((a) => a.id === item.id);
      if (idx >= 0) {
        store.announcements[idx] = {
          ...store.announcements[idx],
          ...item,
          id: item.id,
          updatedAt: now,
        };
        writeLocalPreviewStore(store);
        return store.announcements[idx];
      }
    }
    const nextId = store.announcements.reduce((m, a) => Math.max(m, a.id), 0) + 1;
    const created: AnnouncementRecord = {
      ...item,
      id: nextId,
      createdAt: now,
      updatedAt: now,
    };
    store.announcements.unshift(created);
    writeLocalPreviewStore(store);
    return created;
  },

  async deleteAnnouncement(id: number): Promise<void> {
    if (useMysql()) {
      await executeMutation('DELETE FROM announcements WHERE id = ?', [id]);
      return;
    }
    const store = readLocalPreviewStore();
    store.announcements = store.announcements.filter((a) => a.id !== id);
    writeLocalPreviewStore(store);
  },

  // ---------------------------------------------------------------------------
  // SEO & SITE SETTINGS
  // ---------------------------------------------------------------------------
  async getSeoOverrides(): Promise<SeoOverrideRecord[]> {
    if (useMysql()) {
      const rows = await executeQuery<RowDataPacket[]>(
        `SELECT setting_value FROM site_settings WHERE setting_key = 'seo_overrides' LIMIT 1`
      );
      if (rows[0]?.setting_value) {
        return safeJsonParse<SeoOverrideRecord[]>(rows[0].setting_value, DEFAULT_SEO_OVERRIDES);
      }
      return DEFAULT_SEO_OVERRIDES;
    }
    return readLocalPreviewStore().seoOverrides;
  },

  async upsertSeoOverride(
    record: SeoOverrideRecord,
    adminEmail: string
  ): Promise<SeoOverrideRecord[]> {
    const existing = await this.getSeoOverrides();
    const normalizedKey = record.routeKey.startsWith('/') ? record.routeKey : `/${record.routeKey}`;
    const nextRecord = { ...record, routeKey: normalizedKey };
    const updated = existing.some((s) => s.routeKey === normalizedKey)
      ? existing.map((s) => (s.routeKey === normalizedKey ? nextRecord : s))
      : [...existing, nextRecord];

    if (useMysql()) {
      await executeMutation(
        `INSERT INTO site_settings (setting_key, setting_value, category, is_public, updated_by)
         VALUES ('seo_overrides', ?, 'seo', 1, ?)
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)`,
        [JSON.stringify(updated), adminEmail]
      );
      return updated;
    }

    const store = readLocalPreviewStore();
    store.seoOverrides = updated;
    writeLocalPreviewStore(store);
    return updated;
  },

  async deleteSeoOverride(routeKey: string, adminEmail: string): Promise<SeoOverrideRecord[]> {
    const existing = await this.getSeoOverrides();
    const updated = existing.filter((s) => s.routeKey !== routeKey);
    if (useMysql()) {
      await executeMutation(
        `INSERT INTO site_settings (setting_key, setting_value, category, is_public, updated_by)
         VALUES ('seo_overrides', ?, 'seo', 1, ?)
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)`,
        [JSON.stringify(updated), adminEmail]
      );
      return updated;
    }
    const store = readLocalPreviewStore();
    store.seoOverrides = updated;
    writeLocalPreviewStore(store);
    return updated;
  },

  async getSiteSettings(publicOnly = false): Promise<Record<string, string>> {
    if (useMysql()) {
      const sql = publicOnly
        ? `SELECT setting_key, setting_value FROM site_settings WHERE is_public = 1 AND setting_key NOT IN ('seo_overrides', 'game_zone_configs')`
        : `SELECT setting_key, setting_value FROM site_settings WHERE setting_key NOT IN ('seo_overrides', 'game_zone_configs')`;
      const rows = await executeQuery<RowDataPacket[]>(sql);
      const out: Record<string, string> = {};
      rows.forEach((r) => {
        out[String(r.setting_key)] = String(r.setting_value);
      });
      return out;
    }

    const store = readLocalPreviewStore();
    const out: Record<string, string> = {};
    Object.entries(store.siteSettings).forEach(([k, v]) => {
      if (!publicOnly || v.isPublic) {
        out[k] = v.value;
      }
    });
    return out;
  },

  async upsertSiteSetting(
    key: string,
    value: string,
    category: string,
    isPublic: boolean,
    adminEmail: string
  ): Promise<void> {
    if (useMysql()) {
      await executeMutation(
        `INSERT INTO site_settings (setting_key, setting_value, category, is_public, updated_by)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), category = VALUES(category), is_public = VALUES(is_public), updated_by = VALUES(updated_by)`,
        [key, value, category, isPublic ? 1 : 0, adminEmail]
      );
      return;
    }
    const store = readLocalPreviewStore();
    store.siteSettings[key] = { value, category, isPublic };
    writeLocalPreviewStore(store);
  },

  // ---------------------------------------------------------------------------
  // CONTACT MESSAGES
  // ---------------------------------------------------------------------------
  async listContactMessages() {
    if (useMysql()) {
      const rows = await executeQuery<RowDataPacket[]>(
        `SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 100`
      );
      return rows.map((r) => ({
        id: Number(r.id),
        name: String(r.name),
        email: String(r.email),
        topic: String(r.topic),
        message: String(r.message),
        status: r.status as 'new' | 'read' | 'replied' | 'archived',
        adminNotes: String(r.admin_notes || ''),
        createdAt: toIso(r.created_at),
      }));
    }
    return readLocalPreviewStore().contactMessages;
  },

  async createContactMessage(params: {
    name: string;
    email: string;
    topic: string;
    message: string;
  }) {
    if (useMysql()) {
      await executeMutation(
        `INSERT INTO contact_messages (name, email, topic, message, status) VALUES (?, ?, ?, ?, 'new')`,
        [params.name.slice(0, 120), params.email.slice(0, 190), params.topic.slice(0, 120), params.message]
      );
      return;
    }
    const store = readLocalPreviewStore();
    store.contactMessages.unshift({
      id: store.contactMessages.reduce((m, c) => Math.max(m, c.id), 0) + 1,
      name: params.name,
      email: params.email,
      topic: params.topic,
      message: params.message,
      status: 'new',
      adminNotes: '',
      createdAt: new Date().toISOString(),
    });
    writeLocalPreviewStore(store);
  },

  async updateContactMessageStatus(
    id: number,
    status: 'new' | 'read' | 'replied' | 'archived',
    adminNotes = ''
  ) {
    if (useMysql()) {
      await executeMutation(
        `UPDATE contact_messages SET status = ?, admin_notes = ? WHERE id = ?`,
        [status, adminNotes, id]
      );
      return;
    }
    const store = readLocalPreviewStore();
    const target = store.contactMessages.find((m) => m.id === id);
    if (target) {
      target.status = status;
      target.adminNotes = adminNotes;
      writeLocalPreviewStore(store);
    }
  },

  async deleteContactMessage(id: number): Promise<void> {
    if (useMysql()) {
      await executeMutation('DELETE FROM contact_messages WHERE id = ?', [id]);
      return;
    }
    const store = readLocalPreviewStore();
    store.contactMessages = store.contactMessages.filter((m) => m.id !== id);
    writeLocalPreviewStore(store);
  },

  // ---------------------------------------------------------------------------
  // PUBLIC CMS BOOTSTRAP
  // ---------------------------------------------------------------------------
  async getPublicBootstrap(previewVersionId?: number) {
    let homepage = await this.getPublishedHomepage();
    let isPreview = false;

    if (previewVersionId && Number.isFinite(previewVersionId)) {
      const previewRecord = await this.getHomepageVersionById(previewVersionId);
      if (previewRecord) {
        homepage = previewRecord.content;
        isPreview = true;
      }
    }

    const [navigation, footer, announcements, seoOverrides, gameConfigs, courses, settings] =
      await Promise.all([
        this.listNavigationItems(true),
        this.getFooterContent(),
        this.getActiveAnnouncements(),
        this.getSeoOverrides(),
        this.getGameConfigs(),
        this.listCourses(true),
        this.getSiteSettings(true),
      ]);

    return {
      isPreview,
      homepage,
      navigation,
      footer,
      announcements,
      seoOverrides,
      gameConfigs,
      courses,
      settings,
    };
  },
};
