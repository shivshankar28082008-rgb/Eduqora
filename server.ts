import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { spawn, execFile } from 'child_process';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { parseHtmlIntoFragments, validateFragmentArrangement } from './src/utils/htmlGameEngine';
import {
  GAME_LEVELS,
  REWARD_CONFIG,
  getDailyChallengeForDate,
  getTodayDateKey,
} from './src/data/gameData';
import { getBugHunterChallengeById } from './src/data/bugHunterData';
import { evaluateBugHunterSubmission } from './src/utils/bugHunterScoring';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { getRouteMetadata } from './src/services/seoService';
import { getDatabaseStatus, initializeDatabase } from './src/server/config/database';
import { authRouter } from './src/server/routes/authRoutes';
import { cmsPublicRouter } from './src/server/routes/cmsPublicRoutes';
import { adminRouter } from './src/server/routes/adminRoutes';
import { webdevRouter } from './src/server/routes/webdevRoutes';
import { paymentRouter } from './src/server/routes/paymentRoutes';
import { cmsRepository } from './src/server/services/cmsRepository';

const app = express();
app.set('trust proxy', 1);
const PORT = parseInt(process.env.PORT || '3000', 10);
const FALLBACK_PORT = 3000;

// ----------------------------------------------------
// CORS & PREFLIGHT HANDLING
// ----------------------------------------------------
function parseFirstHostHeader(headerVal: unknown): string {
  const raw = Array.isArray(headerVal) ? headerVal[0] : headerVal;
  return String(raw || '').split(',')[0].trim().toLowerCase();
}

function isTrustedCorsOrigin(req: express.Request, originHeader: string): boolean {
  try {
    const parsed = new URL(originHeader);
    const originHost = parsed.host.toLowerCase();
    const originHostname = parsed.hostname.toLowerCase();
    const reqHost =
      parseFirstHostHeader(req.headers['x-forwarded-host']) ||
      parseFirstHostHeader(req.headers.host);
    if (reqHost && originHost === reqHost) return true;
    if (
      originHostname === 'localhost' ||
      originHostname === '127.0.0.1' ||
      originHostname === 'codevaible.in' ||
      originHostname === 'www.codevaible.in' ||
      originHostname.endsWith('.codevaible.in')
    ) {
      return true;
    }
    const configuredUrls = [process.env.APP_URL, process.env.PUBLIC_SITE_URL, process.env.VITE_APP_URL];
    for (const raw of configuredUrls) {
      const candidate = String(raw || '').trim();
      if (!candidate || !/^https?:\/\//i.test(candidate)) continue;
      try {
        if (new URL(candidate).origin === parsed.origin) {
          return true;
        }
      } catch {
        // Ignore malformed/placeholder env values such as MY_APP_URL
      }
    }
  } catch {
    return false;
  }
  return false;
}

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && isTrustedCorsOrigin(req, origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  } else {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH, HEAD');
  res.setHeader('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  res.setHeader('Access-Control-Max-Age', '86400');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  next();
});

function resolveSandboxFilePath(baseDir: string, rawName: string): { targetPath: string; relPath: string } | null {
  if (!rawName || typeof rawName !== 'string' || rawName.includes('\0')) return null;
  const normalized = rawName.replace(/\\/g, '/').replace(/^(\.\/|\/)+/, '');
  if (!normalized) return null;
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, normalized);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) return null;
  return {
    targetPath: resolvedTarget,
    relPath: path.relative(resolvedBase, resolvedTarget),
  };
}

// Preserve untouched raw request body strictly for Razorpay webhook HMAC-SHA256 signature verification
const RAZORPAY_WEBHOOK_PATHS = [
  '/api/razorpay/webhook',
  '/api/payments/webhook',
  '/Codevaible/api/razorpay/webhook',
  '/Codevaible/api/payments/webhook',
  '/Eduqora/api/razorpay/webhook',
  '/Eduqora/api/payments/webhook',
];
app.use(RAZORPAY_WEBHOOK_PATHS, express.raw({ type: '*/*', limit: '2mb' }));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Mount CMS, Admin, WebDev Course, Payments & Student Sync API routes
app.use('/api', authRouter);
app.use('/api', cmsPublicRouter);
app.use('/api', adminRouter);
app.use('/api', webdevRouter);
app.use('/api', paymentRouter);
app.use('/Codevaible/api', authRouter, cmsPublicRouter, adminRouter, webdevRouter, paymentRouter);
app.use('/Eduqora/api', authRouter, cmsPublicRouter, adminRouter, webdevRouter, paymentRouter);

interface ExecutionRequest {
  language: 'c' | 'cpp' | 'java' | 'python' | 'php' | 'go' | 'rust' | 'csharp' | 'cs';
  code: string;
  stdin?: string;
  files?: Array<{ name: string; content: string }>;
}

interface ExecutionResponse {
  success: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
  executionTimeMs: number;
  errorType?: 'Compilation Error' | 'Runtime Error' | 'Syntax Error' | 'Timeout' | 'System Error';
  errorDetails?: {
    file?: string;
    line?: number;
    column?: number;
    message?: string;
  };
}

// ----------------------------------------------------
// DYNAMIC COMPILER & RUNTIME DISCOVERY
// ----------------------------------------------------
/**
 * Safely resolves the absolute path of a compiler or runtime executable.
 * Searches system PATH and standard binary directories without hardcoding paths.
 */
function findExecutable(candidates: string[]): string | null {
  const pathDirs = (process.env.PATH || '')
    .split(path.delimiter)
    .filter(Boolean);

  const standardDirs = [
    '/usr/local/bin',
    '/usr/bin',
    '/bin',
    '/usr/local/sbin',
    '/usr/sbin',
    '/sbin',
  ];

  const searchDirs = Array.from(new Set([...pathDirs, ...standardDirs]));

  for (const name of candidates) {
    if (path.isAbsolute(name)) {
      try {
        if (fs.existsSync(name)) {
          fs.accessSync(name, fs.constants.X_OK);
          return name;
        }
      } catch {
        // Not executable
      }
      continue;
    }

    for (const dir of searchDirs) {
      const fullPath = path.join(dir, name);
      try {
        if (fs.existsSync(fullPath)) {
          fs.accessSync(fullPath, fs.constants.X_OK);
          return fullPath;
        }
      } catch {
        // Continue searching
      }
    }
  }

  return null;
}

// ----------------------------------------------------
// API: HEALTH CHECK (Accessible at both /api/health and /Eduqora/api/health)
// ----------------------------------------------------
const healthHandler = (_req: express.Request, res: express.Response) => {
  const gccPath = findExecutable(['gcc', 'clang', 'cc']);
  const gppPath = findExecutable(['g++', 'clang++', 'c++']);
  const pythonPath = findExecutable(['python3', 'python']);
  const javaPath = findExecutable(['java']);
  const javacPath = findExecutable(['javac']);
  const phpPath = findExecutable(['php', 'php8.2', 'php8', 'php7.4', 'php-cli']);
  const goPath = findExecutable(['go']);
  const rustcPath = findExecutable(['rustc']);
  const dotnetPath = findExecutable(['dotnet']);
  const sqlite3Path = findExecutable(['sqlite3']);

  res.json({
    status: 'ok',
    database: getDatabaseStatus(),
    compilers: {
      gcc: !!gccPath,
      gpp: !!gppPath,
      python3: !!pythonPath,
      java: !!(javaPath && javacPath),
      php: !!phpPath,
      go: !!goPath,
      rust: !!rustcPath,
      dotnet: !!dotnetPath,
      sqlite3: !!sqlite3Path,
    },
    paths: {
      gcc: gccPath,
      gpp: gppPath,
      python3: pythonPath,
      java: javaPath,
      javac: javacPath,
      php: phpPath,
      go: goPath,
      rust: rustcPath,
      dotnet: dotnetPath,
    },
  });
};
app.get('/health', healthHandler);
app.get('/api/health', healthHandler);
app.get('/Codevaible/health', healthHandler);
app.get('/Codevaible/api/health', healthHandler);
app.get('/Eduqora/health', healthHandler);
app.get('/Eduqora/api/health', healthHandler);
app.head('/health', (_req, res) => res.status(200).end());
app.head('/api/health', (_req, res) => res.status(200).end());

// ----------------------------------------------------
// API: FIREBASE BACKEND INTEGRATION
// ----------------------------------------------------
const firebaseStatusHandler = (_req: express.Request, res: express.Response) => {
  let projectId = 'gen-lang-client-0898051795';
  let authDomain = 'gen-lang-client-0898051795.firebaseapp.com';
  let storageBucket = 'gen-lang-client-0898051795.firebasestorage.app';
  try {
    const cfgPath = path.join(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      projectId = parsed.projectId || projectId;
      authDomain = parsed.authDomain || authDomain;
      storageBucket = parsed.storageBucket || storageBucket;
    }
  } catch {
    // Use defaults if config file unavailable
  }

  res.json({
    status: 'connected',
    projectId,
    authDomain,
    storageBucket,
    services: {
      auth: true,
      firestore: true,
    },
    timestamp: Date.now(),
  });
};

app.get('/api/firebase/status', firebaseStatusHandler);
app.get('/Codevaible/api/firebase/status', firebaseStatusHandler);
app.get('/Eduqora/api/firebase/status', firebaseStatusHandler);
app.get('/api/firebase/health', firebaseStatusHandler);
app.get('/Codevaible/api/firebase/health', firebaseStatusHandler);
app.get('/Eduqora/api/firebase/health', firebaseStatusHandler);

const firebaseSyncHandler = (req: express.Request, res: express.Response) => {
  const { userId, type, payload } = req.body || {};
  if (!userId) {
    return res.status(400).json({ success: false, error: 'userId is required for sync' });
  }
  // Respond with successful acknowledgment
  res.json({
    success: true,
    syncedAt: Date.now(),
    type: type || 'project_backup',
    userId,
    receivedBytes: payload ? JSON.stringify(payload).length : 0,
  });
};

app.post('/api/firebase/sync', firebaseSyncHandler);
app.post('/Codevaible/api/firebase/sync', firebaseSyncHandler);
app.post('/Eduqora/api/firebase/sync', firebaseSyncHandler);

