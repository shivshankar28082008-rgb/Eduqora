import React, { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Coins,
  Eye,
  Heart,
  HelpCircle,
  LayoutGrid,
  Lightbulb,
  Palette,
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

interface CssColorMasterGameProps {
  profile: UserGameProfile;
  arcadeProgress: ArcadeGameProgressMap;
  onProfileUpdated: (updated: UserGameProfile, arcade: ArcadeGameProgressMap) => void;
  onExit: () => void;
  isLoggedIn?: boolean;
  onRequestSaveLogin?: () => void;
}

type CssLevelKind = 'rgb' | 'hsl' | 'contrast' | 'flexbox' | 'grid';

interface CssLevelConfig {
  id: string;
  levelNumber: number;
  title: string;
  skill: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  kind: CssLevelKind;
  prompt: string;
  timeLimitSeconds: number;
  xpReward: number;
  coinReward: number;
  hints: string[];
  explanation: string;
  targetRgb?: { r: number; g: number; b: number };
  targetHsl?: { h: number; s: number; l: number };
  contrastPair?: { bg: string; fg: string; minRatio: number; sampleLabel: string };
  targetFlex?: {
    flexDirection: 'row' | 'column';
    justifyContent: 'flex-start' | 'center' | 'space-between' | 'flex-end';
    alignItems: 'flex-start' | 'center' | 'stretch' | 'flex-end';
    flexWrap: 'nowrap' | 'wrap';
    gap: string;
    items: string[];
  };
  targetGrid?: {
    gridTemplateColumns: string;
    gap: string;
    alignItems: 'stretch' | 'center' | 'start';
    items: string[];
  };
}

const CSS_LEVELS: CssLevelConfig[] = [
  {
    id: 'css-rgb-indigo',
    levelNumber: 1,
    title: 'Indigo Hex & RGB Calibration',
    skill: 'Hex & RGB',
    difficulty: 'Beginner',
    kind: 'rgb',
    prompt: 'Adjust the Red, Green, and Blue sliders (or type a Hex value) to match the exact Target Indigo color within ≥92% accuracy.',
    timeLimitSeconds: 75,
    xpReward: 40,
    coinReward: 12,
    hints: [
      'Indigo is rich in Blue, low in Green, with moderate Red.',
      'Red is around 79, Green is around 70, and Blue is near 229.',
      'Target hex is #4F46E5 — each pair of hex digits maps 0–255 in RGB.',
    ],
    explanation: 'Hexadecimal color codes (#RRGGBB) represent Red, Green, and Blue channels from 00 (0) to FF (255). #4F46E5 equals rgb(79, 70, 229).',
    targetRgb: { r: 79, g: 70, b: 229 },
  },
  {
    id: 'css-hsl-emerald',
    levelNumber: 2,
    title: 'HSL Emerald Harmony',
    skill: 'HSL Color Model',
    difficulty: 'Beginner',
    kind: 'hsl',
    prompt: 'Dial Hue (0–360°), Saturation (0–100%), and Lightness (0–100%) to match the vibrant Emerald swatch within ≥92% accuracy.',
    timeLimitSeconds: 75,
    xpReward: 45,
    coinReward: 15,
    hints: [
      'Green/Teal hues live between 140° and 175° on the color wheel.',
      'Set Saturation high (above 75%) so the emerald looks vivid, and Lightness near 40%.',
      'Exact target: hsl(160, 84%, 39%).',
    ],
    explanation: 'HSL (Hue, Saturation, Lightness) makes UI color tuning intuitive: Hue rotates around the 360° wheel, Saturation controls vibrancy, and Lightness sets brightness.',
    targetHsl: { h: 160, s: 84, l: 39 },
  },
  {
    id: 'css-wcag-contrast',
    levelNumber: 3,
    title: 'WCAG Contrast AA Fixer',
    skill: 'Contrast AA',
    difficulty: 'Beginner',
    kind: 'contrast',
    prompt: 'The CTA button text is barely readable (under 2:1 contrast). Tune Text Color & Background Color until the computed WCAG contrast ratio reaches at least 4.5:1 (AA Pass).',
    timeLimitSeconds: 80,
    xpReward: 50,
    coinReward: 18,
    hints: [
      'Light text on a pale background always fails WCAG AA accessibility.',
      'Either make the text very dark (like #1E1B4B) on light indigo, or use pure white (#FFFFFF) on deep indigo (#4338CA).',
      'Aim for a luminance difference large enough to push the live meter past 4.5:1.',
    ],
    explanation: 'WCAG 2.1 Level AA requires at least a 4.5:1 relative luminance contrast ratio for normal body/button text so everyone can read interfaces clearly.',
    contrastPair: {
      bg: '#E0E7FF',
      fg: '#A5B4FC',
      minRatio: 4.5,
      sampleLabel: 'Submit Assignment',
    },
  },
  {
    id: 'css-flex-navbar',
    levelNumber: 4,
    title: 'Flexbox Navigation Bar',
    skill: 'Flexbox Alignment',
    difficulty: 'Intermediate',
    kind: 'flexbox',
    prompt: 'Configure the live Flexbox container so Logo, Links, and CTA align horizontally on one line, pushed to opposite ends and vertically centered.',
    timeLimitSeconds: 85,
    xpReward: 55,
    coinReward: 20,
    hints: [
      'A horizontal navbar uses flex-direction: row.',
      'Spread items across the main axis with justify-content: space-between.',
      'Center items vertically on the cross axis with align-items: center and gap: 12px.',
    ],
    explanation: 'In Flexbox, justify-content aligns children along the main axis (horizontal in row), while align-items aligns children along the perpendicular cross axis.',
    targetFlex: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'nowrap',
      gap: '12px',
      items: ['Brand', 'Nav Links', 'Sign In'],
    },
  },
  {
    id: 'css-flex-wrap',
    levelNumber: 5,
    title: 'Responsive Flex Tag Cloud',
    skill: 'Flex Wrap & Spacing',
    difficulty: 'Intermediate',
    kind: 'flexbox',
    prompt: 'Allow the skill chips to wrap neatly onto multiple centered rows with 16px spacing instead of overflowing horizontally.',
    timeLimitSeconds: 85,
    xpReward: 60,
    coinReward: 22,
    hints: [
      'Keep flex-direction: row so chips flow left-to-right.',
      'Switch flex-wrap from nowrap to wrap so overflowing chips move to the next line.',
      'Use justify-content: center, align-items: center, and gap: 16px.',
    ],
    explanation: 'flex-wrap: wrap prevents overflowing flex rows on narrow screens by automatically wrapping children onto new lines while respecting gap.',
    targetFlex: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: '16px',
      items: ['HTML5', 'CSS3', 'Flexbox', 'Grid', 'Responsive', 'A11y'],
    },
  },
  {
    id: 'css-grid-bento',
    levelNumber: 6,
    title: 'CSS Grid Dashboard Bento',
    skill: 'CSS Grid',
    difficulty: 'Advanced',
    kind: 'grid',
    prompt: 'Transform the stacked blocks into an equal 3-column dashboard grid with 12px gaps and full-height stretched cards.',
    timeLimitSeconds: 90,
    xpReward: 70,
    coinReward: 25,
    hints: [
      'Three equal fractional columns are declared with repeat(3, minmax(0, 1fr)).',
      'Set gap to 12px for clean card gutters.',
      'Set align-items: stretch so cards in the row share equal height.',
    ],
    explanation: 'repeat(3, minmax(0, 1fr)) creates 3 responsive equal columns in CSS Grid that never blow out on small containers thanks to minmax(0, 1fr).',
    targetGrid: {
      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
      gap: '12px',
      alignItems: 'stretch',
      items: ['XP Card', 'Coins Card', 'Streak Card'],
    },
  },
  {
    id: 'css-rgb-coral',
    levelNumber: 7,
    title: 'Sunset Coral Brand Accent',
    skill: 'Warm Hex & RGB',
    difficulty: 'Intermediate',
    kind: 'rgb',
    prompt: 'Calibrate the RGB sliders or Hex code to recreate the exact Sunset Coral alert accent (#F97316) within ≥92% accuracy.',
    timeLimitSeconds: 80,
    xpReward: 70,
    coinReward: 25,
    hints: [
      'Warm orange-coral has near-maximum Red, moderate Green, and very low Blue.',
      'Red is ~249, Green is ~115, and Blue is ~22.',
      'Target hex code is #F97316.',
    ],
    explanation: 'High Red + medium Green + minimal Blue shifts hues into bright orange-coral. Hex #F97316 maps directly to rgb(249, 115, 22).',
    targetRgb: { r: 249, g: 115, b: 22 },
  },
  {
    id: 'css-hsl-violet',
    levelNumber: 8,
    title: 'Royal Violet HSL Calibration',
    skill: 'HSL Violet Spectrum',
    difficulty: 'Intermediate',
    kind: 'hsl',
    prompt: 'Dial Hue, Saturation, and Lightness to match the Royal Violet swatch (within ≥92% accuracy).',
    timeLimitSeconds: 80,
    xpReward: 75,
    coinReward: 28,
    hints: [
      'Violet tones sit around 255°–275° on the 360° HSL wheel.',
      'Saturation should be high (~83%) with mid-bright Lightness (~58%).',
      'Exact target is hsl(262, 83%, 58%).',
    ],
    explanation: 'Adjusting Hue around 262° keeps the color locked on violet while Saturation and Lightness balance vibrancy and luminance.',
    targetHsl: { h: 262, s: 83, l: 58 },
  },
  {
    id: 'css-contrast-aaa',
    levelNumber: 9,
    title: 'Dark Surface Contrast AAA',
    skill: 'WCAG AAA (7:1+)',
    difficulty: 'Advanced',
    kind: 'contrast',
    prompt: 'Dark-mode telemetry text on slate #0F172A fails readability. Tune Foreground & Background colors until you reach strict WCAG Level AAA contrast (≥ 7.0:1).',
    timeLimitSeconds: 85,
    xpReward: 85,
    coinReward: 30,
    hints: [
      'WCAG AAA requires 7.0:1 contrast — far stronger than standard AA 4.5:1.',
      'Keep background deep dark (#0F172A or #020617) and set text to crisp off-white (#F8FAFC or #FFFFFF).',
      'Watch the live contrast meter climb past 7.0:1 before submitting.',
    ],
    explanation: 'WCAG Level AAA (7:1) ensures crisp legibility for low-vision readers and high-glare environments, especially on dark UI surfaces.',
    contrastPair: {
      bg: '#0F172A',
      fg: '#334155',
      minRatio: 7.0,
      sampleLabel: 'System Telemetry Verified',
    },
  },
  {
    id: 'css-grid-stats-10',
    levelNumber: 10,
    title: '4-Column KPI Grid System',
    skill: 'Responsive Grid Master',
    difficulty: 'Advanced',
    kind: 'grid',
    prompt: 'Level 10 Finale! Arrange the 4 analytics tiles into an equal 4-column CSS Grid with 16px gaps and vertically centered alignment.',
    timeLimitSeconds: 95,
    xpReward: 100,
    coinReward: 40,
    hints: [
      'Select repeat(4, minmax(0, 1fr)) for 4 equal columns.',
      'Choose 16px for the grid gap.',
      'Choose align-items: center for balanced vertical card alignment.',
    ],
    explanation: 'CSS Grid repeat(4, minmax(0, 1fr)) creates a crisp 4-column metric bar with uniform gutters and cross-axis alignment.',
    targetGrid: {
      gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
      gap: '16px',
      alignItems: 'center',
      items: ['Active Users', 'Solve Rate', 'Avg Time', 'Best Streak'],
    },
  },
];

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function relativeLuminance({ r, g, b }: { r: number; g: number; b: number }): number {
  const chan = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b);
}

