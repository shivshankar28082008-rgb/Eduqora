/**
 * Central production domain configuration for Codevaible.
 * Never allows preview, staging Cloud Run, or localhost hosts to leak into
 * generated certificate verification links or QR codes.
 */

export const OFFICIAL_SITE_URL = 'https://codevaible.in';

export function isPreviewOrLocalHostname(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase();
  if (!lower) return true;
  return (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.run.app') ||
    lower.includes('ais-dev-') ||
    lower.includes('ais-pre-')
  );
}

export function getProductionBaseUrl(): string {
  try {
    const configured = String((import.meta as any)?.env?.VITE_APP_URL || '').trim().replace(/\/+$/, '');
    if (configured && /^https?:\/\//i.test(configured)) {
      const parsed = new URL(configured);
      if (!isPreviewOrLocalHostname(parsed.hostname)) {
        return `${parsed.protocol}//${parsed.host}`.replace(/\/+$/, '');
      }
    }
  } catch {
    // Fall back strictly to official domain
  }
  return OFFICIAL_SITE_URL;
}

export function buildPublicVerifyUrl(certificateId: string): string {
  return `${getProductionBaseUrl()}/#/verify/${encodeURIComponent(certificateId.trim().toUpperCase())}`;
}