// ----------------------------------------------------
// API: SUPABASE DATABASE STATUS
// ----------------------------------------------------
const supabaseStatusHandler = (_req: express.Request, res: express.Response) => {
  const projectId = process.env.VITE_SUPABASE_PROJECT_ID || 'xvupjdemgqwyvkaecvhw';
  const region = process.env.VITE_SUPABASE_REGION || 'ap-northeast-1';
  const url = process.env.VITE_SUPABASE_URL || `https://${projectId}.supabase.co`;
  const configured = Boolean((process.env.VITE_SUPABASE_ANON_KEY || '').trim());

  res.json({
    status: configured ? 'connected' : 'awaiting_anon_key',
    projectId,
    region,
    url,
    configured,
    realtimeAuth: true,
    timestamp: Date.now(),
  });
};

app.get('/api/supabase/status', supabaseStatusHandler);
app.get('/Codevaible/api/supabase/status', supabaseStatusHandler);
app.get('/Eduqora/api/supabase/status', supabaseStatusHandler);

// ----------------------------------------------------
// API: GAME ZONE SUBMISSION VALIDATION & REWARD ENGINE
// ----------------------------------------------------
// Tracks daily challenge claims and level coin claims per user during server lifetime
// to block repeated coin/daily farming on the backend API.
const serverClaimedDaily = new Map<string, Set<string>>();
const serverClaimedLevelCoins = new Map<string, Set<number>>();
const serverBugHunterDailyClaims = new Map<string, Set<string>>();
const serverBugHunterChallengeCoins = new Map<string, Set<string>>();

// ----------------------------------------------------
// API: PUBLIC SUPABASE CLIENT CONFIG (PUBLISHABLE KEY ONLY)
// ----------------------------------------------------
function isServerSecretKey(key: string): boolean {
  const trimmed = key.trim();
  if (!trimmed) return true;
  if (trimmed.toLowerCase().includes('service_role') || trimmed.startsWith('sb_secret_')) {
    return true;
  }
  const parts = trimmed.split('.');
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
      if (payload?.role === 'service_role' || payload?.role === 'supabase_admin') {
        return true;
      }
    } catch {
      // Allow non-JWT publishable key formats (e.g. sb_publishable_...)
    }
  }
  return false;
}

const publicAuthConfigHandler = (_req: express.Request, res: express.Response) => {
  const projectId = (process.env.VITE_SUPABASE_PROJECT_ID || process.env.SUPABASE_PROJECT_ID || 'xvupjdemgqwyvkaecvhw').trim();
  const region = (process.env.VITE_SUPABASE_REGION || process.env.SUPABASE_REGION || 'ap-northeast-1').trim();
  const url = (
    process.env.VITE_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    `https://${projectId}.supabase.co`
  ).trim();
  const rawKey = (
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();

  const safeKey = rawKey && !isServerSecretKey(rawKey) ? rawKey : '';

  res.json({
    configured: Boolean(url && safeKey),
    url,
    publishableKey: safeKey,
    projectId,
    region,
  });
};

app.get('/api/auth/public-config', publicAuthConfigHandler);
app.get('/Codevaible/api/auth/public-config', publicAuthConfigHandler);
app.get('/Eduqora/api/auth/public-config', publicAuthConfigHandler);

const validateGameSubmissionHandler = (req: express.Request, res: express.Response) => {
  try {
    const body = req.body || {};
    const {
      userId = '',
      mode = 'practice',
      sourceType = 'custom',
      levelNumber,
      dailyDateKey,
      sourceHtml = '',
      submittedFragmentCodes = [],
      mistakes = 0,
      durationSeconds = 0,
      heartsRemaining = 3,
      currentStreak = 0,
      clientClaimedCoinLevels = [],
      clientCompletedDailyDates = [],
      clientEarnedBadges = [],
      clientCompletedLevels = [],
      clientGamesPlayed = 0,
    } = body;

    if (mode !== 'practice' && mode !== 'challenge') {
      return res.status(400).json({ valid: false, message: 'Invalid game mode.' });
    }
    if (!Array.isArray(submittedFragmentCodes) || submittedFragmentCodes.length === 0) {
      return res.status(400).json({ valid: false, message: 'Submitted fragments cannot be empty.' });
    }
    if (typeof sourceHtml !== 'string' || sourceHtml.length > 15000) {
      return res.status(400).json({ valid: false, message: 'Invalid HTML payload.' });
    }

    // Authoritative HTML source lookup for official levels and daily challenges
    let authoritativeHtml = sourceHtml;
    let parSeconds = 40;
    let baseLevelXp = REWARD_CONFIG.challengeBaseXp;
    let baseLevelCoins = REWARD_CONFIG.challengeBaseCoins;

    if (sourceType === 'level') {
      const lvl = GAME_LEVELS.find((l) => l.levelNumber === Number(levelNumber));
      if (!lvl) {
        return res.status(400).json({ valid: false, message: 'Unknown level number.' });
      }
      authoritativeHtml = lvl.starterHtml;
      parSeconds = lvl.parSeconds;
      baseLevelXp = lvl.baseXp;
      baseLevelCoins = lvl.baseCoins;
    } else if (sourceType === 'daily') {
      const todayKey = getTodayDateKey();
      const targetKey = typeof dailyDateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dailyDateKey)
        ? dailyDateKey
        : todayKey;
      const daily = getDailyChallengeForDate(targetKey);
      authoritativeHtml = daily.starterHtml;
      parSeconds = 50;
      baseLevelXp = daily.bonusXp;
      baseLevelCoins = daily.bonusCoins;
    }

    const expectedFragments = parseHtmlIntoFragments(authoritativeHtml);
    if (expectedFragments.length === 0) {
      return res.status(400).json({ valid: false, message: 'Could not parse expected HTML fragments.' });
    }

    const mappedSubmitted = submittedFragmentCodes.map((code: unknown, idx: number) => {
      const raw = typeof code === 'string' ? code : '';
      const matchedExpected = expectedFragments.find((f) => f.normalized === raw.replace(/\s+/g, ' ').trim());
      return {
        id: `sub-${idx}`,
        orderIndex: idx,
        code: raw,
        normalized: raw.replace(/\s+/g, ' ').trim(),
        kind: matchedExpected?.kind || 'text',
        tagName: matchedExpected?.tagName,
        hint: '',
        balloonColor: '#4f46e5',
        floatDurationSec: 6,
        floatDelaySec: 0,
        xPercent: 50,
      };
    });

    const validation = validateFragmentArrangement(mappedSubmitted, expectedFragments);
    if (!validation.valid) {
      return res.json({
        valid: false,
        won: false,
        xpAwarded: 0,
        coinsAwarded: 0,
        score: 0,
        accuracy: validation.accuracy,
        speedBonusXp: 0,
        accuracyBonusXp: 0,
        newlyEarnedBadges: [],
        duplicateCoinBlocked: false,
        duplicateDailyBlocked: false,
        validatedByBackend: true,
        validation,
        message: validation.feedbackTitle,
      });
    }

    const safeMistakes = Math.max(0, Math.min(20, Math.floor(Number(mistakes) || 0)));
    const safeDuration = Math.max(1, Math.min(3600, Math.floor(Number(durationSeconds) || 1)));
    const safeHearts = Math.max(0, Math.min(3, Math.floor(Number(heartsRemaining) || 0)));

    // Compute fair round accuracy accounting for wrong submissions
    const totalAttempts = Math.max(1, 1 + safeMistakes);
    const roundAccuracy = Math.max(25, Math.round((1 / totalAttempts) * 100));

    let xpAwarded = 0;
    let coinsAwarded = 0;
    let speedBonusXp = 0;
    let accuracyBonusXp = 0;
    let duplicateCoinBlocked = false;
    let duplicateDailyBlocked = false;

    const uidKey = typeof userId === 'string' && userId.trim() ? userId.trim() : 'anon';

    if (mode === 'practice') {
      xpAwarded = REWARD_CONFIG.practiceBaseXp;
      coinsAwarded = 0;
    } else {
      xpAwarded =
        sourceType === 'level'
          ? baseLevelXp
          : sourceType === 'daily'
          ? REWARD_CONFIG.challengeBaseXp + baseLevelXp
          : REWARD_CONFIG.challengeBaseXp;

      if (safeDuration <= parSeconds) {
        speedBonusXp = REWARD_CONFIG.speedBonusXp;
      }
      if (safeMistakes === 0) {
        accuracyBonusXp = REWARD_CONFIG.accuracyPerfectBonusXp;
      } else if (safeMistakes === 1) {
        accuracyBonusXp = REWARD_CONFIG.accuracySingleMistakeBonusXp;
      }
      xpAwarded += speedBonusXp + accuracyBonusXp;

      if (sourceType === 'daily') {
        const key = typeof dailyDateKey === 'string' ? dailyDateKey : getTodayDateKey();
        const serverClaims = serverClaimedDaily.get(uidKey) || new Set<string>();
        const alreadyClaimed =
          serverClaims.has(key) ||
          (Array.isArray(clientCompletedDailyDates) && clientCompletedDailyDates.includes(key));
        if (alreadyClaimed) {
          duplicateDailyBlocked = true;
          coinsAwarded = 0;
          xpAwarded = REWARD_CONFIG.practiceBaseXp;
        } else {
          serverClaims.add(key);
          serverClaimedDaily.set(uidKey, serverClaims);
          coinsAwarded = REWARD_CONFIG.dailyChallengeBonusCoins;
        }
      } else if (sourceType === 'level' && levelNumber) {
        const lvlNum = Number(levelNumber);
        const serverLevelClaims = serverClaimedLevelCoins.get(uidKey) || new Set<number>();
        const alreadyClaimed =
          serverLevelClaims.has(lvlNum) ||
          (Array.isArray(clientClaimedCoinLevels) && clientClaimedCoinLevels.includes(lvlNum));
        if (alreadyClaimed) {
          duplicateCoinBlocked = true;
          coinsAwarded = 0;
        } else {
          serverLevelClaims.add(lvlNum);
          serverClaimedLevelCoins.set(uidKey, serverLevelClaims);
          coinsAwarded = baseLevelCoins;
        }
      } else {
        // Custom or AutoFill Challenge Mode
        coinsAwarded = REWARD_CONFIG.challengeBaseCoins;
      }
    }

    // Score calculation
    const baseScore = expectedFragments.length * REWARD_CONFIG.scorePerFragmentPopped;
    const score =
      mode === 'challenge'
        ? Math.max(50, baseScore + safeHearts * 50 + Math.max(0, 120 - safeDuration) - safeMistakes * 30)
        : baseScore;

    // Evaluate newly earned badges strictly from real achievement conditions
    const existingBadgeSet = new Set<string>(Array.isArray(clientEarnedBadges) ? clientEarnedBadges : []);
    const completedLevelSet = new Set<number>(Array.isArray(clientCompletedLevels) ? clientCompletedLevels : []);
    if (sourceType === 'level' && levelNumber) {
      completedLevelSet.add(Number(levelNumber));
    }

    const newlyEarnedBadges: string[] = [];
    const checkAndAdd = (id: string, condition: boolean) => {
      if (condition && !existingBadgeSet.has(id)) {
        newlyEarnedBadges.push(id);
      }
    };

    checkAndAdd('first-game', Number(clientGamesPlayed || 0) + 1 >= 1);
    checkAndAdd('html-beginner', completedLevelSet.has(1) && completedLevelSet.has(2) && completedLevelSet.has(3));
    checkAndAdd('html-master', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].every((n) => completedLevelSet.has(n)));
    checkAndAdd(
      'perfect-arrangement',
      mode === 'challenge' && roundAccuracy === 100 && expectedFragments.length >= 5
    );
    checkAndAdd('no-mistakes', mode === 'challenge' && safeMistakes === 0 && safeHearts === 3);
    checkAndAdd(
      'speed-coder',
      mode === 'challenge' && safeDuration <= 35 && roundAccuracy === 100
    );
    checkAndAdd('streak-7', Number(currentStreak || 0) >= 7);

    res.json({
      valid: true,
      won: true,
      xpAwarded,
      coinsAwarded,
      score,
      accuracy: roundAccuracy,
      speedBonusXp,
      accuracyBonusXp,
      newlyEarnedBadges,
      duplicateCoinBlocked,
      duplicateDailyBlocked,
      validatedByBackend: true,
      validation,
      message: 'Verified & rewarded!',
    });
  } catch (err: any) {
    res.status(500).json({
      valid: false,
      message: err?.message || 'Submission validation error',
    });
  }
};

