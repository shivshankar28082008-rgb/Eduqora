import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { PDFDocument, StandardFonts, rgb, type PDFFont } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import QRCode from 'qrcode';

const TEMPLATE_RELATIVE_PATH = path.join(
  'public',
  'assets',
  'aistudio',
  'White_Blue_Clean_Professional_Modern_Certificate_of_Completion_A4_Landscape_8358279b.pdf'
);

const CERT_STORAGE_DIR = path.resolve(process.cwd(), 'storage', 'certificates');

export interface GenerateCertificateInput {
  certificateId: string;
  studentName: string;
  completionDate: Date | string;
  verificationUrl: string;
  courseTitle?: string;
  durationLabel?: string;
}

export function generateUniqueCertificateId(prefix: 'CV-WD' | 'CV-JD' = 'CV-WD'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  let suffix = '';
  for (let i = 0; i < 8; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `${prefix}-${suffix}`;
}

const OFFICIAL_PRODUCTION_URL = 'https://codevaible.in';

function getCertificateTimezone(): string {
  const configured = String(process.env.CERTIFICATE_TIMEZONE || 'UTC').trim();
  try {
    // Validate IANA timezone identifier
    Intl.DateTimeFormat('en-US', { timeZone: configured });
    return configured;
  } catch {
    return 'UTC';
  }
}

export function isPreviewOrLocalHost(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase();
  if (!lower) return true;
  return (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.run.app') ||
    lower.endsWith('.aistudio.google.com') ||
    lower.includes('ais-dev-') ||
    lower.includes('ais-pre-')
  );
}

/**
 * Computes the authoritative YYYY-MM-DD completion date from a server-side Date
 * using the configured consistent timezone policy (default: UTC).
 */
export function getAuthoritativeCompletionDateYmd(date: Date): string {
  const tz = getCertificateTimezone();
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Formats a stored completion date (YYYY-MM-DD or Date/ISO timestamp) professionally
 * without shifting days across server/browser timezones and never substituting today's date.
 */
export function formatCompletionDate(input: Date | string): string {
  if (typeof input === 'string') {
    const trimmed = input.trim();
    const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
    if (ymdMatch) {
      const year = Number(ymdMatch[1]);
      const month = Number(ymdMatch[2]);
      const day = Number(ymdMatch[3]);
      const utcDate = new Date(Date.UTC(year, month - 1, day));
      if (!Number.isNaN(utcDate.getTime())) {
        return utcDate.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          timeZone: 'UTC',
        });
      }
    }
    if (!trimmed) return 'Date unavailable';
  }

  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable';
  }
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: getCertificateTimezone(),
  });
}

export function resolvePublicOrigin(): string {
  const candidates = [process.env.PUBLIC_SITE_URL, process.env.VITE_APP_URL, process.env.APP_URL];
  for (const raw of candidates) {
    const configured = String(raw || '').trim().replace(/\/+$/, '');
    if (!configured || !/^https?:\/\//i.test(configured)) continue;
    try {
      const parsed = new URL(configured);
      if (!isPreviewOrLocalHost(parsed.hostname)) {
        return `${parsed.protocol}//${parsed.host}`.replace(/\/+$/, '');
      }
    } catch {
      // Ignore malformed env value and fall back
    }
  }
  return OFFICIAL_PRODUCTION_URL;
}

export function buildVerificationUrl(certificateId: string): string {
  const base = resolvePublicOrigin();
  return `${base}/#/verify/${encodeURIComponent(certificateId.trim().toUpperCase())}`;
}

export function normalizeVerificationUrl(storedUrl: string | null | undefined, certificateId: string): string {
  const canonical = buildVerificationUrl(certificateId);
  const raw = String(storedUrl || '').trim();
  if (!raw) return canonical;
  try {
    const parsed = new URL(raw);
    if (
      isPreviewOrLocalHost(parsed.hostname) ||
      !raw.includes('/#/verify/') ||
      !raw.startsWith(resolvePublicOrigin())
    ) {
      return canonical;
    }
    return raw;
  } catch {
    return canonical;
  }
}

function getTemplatePath(): string {
  const candidates = [
    path.join(process.cwd(), TEMPLATE_RELATIVE_PATH),
    ...(typeof __dirname !== 'undefined'
      ? [path.resolve(__dirname, '..', '..', '..', TEMPLATE_RELATIVE_PATH)]
      : []),
  ];
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) {
    throw new Error('Certificate PDF template file was not found on the server.');
  }
  return found;
}

