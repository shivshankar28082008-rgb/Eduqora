import type { RowDataPacket } from 'mysql2';
import {
  executeMutation,
  executeQuery,
  getDatabaseStatus,
} from '../config/database';

export interface HeroAdBannerPublic {
  id: number;
  title: string;
  altText: string;
  targetUrl: string;
  imageMime: string;
  imageSizeBytes: number;
  imageUrl: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface HeroAdBannerImageResult {
  mime: string;
  data: Buffer;
  updatedAtMs: number;
}

const MAX_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB strict decoded binary limit
const ALLOWED_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

let tableEnsured = false;

export const HERO_AD_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS \`hero_ad_banners\` (
  \`id\` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  \`title\` VARCHAR(120) NOT NULL DEFAULT '',
  \`alt_text\` VARCHAR(180) NOT NULL DEFAULT '',
  \`target_url\` VARCHAR(255) NOT NULL DEFAULT '#/courses',
  \`image_mime\` VARCHAR(40) NOT NULL,
  \`image_data\` LONGBLOB NOT NULL,
  \`image_size_bytes\` INT UNSIGNED NOT NULL DEFAULT 0,
  \`is_active\` TINYINT(1) NOT NULL DEFAULT 1,
  \`sort_order\` INT NOT NULL DEFAULT 0,
  \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  KEY \`idx_hero_ad_active_sort\` (\`is_active\`, \`sort_order\`, \`updated_at\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

function assertDbReady(): void {
  const status = getDatabaseStatus();
  if (!status.connected) {
    const err = new Error(
      'Database is temporarily unavailable. Please try again shortly.'
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }
}

async function ensureTable(): Promise<void> {
  if (tableEnsured) return;
  await executeMutation(HERO_AD_TABLE_SQL, []);
  tableEnsured = true;
}

function toIso(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  if (!val) return new Date().toISOString();
  const s = String(val);
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(s)) {
    return `${s.replace(' ', 'T')}Z`;
  }
  return s;
}

function detectImageMimeByMagicBytes(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  // GIF: GIF87a or GIF89a
  const header6 = buf.subarray(0, 6).toString('ascii');
  if (header6 === 'GIF87a' || header6 === 'GIF89a') {
    return 'image/gif';
  }
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function decodeAndValidateImageDataUrl(rawDataUrl: string): {
  mime: string;
  buffer: Buffer;
} {
  const trimmed = String(rawDataUrl || '').trim();
  const match = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i.exec(
    trimmed
  );
  if (!match) {
    const err = new Error(
      'Please upload a valid PNG, JPG, WebP, or GIF image file.'
    ) as Error & { statusCode?: number };
    err.statusCode = 400;
    throw err;
  }

  const declaredMime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  if (!ALLOWED_MIMES.has(declaredMime)) {
    const err = new Error(
      'Only PNG, JPG, WebP, and GIF images are allowed.'
    ) as Error & { statusCode?: number };
    err.statusCode = 400;
    throw err;
  }

  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (buffer.length === 0) {
    const err = new Error('Uploaded image file is empty.') as Error & { statusCode?: number };
    err.statusCode = 400;
    throw err;
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    const err = new Error(
      'Image file is too large. Maximum allowed size is 3 MB.'
    ) as Error & { statusCode?: number };
    err.statusCode = 400;
    throw err;
  }

  const magicMime = detectImageMimeByMagicBytes(buffer);
  if (!magicMime || !ALLOWED_MIMES.has(magicMime)) {
    const err = new Error(
      'The uploaded file content is not a valid PNG, JPG, WebP, or GIF image.'
    ) as Error & { statusCode?: number };
    err.statusCode = 400;
    throw err;
  }

  return { mime: magicMime, buffer };
}

export function sanitizeTargetUrl(raw?: string | null): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '#/courses';
  if (trimmed.startsWith('#/')) {
    return trimmed.slice(0, 255);
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed.slice(0, 255);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 255);
    }
  } catch {
    // Reject invalid URL below
  }
  const err = new Error(
    'Target link must start with #/, /, or https://'
  ) as Error & { statusCode?: number };
  err.statusCode = 400;
  throw err;
}

function mapBannerRow(row: RowDataPacket): HeroAdBannerPublic {
  const id = Number(row.id);
  const updatedAtIso = toIso(row.updated_at);
  const ver = Math.floor(new Date(updatedAtIso).getTime() / 1000) || id;
  return {
    id,
    title: String(row.title || ''),
    altText: String(row.alt_text || row.title || 'Codevaible Course Promotion'),
    targetUrl: String(row.target_url || '#/courses'),
    imageMime: String(row.image_mime || 'image/png'),
    imageSizeBytes: Number(row.image_size_bytes || 0),
    imageUrl: `/api/public/hero-ads/${id}/image?v=${ver}`,
    isActive: Boolean(Number(row.is_active)),
    sortOrder: Number(row.sort_order || 0),
    createdAt: toIso(row.created_at),
    updatedAt: updatedAtIso,
  };
}

export const heroAdRepository = {
  async listBanners(activeOnly = false): Promise<HeroAdBannerPublic[]> {
    const status = getDatabaseStatus();
    if (!status.connected) {
      return [];
    }
    await ensureTable();
    const where = activeOnly ? 'WHERE is_active = 1' : '';
    const rows = await executeQuery<RowDataPacket[]>(
      `SELECT id, title, alt_text, target_url, image_mime, image_size_bytes, is_active, sort_order, created_at, updated_at
       FROM hero_ad_banners
       ${where}
       ORDER BY sort_order ASC, updated_at DESC, id DESC`,
      []
    );
    return rows.map(mapBannerRow);
  },

  async getBannerImage(id: number): Promise<HeroAdBannerImageResult | null> {
    const status = getDatabaseStatus();
    if (!status.connected) return null;
    await ensureTable();
    const rows = await executeQuery<RowDataPacket[]>(
      `SELECT image_mime, image_data, updated_at
       FROM hero_ad_banners
       WHERE id = ?
       LIMIT 1`,
      [id]
    );
    const row = rows[0];
    if (!row || !row.image_data) return null;
    const data = Buffer.isBuffer(row.image_data)
      ? row.image_data
      : Buffer.from(row.image_data);
    const mime = ALLOWED_MIMES.has(String(row.image_mime))
      ? String(row.image_mime)
      : 'image/png';
    return {
      mime,
      data,
      updatedAtMs: new Date(toIso(row.updated_at)).getTime() || Date.now(),
    };
  },

  async createBanner(input: {
    title?: string;
    altText?: string;
    targetUrl?: string;
    imageDataUrl: string;
    isActive?: boolean;
    sortOrder?: number;
  }): Promise<HeroAdBannerPublic> {
    assertDbReady();
    await ensureTable();
    const { mime, buffer } = decodeAndValidateImageDataUrl(input.imageDataUrl);
    const title = String(input.title || '').trim().slice(0, 120);
    const altText = String(input.altText || title || 'Codevaible Course').trim().slice(0, 180);
    const targetUrl = sanitizeTargetUrl(input.targetUrl);
    const isActive = input.isActive !== false ? 1 : 0;
    const sortOrder = Number.isFinite(Number(input.sortOrder))
      ? Math.max(-999, Math.min(999, Math.trunc(Number(input.sortOrder))))
      : 0;

    const result = await executeMutation(
      `INSERT INTO hero_ad_banners
         (title, alt_text, target_url, image_mime, image_data, image_size_bytes, is_active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [title, altText, targetUrl, mime, buffer, buffer.length, isActive, sortOrder]
    );