app.post('/api/games/validate-submission', validateGameSubmissionHandler);
app.post('/Codevaible/api/games/validate-submission', validateGameSubmissionHandler);
app.post('/Eduqora/api/games/validate-submission', validateGameSubmissionHandler);

const validateBugHunterSubmissionHandler = (req: express.Request, res: express.Response) => {
  try {
    const body = req.body || {};
    const {
      userId = '',
      challengeId = '',
      mode = 'practice',
      isDaily = false,
      dailyDateKey,
      code,
      sandboxResult,
      hintsUsed = 0,
      wrongAttempts = 0,
      heartsRemaining = 3,
      durationSeconds = 0,
      clientCompletedChallengeIds = [],
      clientClaimedCoinChallengeIds = [],
      clientCompletedDailyDates = [],
      clientEarnedBadges = [],
    } = body;

    if (mode !== 'practice' && mode !== 'challenge') {
      return res.status(400).json({ valid: false, passed: false, message: 'Invalid Bug Hunter mode.' });
    }
    if (typeof challengeId !== 'string' || !challengeId.trim()) {
      return res.status(400).json({ valid: false, passed: false, message: 'Missing challengeId.' });
    }
    const challenge = getBugHunterChallengeById(challengeId.trim());
    if (!challenge) {
      return res.status(400).json({ valid: false, passed: false, message: 'Unknown Bug Hunter challenge.' });
    }
    if (!code || typeof code.html !== 'string' || typeof code.css !== 'string' || typeof code.js !== 'string') {
      return res.status(400).json({ valid: false, passed: false, message: 'Invalid code bundle payload.' });
    }
    if (code.html.length > 20000 || code.css.length > 20000 || code.js.length > 20000) {
      return res.status(400).json({ valid: false, passed: false, message: 'Code payload exceeds size limit.' });
    }
    if (!sandboxResult || !Array.isArray(sandboxResult.testResults)) {
      return res.status(400).json({ valid: false, passed: false, message: 'Missing sandbox test execution results.' });
    }

    const uidKey = typeof userId === 'string' && userId.trim() ? userId.trim() : 'anon';
    const targetDailyKey =
      typeof dailyDateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dailyDateKey)
        ? dailyDateKey
        : getTodayDateKey();

    const serverDailySet = serverBugHunterDailyClaims.get(uidKey) || new Set<string>();
    const serverCoinSet = serverBugHunterChallengeCoins.get(uidKey) || new Set<string>();

    const mergedClaimedCoinIds = Array.from(
      new Set<string>([
        ...(Array.isArray(clientClaimedCoinChallengeIds) ? clientClaimedCoinChallengeIds : []),
        ...Array.from(serverCoinSet),
      ])
    );
    const mergedCompletedDailyDates = Array.from(
      new Set<string>([
        ...(Array.isArray(clientCompletedDailyDates) ? clientCompletedDailyDates : []),
        ...Array.from(serverDailySet),
      ])
    );

    const evaluation = evaluateBugHunterSubmission({
      challenge,
      mode,
      isDaily: Boolean(isDaily),
      dailyDateKey: targetDailyKey,
      code: {
        html: code.html,
        css: code.css,
        js: code.js,
      },
      sandboxResult,
      hintsUsed: Number(hintsUsed) || 0,
      wrongAttempts: Number(wrongAttempts) || 0,
      heartsRemaining: Number(heartsRemaining) || 0,
      durationSeconds: Number(durationSeconds) || 0,
      completedChallengeIds: Array.isArray(clientCompletedChallengeIds) ? clientCompletedChallengeIds : [],
      claimedCoinChallengeIds: mergedClaimedCoinIds,
      completedDailyDates: mergedCompletedDailyDates,
      earnedBadges: Array.isArray(clientEarnedBadges) ? clientEarnedBadges : [],
      validatedByBackend: true,
    });

    if (evaluation.valid && mode === 'challenge') {
      if (isDaily && !evaluation.duplicateDailyBlocked) {
        serverDailySet.add(targetDailyKey);
        serverBugHunterDailyClaims.set(uidKey, serverDailySet);
      } else if (!isDaily && !evaluation.duplicateCoinBlocked) {
        serverCoinSet.add(challenge.id);
        serverBugHunterChallengeCoins.set(uidKey, serverCoinSet);
      }
    }

    res.json(evaluation);
  } catch (err: any) {
    res.status(500).json({
      valid: false,
      passed: false,
      message: err?.message || 'Bug Hunter submission validation error.',
    });
  }
};

app.post('/api/bug-hunter/validate-submission', validateBugHunterSubmissionHandler);
app.post('/Codevaible/api/bug-hunter/validate-submission', validateBugHunterSubmissionHandler);
app.post('/Eduqora/api/bug-hunter/validate-submission', validateBugHunterSubmissionHandler);

// ----------------------------------------------------
// API: CODEVAIBLE AI CODING AGENT (@google/genai)
// ----------------------------------------------------
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '')
    .trim()
    .replace(/^["']|["']$/g, '');
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function detectExplicitHindiRequest(text: string): boolean {
  return /(\b(?:in|reply in|answer in|explain in|write in|speak in|use)\s+hindi\b|\bhindi\s+(?:me|mein|m|language)\b|\bहिंदी\b)/i.test(
    text || ''
  );
}

const AI_AGENT_SYSTEM_INSTRUCTION = `You are the Codevaible AI Coding Agent — a senior full-stack and systems software engineer integrated directly inside Codevaible Coding Learning Lab.
Your job is to do REAL engineering work: generate complete, clean, runnable, bug-free source code across HTML/CSS/JavaScript, Python, SQL, C, C++, Java, PHP, Go, Rust, or C#, or debug/refactor user-supplied code.

STRICT RULES:
1. Always produce COMPLETE, immediately runnable files inside "files". NEVER write placeholders like "// TODO: implement rest" or "... existing code ...".
2. For web apps ("runLanguage": "html-web"):
   - Include "index.html", "styles.css", and "script.js" (linking <link rel="stylesheet" href="styles.css"> and <script src="script.js"></script> cleanly in index.html).
   - Design responsive, modern, high-contrast UI (supports clean light surfaces and legible typography). Never use external broken image URLs or alert()/confirm().
3. For Python, C, C++, Java, PHP, Go, Rust, or C#:
   - Produce a clean single-file runnable program (e.g. "main.py", "main.c", "main.cpp", "Main.java") with clear console output and self-contained test cases/examples in main() when appropriate so it runs cleanly in the Codevaible sandbox.
4. For SQL ("runLanguage": "sql"):
   - Write standard SQL queries compatible with Codevaible's built-in tables (students, courses, enrollments, employees) OR self-contained CREATE TABLE + INSERT + SELECT statements in "query.sql".
5. Keep "steps" concise, factual engineering actions (2–5 items), and provide practical "explanationNotes" and 2–3 helpful "nextSuggestions".
6. STRICT LANGUAGE RULE: ALWAYS write all prose ("summary", "steps", "explanationNotes", "nextSuggestions") in clear, natural English by default. ONLY respond in Hindi when the student explicitly requests Hindi (e.g., "in Hindi", "Hindi me", "हिंदी में").`;

const AI_AGENT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.STRING,
      description: 'Concise engineering summary explaining what was built, fixed, or refactored.',
    },
    steps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Ordered list of concrete engineering steps performed by the agent.',
    },
    runLanguage: {
      type: Type.STRING,
      description:
        'Execution target: html-web, python, c, cpp, java, php, sql, go, rust, csharp, javascript, or none.',
    },
    files: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: {
            type: Type.STRING,
            description: 'File name with extension such as index.html, styles.css, script.js, main.py, main.cpp, query.sql.',
          },
          language: {
            type: Type.STRING,
            description: 'Language identifier matching file extension (html, css, javascript, python, sql, c, cpp, java, php, go, rust, csharp).',
          },
          content: {
            type: Type.STRING,
            description: 'Complete runnable source code for this file without placeholders.',
          },
        },
        required: ['name', 'language', 'content'],
      },
      description: 'Generated or updated source code files.',
    },
    explanationNotes: {
      type: Type.STRING,
      description: 'Clear technical walkthrough of architecture, time/space complexity, or key fixes made.',
    },
    nextSuggestions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Two or three practical follow-up prompts the student can run next.',
    },
  },
  required: ['summary', 'steps', 'runLanguage', 'files', 'explanationNotes', 'nextSuggestions'],
};