function contrastRatio(hex1: string, hex2: string): number {
  const c1 = hexToRgb(hex1);
  const c2 = hexToRgb(hex2);
  if (!c1 || !c2) return 1;
  const l1 = relativeLuminance(c1);
  const l2 = relativeLuminance(c2);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return Math.round(((bright + 0.05) / (dark + 0.05)) * 100) / 100;
}

export const CssColorMasterGame: React.FC<CssColorMasterGameProps> = ({
  profile,
  arcadeProgress,
  onProfileUpdated,
  onExit,
  isLoggedIn = true,
  onRequestSaveLogin,
}) => {
  const savedLevelIds = arcadeProgress['css-color-master']?.completedLevelIds || [];

  const [mode, setMode] = useState<GameMode>('challenge');
  const [levelIdx, setLevelIdx] = useState<number>(0);
  const level = CSS_LEVELS[levelIdx];

  const [hearts, setHearts] = useState<number>(3);
  const [mistakes, setMistakes] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(level.timeLimitSeconds);
  const [startedAt, setStartedAt] = useState<number>(() => Date.now());
  const [hintsUsed, setHintsUsed] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(() => gameAudio.isMuted());
  const [phase, setPhase] = useState<'PLAYING' | 'VICTORY' | 'GAME_OVER'>('PLAYING');
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [earnedReward, setEarnedReward] = useState<{ xp: number; coins: number; score: number } | null>(null);

  // Interactive level states
  const [rgb, setRgb] = useState<{ r: number; g: number; b: number }>({ r: 100, g: 116, b: 139 });
  const [hexInput, setHexInput] = useState<string>('#64748B');
  const [hsl, setHsl] = useState<{ h: number; s: number; l: number }>({ h: 210, s: 50, l: 50 });
  const [contrastBg, setContrastBg] = useState<string>('#E0E7FF');
  const [contrastFg, setContrastFg] = useState<string>('#A5B4FC');
  const [flexState, setFlexState] = useState<{
    flexDirection: 'row' | 'column';
    justifyContent: 'flex-start' | 'center' | 'space-between' | 'flex-end';
    alignItems: 'flex-start' | 'center' | 'stretch' | 'flex-end';
    flexWrap: 'nowrap' | 'wrap';
    gap: string;
  }>({
    flexDirection: 'column',
    justifyContent: 'flex-start',
    alignItems: 'flex-start',
    flexWrap: 'nowrap',
    gap: '4px',
  });
  const [gridState, setGridState] = useState<{
    gridTemplateColumns: string;
    gap: string;
    alignItems: 'stretch' | 'center' | 'start';
  }>({
    gridTemplateColumns: '1fr',
    gap: '4px',
    alignItems: 'start',
  });

  const resetForLevel = (idx: number, nextMode: GameMode = mode) => {
    const lvl = CSS_LEVELS[idx];
    setLevelIdx(idx);
    setMode(nextMode);
    setHearts(3);
    setMistakes(0);
    setTimeLeft(lvl.timeLimitSeconds);
    setStartedAt(Date.now());
    setHintsUsed(0);
    setFeedback(null);
    setPhase('PLAYING');
    setEarnedReward(null);

    setRgb({ r: 100, g: 116, b: 139 });
    setHexInput('#64748B');
    setHsl({ h: 210, s: 50, l: 50 });
    setContrastBg(lvl.contrastPair?.bg || '#E0E7FF');
    setContrastFg(lvl.contrastPair?.fg || '#A5B4FC');
    setFlexState({
      flexDirection: 'column',
      justifyContent: 'flex-start',
      alignItems: 'flex-start',
      flexWrap: 'nowrap',
      gap: '4px',
    });
    setGridState({
      gridTemplateColumns: '1fr',
      gap: '4px',
      alignItems: 'start',
    });
  };

  // Countdown timer in Challenge Mode
  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'challenge') return;
    if (timeLeft <= 0) {
      gameAudio.playGameOver();
      setPhase('GAME_OVER');
      return;
    }
    const t = window.setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [phase, mode, timeLeft]);

  const currentRgbAccuracy = useMemo(() => {
    if (!level.targetRgb) return 0;
    const dr = Math.abs(rgb.r - level.targetRgb.r) / 255;
    const dg = Math.abs(rgb.g - level.targetRgb.g) / 255;
    const db = Math.abs(rgb.b - level.targetRgb.b) / 255;
    return Math.max(0, Math.round((1 - (dr + dg + db) / 3) * 100));
  }, [rgb, level]);

  const currentHslAccuracy = useMemo(() => {
    if (!level.targetHsl) return 0;
    const dh = Math.min(Math.abs(hsl.h - level.targetHsl.h), 360 - Math.abs(hsl.h - level.targetHsl.h)) / 180;
    const ds = Math.abs(hsl.s - level.targetHsl.s) / 100;
    const dl = Math.abs(hsl.l - level.targetHsl.l) / 100;
    return Math.max(0, Math.round((1 - (dh + ds + dl) / 3) * 100));
  }, [hsl, level]);

  const liveContrast = useMemo(
    () => contrastRatio(contrastBg, contrastFg),
    [contrastBg, contrastFg]
  );

  const handleToggleMute = () => {
    setMuted(gameAudio.toggleMute());
  };

  const handleCheckSubmission = async () => {
    if (phase !== 'PLAYING' || saving) return;

    let passed = false;
    let detailMsg = '';
    let roundAccuracy = 100;

    if (level.kind === 'rgb') {
      roundAccuracy = currentRgbAccuracy;
      passed = roundAccuracy >= 92;
      detailMsg = passed
        ? `Great eye! RGB match accuracy ${roundAccuracy}%.`
        : `RGB accuracy is ${roundAccuracy}% (need ≥92%). Adjust channels closer to the target swatch.`;
    } else if (level.kind === 'hsl') {
      roundAccuracy = currentHslAccuracy;
      passed = roundAccuracy >= 92;
      detailMsg = passed
        ? `Exact HSL harmony! Match accuracy ${roundAccuracy}%.`
        : `HSL accuracy is ${roundAccuracy}% (need ≥92%). Check Hue angle and Lightness.`;
    } else if (level.kind === 'contrast') {
      const targetRatio = level.contrastPair?.minRatio || 4.5;
      passed = liveContrast >= targetRatio;
      roundAccuracy = Math.min(100, Math.round((liveContrast / targetRatio) * 100));
      detailMsg = passed
        ? `Contrast ratio ${liveContrast}:1 passes WCAG 2.1 AA (≥${targetRatio}:1)!`
        : `Contrast is only ${liveContrast}:1. Increase the brightness difference between text and background to reach ${targetRatio}:1.`;
    } else if (level.kind === 'flexbox' && level.targetFlex) {
      const checks = [
        flexState.flexDirection === level.targetFlex.flexDirection,
        flexState.justifyContent === level.targetFlex.justifyContent,
        flexState.alignItems === level.targetFlex.alignItems,
        flexState.flexWrap === level.targetFlex.flexWrap,
        flexState.gap === level.targetFlex.gap,
      ];
      const matches = checks.filter(Boolean).length;
      roundAccuracy = Math.round((matches / checks.length) * 100);
      passed = matches === checks.length;
      detailMsg = passed
        ? 'Perfect Flexbox layout alignment!'
        : `${matches}/${checks.length} Flexbox properties match the target wireframe.`;
    } else if (level.kind === 'grid' && level.targetGrid) {
      const checks = [
        gridState.gridTemplateColumns === level.targetGrid.gridTemplateColumns,
        gridState.gap === level.targetGrid.gap,
        gridState.alignItems === level.targetGrid.alignItems,
      ];
      const matches = checks.filter(Boolean).length;
      roundAccuracy = Math.round((matches / checks.length) * 100);
      passed = matches === checks.length;
      detailMsg = passed
        ? 'Grid layout matches the 3-column Bento target!'
        : `${matches}/${checks.length} CSS Grid properties match the target.`;
    }

    if (!passed) {
      gameAudio.playError();
      const nextMistakes = mistakes + 1;
      setMistakes(nextMistakes);
      setFeedback({ ok: false, msg: detailMsg });

      if (mode === 'challenge') {
        const nextHearts = Math.max(0, hearts - 1);
        setHearts(nextHearts);
        if (nextHearts <= 0) {
          gameAudio.playGameOver();
          setPhase('GAME_OVER');
          const duration = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
          const res = await gameService.recordArcadeResult({
            gameId: 'css-color-master',
            gameTitle: 'CSS Color Master',
            levelId: level.id,
            levelTitle: level.title,
            levelNumber: level.levelNumber,
            mode,
            score: 0,
            xpEarned: 0,
            coinsEarned: 0,
            accuracy: roundAccuracy,
            mistakes: nextMistakes,
            durationSeconds: duration,
            won: false,
          });
          onProfileUpdated(res.updatedProfile, res.arcadeProgress);
        }
      }
      return;
    }

    // Passed!
    gameAudio.playSuccess();
    confetti({ particleCount: 55, spread: 60, origin: { y: 0.7 } });

    const duration = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
    const speedBonus = mode === 'challenge' ? Math.max(0, timeLeft) * 2 : 0;
    const score =
      mode === 'challenge'
        ? Math.max(100, roundAccuracy * 4 + speedBonus + hearts * 40 - mistakes * 25 - hintsUsed * 15)
        : Math.max(60, roundAccuracy * 2);

    const xpEarned = mode === 'practice' ? 15 : level.xpReward;
    const coinsEarned = mode === 'practice' ? 0 : level.coinReward;

    setSaving(true);
    const res = await gameService.recordArcadeResult({
      gameId: 'css-color-master',
      gameTitle: 'CSS Color Master',
      levelId: level.id,
      levelTitle: level.title,
      levelNumber: level.levelNumber,
      mode,
      score,
      xpEarned,
      coinsEarned,
      accuracy: roundAccuracy,
      mistakes,
      durationSeconds: duration,
      won: true,
    });
    setSaving(false);

    onProfileUpdated(res.updatedProfile, res.arcadeProgress);
    setEarnedReward({ xp: res.xpAwarded, coins: res.coinsAwarded, score });
    setFeedback({ ok: true, msg: detailMsg });
    setPhase('VICTORY');
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
      {/* Top Arena Header */}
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
            <div className="flex items-center gap-2 text-xs text-sky-600 dark:text-sky-400 font-semibold">
              <Palette className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">CSS Color Master · Level {level.levelNumber}/{CSS_LEVELS.length}</span>
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
              {level.title}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mode Toggle */}
          <div className="flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 text-xs">
            <button
              type="button"
              onClick={() => resetForLevel(levelIdx, 'practice')}
              className={`min-h-[34px] px-3 py-1 rounded-lg font-semibold transition ${
                mode === 'practice'
                  ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-xs'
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
                  ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-xs'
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
                <Clock className="w-3.5 h-3.5 text-sky-500" />
                {timeLeft}s
              </div>
            </>
          )}

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute game sound' : 'Mute game sound'}
            className="min-h-[38px] min-w-[38px] p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Level Stepper Bar */}
      <div className="px-4 sm:px-6 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto no-scrollbar bg-white dark:bg-slate-900">
        {CSS_LEVELS.map((lvl, idx) => {
          const cleared = savedLevelIds.includes(lvl.id);
          const active = idx === levelIdx;
          return (
            <button
              key={lvl.id}
              type="button"
              onClick={() => resetForLevel(idx)}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 border transition ${
                active
                  ? 'bg-sky-600 border-sky-600 text-white'
                  : cleared
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <span>L{lvl.levelNumber}</span>
              <span className="hidden sm:inline">{lvl.skill}</span>
              {cleared && <CheckCircle2 className="w-3.5 h-3.5" />}
            </button>
          );
        })}
      </div>

      {/* Main Content */}
      <div className="p-4 sm:p-6 space-y-6">
        {!isLoggedIn && onRequestSaveLogin && (
          <div className="p-3 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-700 dark:text-slate-300">
              Playing as Guest — progress is saved locally in your browser.
            </span>
            <button
              type="button"
              onClick={onRequestSaveLogin}
              className="font-bold text-sky-600 dark:text-sky-400 hover:underline"
            >
              Sign in to Save to Cloud →
            </button>
          </div>
        )}

        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          {level.prompt}
        </p>

        {/* LEVEL TYPE: RGB / HEX */}
        {level.kind === 'rgb' && level.targetRgb && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 grid grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2">
                <span className="text-xs font-bold text-slate-500 uppercase">Target Color</span>
                <div
                  className="h-28 rounded-xl border border-black/10 shadow-inner"
                  style={{
                    backgroundColor: `rgb(${level.targetRgb.r}, ${level.targetRgb.g}, ${level.targetRgb.b})`,
                  }}
                />
                <p className="text-xs font-mono text-slate-500">Match this swatch</p>
              </div>
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2">
                <span className="text-xs font-bold text-slate-500 uppercase">Your Color</span>
                <div
                  className="h-28 rounded-xl border border-black/10 shadow-inner"
                  style={{ backgroundColor: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})` }}
                />
                <p className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200">
                  {rgbToHex(rgb.r, rgb.g, rgb.b)} · {currentRgbAccuracy}% match
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 space-y-4">
              {(
                [
                  { key: 'r', label: 'Red (R)', color: 'accent-rose-500' },
                  { key: 'g', label: 'Green (G)', color: 'accent-emerald-500' },
                  { key: 'b', label: 'Blue (B)', color: 'accent-indigo-500' },
                ] as const
              ).map((ch) => (
                <div key={ch.key} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <span>{ch.label}</span>
                    <span className="font-mono">{rgb[ch.key]}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={255}
                    value={rgb[ch.key]}
                    onChange={(e) => {
                      const next = { ...rgb, [ch.key]: Number(e.target.value) };
                      setRgb(next);
                      setHexInput(rgbToHex(next.r, next.g, next.b));
                    }}
                    className={`w-full h-3 cursor-pointer ${ch.color}`}
                  />
                </div>
              ))}

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Or type Hex:
                </label>
                <input
                  type="text"
                  value={hexInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setHexInput(val);
                    const parsed = hexToRgb(val);
                    if (parsed) setRgb(parsed);
                  }}
                  maxLength={7}
                  placeholder="#4F46E5"
                  className="min-h-[44px] w-36 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>
        )}

        {/* LEVEL TYPE: HSL */}
        {level.kind === 'hsl' && level.targetHsl && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 grid grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2">
                <span className="text-xs font-bold text-slate-500 uppercase">Target Swatch</span>
                <div
                  className="h-28 rounded-xl border border-black/10"
                  style={{
                    backgroundColor: `hsl(${level.targetHsl.h}, ${level.targetHsl.s}%, ${level.targetHsl.l}%)`,
                  }}
                />
                <p className="text-xs font-mono text-slate-500">Match HSL value</p>
              </div>
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2">
                <span className="text-xs font-bold text-slate-500 uppercase">Your Swatch</span>
                <div
                  className="h-28 rounded-xl border border-black/10"
                  style={{ backgroundColor: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)` }}
                />
                <p className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200">
                  {currentHslAccuracy}% match
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 space-y-4">
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span>Hue (0–360°)</span>
                  <span className="font-mono">{hsl.h}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={hsl.h}
                  onChange={(e) => setHsl((p) => ({ ...p, h: Number(e.target.value) }))}
                  className="w-full h-3 cursor-pointer accent-sky-600"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span>Saturation (0–100%)</span>
                  <span className="font-mono">{hsl.s}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={hsl.s}
                  onChange={(e) => setHsl((p) => ({ ...p, s: Number(e.target.value) }))}
                  className="w-full h-3 cursor-pointer accent-emerald-600"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span>Lightness (0–100%)</span>
                  <span className="font-mono">{hsl.l}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={hsl.l}
                  onChange={(e) => setHsl((p) => ({ ...p, l: Number(e.target.value) }))}
                  className="w-full h-3 cursor-pointer accent-indigo-600"
                />
              </div>
            </div>
          </div>
        )}

        {/* LEVEL TYPE: WCAG CONTRAST */}
        {level.kind === 'contrast' && level.contrastPair && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-4">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-500 uppercase flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-sky-500" />
                  Live UI Preview
                </span>
                <span
                  className={`font-mono ${
                    liveContrast >= 7
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : liveContrast >= 4.5
                      ? 'text-sky-600 dark:text-sky-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {liveContrast}:1 ({liveContrast >= 7 ? 'AAA Pass' : liveContrast >= 4.5 ? 'AA Pass' : 'Fail AA'})
                </span>
              </div>
              <div
                className="p-6 rounded-xl border border-slate-300/60 flex flex-col items-center justify-center gap-3 text-center"
                style={{ backgroundColor: contrastBg, color: contrastFg }}
              >
                <p className="text-lg font-extrabold">{level.contrastPair.sampleLabel}</p>
                <p className="text-xs font-medium">
                  Readable interface text must exceed 4.5:1 relative luminance contrast.
                </p>
              </div>
            </div>

            <div className="lg:col-span-6 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                    Background Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={contrastBg}
                      onChange={(e) => setContrastBg(e.target.value.toUpperCase())}
                      className="h-11 w-14 rounded-lg border border-slate-300 cursor-pointer bg-white"
                    />
                    <input
                      type="text"
                      value={contrastBg}
                      onChange={(e) => setContrastBg(e.target.value.toUpperCase())}
                      className="min-h-[44px] flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-sm"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                    Text Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={contrastFg}
                      onChange={(e) => setContrastFg(e.target.value.toUpperCase())}
                      className="h-11 w-14 rounded-lg border border-slate-300 cursor-pointer bg-white"
                    />
                    <input
                      type="text"
                      value={contrastFg}
                      onChange={(e) => setContrastFg(e.target.value.toUpperCase())}
                      className="min-h-[44px] flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-semibold text-slate-500 block">Quick Accessible Presets:</span>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: 'Deep Indigo + White', bg: '#4338CA', fg: '#FFFFFF' },
                    { label: 'Soft Tint + Dark Navy', bg: '#E0E7FF', fg: '#1E1B4B' },
                    { label: 'Slate + Amber', bg: '#0F172A', fg: '#FBBF24' },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setContrastBg(p.bg);
                        setContrastFg(p.fg);
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-400"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* LEVEL TYPE: FLEXBOX */}
        {level.kind === 'flexbox' && level.targetFlex && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 space-y-4">
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2">
                <span className="text-xs font-bold text-slate-500 uppercase">Target Layout</span>
                <div
                  className="min-h-[120px] p-3 rounded-xl bg-white dark:bg-slate-900 border border-dashed border-sky-400 flex"
                  style={{
                    flexDirection: level.targetFlex.flexDirection,
                    justifyContent: level.targetFlex.justifyContent,
                    alignItems: level.targetFlex.alignItems,
                    flexWrap: level.targetFlex.flexWrap,
                    gap: level.targetFlex.gap,
                  }}
                >
                  {level.targetFlex.items.map((item) => (
                    <span
                      key={item}
                      className="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-bold"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2">
                <span className="text-xs font-bold text-slate-500 uppercase">Your Live Flexbox Output</span>
                <div
                  className="min-h-[120px] p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 flex transition-all"
                  style={{
                    flexDirection: flexState.flexDirection,
                    justifyContent: flexState.justifyContent,
                    alignItems: flexState.alignItems,
                    flexWrap: flexState.flexWrap,
                    gap: flexState.gap,
                  }}
                >
                  {level.targetFlex.items.map((item) => (
                    <span
                      key={item}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 space-y-4">
              {(
                [
                  {
                    prop: 'flexDirection',
                    label: 'flex-direction',
                    options: ['row', 'column'],
                  },
                  {
                    prop: 'justifyContent',
                    label: 'justify-content',
                    options: ['flex-start', 'center', 'space-between', 'flex-end'],
                  },
                  {
                    prop: 'alignItems',
                    label: 'align-items',
                    options: ['flex-start', 'center', 'stretch', 'flex-end'],
                  },
                  {
                    prop: 'flexWrap',
                    label: 'flex-wrap',
                    options: ['nowrap', 'wrap'],
                  },
                  {
                    prop: 'gap',
                    label: 'gap',
                    options: ['4px', '12px', '16px'],
                  },
                ] as const
              ).map((ctrl) => (
                <div key={ctrl.prop} className="space-y-1.5">
                  <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 block">
                    {ctrl.label}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {ctrl.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setFlexState((prev) => ({ ...prev, [ctrl.prop]: opt }))}
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl font-mono text-xs font-semibold border transition ${
                          flexState[ctrl.prop] === opt
                            ? 'bg-sky-600 border-sky-600 text-white'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* LEVEL TYPE: CSS GRID */}
        {level.kind === 'grid' && level.targetGrid && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 space-y-4">
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2">
                <span className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1.5">
                  <LayoutGrid className="w-3.5 h-3.5 text-sky-500" />
                  Target Grid Layout
                </span>
                <div
                  className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-dashed border-sky-400 grid min-h-[110px]"
                  style={{
                    gridTemplateColumns: level.targetGrid.gridTemplateColumns,
                    gap: level.targetGrid.gap,
                    alignItems: level.targetGrid.alignItems,
                  }}
                >
                  {level.targetGrid.items.map((item) => (
                    <div
                      key={item}
                      className="p-3 rounded-lg bg-sky-600 text-white text-xs font-bold flex items-center justify-center text-center"
                    >
                      {item}
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2">
                <span className="text-xs font-bold text-slate-500 uppercase">Your Live Grid Output</span>
                <div
                  className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 grid min-h-[110px]"
                  style={{
                    gridTemplateColumns: gridState.gridTemplateColumns,
                    gap: gridState.gap,
                    alignItems: gridState.alignItems,
                  }}
                >
                  {level.targetGrid.items.map((item) => (
                    <div
                      key={item}
                      className="p-3 rounded-lg bg-indigo-600 text-white text-xs font-bold flex items-center justify-center text-center"
                    >
                      {item}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 space-y-4">
              <div className="space-y-1.5">
                <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 block">
                  grid-template-columns
                </span>
                <div className="flex flex-wrap gap-2">
                  {['1fr', '1fr 1fr', 'repeat(3, minmax(0, 1fr))', 'repeat(4, minmax(0, 1fr))', '1fr 2fr'].map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setGridState((p) => ({ ...p, gridTemplateColumns: opt }))}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl font-mono text-xs font-semibold border transition ${
                        gridState.gridTemplateColumns === opt
                          ? 'bg-sky-600 border-sky-600 text-white'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 block">
                  gap
                </span>
                <div className="flex flex-wrap gap-2">
                  {['4px', '12px', '16px', '24px'].map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setGridState((p) => ({ ...p, gap: opt }))}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl font-mono text-xs font-semibold border transition ${
                        gridState.gap === opt
                          ? 'bg-sky-600 border-sky-600 text-white'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 block">
                  align-items
                </span>
                <div className="flex flex-wrap gap-2">
                  {(['start', 'center', 'stretch'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setGridState((p) => ({ ...p, alignItems: opt }))}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl font-mono text-xs font-semibold border transition ${
                        gridState.alignItems === opt
                          ? 'bg-sky-600 border-sky-600 text-white'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Progressive Hints */}
        {hintsUsed > 0 && (
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 space-y-1.5">
            <p className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
              <Lightbulb className="w-4 h-4" />
              Hints Unlocked ({hintsUsed}/{level.hints.length})
            </p>
            <ul className="space-y-1 text-xs text-amber-900 dark:text-amber-200 list-disc pl-4">
              {level.hints.slice(0, hintsUsed).map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Feedback Banner */}
        {feedback && phase === 'PLAYING' && (
          <div
            className={`p-3.5 rounded-xl border text-xs font-medium flex items-center gap-2 ${
              feedback.ok
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
            }`}
          >
            {feedback.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <XCircle className="w-4 h-4 shrink-0" />}
            <span>{feedback.msg}</span>
          </div>
        )}

        {/* Victory / Game Over Card */}
        {phase === 'VICTORY' && earnedReward && (
          <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Trophy className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Level {level.levelNumber} Cleared!
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{feedback?.msg}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 font-mono text-xs font-bold">
                <span className="text-indigo-600 dark:text-indigo-400">+{earnedReward.xp} XP</span>
                <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1">
                  <Coins className="w-3.5 h-3.5" /> +{earnedReward.coins}
                </span>
                <span className="text-slate-700 dark:text-slate-300">Score {earnedReward.score}</span>
              </div>
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900/70 p-3 rounded-xl border border-emerald-200/70 dark:border-emerald-800/50">
              <strong>Concept Learned:</strong> {level.explanation}
            </p>
            <div className="flex flex-wrap gap-2.5">
              {levelIdx < CSS_LEVELS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => resetForLevel(levelIdx + 1)}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4" />
                  Next Level
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onExit}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  Return to Game Zone
                </button>
              )}
              <button
                type="button"
                onClick={() => resetForLevel(levelIdx)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Replay Level
              </button>
            </div>
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className="p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 space-y-4">
            <h3 className="text-base font-extrabold text-rose-700 dark:text-rose-300">
              Challenge Ended — Out of Hearts or Time!
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Try again in Challenge Mode or switch to Practice Mode to experiment freely without losing hearts.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => resetForLevel(levelIdx, 'challenge')}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                Retry Challenge
              </button>
              <button
                type="button"
                onClick={() => resetForLevel(levelIdx, 'practice')}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Switch to Practice Mode
              </button>
            </div>
          </div>
        )}

        {/* Action Footer */}
        {phase === 'PLAYING' && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (hintsUsed < level.hints.length) {
                    gameAudio.playHint();
                    setHintsUsed((h) => h + 1);
                  }
                }}
                disabled={hintsUsed >= level.hints.length}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-semibold disabled:opacity-50 flex items-center gap-1.5"
              >
                <HelpCircle className="w-4 h-4" />
                Hint ({hintsUsed}/{level.hints.length})
              </button>
              <button
                type="button"
                onClick={() => resetForLevel(levelIdx)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                Reset
              </button>
            </div>

            <button
              type="button"
              onClick={handleCheckSubmission}
              disabled={saving}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-bold shadow-sm transition flex items-center gap-2 disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4" />
              {saving ? 'Verifying...' : 'Submit CSS Solution'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
