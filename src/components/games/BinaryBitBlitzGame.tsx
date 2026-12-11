import React, { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Binary,
  CheckCircle2,
  Clock,
  Coins,
  Cpu,
  Heart,
  HelpCircle,
  Lightbulb,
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

interface BinaryBitBlitzGameProps {
  profile: UserGameProfile;
  arcadeProgress: ArcadeGameProgressMap;
  onProfileUpdated: (updated: UserGameProfile, arcade: ArcadeGameProgressMap) => void;
  onExit: () => void;
  isLoggedIn?: boolean;
  onRequestSaveLogin?: () => void;
}

type BitOpKind = 'DIRECT' | 'AND' | 'OR' | 'XOR' | 'SHL';

interface BinaryLevelConfig {
  id: string;
  levelNumber: number;
  title: string;
  topic: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  opKind: BitOpKind;
  operandA?: number;
  shiftBy?: number;
  targetByte: number;
  initialByte: number;
  displayCue: string;
  prompt: string;
  timeLimitSeconds: number;
  xpReward: number;
  coinReward: number;
  hints: string[];
  explanation: string;
}

const BIT_WEIGHTS = [128, 64, 32, 16, 8, 4, 2, 1];

const BINARY_LEVELS: BinaryLevelConfig[] = [
  {
    id: 'bin-decimal-13',
    levelNumber: 1,
    title: 'First 4-Bit Decimal',
    topic: 'Base-2 Weights',
    difficulty: 'Beginner',
    opKind: 'DIRECT',
    targetByte: 13,
    initialByte: 0,
    displayCue: 'Target Decimal: 13',
    prompt: 'Flip the bit switches so the 8-bit register equals Decimal `13` (`8 + 4 + 1`).',
    timeLimitSeconds: 60,
    xpReward: 40,
    coinReward: 12,
    hints: [
      'Start from the largest weight that fits inside 13: turn ON bit `8`. Remainder is `5`.',
      'Next turn ON bit `4` (`8 + 4 = 12`), then bit `1` -> `00001101`.',
    ],
    explanation: 'Every bit position represents a power of 2 (`2⁰=1, 2¹=2, 2²=4, 2³=8`). Summing active switches converts binary directly to decimal.',
  },
  {
    id: 'bin-alternating-170',
    levelNumber: 2,
    title: 'Full 8-Bit Byte Builder',
    topic: '8-Bit Powers of 2',
    difficulty: 'Beginner',
    opKind: 'DIRECT',
    targetByte: 170,
    initialByte: 0,
    displayCue: 'Target Decimal: 170',
    prompt: 'Toggle switches across the full byte to produce Decimal `170` (`128 + 32 + 8 + 2`).',
    timeLimitSeconds: 65,
    xpReward: 45,
    coinReward: 15,
    hints: [
      '170 is `128 + 42`. Turn ON bit `128`, leaving `42` (`32 + 8 + 2`).',
      'Notice the clean alternating pattern: `10101010`!',
    ],
    explanation: '`10101010` (`170` decimal / `0xAA` hex) is a classic alternating hardware test pattern.',
  },
  {
    id: 'bin-hex-5a',
    levelNumber: 3,
    title: 'Hexadecimal Nibble Match',
    topic: 'Hex 0x5A',
    difficulty: 'Beginner',
    opKind: 'DIRECT',
    targetByte: 0x5a,
    initialByte: 0,
    displayCue: 'Target Hex: 0x5A',
    prompt: 'Convert Hexadecimal `0x5A` into binary on the 8-bit switchboard (upper nibble = `5`, lower nibble = `A` = 10).',
    timeLimitSeconds: 75,
    xpReward: 55,
    coinReward: 18,
    hints: [
      'Split into two 4-bit nibbles: `5` (`0101` -> 64 + 16) and `A` = 10 (`1010` -> 8 + 2).',
      'Combine them: `0101 1010` (`90` decimal).',
    ],
    explanation: 'Each hex digit maps cleanly to 4 binary bits (`0x5 = 0101`, `0xA = 1010`), making `0x5A` equal `01011010` (`90`).',
  },
  {
    id: 'bin-ascii-a',
    levelNumber: 4,
    title: 'ASCII Letter Encoder',
    topic: 'ASCII Encoding',
    difficulty: 'Intermediate',
    opKind: 'DIRECT',
    targetByte: 67,
    initialByte: 64,
    displayCue: "Target ASCII: 'C' (Decimal 67)",
    prompt: "In ASCII, `'A'` is `65` and `'B'` is `66`. Flip the switches to encode uppercase `'C'` (`67`)!",
    timeLimitSeconds: 70,
    xpReward: 60,
    coinReward: 20,
    hints: [
      '`64` is already active! Add `3` (`2 + 1`) to reach `67`.',
      'Binary for `67` is `01000011`.',
    ],
    explanation: "ASCII maps uppercase `'A'..'Z'` consecutively from `65..90` (`01000001` through `01011010`).",
  },
  {
    id: 'bin-and-mask',
    levelNumber: 5,
    title: 'Bitwise AND Nibble Mask',
    topic: 'Bitwise AND (&)',
    difficulty: 'Intermediate',
    opKind: 'AND',
    operandA: 0b11010110, // 214
    targetByte: 0b00000110, // 6
    initialByte: 0b11111111,
    displayCue: 'Input A = 11010110 · Target (A & Mask) = 00000110 (6)',
    prompt: 'Build a Bitwise `AND` mask that clears the top 4 bits of Input A (`11010110`) and keeps only its bottom 4 bits (`00000110`).',
    timeLimitSeconds: 80,
    xpReward: 70,
    coinReward: 22,
    hints: [
      'Bitwise `AND` outputs `1` only where BOTH Input A and Mask have `1`.',
      'Set the top 4 mask bits to `0` to clear them, and set bottom bits to `1` (`00001111` / `15`).',
    ],
    explanation: 'AND-ing with `0x0F` (`00001111`) is the standard bit-masking trick to isolate the lower 4 bits of any byte.',
  },
  {
    id: 'bin-or-flags',
    levelNumber: 6,
    title: 'Bitwise OR Feature Flags',
    topic: 'Bitwise OR (|)',
    difficulty: 'Intermediate',
    opKind: 'OR',
    operandA: 0b00000101, // 5 (Read + Execute)
    targetByte: 0b00001111, // 15
    initialByte: 0,
    displayCue: 'Input A = 00000101 (5) · Target (A | Mask) = 00001111 (15)',
    prompt: 'Input A currently has flags `1` and `4` enabled (`00000101`). Use your Bitwise `OR` register to turn ON flags `2` and `8` too so the output equals `15` (`00001111`) using the minimal mask!',
    timeLimitSeconds: 80,
    xpReward: 75,
    coinReward: 25,
    hints: [
      '`OR` turns a bit ON (`1`) if EITHER A or your register has `1`.',
      'Flip ON bits `8` and `2` (`00001010` / `10`), or any mask activating bits 8 and 2 while staying <= 15.',
    ],
    explanation: 'Bitwise `OR` (`flags |= MASK`) sets specific permission or configuration bits without disturbing existing active bits.',
  },
  {
    id: 'bin-xor-cipher',
    levelNumber: 7,
    title: 'XOR Bit-Flip Cipher',
    topic: 'Bitwise XOR (^)',
    difficulty: 'Intermediate',
    opKind: 'XOR',
    operandA: 0b10101100, // 172
    targetByte: 0b10100011, // 163
    initialByte: 0,
    displayCue: 'Input A = 10101100 · Target (A ^ Key) = 10100011',
    prompt: 'Apply an XOR Key so `10101100 ^ Key` transforms the bottom 4 bits from `1100` into `0011` (leaving top 4 bits untouched!).',
    timeLimitSeconds: 85,
    xpReward: 85,
    coinReward: 28,
    hints: [
      'Bitwise `XOR` flips a bit wherever Key has `1`, and leaves it unchanged wherever Key has `0`.',
      'All 4 bottom bits (`1100` -> `0011`) need to flip! Turn ON `8, 4, 2, 1` (`00001111` / `15`).',
    ],
    explanation: '`XOR` (`^`) toggles selected bits cleanly (`x ^ 1 = ~x`, `x ^ 0 = x`) and is reversible (`(x ^ k) ^ k = x`), powering stream ciphers and checksums.',
  },
  {
    id: 'bin-shift-left',
    levelNumber: 8,
    title: 'Bit Shift Multiplier (<< 2)',
    topic: 'Left Shift (<<)',
    difficulty: 'Advanced',
    opKind: 'SHL',
    shiftBy: 2,
    targetByte: 76, // 19 << 2 = 76
    initialByte: 0,
    displayCue: 'Target Output: (Your Byte << 2) == 76',
    prompt: 'Set your input register so shifting it LEFT by 2 bits (`<< 2`, i.e. multiplying by 4) outputs `76` (`01001100`)!',
    timeLimitSeconds: 85,
    xpReward: 90,
    coinReward: 32,
    hints: [
      'Shifting left by 2 multiplies by `2² = 4`. Divide `76 / 4 = 19`!',
      'Set your register to `19` (`16 + 2 + 1` = `00010011`).',
    ],
    explanation: 'Shifting bits left by `k` places multiplies unsigned integers by `2^k` (`19 << 2 == 76`) in a single CPU cycle.',
  },
  {
    id: 'bin-chmod-unix',
    levelNumber: 9,
    title: 'Unix chmod Permission Bits',
    topic: 'Systems Bit Flags',
    difficulty: 'Advanced',
    opKind: 'DIRECT',
    targetByte: 0b00111101, // 61 (owner rwx=7<<3 = 56, group r-x=5 -> 61)
    initialByte: 0,
    displayCue: 'Owner = rwx (bits 32,16,8) · Group = r-x (bits 4,1) -> 61',
    prompt: 'Encode compact 6-bit Unix permissions `[Owner: rwx][Group: r-x]` where Owner uses bits `(32=r, 16=w, 8=x)` and Group uses bits `(4=r, 2=w, 1=x)`!',
    timeLimitSeconds: 95,
    xpReward: 100,
    coinReward: 36,
    hints: [
      'Owner `rwx` means all three Owner bits ON: `32 + 16 + 8 = 56` (`111000`).',
      'Group `r-x` means Read (`4`) and Execute (`1`) ON, Write (`2`) OFF -> `00111101` (`61` decimal).',
    ],
    explanation: 'Operating systems pack Read (4), Write (2), and Execute (1) permissions into compact bitfields (`chmod 75` in octal = `111 101` binary).',
  },
  {
    id: 'bin-checksum-10',
    levelNumber: 10,
    title: 'Level 10 Parity & XOR Master',
    topic: 'Level 10 Bitwise Finale',
    difficulty: 'Advanced',
    opKind: 'XOR',
    operandA: 0b11001010, // 202
    targetByte: 0b01010101, // 85 (0x55)
    initialByte: 0,
    displayCue: 'Input A = 11001010 (202) · Target (A ^ Key) = 01010101 (0x55 / 85)',
    prompt: 'Level 10 Finale! Find the exact 8-bit XOR Key that converts `11001010` into `01010101` (`0x55`). Compare bit-by-bit!',
    timeLimitSeconds: 105,
    xpReward: 125,
    coinReward: 50,
    hints: [
      'Anywhere Input A (`11001010`) differs from Target (`01010101`), set the Key bit to `1`.',
      'Check each column from 128 down to 1: `(128, 16, 8, 4, 2, 1)` differ -> `10011111` (`159` / `0x9F`).',
    ],
    explanation: 'By XOR symmetry, `A ^ Key = Target` implies `Key = A ^ Target` (`11001010 ^ 01010101 = 10011111`).',
  },
];

export const BinaryBitBlitzGame: React.FC<BinaryBitBlitzGameProps> = ({
  arcadeProgress,
  onProfileUpdated,
  onExit,
  isLoggedIn = true,
  onRequestSaveLogin,
}) => {
  const savedIds = arcadeProgress['binary-bit-blitz']?.completedLevelIds || [];

  const [mode, setMode] = useState<GameMode>('challenge');
  const [levelIdx, setLevelIdx] = useState<number>(0);
  const level = BINARY_LEVELS[levelIdx];

  const [byteVal, setByteVal] = useState<number>(level.initialByte);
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
    const lvl = BINARY_LEVELS[idx];
    setLevelIdx(idx);
    setMode(nextMode);
    setByteVal(lvl.initialByte);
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

  const computedOutput = useMemo(() => {
    const a = level.operandA ?? 0;
    if (level.opKind === 'AND') return a & byteVal;
    if (level.opKind === 'OR') return a | byteVal;
    if (level.opKind === 'XOR') return a ^ byteVal;
    if (level.opKind === 'SHL') return (byteVal << (level.shiftBy || 1)) & 0xff;
    return byteVal;
  }, [byteVal, level]);

  const toBin8 = (n: number) => (n & 0xff).toString(2).padStart(8, '0');
  const toHex2 = (n: number) => `0x${(n & 0xff).toString(16).toUpperCase().padStart(2, '0')}`;

  const toggleBit = (weight: number) => {
    if (phase !== 'PLAYING') return;
    gameAudio.playPop();
    setByteVal((prev) => prev ^ weight);
  };

  const handleSubmit = async () => {
    if (phase !== 'PLAYING') return;

    const passed = computedOutput === level.targetByte;

    if (!passed) {
      gameAudio.playError();
      const nextMistakes = mistakes + 1;
      setMistakes(nextMistakes);
      setFeedback({
        ok: false,
        msg: `Current output is ${computedOutput} (${toBin8(computedOutput)} / ${toHex2(computedOutput)}), expected ${level.targetByte} (${toBin8(level.targetByte)}).`,
      });

      if (mode === 'challenge') {
        const nextHearts = Math.max(0, hearts - 1);
        setHearts(nextHearts);
        if (nextHearts <= 0) {
          gameAudio.playGameOver();
          setPhase('GAME_OVER');
          const duration = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
          const res = await gameService.recordArcadeResult({
            gameId: 'binary-bit-blitz',
            gameTitle: 'Binary & Bitwise Blitz',
            levelId: level.id,
            levelTitle: level.title,
            levelNumber: level.levelNumber,
            mode,
            score: 0,
            xpEarned: 0,
            coinsEarned: 0,
            accuracy: 0,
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
      gameId: 'binary-bit-blitz',
      gameTitle: 'Binary & Bitwise Blitz',
      levelId: level.id,
      levelTitle: level.title,
      levelNumber: level.levelNumber,
      mode,
      score,
      xpEarned: mode === 'practice' ? 15 : level.xpReward,
      coinsEarned: mode === 'practice' ? 0 : level.coinReward,
      accuracy: Math.max(50, 100 - mistakes * 15),
      mistakes,
      durationSeconds: duration,
      won: true,
    });

    onProfileUpdated(res.updatedProfile, res.arcadeProgress);
    setEarnedReward({ xp: res.xpAwarded, coins: res.coinsAwarded, score });
    setFeedback({ ok: true, msg: 'Exact 8-bit circuit match verified!' });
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
            <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
              <Binary className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Binary &amp; Bitwise Blitz · Level {level.levelNumber}/{BINARY_LEVELS.length} · {level.topic}</span>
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
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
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
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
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
                <Clock className="w-3.5 h-3.5 text-emerald-500" />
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
        {BINARY_LEVELS.map((lvl, idx) => {
          const cleared = savedIds.includes(lvl.id);
          const active = idx === levelIdx;
          return (
            <button
              key={lvl.id}
              type="button"
              onClick={() => resetForLevel(idx)}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 border transition ${
                active
                  ? 'bg-emerald-600 border-emerald-600 text-white'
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

      <div className="p-4 sm:p-6 space-y-6">
        {!isLoggedIn && onRequestSaveLogin && (
          <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-700 dark:text-slate-300">
              Playing as Guest — progress is saved locally in your browser.
            </span>
            <button
              type="button"
              onClick={onRequestSaveLogin}
              className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              Sign in to Save to Cloud →
            </button>
          </div>
        )}

        <div className="space-y-1.5">
          <p className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
            {level.displayCue}
          </p>
          <p className="text-sm text-slate-800 dark:text-slate-200 font-medium leading-relaxed">
            {level.prompt}
          </p>
        </div>

        {/* Operand A Reference Row (for Gate Levels) */}
        {level.opKind !== 'DIRECT' && level.opKind !== 'SHL' && typeof level.operandA === 'number' && (
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono text-slate-500">
              <span className="font-bold flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-emerald-500" />
                Fixed Input Register A ({level.opKind} Gate)
              </span>
              <span>
                {level.operandA} · {toHex2(level.operandA)}
              </span>
            </div>
            <div className="grid grid-cols-8 gap-1.5 sm:gap-2">
              {BIT_WEIGHTS.map((w) => {
                const bitOn = Boolean(level.operandA! & w);
                return (
                  <div
                    key={`opA-${w}`}
                    className={`py-2 rounded-xl text-center font-mono text-sm font-black border ${
                      bitOn
                        ? 'bg-slate-800 dark:bg-slate-700 border-slate-700 text-emerald-400'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400'
                    }`}
                  >
                    {bitOn ? '1' : '0'}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Interactive 8-Bit Switchboard */}
        <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-700 dark:text-slate-200">
              Your Interactive 8-Bit Switchboard (Tap bits to toggle)
            </span>
            <button
              type="button"
              onClick={() => setByteVal(level.initialByte)}
              disabled={phase !== 'PLAYING'}
              className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Switches
            </button>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 sm:gap-2.5">
            {BIT_WEIGHTS.map((weight, bitIdx) => {
              const isOn = Boolean(byteVal & weight);
              return (
                <button
                  key={weight}
                  type="button"
                  onClick={() => toggleBit(weight)}
                  disabled={phase !== 'PLAYING'}
                  className={`min-h-[78px] rounded-2xl border p-2 flex flex-col items-center justify-between transition ${
                    isOn
                      ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
                      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-emerald-400'
                  }`}
                >
                  <span className={`text-[10px] font-mono ${isOn ? 'text-emerald-100' : 'text-slate-400'}`}>
                    2^{7 - bitIdx} · {weight}
                  </span>
                  <span className="text-2xl font-mono font-black leading-none">
                    {isOn ? '1' : '0'}
                  </span>
                  <span className={`text-[10px] font-semibold uppercase ${isOn ? 'text-emerald-100' : 'text-slate-400'}`}>
                    {isOn ? 'ON' : 'OFF'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Telemetry Readout Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30">
            <span className="text-[11px] font-semibold text-slate-500 block">
              {level.opKind === 'DIRECT' ? 'Output Decimal' : `Result (${level.opKind})`}
            </span>
            <span className="text-lg font-mono font-black text-slate-900 dark:text-white tabular-nums">
              {computedOutput}
            </span>
          </div>
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30">
            <span className="text-[11px] font-semibold text-slate-500 block">Binary (8-bit)</span>
            <span className="text-lg font-mono font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
              {toBin8(computedOutput)}
            </span>
          </div>
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30">
            <span className="text-[11px] font-semibold text-slate-500 block">Hexadecimal</span>
            <span className="text-lg font-mono font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
              {toHex2(computedOutput)}
            </span>
          </div>
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30">
            <span className="text-[11px] font-semibold text-slate-500 block">ASCII Char</span>
            <span className="text-lg font-mono font-black text-slate-800 dark:text-slate-200">
              {computedOutput >= 32 && computedOutput <= 126
                ? `'${String.fromCharCode(computedOutput)}'`
                : 'Control'}
            </span>
          </div>
        </div>

        {phase === 'PLAYING' && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleSubmit}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 transition shadow-sm"
            >
              <CheckCircle2 className="w-4 h-4" />
              Verify Circuit Output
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
                    {phase === 'VICTORY' ? 'Circuit Synchronized!' : 'Challenge Over'}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {phase === 'VICTORY' ? level.explanation : 'Use Practice Mode to experiment with binary bit weights safely.'}
                  </p>
                </div>
              </div>

              {earnedReward && phase === 'VICTORY' && (
                <div className="flex items-center gap-3 font-mono text-xs font-bold">
                  <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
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
              {phase === 'VICTORY' && levelIdx + 1 < BINARY_LEVELS.length && (
                <button
                  type="button"
                  onClick={() => resetForLevel(levelIdx + 1, mode)}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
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