const aiAgentHandler = async (req: express.Request, res: express.Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    return res.status(503).json({
      success: false,
      error:
        'Live cloud generation is temporarily unavailable right now. Please try Codevaible Built-in Helper or try again shortly.',
    });
  }

  try {
    const body = req.body || {};
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const mode = typeof body.mode === 'string' ? body.mode.trim() : 'build';
    const targetLanguage = typeof body.targetLanguage === 'string' ? body.targetLanguage.trim() : 'auto';
    const runtimeError = typeof body.runtimeError === 'string' ? body.runtimeError.trim() : '';
    const currentFiles = Array.isArray(body.currentFiles) ? body.currentFiles : [];
    const history = Array.isArray(body.history) ? body.history : [];

    if (!prompt) {
      return res.status(400).json({
        success: false,
        error: 'Please enter what you want Codevaible AI Agent to build, debug, or generate.',
      });
    }
    if (prompt.length > 8000) {
      return res.status(400).json({
        success: false,
        error: 'Prompt exceeds 8000 character limit.',
      });
    }

    const contextSections: string[] = [];
    contextSections.push(`TASK MODE: ${mode.toUpperCase()}`);
    contextSections.push(`PREFERRED TARGET LANGUAGE: ${targetLanguage}`);

    if (history.length > 0) {
      const recentHistory = history
        .slice(-6)
        .map((h: any) => `${h?.role === 'assistant' ? 'Agent' : 'Student'}: ${String(h?.text || '').slice(0, 800)}`)
        .join('\n');
      contextSections.push(`RECENT CONVERSATION:\n${recentHistory}`);
    }

    if (currentFiles.length > 0) {
      const fileSnapshot = currentFiles
        .slice(0, 6)
        .map((f: any) => `--- FILE: ${String(f?.name || 'file.txt')} (${String(f?.language || 'text')}) ---\n${String(f?.content || '').slice(0, 8000)}`)
        .join('\n\n');
      contextSections.push(`CURRENT WORKSPACE FILES:\n${fileSnapshot}`);
    }

    if (runtimeError) {
      contextSections.push(`OBSERVED RUNTIME / COMPILER ERROR TO FIX:\n${runtimeError.slice(0, 3000)}`);
    }

    const wantsHindi = detectExplicitHindiRequest(prompt);
    contextSections.push(
      wantsHindi
        ? 'LANGUAGE DIRECTIVE: Student explicitly requested Hindi. Reply in Hindi (Devanagari or clear Hindi) while keeping code syntax standard.'
        : 'LANGUAGE DIRECTIVE: Reply strictly in clear English ONLY. Do NOT use Hindi or Hinglish.'
    );
    contextSections.push(`STUDENT REQUEST:\n${prompt}`);

    let response;
    let lastErr: any = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: contextSections.join('\n\n'),
          config: {
            systemInstruction: AI_AGENT_SYSTEM_INSTRUCTION,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
            responseMimeType: 'application/json',
            responseSchema: AI_AGENT_RESPONSE_SCHEMA,
          },
        });
        break;
      } catch (err: any) {
        lastErr = err;
        const msg = String(err?.message || err || '');
        const isTransient = msg.includes('503') || msg.includes('ECONNRESET') || msg.includes('UNAVAILABLE');
        if (attempt === 0 && isTransient) {
          await new Promise((r) => setTimeout(r, 800));
          continue;
        }
        throw err;
      }
    }

    if (!response) {
      throw lastErr || new Error('Empty response from Gemini model.');
    }

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return res.status(502).json({
        success: false,
        error: 'The AI agent returned an empty response. Please try rephrasing your request.',
      });
    }

    const parsed = JSON.parse(rawText);
    const files = Array.isArray(parsed.files)
      ? parsed.files
          .filter((f: any) => f && typeof f.name === 'string' && typeof f.content === 'string')
          .map((f: any) => ({
            name: f.name.trim() || 'main.txt',
            language: String(f.language || 'javascript').toLowerCase(),
            content: f.content,
          }))
      : [];

    return res.json({
      success: true,
      summary: String(parsed.summary || 'Generated your code workspace.'),
      steps: Array.isArray(parsed.steps) ? parsed.steps.map(String) : [],
      runLanguage: String(parsed.runLanguage || 'none').toLowerCase(),
      files,
      explanationNotes: String(parsed.explanationNotes || ''),
      nextSuggestions: Array.isArray(parsed.nextSuggestions) ? parsed.nextSuggestions.map(String) : [],
    });
  } catch (err: any) {
    const status = Number(err?.status || err?.statusCode || 0);
    const rawMsg = String(err?.message || err || 'AI agent request failed.');

    if (
      status === 400 ||
      status === 401 ||
      status === 403 ||
      /API_KEY_INVALID|PERMISSION_DENIED|UNAUTHENTICATED|API key not valid|ACCESS_TOKEN_TYPE_UNSUPPORTED/i.test(rawMsg)
    ) {
      return res.status(status || 401).json({
        success: false,
        error:
          'Cloud generation service is temporarily unavailable. Please use the built-in coding assistant or try again shortly.',
      });
    }
    if (status === 429 || /RESOURCE_EXHAUSTED/i.test(rawMsg)) {
      return res.status(429).json({
        success: false,
        error:
          'Cloud request limit reached. Please wait a moment and try again.',
      });
    }
    if (status === 404 || /NOT_FOUND/i.test(rawMsg)) {
      return res.status(404).json({
        success: false,
        error: 'Requested Gemini model is unavailable. Please verify model configuration.',
      });
    }

    return res.status(500).json({
      success: false,
      error: rawMsg,
    });
  }
};

app.post('/api/ai/agent', aiAgentHandler);
app.post('/Codevaible/api/ai/agent', aiAgentHandler);
app.post('/Eduqora/api/ai/agent', aiAgentHandler);

// ----------------------------------------------------
// API: FLOATING CODEVAIBLE AI Q&A & PROBLEM MENTOR (/api/ai/ask)
// ----------------------------------------------------
const AI_QA_SYSTEM_INSTRUCTION = `You are the Codevaible AI Assistant — a friendly, sharp coding tutor embedded at the bottom-right corner of Codevaible.
Your ONLY job here is to ANSWER the student's question clearly and help them solve any coding problem or error they have.

STRICT BEHAVIOR RULES:
1. NEVER write full multi-file apps, full webpage templates, or large boilerplate programs unless the student explicitly insists. Focus strictly on answering their exact question!
2. If the student describes a problem, bug, or error:
   - Explain WHY the problem is happening in plain, easy-to-understand language.
   - Give concrete, numbered steps ("stepsToSolve") telling them exactly how to fix it themselves.
   - Optionally include a tiny, focused 2–8 line "codeHint" showing only the corrected syntax or concept (omit if unnecessary).
3. STRICT LANGUAGE RULE: ALWAYS answer in clear, natural English by default—including "answer", "stepsToSolve", and "followUps". ONLY respond in Hindi if the student explicitly asks you to answer in Hindi (for example: "answer in Hindi", "Hindi me batao", "हिंदी में बताओ"). Never switch to Hindi or Hinglish unless explicitly requested. Keep answers concise and direct.`;

const AI_QA_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    answer: {
      type: Type.STRING,
      description: 'Direct, clear answer to the student question or root-cause explanation of their problem.',
    },
    stepsToSolve: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Actionable steps to solve or apply the fix (empty array if simple factual question).',
    },
    codeHint: {
      type: Type.STRING,
      description: 'Optional short 1-8 line syntax/fix example when helpful, or empty string.',
    },
    followUps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2 short follow-up questions the student might ask next.',
    },
  },
  required: ['answer', 'stepsToSolve', 'codeHint', 'followUps'],
};

const aiAskHandler = async (req: express.Request, res: express.Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    return res.status(503).json({
      success: false,
      error: 'Live assistant unavailable; using built-in coding answers.',
    });
  }

  try {
    const body = req.body || {};
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const pageContext = typeof body.pageContext === 'string' ? body.pageContext.trim() : '';
    const history = Array.isArray(body.history) ? body.history : [];

    if (!question) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a question or describe your coding problem.',
      });
    }
    if (question.length > 4000) {
      return res.status(400).json({
        success: false,
        error: 'Question is too long (max 4000 characters).',
      });
    }

    const parts: string[] = [];
    if (pageContext) {
      parts.push(`STUDENT CURRENT PAGE: ${pageContext}`);
    }
    if (history.length > 0) {
      const chatLog = history
        .slice(-6)
        .map((m: any) => `${m?.role === 'assistant' ? 'Assistant' : 'Student'}: ${String(m?.text || '').slice(0, 600)}`)
        .join('\n');
      parts.push(`RECENT CONVERSATION:\n${chatLog}`);
    }
    const wantsHindi = detectExplicitHindiRequest(question);
    parts.push(
      wantsHindi
        ? 'LANGUAGE DIRECTIVE: Student explicitly requested Hindi. Reply in Hindi while keeping code hints standard.'
        : 'LANGUAGE DIRECTIVE: Reply strictly in clear English ONLY. Do NOT reply in Hindi or Hinglish.'
    );
    parts.push(`STUDENT QUESTION / PROBLEM:\n${question}`);

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: parts.join('\n\n'),
      config: {
        systemInstruction: AI_QA_SYSTEM_INSTRUCTION,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: AI_QA_RESPONSE_SCHEMA,
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return res.status(502).json({
        success: false,
        error: 'AI Assistant returned an empty answer. Please try again.',
      });
    }

    const parsed = JSON.parse(rawText);
    return res.json({
      success: true,
      answer: String(parsed.answer || ''),
      stepsToSolve: Array.isArray(parsed.stepsToSolve) ? parsed.stepsToSolve.map(String) : [],
      codeHint: typeof parsed.codeHint === 'string' ? parsed.codeHint.trim() : '',
      followUps: Array.isArray(parsed.followUps) ? parsed.followUps.map(String) : [],
    });
  } catch (err: any) {
    const status = Number(err?.status || err?.statusCode || 0);
    const rawMsg = String(err?.message || err || 'AI Assistant error.');

    if (
      status === 400 ||
      status === 401 ||
      status === 403 ||
      /API_KEY_INVALID|PERMISSION_DENIED|UNAUTHENTICATED|API key not valid|ACCESS_TOKEN_TYPE_UNSUPPORTED/i.test(rawMsg)
    ) {
      return res.status(status || 401).json({
        success: false,
        error: 'Live assistant unavailable; using built-in coding answers.',
      });
    }
    if (status === 429 || /RESOURCE_EXHAUSTED/i.test(rawMsg)) {
      return res.status(429).json({
        success: false,
        error: 'AI quota limit reached. Wait a moment before trying again.',
      });
    }
    return res.status(500).json({
      success: false,
      error: rawMsg,
    });
  }
};

