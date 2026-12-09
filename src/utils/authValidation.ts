export interface PasswordCheckResult {
  valid: boolean;
  score: number; // 0..5
  checks: {
    minLength: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasNumber: boolean;
    hasSpecial: boolean;
  };
  message: string | null;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_REGEX = /^[a-z0-9_-]{3,24}$/;

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return 'Email address is required.';
  if (trimmed.length > 200) return 'Email address is too long.';
  if (!EMAIL_REGEX.test(trimmed)) return 'Please enter a valid email address.';
  return null;
}

export function validateFullName(fullName: string): string | null {
  const trimmed = fullName.trim();
  if (!trimmed) return 'Full name is required.';
  if (trimmed.length < 2) return 'Full name must be at least 2 characters.';
  if (trimmed.length > 100) return 'Full name cannot exceed 100 characters.';
  return null;
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

export function validateUsername(username: string): string | null {
  const normalized = normalizeUsername(username);
  if (!normalized) return 'Username is required.';
  if (normalized.length < 3 || normalized.length > 24) {
    return 'Username must be between 3 and 24 characters.';
  }
  if (!USERNAME_REGEX.test(normalized)) {
    return 'Username can only contain letters, numbers, underscores (_), and hyphens (-).';
  }
  return null;
}

export function evaluatePasswordStrength(password: string): PasswordCheckResult {
  const checks = {
    minLength: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasSpecial: /[^A-Za-z0-9]/.test(password),
  };

  const score = Object.values(checks).filter(Boolean).length;
  const valid =
    checks.minLength &&
    checks.hasUpper &&
    checks.hasLower &&
    checks.hasNumber &&
    checks.hasSpecial;

  let message: string | null = null;
  if (!password) {
    message = 'Password is required.';
  } else if (!checks.minLength) {
    message = 'Password must be at least 8 characters long.';
  } else if (!checks.hasUpper) {
    message = 'Password must include at least one uppercase letter.';
  } else if (!checks.hasLower) {
    message = 'Password must include at least one lowercase letter.';
  } else if (!checks.hasNumber) {
    message = 'Password must include at least one number.';
  } else if (!checks.hasSpecial) {
    message = 'Password must include at least one special character (e.g. !@#$%).';
  }

  return { valid, score, checks, message };
}

export function validateConfirmPassword(password: string, confirmPassword: string): string | null {
  if (!confirmPassword) return 'Please confirm your password.';
  if (password !== confirmPassword) return 'Passwords do not match.';
  return null;
}

export function validateSafeHttpUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null; // optional
  if (trimmed.length > 500) return 'Avatar URL cannot exceed 500 characters.';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return 'Avatar URL must begin with https:// or http://.';
    }
    return null;
  } catch {
    return 'Please enter a valid URL starting with https:// or http://.';
  }
}

export function formatSupabaseAuthError(err: unknown, fallback = 'Authentication request failed.'): string {
  const raw =
    typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: unknown }).message || '')
      : typeof err === 'string'
      ? err
      : '';

  const lower = raw.toLowerCase();

  if (!raw) return fallback;
  if (lower.includes('invalid login credentials')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Your email address has not been verified yet. Please check your inbox or resend the verification email below.';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'An account with this email already exists. Please sign in or reset your password.';
  }
  if (lower.includes('duplicate key') && lower.includes('username')) {
    return 'This username is already taken. Please choose a different username.';
  }
  if (lower.includes('23505')) {
    return 'That username is already taken. Please choose another.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests') || lower.includes('for security purposes')) {
    return 'Too many attempts. Please wait a moment before trying again.';
  }
  if (lower.includes('otp_expired') || lower.includes('expired') || lower.includes('invalid token')) {
    return 'This verification or reset link has expired or is invalid. Request a new link below.';
  }
  if (lower.includes('same_password') || lower.includes('different from the old password')) {
    return 'Your new password must be different from your current password.';
  }
  if (lower.includes('weak password') || lower.includes('password should be')) {
    return 'Password does not meet security strength requirements.';
  }

  return raw;
}
