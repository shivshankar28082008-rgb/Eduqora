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
    lower.endsWith('.aistudio.google.com') ||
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

/**
 * Resolves an API path safely for same-origin unified hosting (default) or
 * split static + Node.js API hosting (via VITE_BACKEND_URL).
 * Never lets an accidental AI Studio / preview / localhost backend URL hijack
 * production requests on codevaible.in.
 */
export function resolveSafeApiUrl(apiPath: string): string {
  const normalizedPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  const rawBackend = String(
    (import.meta as any)?.env?.VITE_BACKEND_URL ||
      (import.meta as any)?.env?.VITE_API_BASE_URL ||
      (import.meta as any)?.env?.VITE_API_URL ||
      ''
  )
    .trim()
    .replace(/\/+$/, '');

  if (rawBackend && /^https?:\/\//i.test(rawBackend)) {
    try {
      const parsedBackend = new URL(rawBackend);
      const currentHost =
        typeof window !== 'undefined' && window.location?.hostname
          ? window.location.hostname.toLowerCase()
          : '';
      const onProductionDomain =
        currentHost === 'codevaible.in' ||
        currentHost === 'www.codevaible.in' ||
        currentHost.endsWith('.codevaible.in');

      if (!onProductionDomain || !isPreviewOrLocalHostname(parsedBackend.hostname)) {
        return `${parsedBackend.protocol}//${parsedBackend.host}${normalizedPath}`;
      }
    } catch {
      // Ignore malformed VITE_BACKEND_URL and fall back to same-origin relative path
    }
  }

  return normalizedPath;
}

export function buildPublicVerifyUrl(certificateId: string): string {
  return `${getProductionBaseUrl()}/#/verify/${encodeURIComponent(certificateId.trim().toUpperCase())}`;
}