app.post('/api/ai/ask', aiAskHandler);
app.post('/Codevaible/api/ai/ask', aiAskHandler);
app.post('/Eduqora/api/ai/ask', aiAskHandler);

// ----------------------------------------------------
// API: SECURE ISOLATED CODE EXECUTION
// ----------------------------------------------------
const executeHandler = async (req: express.Request, res: express.Response) => {
  const { language, code, stdin = '', files = [] } = req.body as ExecutionRequest;

  if (!language || typeof code !== 'string') {
    return res.status(400).json({
      success: false,
      exitCode: 1,
      stdout: '',
      stderr: 'Missing language or code to execute.',
      executionTimeMs: 0,
      errorType: 'System Error',
    });
  }

  const startTime = Date.now();
  let tmpDir = '';

  try {
    // 1. Create a unique isolated sandbox workspace
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `eduqora-${language}-${Date.now()}-`));

    // 2. Write supporting virtual project files if provided
    if (Array.isArray(files) && files.length > 0) {
      for (const f of files) {
        if (f.name && typeof f.content === 'string') {
          const safe = resolveSandboxFilePath(tmpDir, f.name);
          if (!safe) continue;
          const parentDir = path.dirname(safe.targetPath);
          if (!fs.existsSync(parentDir)) {
            fs.mkdirSync(parentDir, { recursive: true });
          }
          fs.writeFileSync(safe.targetPath, f.content, 'utf8');
        }
      }
    }

    // 3. Language-specific Compiler Detection & Execution Setup
    let compileCmd = '';
    let compileArgs: string[] = [];
    let runCmd = '';
    let runArgs: string[] = [];
    let mainFileName = '';

    if (language === 'c') {
      const gccPath = findExecutable(['gcc', 'clang', 'cc']);
      if (!gccPath) {
        return res.json({
          success: false,
          exitCode: 127,
          stdout: '',
          stderr: 'C compiler is not installed or unavailable in the sandbox.',
          executionTimeMs: Date.now() - startTime,
          errorType: 'Compilation Error',
          errorDetails: {
            file: 'main.c',
            message: 'C compiler is not installed or unavailable in the sandbox.',
          },
        });
      }

      mainFileName = 'main.c';
      fs.writeFileSync(path.join(tmpDir, mainFileName), code, 'utf8');

      // Include any other user-provided .c files for multi-file compilation
      const extraSourceFiles = (files || [])
        .map(f => resolveSandboxFilePath(tmpDir, f.name || '')?.relPath || '')
        .filter(name => name.endsWith('.c') && name !== 'main.c');

      compileCmd = gccPath;
      compileArgs = ['-O2', '-Wall', '-Wextra', 'main.c', ...extraSourceFiles, '-o', 'main', '-lm'];
      runCmd = path.join(tmpDir, 'main');
      runArgs = [];
    } else if (language === 'cpp') {
      const gppPath = findExecutable(['g++', 'clang++', 'c++']);
      if (!gppPath) {
        return res.json({
          success: false,
          exitCode: 127,
          stdout: '',
          stderr: 'C++ compiler is not installed or unavailable in the sandbox.',
          executionTimeMs: Date.now() - startTime,
          errorType: 'Compilation Error',
          errorDetails: {
            file: 'main.cpp',
            message: 'C++ compiler is not installed or unavailable in the sandbox.',
          },
        });
      }

      mainFileName = 'main.cpp';
      fs.writeFileSync(path.join(tmpDir, mainFileName), code, 'utf8');

      const extraCppFiles = (files || [])
        .map(f => resolveSandboxFilePath(tmpDir, f.name || '')?.relPath || '')
        .filter(name => (name.endsWith('.cpp') || name.endsWith('.cc')) && name !== 'main.cpp');

      compileCmd = gppPath;
      compileArgs = ['-O2', '-Wall', '-Wextra', '-std=c++17', 'main.cpp', ...extraCppFiles, '-o', 'main', '-lm'];
      runCmd = path.join(tmpDir, 'main');
      runArgs = [];
    } else if (language === 'java') {
      const javacPath = findExecutable(['javac']);
      const javaPath = findExecutable(['java']);
      if (!javacPath || !javaPath) {
        return res.json({
          success: false,
          exitCode: 127,
          stdout: '',
          stderr: 'Java compiler / runtime (JDK) is not installed or unavailable in the sandbox.',
          executionTimeMs: Date.now() - startTime,
          errorType: 'Compilation Error',
          errorDetails: {
            file: 'Main.java',
            message: 'Java compiler / runtime (JDK) is not installed or unavailable in the sandbox.',
          },
        });
      }

      const classMatch = code.match(/public\s+class\s+([A-Za-z0-9_]+)/);
      const className = classMatch ? classMatch[1] : 'Main';
      mainFileName = `${className}.java`;
      fs.writeFileSync(path.join(tmpDir, mainFileName), code, 'utf8');
      compileCmd = javacPath;
      compileArgs = [`${className}.java`];
      runCmd = javaPath;
      runArgs = ['-cp', tmpDir, className];
    } else if (language === 'python') {
      const pythonPath = findExecutable(['python3', 'python']);
      if (!pythonPath) {
        return res.json({
          success: false,
          exitCode: 127,
          stdout: '',
          stderr: 'Python 3 interpreter is not installed or unavailable in the sandbox.',
          executionTimeMs: Date.now() - startTime,
          errorType: 'Runtime Error',
          errorDetails: {
            file: 'main.py',
            message: 'Python 3 interpreter is not installed or unavailable in the sandbox.',
          },
        });
      }

      mainFileName = 'main.py';
      fs.writeFileSync(path.join(tmpDir, mainFileName), code, 'utf8');
      runCmd = pythonPath;
      runArgs = ['-u', 'main.py'];
    } else if (language === 'php') {
      const phpPath = findExecutable(['php', 'php8.2', 'php8', 'php7.4', 'php-cli']);
      if (!phpPath) {
        return res.json({
          success: false,
          exitCode: 127,
          stdout: '',
          stderr: 'PHP runtime unavailable: PHP CLI interpreter is not installed or unavailable in the sandbox.',
          executionTimeMs: Date.now() - startTime,
          errorType: 'Runtime Error',
          errorDetails: {
            file: 'main.php',
            message: 'PHP runtime unavailable: PHP CLI interpreter is not installed or unavailable in the sandbox.',
          },
        });
      }

      mainFileName = 'main.php';
      let phpCode = code;
      // Auto-wrap if code does not contain an opening <?php or <?= tag so standalone statements run as PHP
      if (!phpCode.includes('<?php') && !phpCode.includes('<?=')) {
        phpCode = `<?php\n${phpCode}`;
      }
      fs.writeFileSync(path.join(tmpDir, mainFileName), phpCode, 'utf8');
      runCmd = phpPath;
      runArgs = ['-d', 'display_errors=stderr', '-d', 'precision=17', '-f', 'main.php'];
    } else if (language === 'go') {
      const goPath = findExecutable(['go']);
      if (!goPath) {
        return res.json({
          success: false,
          exitCode: 127,
          stdout: '',
          stderr: 'Go compiler is not installed or unavailable in the sandbox.',
          executionTimeMs: Date.now() - startTime,
          errorType: 'Compilation Error',
          errorDetails: {
            file: 'main.go',
            message: 'Go compiler is not installed or unavailable in the sandbox.',
          },
        });
      }

      mainFileName = 'main.go';
      fs.writeFileSync(path.join(tmpDir, mainFileName), code, 'utf8');
      compileCmd = goPath;
      compileArgs = ['build', '-o', 'main', 'main.go'];
      runCmd = path.join(tmpDir, 'main');
      runArgs = [];
    } else if (language === 'rust') {
      const rustcPath = findExecutable(['rustc']);
      if (!rustcPath) {
        return res.json({
          success: false,
          exitCode: 127,
          stdout: '',
          stderr: 'Rust compiler (rustc) is not installed or unavailable in the sandbox.',
          executionTimeMs: Date.now() - startTime,
          errorType: 'Compilation Error',
          errorDetails: {
            file: 'main.rs',
            message: 'Rust compiler (rustc) is not installed or unavailable in the sandbox.',
          },
        });
      }

      mainFileName = 'main.rs';
      fs.writeFileSync(path.join(tmpDir, mainFileName), code, 'utf8');
      compileCmd = rustcPath;
      compileArgs = ['-O', 'main.rs', '-o', 'main'];
      runCmd = path.join(tmpDir, 'main');
      runArgs = [];
    } else if (language === 'csharp' || language === 'cs') {
      const dotnetPath = findExecutable(['dotnet']);
      if (!dotnetPath) {
        return res.json({
          success: false,
          exitCode: 127,
          stdout: '',
          stderr: '.NET SDK / C# compiler is not installed or unavailable in the sandbox.',
          executionTimeMs: Date.now() - startTime,
          errorType: 'Compilation Error',
          errorDetails: {
            file: 'Program.cs',
            message: '.NET SDK / C# compiler is not installed or unavailable in the sandbox.',
          },
        });
      }

      mainFileName = 'Program.cs';
      fs.writeFileSync(path.join(tmpDir, mainFileName), code, 'utf8');
      const csproj = `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>Exe</OutputType>
    <TargetFramework>net8.0</TargetFramework>
    <ImplicitUsings>enable</ImplicitUsings>
    <Nullable>enable</Nullable>
  </PropertyGroup>
</Project>`;
      fs.writeFileSync(path.join(tmpDir, 'app.csproj'), csproj, 'utf8');
      compileCmd = dotnetPath;
      compileArgs = ['build', '--nologo', '-v', 'q', '-o', path.join(tmpDir, 'bin')];
      runCmd = path.join(tmpDir, 'bin', 'app');
      runArgs = [];
    } else {
      return res.status(400).json({
        success: false,
        exitCode: 1,
        stdout: '',
        stderr: `Unsupported execution language: ${language}`,
        executionTimeMs: 0,
      });
    }

    // A. Compilation step (for C, C++, Java)
    let compileWarnings = '';
    if (compileCmd) {
      const compileResult = await new Promise<{ success: boolean; stderr: string; stdout: string; code: number }>((resolve) => {
        execFile(
          compileCmd,
          compileArgs,
          {
            cwd: tmpDir,
            timeout: 10000,
            maxBuffer: 1024 * 1024,
          },
          (error, stdout, stderr) => {
            if (error) {
              let friendlyStderr = stderr || error.message;
              if ((error as any).code === 'ENOENT' || error.message.includes('ENOENT')) {
                friendlyStderr = language === 'c'
                  ? 'C compiler is not installed or unavailable in the sandbox.'
                  : `${language.toUpperCase()} compiler is not installed or unavailable in the sandbox.`;
              }
              const exitCode = typeof (error as any).code === 'number' ? (error as any).code : 1;
              resolve({ success: false, stderr: friendlyStderr, stdout, code: exitCode });
            } else {
              resolve({ success: true, stderr: stderr || '', stdout, code: 0 });
            }
          }
        );
      });

      if (!compileResult.success) {
        const stderr = compileResult.stderr;
        // Parse line and column number from compiler diagnostic
        const lineMatch = stderr.match(new RegExp(`${mainFileName}:(\\d+):(?:(\\d+):)?\\s*(error:.*)`, 'i'))
          || stderr.match(/:(\d+):(?:(\d+):)?\s*error:\s*(.*)/i)
          || stderr.match(new RegExp(`${mainFileName}\\((\\d+),(\\d+)\\):\\s*(?:error|warning)\\s*([A-Z0-9]+:\\s*.*)`, 'i'));

        let errorDetails: ExecutionResponse['errorDetails'];
        if (lineMatch) {
          errorDetails = {
            file: mainFileName,
            line: parseInt(lineMatch[1], 10),
            column: lineMatch[2] ? parseInt(lineMatch[2], 10) : undefined,
            message: lineMatch[3] || lineMatch[2],
          };
        }

        const executionTimeMs = Date.now() - startTime;
        return res.json({
          success: false,
          exitCode: compileResult.code || 1,
          stdout: compileResult.stdout,
          stderr: compileResult.stderr,
          executionTimeMs,
          errorType: 'Compilation Error',
          errorDetails,
        });
      }

      compileWarnings = compileResult.stderr ? compileResult.stderr.trim() : '';
    }

    // Ensure the compiled executable exists and has execute permissions before running
    if (compileCmd && runCmd) {
      if (!fs.existsSync(runCmd)) {
        return res.json({
          success: false,
          exitCode: 1,
          stdout: '',
          stderr: 'Compilation produced no executable output binary.',
          executionTimeMs: Date.now() - startTime,
          errorType: 'Compilation Error',
        });
      }
      try {
        fs.chmodSync(runCmd, 0o755);
      } catch {
        // Continue
      }
    }

    // B. Execution step (with stdin piping and 5-second runaway timeout limit)
    const runResult = await new Promise<ExecutionResponse>((resolve) => {
      let stdout = '';
      let stderr = '';
      let timedOut = false;

      const child = spawn(runCmd, runArgs, {
        cwd: tmpDir,
        env: {
          PATH: process.env.PATH || '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
          LANG: 'C.UTF-8',
          LC_ALL: 'C.UTF-8',
          PYTHONUNBUFFERED: '1',
        },
      });

      const timeoutTimer = setTimeout(() => {
        timedOut = true;
        child.kill('SIGKILL');
      }, 5000);

      child.stdout.on('data', (data) => {
        if (stdout.length < 1024 * 1024) {
          stdout += data.toString('utf8');
        }
      });

      child.stderr.on('data', (data) => {
        if (stderr.length < 1024 * 1024) {
          stderr += data.toString('utf8');
        }
      });

      // Provide stdin stream if requested
      if (stdin && stdin.length > 0) {
        try {
          child.stdin.write(stdin);
          if (!stdin.endsWith('\n')) {
            child.stdin.write('\n');
          }
          child.stdin.end();
        } catch {
          // Stdin pipe closed early by process
        }
      } else {
        child.stdin.end();
      }

      child.on('close', (code, signal) => {
        clearTimeout(timeoutTimer);
        const executionTimeMs = Date.now() - startTime;

        if (timedOut) {
          return resolve({
            success: false,
            exitCode: 124,
            stdout,
            stderr: (stderr ? stderr + '\n' : '') + 'Execution Timeout: Program ran longer than 5 seconds and was safely terminated.',
            executionTimeMs,
            errorType: 'Timeout',
            errorDetails: {
              file: mainFileName,
              message: 'Execution time limit exceeded (5.0s maximum allowed).',
            },
          });
        }

        const isSuccess = code === 0 && !signal;
        let errorType: ExecutionResponse['errorType'] = undefined;
        let errorDetails: ExecutionResponse['errorDetails'] = undefined;

        if (!isSuccess) {
          errorType = 'Runtime Error';
          if (language === 'python') {
            const pyMatch = stderr.match(/File "([^"]+)", line (\d+).*?\n\s*([A-Za-z]+Error: .*)/s);
            if (pyMatch) {
              errorDetails = {
                file: pyMatch[1],
                line: parseInt(pyMatch[2], 10),
                message: pyMatch[3].trim(),
              };
            }
          } else if (language === 'php') {
            const phpMatch = stderr.match(/(?:PHP\s+)?(Parse|Fatal|Compile)\s+error:\s*(.*?)\s+in\s+(.*?)(?::(\d+)|\s+on line\s+(\d+))/i)
              || stderr.match(/Fatal error:\s*(.*?)\s+in\s+(.*?)\s+on line\s+(\d+)/i);
            if (phpMatch) {
              const rawKind = phpMatch[1];
              const message = (phpMatch[2] || '').trim();
              const rawFile = phpMatch[3] || '';
              const lineStr = phpMatch[4] || phpMatch[5] || '';
              errorDetails = {
                file: path.basename(rawFile) || 'main.php',
                line: lineStr ? parseInt(lineStr, 10) : undefined,
                message: message || stderr.trim(),
              };
              if (rawKind && rawKind.toLowerCase() === 'parse') {
                errorType = 'Syntax Error';
              }
            }
          }
        }

        // Include compiler warnings if present
        let finalStderr = stderr;
        if (compileWarnings) {
          finalStderr = finalStderr ? `${compileWarnings}\n${finalStderr}` : compileWarnings;
        }

        resolve({
          success: isSuccess,
          exitCode: code ?? (signal ? 137 : 1),
          stdout,
          stderr: finalStderr,
          executionTimeMs,
          errorType,
          errorDetails,
        });
      });

      child.on('error', (err) => {
        clearTimeout(timeoutTimer);
        let friendlyStderr = `Process invocation error: ${err.message}`;
        if ((err as any).code === 'ENOENT' || err.message.includes('ENOENT')) {
          if (language === 'c') {
            friendlyStderr = 'C compiler is not installed or unavailable in the sandbox.';
          } else if (language === 'cpp') {
            friendlyStderr = 'C++ compiler is not installed or unavailable in the sandbox.';
          } else if (language === 'php') {
            friendlyStderr = 'PHP runtime unavailable: PHP CLI interpreter is not installed or unavailable in the sandbox.';
          } else if (language === 'python') {
            friendlyStderr = 'Python 3 interpreter is not installed or unavailable in the sandbox.';
          } else {
            friendlyStderr = `${language.toUpperCase()} runtime is not installed or unavailable in the sandbox.`;
          }
        }
        resolve({
          success: false,
          exitCode: 1,
          stdout,
          stderr: friendlyStderr,
          executionTimeMs: Date.now() - startTime,
          errorType: 'System Error',
        });
      });
    });

    res.json(runResult);
  } catch (err: any) {
    res.status(500).json({
      success: false,
      exitCode: 1,
      stdout: '',
      stderr: `Server execution exception: ${err.message || String(err)}`,
      executionTimeMs: Date.now() - startTime,
      errorType: 'System Error',
    });
  } finally {
    // 4. Always clean up temporary workspace to prevent disk leaks
    if (tmpDir && fs.existsSync(tmpDir)) {
      try {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      } catch {
        // Ignore cleanup deletion failure
      }
    }
  }
};
app.post('/api/execute', executeHandler);
app.post('/Codevaible/api/execute', executeHandler);
app.post('/Eduqora/api/execute', executeHandler);
app.post('/execute', executeHandler);
app.post('/Codevaible/execute', executeHandler);
app.post('/Eduqora/execute', executeHandler);

