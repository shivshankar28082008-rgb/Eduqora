import React, { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Coins,
  Heart,
  HelpCircle,
  Lightbulb,
  Regex,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { GameMode, UserGameProfile } from '../../types/game';
import { ArcadeGameProgressMap, gameService } from '../../services/gameService';
import { gameAudio } from '../../utils/gameAudio';

interface RegexDetectiveGameProps {
  profile: UserGameProfile;
  arcadeProgress: ArcadeGameProgressMap;
  onProfileUpdated: (updated: UserGameProfile, arcade: ArcadeGameProgressMap) => void;
  onExit: () => void;
  isLoggedIn?: boolean;
  onRequestSaveLogin?: () => void;
}

interface RegexCase {
  text: string;
  shouldMatch: boolean;
}

interface RegexLevelConfig {
  id: string;
  levelNumber: number;
  title: string;
  topic: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  prompt: string;
  starterPattern: string;
  defaultFlagI?: boolean;
  cases: RegexCase[];
  timeLimitSeconds: number;
  xpReward: number;
  coinReward: number;
  hints: string[];
  explanation: string;
}

const REGEX_LEVELS: RegexLevelConfig[] = [
  {
    id: 'regex-anchors-1',
    levelNumber: 1,
    title: 'Exact Start & End Anchors',
    topic: 'Anchors ^ and $',
    difficulty: 'Beginner',
    prompt: 'Match ONLY the exact word `bug` (must NOT match `"debug"` or `"buggy"`). Use `^` and `$` anchors!',
    starterPattern: 'bug',
    cases: [
      { text: 'bug', shouldMatch: true },
      { text: 'debug', shouldMatch: false },
      { text: 'buggy', shouldMatch: false },
      { text: 'bugs', shouldMatch: false },
    ],
    timeLimitSeconds: 65,
    xpReward: 40,
    coinReward: 12,
    hints: [
      '`^` pins the match to the start of the string, and `$` pins it to the end.',
      'Pattern: `^bug$`',
    ],
    explanation: 'Without `^` and `$`, a regex searches anywhere inside a string. Anchoring `^bug$` enforces an exact full-string match.',
  },
  {
    id: 'regex-digits-2',
    levelNumber: 2,
    title: 'Ticket ID Digits',
    topic: 'Character Class \\d+',
    difficulty: 'Beginner',
    prompt: 'Match strings formatted as `CV-` followed by one or more digits (and nothing else), like `CV-42` or `CV-1009`.',
    starterPattern: '^CV-\\d$',
    cases: [
      { text: 'CV-42', shouldMatch: true },
      { text: 'CV-1009', shouldMatch: true },
      { text: 'CV-0', shouldMatch: true },
      { text: 'CV-', shouldMatch: false },
      { text: 'CV-abc', shouldMatch: false },
      { text: 'XCV-42', shouldMatch: false },
    ],
    timeLimitSeconds: 70,
    xpReward: 45,
    coinReward: 15,
    hints: [
      '`\\d` alone matches only a single digit.',
      'Add `+` quantifier (`\\d+`) so 1 or more digits match cleanly: `^CV-\\d+$`.',
    ],
    explanation: 'The `+` quantifier means "one or more times", turning single-digit `\\d` into a full integer sequence matcher.',
  },
  {
    id: 'regex-optional-3',
    levelNumber: 3,
    title: 'Protocol Optional `s`',
    topic: 'Optional Quantifier ?',
    difficulty: 'Beginner',
    prompt: 'Match strings starting with either `http://` or `https://` followed by at least one non-space character.',
    starterPattern: '^https://\\S+$',
    cases: [
      { text: 'https://codevaible.in', shouldMatch: true },
      { text: 'http://localhost', shouldMatch: true },
      { text: 'ftp://files.net', shouldMatch: false },
      { text: 'https://', shouldMatch: false },
      { text: 'http//missingcolon', shouldMatch: false },
    ],
    timeLimitSeconds: 75,
    xpReward: 55,
    coinReward: 18,
    hints: [
      '`?` makes the preceding character optional (0 or 1 times).',
      'Use `^https?://\\S+$` so both `http://` and `https://` match.',
    ],
    explanation: '`s?` matches zero or one `"s"` character cleanly without needing verbose alternation.',
  },
  {
    id: 'regex-boundary-4',
    levelNumber: 4,
    title: 'Word Boundary `cat` Hunter',
    topic: 'Word Boundaries \\b',
    difficulty: 'Intermediate',
    prompt: 'Match sentences that contain the standalone word `cat` (NOT `scatter` or `caterpillar`). Use word boundaries!',
    starterPattern: 'cat',
    cases: [
      { text: 'the cat slept', shouldMatch: true },
      { text: 'cat in lab', shouldMatch: true },
      { text: 'a black cat!', shouldMatch: true },
      { text: 'scatter plot', shouldMatch: false },
      { text: 'caterpillar bug', shouldMatch: false },
    ],
    timeLimitSeconds: 75,
    xpReward: 60,
    coinReward: 20,
    hints: [
      '`\\b` matches the zero-width boundary between a word character (`\\w`) and a non-word character.',
      'Wrap both sides: `\\bcat\\b`.',
    ],
    explanation: 'Word boundaries (`\\b`) prevent partial substring matches inside longer words like `"scatter"` or `"caterpillar"`.',
  },
  {
    id: 'regex-hex-5',
    levelNumber: 5,
    title: '6-Digit Hex Color Validator',
    topic: 'Sets & Exact Counts {6}',
    difficulty: 'Intermediate',
    prompt: 'Validate standard 6-character CSS Hex colors like `#4F46E5` or `#00ff99` (exact `#` plus 6 hex digits `0-9`, `a-f`, `A-F`).',
    starterPattern: '^#[0-9a-f]+$',
    cases: [
      { text: '#4F46E5', shouldMatch: true },
      { text: '#00ff99', shouldMatch: true },
      { text: '#123ABC', shouldMatch: true },
      { text: '#FFF', shouldMatch: false },
      { text: '#12345G', shouldMatch: false },
      { text: '4F46E5', shouldMatch: false },
    ],
    timeLimitSeconds: 80,
    xpReward: 65,
    coinReward: 22,
    hints: [
      'Hex digits include `[0-9a-fA-F]`.',
      'Exact repetition of 6 characters uses `{6}`: `^#[0-9a-fA-F]{6}$`.',
    ],
    explanation: 'Quantifier `{n}` enforces exact repetition counts while character classes `[0-9a-fA-F]` reject invalid letters like `G`.',
  },
  {
    id: 'regex-semver-6',
    levelNumber: 6,
    title: 'Semantic Version (SemVer)',
    topic: 'Escaped Dots \\.',
    difficulty: 'Intermediate',
    prompt: 'Match valid `MAJOR.MINOR.PATCH` versions like `2.4.10` or `1.0.0` (must NOT match `2x4y1` or `1.2`). Remember `.` is a wildcard unless escaped!',
    starterPattern: '^\\d+.\\d+.\\d+$',
    cases: [
      { text: '2.4.10', shouldMatch: true },
      { text: '1.0.0', shouldMatch: true },
      { text: '12.3.99', shouldMatch: true },
      { text: '2x4y1', shouldMatch: false },
      { text: '1.2', shouldMatch: false },
      { text: 'v1.0.0', shouldMatch: false },
    ],
    timeLimitSeconds: 80,
    xpReward: 75,
    coinReward: 25,
    hints: [
      'Unescaped `.` matches ANY character (`2x4y1` matches!).',
      'Escape literal dots with backslash: `^\\d+\\.\\d+\\.\\d+$`.',
    ],
    explanation: 'In regex, `.` matches any character except newlines. Always escape literal dots as `\\.`.',
  },
  {
    id: 'regex-username-7',
    levelNumber: 7,
    title: 'Developer Handle Gatekeeper',
    topic: 'Length {3,12} & Start Rule',
    difficulty: 'Intermediate',
    prompt: 'Validate handles starting with a lowercase letter `[a-z]`, followed by `2 to 11` lowercase letters, digits, or underscores (total length 3–12).',
    starterPattern: '^[a-z0-9_]{3,12}$',
    cases: [
      { text: 'asha_99', shouldMatch: true },
      { text: 'dev', shouldMatch: true },
      { text: 'code_lab_01', shouldMatch: true },
      { text: '9lives', shouldMatch: false },
      { text: '_admin', shouldMatch: false },
      { text: 'ab', shouldMatch: false },
      { text: 'too_long_handle_123', shouldMatch: false },
    ],
    timeLimitSeconds: 85,
    xpReward: 80,
    coinReward: 28,
    hints: [
      'First character must be strictly `[a-z]` (no digit or underscore first).',
      'Remaining characters can be `[a-z0-9_]{2,11}` -> `^[a-z][a-z0-9_]{2,11}$`.',
    ],
    explanation: 'Splitting the prefix rule (`[a-z]`) from the tail character class (`[a-z0-9_]{2,11}`) enforces both character rules and total string bounds.',
  },
  {
    id: 'regex-date-8',
    levelNumber: 8,
    title: 'Strict Calendar Month-Day',
    topic: 'Alternation Groups (...|...)',
    difficulty: 'Advanced',
    prompt: 'Match `YYYY-MM-DD` dates where Year is 4 digits, Month is `01`–`12`, and Day is `01`–`31` (reject invalid months like `13` or `00`!).',
    starterPattern: '^\\d{4}-\\d{2}-\\d{2}$',
    cases: [
      { text: '2026-01-15', shouldMatch: true },
      { text: '2026-12-31', shouldMatch: true },
      { text: '1999-09-05', shouldMatch: true },
      { text: '2026-13-01', shouldMatch: false },
      { text: '2026-00-10', shouldMatch: false },
      { text: '2026-10-39', shouldMatch: false },
    ],
    timeLimitSeconds: 95,
    xpReward: 90,
    coinReward: 32,
    hints: [
      'Month `01-12` matches `(0[1-9]|1[0-2])`.',
      'Day `01-31` matches `(0[1-9]|[12]\\d|3[01])`.',
      'Combine with `-` separators and `^`/`$` anchors!',
    ],
    explanation: 'Grouped alternation `(a|b)` lets regex express numeric range constraints cleanly by digit prefix.',
  },
  {
    id: 'regex-email-9',
    levelNumber: 9,
    title: 'Clean Email Pattern',
    topic: 'Local + @ + Domain',
    difficulty: 'Advanced',
    prompt: 'Match clean email addresses formatted as `<local>@<domain>.<tld>` where local allows `[a-zA-Z0-9._+-]+`, domain allows `[a-zA-Z0-9-]+`, and TLD has `2+` letters `[a-zA-Z]{2,}`.',
    starterPattern: '^.+@.+\\..+$',
    cases: [
      { text: 'student@codevaible.in', shouldMatch: true },
      { text: 'alex.dev+1@lab-org.com', shouldMatch: true },
      { text: 'no-at-symbol.com', shouldMatch: false },
      { text: 'bad@@double.com', shouldMatch: false },
      { text: 'user@site.12', shouldMatch: false },
      { text: 'a b@site.com', shouldMatch: false },
    ],
    timeLimitSeconds: 95,
    xpReward: 100,
    coinReward: 36,
    hints: [
      '`.` matches `@` and spaces too, letting `bad@@double.com` and `a b@site.com` slip through!',
      'Pattern: `^[a-zA-Z0-9._+-]+@[a-zA-Z0-9-]+\\.[a-zA-Z]{2,}$` (or allow subdomains with `(?:\\.[a-zA-Z0-9-]+)*`).',
    ],
    explanation: 'Replacing greedy `.+` wildcards with explicit domain character sets prevents spaces, double `@`, and invalid numeric TLDs.',
  },
  {
    id: 'regex-password-10',
    levelNumber: 10,
    title: 'Password Lookahead Gate',
    topic: 'Level 10 Lookaheads (?=...)',
    difficulty: 'Advanced',
    prompt: 'Level 10 Finale! Match strong passwords (`8+` non-space chars) that contain AT LEAST one uppercase letter (`[A-Z]`), one lowercase letter (`[a-z]`), and one digit (`\\d`) in ANY order!',
    starterPattern: '^[A-Za-z\\d]{8,}$',
    cases: [
      { text: 'CodeLab99', shouldMatch: true },
      { text: '9alphaBeta', shouldMatch: true },
      { text: 'pass!Word7', shouldMatch: true },
      { text: 'lowercase123', shouldMatch: false },
      { text: 'NoDigitsHere', shouldMatch: false },
      { text: 'Short9A', shouldMatch: false },
    ],
    timeLimitSeconds: 110,
    xpReward: 125,
    coinReward: 48,
    hints: [
      'Positive lookahead `(?=.*[A-Z])` checks that an uppercase letter exists somewhere ahead without consuming characters.',
      'Stack three lookaheads at the start: `^(?=.*[A-Z])(?=.*[a-z])(?=.*\\d)\\S{8,}$`.',
    ],
    explanation: 'Positive lookaheads `(?=...)` evaluate multiple order-independent conditions at position 0 before matching the main character rule `\\S{8,}`.',
  },
];

function evaluateRegexSafely(pattern: string, flagI: boolean, text: string): {
  matched: boolean;
  matchRange: [number, number] | null;
  error: string | null;
} {
  if (!pattern) return { matched: false, matchRange: null, error: 'Enter a regex pattern.' };
  if (pattern.length > 120) {
    return { matched: false, matchRange: null, error: 'Pattern exceeds 120 characters.' };
  }
  try {
    const flags = flagI ? 'i' : '';
    const rx = new RegExp(pattern, flags);
    const m = rx.exec(text);
    if (!m) return { matched: false, matchRange: null, error: null };
    return {
      matched: true,
      matchRange: [m.index, m.index + m[0].length],
      error: null,
    };
  } catch (err: any) {
    return { matched: false, matchRange: null, error: err?.message || 'Invalid regular expression' };
  }
}

export const RegexDetectiveGame: React.FC<RegexDetectiveGameProps> = ({
  arcadeProgress,
  onProfileUpdated,
  onExit,
  isLoggedIn = true,
  onRequestSaveLogin,
}) => {
  const savedIds = arcadeProgress['regex-detective']?.completedLevelIds || [];

  const [mode, setMode] = useState<GameMode>('challenge');
  const [levelIdx, setLevelIdx] = useState<number>(0);
  const level = REGEX_LEVELS[levelIdx];

  const [pattern, setPattern] = useState<string>(level.starterPattern);
  const [flagI, setFlagI] = useState<boolean>(Boolean(level.defaultFlagI));
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const [hearts, setHearts] = useState<number>(3);
  const [mistakes, setMistakes] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(level.timeLimitSeconds);
  const [startedAt, setStartedAt] = useState<number>(() => Date.now());
  const [hintsUsed, setHintsUsed] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(() => gameAudio.isMuted());
  const [phase, setPhase] = useState<'PLAYING' | 'VICTORY' | 'GAME_OVER'>('PLAYING');
  const [earnedReward, setEarnedReward] = useState<{ xp: number; coins: number; score: number } | null>(null);

  const resetForLevel = (idx: number, nextMode: GameMode = mode) => {
    const lvl = REGEX_LEVELS[idx];
    setLevelIdx(idx);
    setMode(nextMode);
    setPattern(lvl.starterPattern);
    setFlagI(Boolean(lvl.defaultFlagI));
    setFeedback(null);
    setHearts(3);
    setMistakes(0);
    setTimeLeft(lvl.timeLimitSeconds);
    setStartedAt(Date.now());
    setHintsUsed(0);
    setPhase('PLAYING');
    setEarnedReward(null);
  };

  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'challenge') return;
    if (timeLeft <= 0) {
      gameAudio.playGameOver();
      setPhase('GAME_OVER');
      return;
    }
    const timer = window.setInterval(() => {
      setTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, mode, timeLeft]);

  const evaluatedCases = useMemo(() => {
    return level.cases.map((c) => {
      const res = evaluateRegexSafely(pattern, flagI, c.text);
      const casePassed = !res.error && res.matched === c.shouldMatch;
      return {
        ...c,
        ...res,
        casePassed,
      };
    });
  }, [level.cases, pattern, flagI]);

  const syntaxError = evaluatedCases.find((c) => c.error)?.error || null;
  const passedCount = evaluatedCases.filter((c) => c.casePassed).length;

  const handleSubmit = async () => {
    if (phase !== 'PLAYING') return;

    const allPassed = !syntaxError && passedCount === evaluatedCases.length;
    const accuracy = Math.round((passedCount / Math.max(1, evaluatedCases.length)) * 100);

    if (!allPassed) {
      gameAudio.playError();
      const nextMistakes = mistakes + 1;
      setMistakes(nextMistakes);
      setFeedback({
        ok: false,
        msg: syntaxError
          ? `Regex Syntax Error: ${syntaxError}`
          : `${passedCount}/${evaluatedCases.length} test cases match expectations. Check highlighted rows below.`,
      });

      if (mode === 'challenge') {
        const nextHearts = Math.max(0, hearts - 1);
        setHearts(nextHearts);
        if (nextHearts <= 0) {
          gameAudio.playGameOver();
          setPhase('GAME_OVER');
          const duration = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
          const res = await gameService.recordArcadeResult({
            gameId: 'regex-detective',
            gameTitle: 'Regex Detective',
            levelId: level.id,
            levelTitle: level.title,
            levelNumber: level.levelNumber,
            mode,
            score: 0,
            xpEarned: 0,
            coinsEarned: 0,
            accuracy,
            mistakes: nextMistakes,
            durationSeconds: duration,
            won: false,
          });
          onProfileUpdated(res.updatedProfile, res.arcadeProgress);
        }
      }
      return;
    }

    gameAudio.playSuccess();
    confetti({ particleCount: 55, spread: 60, origin: { y: 0.7 } });

    const duration = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
    const speedBonus = mode === 'challenge' ? Math.max(0, timeLeft) * 2 : 0;
    const score =
      mode === 'challenge'
        ? Math.max(120, 260 + speedBonus + hearts * 35 - mistakes * 25 - hintsUsed * 15)
        : 130;

    const res = await gameService.recordArcadeResult({
      gameId: 'regex-detective',
      gameTitle: 'Regex Detective',
      levelId: level.id,
      levelTitle: level.title,
      levelNumber: level.levelNumber,
      mode,
      score,
      xpEarned: mode === 'practice' ? 15 : level.xpReward,
      coinsEarned: mode === 'practice' ? 0 : level.coinReward,
      accuracy: 100,
      mistakes,
      durationSeconds: duration,
      won: true,
    });

    onProfileUpdated(res.updatedProfile, res.arcadeProgress);
    setEarnedReward({ xp: res.xpAwarded, coins: res.coinsAwarded, score });
    setFeedback({ ok: true, msg: 'All positive & negative pattern checks passed!' });
    setPhase('VICTORY');
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
      {/* Header */}
      <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-1.5 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Exit
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-fuchsia-600 dark:text-fuchsia-400 font-semibold">
              <Regex className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Regex Detective · Level {level.levelNumber}/{REGEX_LEVELS.length} · {level.topic}</span>
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
              {level.title}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 text-xs">
            <button
              type="button"
              onClick={() => resetForLevel(levelIdx, 'practice')}
              className={`min-h-[34px] px-3 py-1 rounded-lg font-semibold transition ${
                mode === 'practice'
                  ? 'bg-white dark:bg-slate-900 text-fuchsia-600 dark:text-fuchsia-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Practice
            </button>
            <button
              type="button"
              onClick={() => resetForLevel(levelIdx, 'challenge')}
              className={`min-h-[34px] px-3 py-1 rounded-lg font-semibold transition ${
                mode === 'challenge'
                  ? 'bg-white dark:bg-slate-900 text-fuchsia-600 dark:text-fuchsia-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Challenge
            </button>
          </div>

          {mode === 'challenge' && (
            <>
              <div className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800">
                {[0, 1, 2].map((i) => (
                  <Heart
                    key={i}
                    className={`w-4 h-4 ${
                      i < hearts ? 'text-rose-500 fill-rose-500' : 'text-slate-300 dark:text-slate-700'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                <Clock className="w-3.5 h-3.5 text-fuchsia-500" />
                {timeLeft}s
              </div>
            </>
          )}

          <button
            type="button"
            onClick={() => setMuted(gameAudio.toggleMute())}
            aria-label={muted ? 'Unmute game sound' : 'Mute game sound'}
            className="min-h-[38px] min-w-[38px] p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Level Strip */}
      <div className="px-4 sm:px-6 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto no-scrollbar">
        {REGEX_LEVELS.map((lvl, idx) => {
          const cleared = savedIds.includes(lvl.id);
          const active = idx === levelIdx;
          return (
            <button
              key={lvl.id}
              type="button"
              onClick={() => resetForLevel(idx)}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 border transition ${
                active
                  ? 'bg-fuchsia-600 border-fuchsia-600 text-white'
                  : cleared
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <span>L{lvl.levelNumber}</span>
              <span className="hidden sm:inline">{lvl.topic}</span>
              {cleared && <CheckCircle2 className="w-3.5 h-3.5" />}
            </button>
          );
        })}
      </div>

      <div className="p-4 sm:p-6 space-y-5">
        {!isLoggedIn && onRequestSaveLogin && (
          <div className="p-3 rounded-xl bg-fuchsia-50/70 dark:bg-fuchsia-950/30 border border-fuchsia-200 dark:border-fuchsia-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-700 dark:text-slate-300">
              Playing as Guest — progress is saved locally in your browser.
            </span>
            <button
              type="button"
              onClick={onRequestSaveLogin}
              className="font-bold text-fuchsia-600 dark:text-fuchsia-400 hover:underline"
            >
              Sign in to Save to Cloud →
            </button>
          </div>
        )}

        <p className="text-sm text-slate-800 dark:text-slate-200 font-medium leading-relaxed">
          {level.prompt}
        </p>

        {/* Live Pattern Input Bar */}
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="flex-1 flex items-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 min-h-[46px] focus-within:border-fuchsia-500">
              <span className="font-mono text-base font-bold text-slate-400 select-none">/</span>
              <input
                type="text"
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
                disabled={phase !== 'PLAYING'}
                placeholder="Type your regular expression..."
                aria-label="Regular expression pattern"
                className="flex-1 px-2 py-2 bg-transparent font-mono text-sm sm:text-base text-slate-900 dark:text-white focus:outline-none"
              />
              <span className="font-mono text-base font-bold text-slate-400 select-none">
                /{flagI ? 'i' : ''}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setFlagI((prev) => !prev)}
                disabled={phase !== 'PLAYING'}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl font-mono text-xs font-bold border transition ${
                  flagI
                    ? 'bg-fuchsia-600 border-fuchsia-600 text-white'
                    : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                Flag /i: {flagI ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => setPattern(level.starterPattern)}
                disabled={phase !== 'PLAYING'}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </div>

          {syntaxError && (
            <p className="text-xs font-mono text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
              <XCircle className="w-4 h-4 shrink-0" />
              {syntaxError}
            </p>
          )}
        </div>

        {/* Live Match Cases Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {evaluatedCases.map((c, idx) => {
            const range = c.matchRange;
            const before = range ? c.text.slice(0, range[0]) : c.text;
            const hit = range ? c.text.slice(range[0], range[1]) : '';
            const after = range ? c.text.slice(range[1]) : '';

            return (
              <div
                key={`${c.text}-${idx}`}
                className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                  c.casePassed
                    ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/70'
                    : 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/70'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="font-mono text-sm text-slate-900 dark:text-white break-all">
                    {range ? (
                      <>
                        <span>{before}</span>
                        <mark className="bg-fuchsia-200 dark:bg-fuchsia-800/80 text-fuchsia-950 dark:text-white px-0.5 rounded">
                          {hit || '∅'}
                        </mark>
                        <span>{after}</span>
                      </>
                    ) : (
                      <span>{c.text}</span>
                    )}
                  </div>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Goal: {c.shouldMatch ? 'Must Match' : 'Must NOT Match'} · Current:{' '}
                    {c.matched ? 'Matched' : 'No Match'}
                  </p>
                </div>
                {c.casePassed ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <XCircle className="w-5 h-5 text-rose-500 shrink-0" />
                )}
              </div>
            );
          })}
        </div>

        {phase === 'PLAYING' && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleSubmit}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-700 text-white text-xs font-bold flex items-center gap-2 transition shadow-sm"
            >
              <CheckCircle2 className="w-4 h-4" />
              Submit Pattern ({passedCount}/{evaluatedCases.length} Passing)
            </button>

            <button
              type="button"
              onClick={() => {
                if (hintsUsed < level.hints.length) {
                  gameAudio.playHint();
                  setHintsUsed((h) => h + 1);
                }
              }}
              disabled={hintsUsed >= level.hints.length}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
            >
              <HelpCircle className="w-4 h-4" />
              Hint ({hintsUsed}/{level.hints.length})
            </button>
          </div>
        )}

        {hintsUsed > 0 && (
          <div className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 space-y-1.5 text-xs text-amber-900 dark:text-amber-200">
            {level.hints.slice(0, hintsUsed).map((h, i) => (
              <p key={i} className="flex items-start gap-2">
                <Lightbulb className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-500" />
                <span>{h}</span>
              </p>
            ))}
          </div>
        )}

        {feedback && phase === 'PLAYING' && (
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
              feedback.ok
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
            }`}
          >
            {feedback.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <XCircle className="w-4 h-4 shrink-0" />}
            <span>{feedback.msg}</span>
          </div>
        )}

        {phase !== 'PLAYING' && (
          <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center ${
                    phase === 'VICTORY'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-rose-600 text-white'
                  }`}
                >
                  {phase === 'VICTORY' ? <Trophy className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    {phase === 'VICTORY' ? 'Case Cracked!' : 'Challenge Over'}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {phase === 'VICTORY' ? level.explanation : 'Try Practice Mode or inspect the hints to refine your pattern.'}
                  </p>
                </div>
              </div>

              {earnedReward && phase === 'VICTORY' && (
                <div className="flex items-center gap-3 font-mono text-xs font-bold">
                  <span className="flex items-center gap-1 text-fuchsia-600 dark:text-fuchsia-400">
                    <Sparkles className="w-3.5 h-3.5" />+{earnedReward.xp} XP
                  </span>
                  {earnedReward.coins > 0 && (
                    <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
                      <Coins className="w-3.5 h-3.5" />+{earnedReward.coins} Coins
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => resetForLevel(levelIdx, mode)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Replay Level
              </button>
              {phase === 'VICTORY' && levelIdx + 1 < REGEX_LEVELS.length && (
                <button
                  type="button"
                  onClick={() => resetForLevel(levelIdx + 1, mode)}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-700 text-white text-xs font-bold transition"
                >
                  Next Level (L{levelIdx + 2}) →
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