    const rows = await executeQuery<RowDataPacket[]>(
      `SELECT id, title, alt_text, target_url, image_mime, image_size_bytes, is_active, sort_order, created_at, updated_at
       FROM hero_ad_banners
       WHERE id = ?
       LIMIT 1`,
      [result.insertId]
    );
    return mapBannerRow(rows[0]);
  },

  async updateBanner(
    id: number,
    input: {
      title?: string;
      altText?: string;
      targetUrl?: string;
      imageDataUrl?: string;
      isActive?: boolean;
      sortOrder?: number;
    }
  ): Promise<HeroAdBannerPublic> {
    assertDbReady();
    await ensureTable();
    const existingRows = await executeQuery<RowDataPacket[]>(
      'SELECT * FROM hero_ad_banners WHERE id = ? LIMIT 1',
      [id]
    );
    const existing = existingRows[0];
    if (!existing) {
      const err = new Error('Ad banner not found.') as Error & { statusCode?: number };
      err.statusCode = 404;
      throw err;
    }

    const title =
      input.title !== undefined
        ? String(input.title).trim().slice(0, 120)
        : String(existing.title || '');
    const altText =
      input.altText !== undefined
        ? String(input.altText).trim().slice(0, 180)
        : String(existing.alt_text || title || 'Codevaible Course');
    const targetUrl =
      input.targetUrl !== undefined
        ? sanitizeTargetUrl(input.targetUrl)
        : String(existing.target_url || '#/courses');
    const isActive =
      input.isActive !== undefined ? (input.isActive ? 1 : 0) : Number(existing.is_active);
    const sortOrder =
      input.sortOrder !== undefined && Number.isFinite(Number(input.sortOrder))
        ? Math.max(-999, Math.min(999, Math.trunc(Number(input.sortOrder))))
        : Number(existing.sort_order || 0);

    if (input.imageDataUrl && input.imageDataUrl.trim()) {
      const { mime, buffer } = decodeAndValidateImageDataUrl(input.imageDataUrl);
      await executeMutation(
        `UPDATE hero_ad_banners
         SET title = ?, alt_text = ?, target_url = ?, image_mime = ?, image_data = ?, image_size_bytes = ?, is_active = ?, sort_order = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [title, altText, targetUrl, mime, buffer, buffer.length, isActive, sortOrder, id]
      );
    } else {
      await executeMutation(
        `UPDATE hero_ad_banners
         SET title = ?, alt_text = ?, target_url = ?, is_active = ?, sort_order = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [title, altText, targetUrl, isActive, sortOrder, id]
      );
    }

    const rows = await executeQuery<RowDataPacket[]>(
      `SELECT id, title, alt_text, target_url, image_mime, image_size_bytes, is_active, sort_order, created_at, updated_at
       FROM hero_ad_banners
       WHERE id = ?
       LIMIT 1`,
      [id]
    );
    return mapBannerRow(rows[0]);
  },

  async deleteBanner(id: number): Promise<void> {
    assertDbReady();
    await ensureTable();
    const res = await executeMutation('DELETE FROM hero_ad_banners WHERE id = ?', [id]);
    if (res.affectedRows === 0) {
      const err = new Error('Ad banner not found.') as Error & { statusCode?: number };
      err.statusCode = 404;
      throw err;
    }
  },
};