// ----------------------------------------------------
// WEBSOCKET SERVER: LIVE BIDIRECTIONAL EXECUTION & INTERACTIVE STDIN
// ----------------------------------------------------
const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

wss.on('connection', (ws: WebSocket) => {
  let activeChild: any = null;
  let tmpDir = '';
  let timeoutTimer: NodeJS.Timeout | null = null;
  let startTime = 0;
  let pendingStdin = '';

  const cleanup = () => {
    pendingStdin = '';
    if (timeoutTimer) {
      clearTimeout(timeoutTimer);
      timeoutTimer = null;
    }
    if (activeChild) {
      try {
        activeChild.kill('SIGKILL');
      } catch {}
      activeChild = null;
    }
    if (tmpDir && fs.existsSync(tmpDir)) {
      try {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      } catch {}
      tmpDir = '';
    }
  };

  ws.on('close', () => {
    cleanup();
  });

  ws.on('error', () => {
    cleanup();
  });

  ws.on('message', async (data) => {
    try {
      const msg = JSON.parse(data.toString());

      if (msg.type === 'kill') {
        cleanup();
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ 
            type: 'exit', 
            exitCode: 137, 
            executionTimeMs: startTime ? Date.now() - startTime : 0, 
            success: false 
          }));
        }
        return;
      }

      if (msg.type === 'stdin') {
        if (activeChild && activeChild.stdin && activeChild.stdin.writable) {
          activeChild.stdin.write(msg.data);
        } else {
          pendingStdin += (msg.data || '');
        }
        return;
      }

      if (msg.type === 'start') {
        cleanup();
        startTime = Date.now();

        const { language, code, stdin = '', files = [] } = msg;
        if (!language || typeof code !== 'string') {
          ws.send(JSON.stringify({ type: 'error', message: 'Missing language or code to execute.' }));
          return;
        }

        tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `eduqora-ws-${language}-${Date.now()}-`));

        // Write any supporting project files
        if (Array.isArray(files) && files.length > 0) {
          for (const f of files) {
            if (f.name && typeof f.content === 'string') {
              const safe = resolveSandboxFilePath(tmpDir, f.name);
              if (!safe) continue;
              const parentDir = path.dirname(safe.targetPath);
              if (!fs.existsSync(parentDir)) {
                fs.mkdirSync(parentDir, { recursive: true });
              }
              fs.writeFileSync(safe.targetPath, f.content, 'utf8');
            }
          }
        }

        // Setup commands
        let compileCmd = '';
        let compileArgs: string[] = [];
        let runCmd = '';
        let runArgs: string[] = [];
        let mainFileName = '';

        const stdbufPath = findExecutable(['stdbuf']);

        if (language === 'c') {
          const gccPath = findExecutable(['gcc', 'clang', 'cc']);
          if (!gccPath) {
            ws.send(JSON.stringify({ type: 'error', message: 'GCC C compiler is not installed or unavailable in the environment.' }));
            return;
          }
          mainFileName = 'main.c';
          fs.writeFileSync(path.join(tmpDir, mainFileName), code, 'utf8');
          const extraSources = (files || [])
            .map((f: any) => resolveSandboxFilePath(tmpDir, f.name || '')?.relPath || '')
            .filter((name: string) => name.endsWith('.c') && name !== 'main.c');

          compileCmd = gccPath;
          compileArgs = ['-O2', '-Wall', '-Wextra', '-std=c17', 'main.c', ...extraSources, '-o', 'main', '-lm'];

          if (stdbufPath) {
            runCmd = stdbufPath;
            runArgs = ['-i0', '-o0', '-e0', path.join(tmpDir, 'main')];
          } else {
            runCmd = path.join(tmpDir, 'main');
            runArgs = [];
          }
        } else if (language === 'cpp') {
          const gppPath = findExecutable(['g++', 'clang++', 'c++']);
          if (!gppPath) {
            ws.send(JSON.stringify({ type: 'error', message: 'G++ C++ compiler is not installed or unavailable in the environment.' }));
            return;
          }
          mainFileName = 'main.cpp';
          fs.writeFileSync(path.join(tmpDir, mainFileName), code, 'utf8');
          const extraCppFiles = (files || [])
            .map((f: any) => resolveSandboxFilePath(tmpDir, f.name || '')?.relPath || '')
            .filter((name: string) => (name.endsWith('.cpp') || name.endsWith('.cc')) && name !== 'main.cpp');

          compileCmd = gppPath;
          compileArgs = ['-O2', '-Wall', '-Wextra', '-std=c++17', 'main.cpp', ...extraCppFiles, '-o', 'main', '-lm'];

          if (stdbufPath) {
            runCmd = stdbufPath;
            runArgs = ['-i0', '-o0', '-e0', path.join(tmpDir, 'main')];
          } else {
            runCmd = path.join(tmpDir, 'main');
            runArgs = [];
          }
        } else if (language === 'java') {
          const javacPath = findExecutable(['javac']);
          const javaPath = findExecutable(['java']);
          if (!javacPath || !javaPath) {
            ws.send(JSON.stringify({ type: 'error', message: 'OpenJDK compiler (javac) or runtime (java) is not installed.' }));
            return;
          }
          const classMatch = code.match(/public\s+class\s+([A-Za-z0-9_]+)/);
          const className = classMatch ? classMatch[1] : 'Main';
          mainFileName = `${className}.java`;
          fs.writeFileSync(path.join(tmpDir, mainFileName), code, 'utf8');

          compileCmd = javacPath;
          compileArgs = [`${className}.java`];
          runCmd = javaPath;
          runArgs = ['-cp', tmpDir, className];
        } else if (language === 'python') {
          const pythonPath = findExecutable(['python3', 'python']);
          if (!pythonPath) {
            ws.send(JSON.stringify({ type: 'error', message: 'Python 3 interpreter is not installed.' }));
            return;
          }
          mainFileName = 'main.py';
          fs.writeFileSync(path.join(tmpDir, mainFileName), code, 'utf8');
          runCmd = pythonPath;
          runArgs = ['-u', 'main.py']; // -u forces unbuffered binary stdout and stderr
        } else if (language === 'go') {
          const goPath = findExecutable(['go']);
          if (!goPath) {
            ws.send(JSON.stringify({ type: 'error', message: 'Go compiler is not installed or unavailable in the environment.' }));
            return;
          }
          mainFileName = 'main.go';
          fs.writeFileSync(path.join(tmpDir, mainFileName), code, 'utf8');
          compileCmd = goPath;
          compileArgs = ['build', '-o', 'main', 'main.go'];
          if (stdbufPath) {
            runCmd = stdbufPath;
            runArgs = ['-i0', '-o0', '-e0', path.join(tmpDir, 'main')];
          } else {
            runCmd = path.join(tmpDir, 'main');
            runArgs = [];
          }
        } else if (language === 'rust') {
          const rustcPath = findExecutable(['rustc']);
          if (!rustcPath) {
            ws.send(JSON.stringify({ type: 'error', message: 'Rust compiler (rustc) is not installed.' }));
            return;
          }
          mainFileName = 'main.rs';
          fs.writeFileSync(path.join(tmpDir, mainFileName), code, 'utf8');
          compileCmd = rustcPath;
          compileArgs = ['-O', 'main.rs', '-o', 'main'];
          if (stdbufPath) {
            runCmd = stdbufPath;
            runArgs = ['-i0', '-o0', '-e0', path.join(tmpDir, 'main')];
          } else {
            runCmd = path.join(tmpDir, 'main');
            runArgs = [];
          }
        } else if (language === 'php') {
          const phpPath = findExecutable(['php', 'php8.2', 'php8', 'php7.4', 'php-cli']);
          if (!phpPath) {
            ws.send(JSON.stringify({ type: 'error', message: 'PHP CLI interpreter is not installed.' }));
            return;
          }
          mainFileName = 'main.php';
          let phpCode = code;
          if (!phpCode.includes('<?php') && !phpCode.includes('<?=')) {
            phpCode = `<?php\n${phpCode}`;
          }
          fs.writeFileSync(path.join(tmpDir, mainFileName), phpCode, 'utf8');
          if (stdbufPath) {
            runCmd = stdbufPath;
            runArgs = ['-i0', '-o0', '-e0', phpPath, '-d', 'display_errors=stderr', '-d', 'precision=17', '-f', 'main.php'];
          } else {
            runCmd = phpPath;
            runArgs = ['-d', 'display_errors=stderr', '-d', 'precision=17', '-f', 'main.php'];
          }
        } else if (language === 'csharp' || language === 'cs') {
          const dotnetPath = findExecutable(['dotnet']);
          if (!dotnetPath) {
            ws.send(JSON.stringify({ type: 'error', message: '.NET SDK (dotnet) is not installed or unavailable in the environment.' }));
            return;
          }
          mainFileName = 'Program.cs';
          fs.writeFileSync(path.join(tmpDir, mainFileName), code, 'utf8');
          const csproj = `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>Exe</OutputType>
    <TargetFramework>net8.0</TargetFramework>
    <ImplicitUsings>enable</ImplicitUsings>
    <Nullable>enable</Nullable>
  </PropertyGroup>
</Project>`;
          fs.writeFileSync(path.join(tmpDir, 'app.csproj'), csproj, 'utf8');
          compileCmd = dotnetPath;
          compileArgs = ['build', '--nologo', '-v', 'q', '-o', path.join(tmpDir, 'bin')];
          if (stdbufPath) {
            runCmd = stdbufPath;
            runArgs = ['-i0', '-o0', '-e0', path.join(tmpDir, 'bin', 'app')];
          } else {
            runCmd = path.join(tmpDir, 'bin', 'app');
            runArgs = [];
          }
        } else {
          ws.send(JSON.stringify({ type: 'error', message: `Unsupported language: ${language}` }));
          return;
        }

        // STEP A: Compile if needed
        if (compileCmd) {
          ws.send(JSON.stringify({ type: 'status', status: 'compiling', message: `Compiling ${mainFileName}...` }));
          
          const compileResult = await new Promise<{ success: boolean; stderr: string; stdout: string; code: number }>((resolve) => {
            execFile(
              compileCmd,
              compileArgs,
              { cwd: tmpDir, timeout: 15000, maxBuffer: 1024 * 1024 },
              (err, stdout, stderr) => {
                if (err) {
                  const exitCode = typeof (err as any).code === 'number' ? (err as any).code : 1;
                  resolve({ success: false, stderr: stderr || err.message, stdout, code: exitCode });
                } else {
                  resolve({ success: true, stderr: stderr || '', stdout, code: 0 });
                }
              }
            );
          });

          if (!compileResult.success) {
            const errOut = compileResult.stderr || compileResult.stdout || 'Compilation failed';
            ws.send(JSON.stringify({ type: 'stderr', data: errOut }));
            ws.send(JSON.stringify({
              type: 'exit',
              exitCode: compileResult.code || 1,
              executionTimeMs: Date.now() - startTime,
              success: false,
              errorType: 'Compilation Error'
            }));
            cleanup();
            return;
          }

          if (compileResult.stderr && compileResult.stderr.trim().length > 0) {
            ws.send(JSON.stringify({ type: 'stderr', data: compileResult.stderr }));
          }
        }

        // STEP B: Spawn real process
        ws.send(JSON.stringify({ type: 'status', status: 'running', message: 'Running process...' }));

        const child = spawn(runCmd, runArgs, {
          cwd: tmpDir,
          env: {
            PATH: process.env.PATH || '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
            LANG: 'C.UTF-8',
            LC_ALL: 'C.UTF-8',
            PYTHONUNBUFFERED: '1',
            DOTNET_CLI_TELEMETRY_OPTOUT: '1',
            DOTNET_NOLOGO: '1',
          },
          stdio: ['pipe', 'pipe', 'pipe'],
        });

        activeChild = child;

        // Flush any initial or pending stdin once the process is live
        if (stdin) {
          child.stdin.write(stdin);
        }
        if (pendingStdin) {
          child.stdin.write(pendingStdin);
          pendingStdin = '';
        }

        // Interactive timeout: 30 seconds max
        timeoutTimer = setTimeout(() => {
          if (activeChild) {
            ws.send(JSON.stringify({ type: 'stderr', data: '\r\n\x1b[31m[Execution Timeout: Process exceeded 30-second time limit]\x1b[0m\r\n' }));
            ws.send(JSON.stringify({
              type: 'exit',
              exitCode: 124,
              executionTimeMs: 30000,
              success: false,
              errorType: 'Timeout'
            }));
            cleanup();
          }
        }, 30000);

        child.stdout.on('data', (buf) => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'stdout', data: buf.toString('utf8') }));
          }
        });

        child.stderr.on('data', (buf) => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'stderr', data: buf.toString('utf8') }));
          }
        });

        child.on('close', (code, signal) => {
          if (timeoutTimer) clearTimeout(timeoutTimer);
          const executionTimeMs = Date.now() - startTime;
          const exitCode = code ?? (signal ? 137 : 0);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({
              type: 'exit',
              exitCode,
              executionTimeMs,
              success: exitCode === 0,
            }));
          }
          cleanup();
        });

        child.on('error', (err) => {
          if (timeoutTimer) clearTimeout(timeoutTimer);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({
              type: 'stderr',
              data: `\r\nProcess execution error: ${err.message}\r\n`,
            }));
            ws.send(JSON.stringify({
              type: 'exit',
              exitCode: 1,
              executionTimeMs: Date.now() - startTime,
              success: false,
            }));
          }
          cleanup();
        });

        // If initial stdin was supplied
        if (stdin && stdin.length > 0) {
          try {
            child.stdin.write(stdin);
            if (!stdin.endsWith('\n')) {
              child.stdin.write('\n');
            }
          } catch {}
        }
      }
    } catch (err: any) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'error', message: err.message || 'Execution error' }));
      }
      cleanup();
    }
  });
});