function sanitizeCertFileName(certificateId: string): string {
  const clean = certificateId.replace(/[^A-Za-z0-9_-]/g, '');
  if (!clean) throw new Error('Invalid certificate identifier.');
  return `${clean}.pdf`;
}

function resolveCertificateStoragePath(certificateId: string): string {
  const fileName = sanitizeCertFileName(certificateId);
  const resolved = path.resolve(CERT_STORAGE_DIR, fileName);
  if (!resolved.startsWith(CERT_STORAGE_DIR + path.sep)) {
    throw new Error('Invalid certificate file path.');
  }
  return resolved;
}

function toSafePdfText(input: string): string {
  // Standard PDF WinAnsi fonts only support Latin-1 characters; normalize safely
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function generateCertificatePdfBytes(
  input: GenerateCertificateInput
): Promise<Uint8Array> {
  const templateBytes = fs.readFileSync(getTemplatePath());
  const templateDoc = await PDFDocument.load(templateBytes);
  const pdfDoc = await PDFDocument.create();
  const [embeddedTemplate] = await pdfDoc.embedPdf(templateDoc, [0]);
  const width = embeddedTemplate.width; // 841.8898 (A4 Landscape)
  const height = embeddedTemplate.height; // 595.2756 (A4 Landscape)
  const page = pdfDoc.addPage([width, height]);
  page.drawPage(embeddedTemplate, { x: 0, y: 0, width, height });

  pdfDoc.registerFontkit(fontkit);

  const loadFont = async (fileName: string, fallback: StandardFonts): Promise<PDFFont> => {
    const fontCandidates = [
      path.join(process.cwd(), 'src', 'server', 'assets', 'fonts', fileName),
      ...(typeof __dirname !== 'undefined'
        ? [path.resolve(__dirname, '..', 'assets', 'fonts', fileName)]
        : []),
    ];
    const found = fontCandidates.find((p) => fs.existsSync(p));
    if (found) {
      return pdfDoc.embedFont(fs.readFileSync(found), { subset: true });
    }
    return pdfDoc.embedFont(fallback);
  };

  const nameFont = await loadFont('LiberationSerif-BoldItalic.ttf', StandardFonts.TimesRomanBoldItalic);
  const dateFont = await loadFont('LiberationSerif-Italic.ttf', StandardFonts.TimesRomanItalic);
  const bodyFont = await loadFont('LiberationSans-Regular.ttf', StandardFonts.Helvetica);
  const bodyBoldFont = await loadFont('LiberationSans-Bold.ttf', StandardFonts.HelveticaBold);

  // Colors sampled directly from the uploaded Codevaible certificate template
  const brandBlue = rgb(0, 74 / 255, 173 / 255); // #004AAD
  const slateDark = rgb(15 / 255, 23 / 255, 42 / 255); // #0F172A
  const slateBody = rgb(51 / 255, 65 / 255, 85 / 255); // #334155
  const slateMuted = rgb(71 / 255, 85 / 255, 105 / 255); // #475569
  const footerGrey = rgb(200 / 255, 209 / 255, 217 / 255); // #C8D1D9
  const white = rgb(1, 1, 1);

  const centerX = 420.7; // exact center of the horizontal underline (187.67..653.74)

  // 1. Cover ONLY the placeholder "Name" (without touching the left wave at x < 310)
  page.drawRectangle({
    x: 314,
    y: 271,
    width: 205,
    height: 64,
    color: white,
  });

  const safeName = toSafePdfText(input.studentName) || 'Codevaible Student';
  let nameSize = 42;
  const maxNameWidth = 440;
  while (nameSize > 18 && nameFont.widthOfTextAtSize(safeName, nameSize) > maxNameWidth) {
    nameSize -= 1;
  }
  const nameWidth = nameFont.widthOfTextAtSize(safeName, nameSize);
  page.drawText(safeName, {
    x: centerX - nameWidth / 2,
    y: 282,
    size: nameSize,
    font: nameFont,
    color: brandBlue,
  });

  // 2. Cover ONLY the course-completion sentence & placeholder date area below the underline (y = 204..260)
  // Leaves horizontal underline (y = 267), waves, QR box (top = 201), gold seal (top = 169), and signature untouched.
  page.drawRectangle({
    x: 165,
    y: 204,
    width: 515,
    height: 57,
    color: white,
  });

  // Line 1: "for successfully completing the " + bold course title (centered)
  const completionPrefix = 'for successfully completing the ';
  const courseTitleText = toSafePdfText(input.courseTitle || 'Web Development Course') || 'Web Development Course';
  const line1Size = 14.5;
  const prefixWidth = bodyFont.widthOfTextAtSize(completionPrefix, line1Size);
  const courseWidth = bodyBoldFont.widthOfTextAtSize(courseTitleText, line1Size);
  const line1StartX = centerX - (prefixWidth + courseWidth) / 2;

  page.drawText(completionPrefix, {
    x: line1StartX,
    y: 245,
    size: line1Size,
    font: bodyFont,
    color: slateDark,
  });
  page.drawText(courseTitleText, {
    x: line1StartX + prefixWidth,
    y: 245,
    size: line1Size,
    font: bodyBoldFont,
    color: slateDark,
  });

  // Line 2: Dynamic course duration (professionally styled in brand blue)
  const durationText = toSafePdfText(input.durationLabel || 'Course Duration: 24 Hours') || 'Course Duration: 24 Hours';
  const durationSize = 12.5;
  const durationWidth = bodyBoldFont.widthOfTextAtSize(durationText, durationSize);
  page.drawText(durationText, {
    x: centerX - durationWidth / 2,
    y: 227,
    size: durationSize,
    font: bodyBoldFont,
    color: brandBlue,
  });

  // Line 3: Recognition statement
  const recognitionText =
    'In recognition of dedication, learning and successful completion of the course.';
  const recognitionSize = 10.5;
  const recognitionWidth = bodyFont.widthOfTextAtSize(recognitionText, recognitionSize);
  page.drawText(recognitionText, {
    x: centerX - recognitionWidth / 2,
    y: 211,
    size: recognitionSize,
    font: bodyFont,
    color: slateBody,
  });

  // Line 4: Dynamic completion date (centered cleanly between signature and QR box, above gold seal)
  const dateText = formatCompletionDate(input.completionDate);
  const dateSize = 15;
  const dateWidth = dateFont.widthOfTextAtSize(dateText, dateSize);
  page.drawText(dateText, {
    x: centerX - dateWidth / 2,
    y: 189,
    size: dateSize,
    font: dateFont,
    color: slateDark,
  });

  const officialUrl = normalizeVerificationUrl(input.verificationUrl, input.certificateId);

  // 3. Cover ONLY the grey "QR" placeholder box and place a crisp high-DPI QR code
  page.drawRectangle({
    x: 526,
    y: 56,
    width: 132,
    height: 150,
    color: white,
  });

  const qrPngBuffer = await QRCode.toBuffer(officialUrl, {
    type: 'png',
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 512,
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
  });
  const qrImage = await pdfDoc.embedPng(qrPngBuffer);

  // Subtle rounded-style framed white container aligned at the exact placeholder center (592.06, 131.30)
  const frameSize = 118;
  const frameX = 592.06 - frameSize / 2;
  const frameY = 138 - frameSize / 2;
  page.drawRectangle({
    x: frameX,
    y: frameY,
    width: frameSize,
    height: frameSize,
    color: white,
    borderColor: footerGrey,
    borderWidth: 1.5,
  });

  const qrDrawSize = 108;
  page.drawImage(qrImage, {
    x: frameX + (frameSize - qrDrawSize) / 2,
    y: frameY + (frameSize - qrDrawSize) / 2,
    width: qrDrawSize,
    height: qrDrawSize,
  });

  const scanLabel = 'Scan to verify';
  const scanSize = 8.5;
  const scanW = bodyFont.widthOfTextAtSize(scanLabel, scanSize);
  page.drawText(scanLabel, {
    x: 592.06 - scanW / 2,
    y: frameY - 12,
    size: scanSize,
    font: bodyFont,
    color: slateMuted,
  });

  // Subtle Certificate ID right above the footer bar (cleanly spaced)
  const idLabel = `Certificate ID: ${toSafePdfText(input.certificateId)}`;
  const idSize = 8.5;
  const idW = bodyFont.widthOfTextAtSize(idLabel, idSize);
  page.drawText(idLabel, {
    x: width / 2 - idW / 2,
    y: 44,
    size: idSize,
    font: bodyFont,
    color: slateMuted,
  });

  // 4. Cover ONLY "Verify at: Paste Link" inside the exact #C8D1D9 bottom footer bar
  page.drawRectangle({
    x: 60,
    y: 3,
    width: width - 120,
    height: 29,
    color: footerGrey,
  });

  const footerText = `Verify at: ${toSafePdfText(officialUrl)}`;
  let footerSize = 12;
  const maxFooterW = width - 100;
  while (footerSize > 8 && bodyFont.widthOfTextAtSize(footerText, footerSize) > maxFooterW) {
    footerSize -= 0.5;
  }
  const footerW = bodyFont.widthOfTextAtSize(footerText, footerSize);
  page.drawText(footerText, {
    x: width / 2 - footerW / 2,
    y: 13.5,
    size: footerSize,
    font: bodyFont,
    color: slateDark,
  });

  pdfDoc.setTitle(`Codevaible Certificate - ${safeName}`);
  pdfDoc.setAuthor('Codevaible');
  pdfDoc.setSubject(`${courseTitleText} Completion Certificate`);
  pdfDoc.setCreator('Codevaible Certificate System');
  pdfDoc.setKeywords([input.certificateId, dateText, officialUrl]);

  return pdfDoc.save({ useObjectStreams: false });
}

const CERTIFICATE_TEMPLATE_VERSION = 'v2-duration-24h';

function getExpectedMeta(input: GenerateCertificateInput) {
  const courseTitle = toSafePdfText(input.courseTitle || 'Web Development Course') || 'Web Development Course';
  const durationLabel = toSafePdfText(input.durationLabel || 'Course Duration: 24 Hours') || 'Course Duration: 24 Hours';
  return {
    templateVersion: CERTIFICATE_TEMPLATE_VERSION,
    certificateId: input.certificateId.trim().toUpperCase(),
    studentName: toSafePdfText(input.studentName) || 'Codevaible Student',
    completionDate: formatCompletionDate(input.completionDate),
    verificationUrl: normalizeVerificationUrl(input.verificationUrl, input.certificateId),
    courseTitle,
    durationLabel,
  };
}

export async function generateAndPersistCertificatePdf(
  input: GenerateCertificateInput
): Promise<{ filePath: string; bytes: Uint8Array }> {
  const bytes = await generateCertificatePdfBytes(input);
  fs.mkdirSync(CERT_STORAGE_DIR, { recursive: true });
  const targetPath = resolveCertificateStoragePath(input.certificateId);
  fs.writeFileSync(targetPath, Buffer.from(bytes));
  fs.writeFileSync(`${targetPath}.meta.json`, JSON.stringify(getExpectedMeta(input)), 'utf8');
  return {
    filePath: path.relative(process.cwd(), targetPath),
    bytes,
  };
}

export async function loadOrRegenerateCertificatePdf(
  input: GenerateCertificateInput
): Promise<Buffer> {
  const targetPath = resolveCertificateStoragePath(input.certificateId);
  const metaPath = `${targetPath}.meta.json`;
  const expected = getExpectedMeta(input);

  if (fs.existsSync(targetPath) && fs.existsSync(metaPath)) {
    try {
      const existingMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      const courseMatches =
        !existingMeta.courseTitle || existingMeta.courseTitle === expected.courseTitle;
      const durationMatches =
        !existingMeta.durationLabel || existingMeta.durationLabel === expected.durationLabel;
      if (
        existingMeta.templateVersion === expected.templateVersion &&
        existingMeta.certificateId === expected.certificateId &&
        existingMeta.studentName === expected.studentName &&
        existingMeta.completionDate === expected.completionDate &&
        existingMeta.verificationUrl === expected.verificationUrl &&
        courseMatches &&
        durationMatches
      ) {
        return fs.readFileSync(targetPath);
      }
    } catch {
      // Regenerate if metadata sidecar is unreadable
    }
  }

  const { bytes } = await generateAndPersistCertificatePdf(input);
  return Buffer.from(bytes);
}

export function deleteCachedCertificatePdf(certificateId: string): void {
  try {
    const targetPath = resolveCertificateStoragePath(certificateId);
    const metaPath = `${targetPath}.meta.json`;
    if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
    if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
  } catch {
    // Best-effort cleanup; ignore missing or unreadable files
  }
}