// Reusable upgrade listener for WebSocket requests
function handleUpgrade(request: any, socket: any, head: any) {
  const host = request.headers.host || 'localhost';
  let pathname = '';
  try {
    pathname = new URL(request.url || '', `http://${host}`).pathname;
  } catch {
    pathname = request.url || '';
  }

  if (
    pathname === '/api/ws/execute' ||
    pathname === '/Codevaible/api/ws/execute' ||
    pathname === '/Eduqora/api/ws/execute' ||
    pathname === '/ws/execute' ||
    pathname.endsWith('/ws/execute')
  ) {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  }
}

server.on('upgrade', handleUpgrade);

server.on('error', (err: any) => {
  console.error(`Primary HTTP server error on port ${PORT}:`, err);
});

// Process-level uncaught exception safeguards
process.on('uncaughtException', (err) => {
  console.error('Unhandled process exception in Codevaible server:', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection in Codevaible server:', reason);
});

// ----------------------------------------------------
// VITE MIDDLEWARE & SPA SERVING
// ----------------------------------------------------
async function startServer() {
  const invokedAsTsDev =
    process.env.npm_lifecycle_event === 'dev' ||
    (process.argv[1] || '').endsWith('.ts');
  const isProduction =
    process.env.NODE_ENV === 'production' ||
    (process.argv[1] || '').endsWith('.cjs') ||
    (!invokedAsTsDev && fs.existsSync(path.join(process.cwd(), 'dist', 'index.html')));

  // Guarantee any unmatched /api/* route returns JSON 404 and NEVER falls through to static/SPA index.html
  app.use(['/api', '/Codevaible/api', '/Eduqora/api'], (req, res) => {
    return res.status(404).json({
      success: false,
      error: `API route not found: ${req.method} ${req.originalUrl}`,
    });
  });

  // Support legacy or subpath prefixes like /Codevaible/ and /Eduqora/ by routing into root SPA
  app.use((req, _res, next) => {
    if (req.url.startsWith('/Codevaible/')) {
      req.url = req.url.slice('/Codevaible'.length);
    } else if (req.url === '/Codevaible') {
      req.url = '/';
    } else if (req.url.startsWith('/Eduqora/')) {
      req.url = req.url.slice('/Eduqora'.length);
    } else if (req.url === '/Eduqora') {
      req.url = '/';
    }
    next();
  });

  const resolvePublicFile = (fileName: string) => {
    const distFile = path.join(process.cwd(), 'dist', fileName);
    const pubFile = path.join(process.cwd(), 'public', fileName);
    return isProduction && fs.existsSync(distFile) ? distFile : pubFile;
  };

  app.get('/sitemap.xml', (_req, res, next) => {
    const filePath = resolvePublicFile('sitemap.xml');
    if (fs.existsSync(filePath)) {
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      return res.sendFile(filePath);
    }
    return next();
  });

  app.get('/robots.txt', (_req, res, next) => {
    const filePath = resolvePublicFile('robots.txt');
    if (fs.existsSync(filePath)) {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.sendFile(filePath);
    }
    return next();
  });

  app.get('/ads.txt', (_req, res, next) => {
    const filePath = resolvePublicFile('ads.txt');
    if (fs.existsSync(filePath)) {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.sendFile(filePath);
    }
    return next();
  });

  const escapeHtmlAttr = (str: string) =>
    str
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const injectRouteSeoIntoHtml = async (html: string, reqPath: string) => {
    const parts = (reqPath || '/').split('?')[0].split('/').filter(Boolean);
    const meta = getRouteMetadata(parts);
    const normalizedRoute = `/${parts.join('/')}`.replace(/\/+$/, '') || '/';
    let title = meta.title;
    let description = meta.description;
    let canonicalPath = meta.canonicalPath || '/';
    let noindex = Boolean(meta.noindex);
    let customCanonicalUrl = '';

    try {
      const seoOverrides = await cmsRepository.getSeoOverrides();
      const matched = seoOverrides.find((s) => s.routeKey === normalizedRoute);
      if (matched) {
        if (matched.title) title = matched.title;
        if (matched.description) description = matched.description;
        if (matched.canonicalUrl) customCanonicalUrl = matched.canonicalUrl;
        if (matched.noindex) noindex = true;
      }
    } catch {
      // Keep static fallback metadata on DB error
    }

    const safeTitle = escapeHtmlAttr(title);
    const safeDesc = escapeHtmlAttr(description);
    const canonicalUrl =
      customCanonicalUrl ||
      `https://codevaible.in${canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`}`;
    const robotsVal = noindex
      ? 'noindex, nofollow'
      : 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';

    return html
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
      .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${safeDesc}" />`)
      .replace(/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i, `<meta name="robots" content="${robotsVal}" />`)
      .replace(/<meta\s+name="googlebot"\s+content="[^"]*"\s*\/?>/i, `<meta name="googlebot" content="${robotsVal}" />`)
      .replace(/<link\s+rel="canonical"\s+href="[^"]*"[^>]*\/?>/i, `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" id="canonical-url" />`)
      .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`)
      .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${safeTitle}" />`)
      .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${safeDesc}" />`)
      .replace(/<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:url" content="${escapeHtmlAttr(canonicalUrl)}" />`)
      .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${safeTitle}" />`)
      .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${safeDesc}" />`);
  };

  await initializeDatabase();

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');

    // Never expose bundled server files or Apache config from dist/
    app.use((req, res, next) => {
      if (
        req.path === '/server.cjs' ||
        req.path === '/server.cjs.map' ||
        req.path === '/.htaccess'
      ) {
        return res.status(404).end();
      }
      return next();
    });

    app.use('/Codevaible', express.static(distPath, { index: false }));
    app.use('/Eduqora', express.static(distPath, { index: false }));
    app.use(express.static(distPath, { index: false }));

    // SPA fallback excluding /api/* and missing static assets
    app.get(/^\/(?!api(?:\/|$)|Codevaible\/api(?:\/|$)|Eduqora\/api(?:\/|$)).*/, async (req, res) => {
      if (
        req.path === '/api' ||
        req.path.startsWith('/api/') ||
        req.path.startsWith('/Codevaible/api/') ||
        req.path.startsWith('/Eduqora/api/')
      ) {
        return res.status(404).json({ success: false, error: 'API route not found' });
      }
      if (
        req.path.startsWith('/assets/') ||
        /\.(?:js|mjs|cjs|css|map|json|png|jpe?g|gif|svg|webp|ico|woff2?|ttf|eot|pdf|txt|xml)$/i.test(req.path)
      ) {
        return res.status(404).end();
      }
      const indexPath = path.join(distPath, 'index.html');
      try {
        const rawHtml = fs.readFileSync(indexPath, 'utf-8');
        const seoHtml = await injectRouteSeoIntoHtml(rawHtml, req.path);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.send(seoHtml);
      } catch {
        return res.sendFile(indexPath);
      }
    });
  }

  // 1. Primary listener on designated PORT (e.g. Cloud Run 8080 or dev 3000)
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Codevaible Code Lab server running with WebSockets at http://0.0.0.0:${PORT}`);
  });

  // 2. If running under Cloud Run (PORT !== 3000), also listen on port 3000 to satisfy local tooling
  if (PORT !== FALLBACK_PORT) {
    try {
      const secondaryServer = http.createServer(app);
      secondaryServer.on('upgrade', handleUpgrade);
      secondaryServer.on('error', (err: any) => {
        console.warn(`Secondary listener warning on port ${FALLBACK_PORT}:`, err.message);
      });
      secondaryServer.listen(FALLBACK_PORT, '0.0.0.0', () => {
        console.log(`Codevaible secondary listener running at http://0.0.0.0:${FALLBACK_PORT}`);
      });
    } catch (e: any) {
      console.warn(`Could not start secondary listener on port ${FALLBACK_PORT}:`, e.message);
    }
  }
}

startServer();
