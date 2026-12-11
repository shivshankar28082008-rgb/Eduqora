import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  Clock,
  Coins,
  Compass,
  Flag,
  Heart,
  HelpCircle,
  Lightbulb,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Star,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
  AlertTriangle,
} from 'lucide-react';
import { GameMode, UserGameProfile } from '../../types/game';
import { ArcadeGameProgressMap, gameService } from '../../services/gameService';
import { gameAudio } from '../../utils/gameAudio';

interface CodeMazeGameProps {
  profile: UserGameProfile;
  arcadeProgress: ArcadeGameProgressMap;
  onProfileUpdated: (updated: UserGameProfile, arcade: ArcadeGameProgressMap) => void;
  onExit: () => void;
  isLoggedIn?: boolean;
  onRequestSaveLogin?: () => void;
}

type Direction = 'N' | 'E' | 'S' | 'W';
type CellKind = 'empty' | 'wall' | 'trap' | 'gem' | 'goal';

type SimpleCommand = 'FORWARD' | 'LEFT' | 'RIGHT';

interface MazeBlock {
  id: string;
  kind: 'cmd' | 'repeat' | 'if_wall';
  cmd?: SimpleCommand;
  count?: number;
  body?: SimpleCommand[];
}

interface MazeLevel {
  id: string;
  levelNumber: number;
  title: string;
  concept: string;
  size: number;
  start: { x: number; y: number; dir: Direction };
  goal: { x: number; y: number };
  walls: Array<[number, number]>;
  traps: Array<[number, number]>;
  gems: Array<[number, number]>;
  parBlocks: number;
  timeLimitSeconds: number;
  xpReward: number;
  coinReward: number;
  prompt: string;
  hints: string[];
  explanation: string;
}

const MAZE_LEVELS: MazeLevel[] = [
  {
    id: 'maze-seq-1',
    levelNumber: 1,
    title: 'First Bot Steps',
    concept: 'Sequential Execution',
    size: 6,
    start: { x: 0, y: 2, dir: 'E' },
    goal: { x: 4, y: 4 },
    walls: [[1, 1], [2, 1], [3, 3], [2, 4]],
    traps: [[4, 1]],
    gems: [[2, 2], [4, 2]],
    parBlocks: 8,
    timeLimitSeconds: 70,
    xpReward: 40,
    coinReward: 12,
    prompt: 'Guide the bot east across row 2 to collect both stars, then turn right and move down to the green Flag.',
    hints: [
      'Facing East (→), use Forward 4 times to reach column 4.',
      'At (4, 2), turn Right so the bot faces South (↓).',
      'Move Forward 2 more times to reach the Flag at (4, 4).',
    ],
    explanation: 'Programs run instructions sequentially from top to bottom. Turning right shifts direction clockwise (N → E → S → W).',
  },
  {
    id: 'maze-loop-2',
    levelNumber: 2,
    title: 'Corridor Repeat Loop',
    concept: 'For / Repeat Loops',
    size: 6,
    start: { x: 0, y: 0, dir: 'E' },
    goal: { x: 5, y: 5 },
    walls: [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [4, 2], [4, 3]],
    traps: [[3, 4]],
    gems: [[2, 0], [5, 2]],
    parBlocks: 4,
    timeLimitSeconds: 75,
    xpReward: 45,
    coinReward: 15,
    prompt: 'Reach the bottom-right Flag while collecting both stars using Repeat loops so your program stays compact.',
    hints: [
      'Create a Repeat (5×) block containing Forward to cross the top row.',
      'Turn Right to face South at the top-right corner.',
      'Add a second Repeat (5×) block with Forward to reach (5, 5).',
    ],
    explanation: 'Loops eliminate repetitive code: repeat(5) { moveForward() } executes 5 steps using only 1 block structure instead of 5 separate lines.',
  },
  {
    id: 'maze-stair-3',
    levelNumber: 3,
    title: 'Staircase Pattern',
    concept: 'Multi-Step Loop Body',
    size: 6,
    start: { x: 0, y: 0, dir: 'E' },
    goal: { x: 4, y: 4 },
    walls: [[1, 0], [2, 1], [3, 2], [4, 3], [0, 2], [1, 3], [2, 4]],
    traps: [[0, 1], [2, 3]],
    gems: [[1, 1], [3, 3]],
    parBlocks: 2,
    timeLimitSeconds: 85,
    xpReward: 55,
    coinReward: 18,
    prompt: 'Step diagonally down the staircase corridor using a single Repeat loop with 4 alternating steps inside!',
    hints: [
      'Look at one staircase unit from (0,0) facing East: Forward → Turn Right → Forward → Turn Left.',
      'Put those 4 commands inside a single Repeat (4×) block.',
      'Each iteration moves 1 cell East and 1 cell South, ending facing East.',
    ],
    explanation: 'Recognizing repeating geometric patterns lets a single loop scale across any size grid without duplicating instructions.',
  },
  {
    id: 'maze-guard-4',
    levelNumber: 4,
    title: 'Wall-Sensor Guard',
    concept: 'Conditionals + Loops',
    size: 7,
    start: { x: 1, y: 5, dir: 'N' },
    goal: { x: 5, y: 1 },
    walls: [
      [0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0],
      [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6],
      [6, 1], [6, 2], [6, 3], [6, 4], [6, 5], [6, 6],
      [2, 2], [3, 2], [4, 2],
    ],
    traps: [[5, 3], [2, 4]],
    gems: [[1, 1], [3, 1]],
    parBlocks: 6,
    timeLimitSeconds: 90,
    xpReward: 60,
    coinReward: 20,
    prompt: 'Navigate the outer north corridor! You can use an "If Wall Ahead → Turn Right" block or loops to dodge the central barrier.',
    hints: [
      'Start facing North at (1, 5). Moving Forward 4× hits the top wall just before row 0 at (1, 1).',
      'Use "If Wall Ahead → Turn Right" (or manual Turn Right) then move Forward 4× East to reach (5, 1).',
      'Notice the stars at (1, 1) and (3, 1) are along that exact path!',
    ],
    explanation: 'Conditional statements (if wallAhead) let autonomous bots react dynamically to obstacles rather than blindly crashing.',
  },
  {
    id: 'maze-detour-5',
    levelNumber: 5,
    title: 'Hazard Canyon Detour',
    concept: 'Obstacle Avoidance',
    size: 7,
    start: { x: 0, y: 3, dir: 'E' },
    goal: { x: 6, y: 3 },
    walls: [[3, 2], [3, 3], [3, 4], [2, 1], [4, 5]],
    traps: [[2, 3], [4, 3], [3, 5]],
    gems: [[1, 3], [3, 1], [5, 3]],
    parBlocks: 9,
    timeLimitSeconds: 95,
    xpReward: 65,
    coinReward: 22,
    prompt: 'Sweep through the canyon, grab all 3 stars around the red hazards, and reach the Exit Flag on the right.',
    hints: [
      'Move Forward 1× East to (1,3) for the first star, then Turn Left (North) to detour around the hazard at (2,3).',
      'Go North 2× to row 1, then East 2× to collect the top star at (3,1).',
      'Drop back South to row 3 at column 5 and finish at (6,3).',
    ],
    explanation: 'Pathfinding requires planning detours around hazards while satisfying sub-goals (collecting all gems) before reaching the goal.',
  },
  {
    id: 'maze-master-6',
    levelNumber: 6,
    title: 'Loop Optimizer Sprint',
    concept: 'Algorithmic Efficiency',
    size: 8,
    start: { x: 0, y: 7, dir: 'N' },
    goal: { x: 7, y: 0 },
    walls: [
      [1, 7], [1, 6], [1, 5], [1, 4],
      [3, 0], [3, 1], [3, 2], [3, 3],
      [5, 7], [5, 6], [5, 5], [5, 4],
    ],
    traps: [[2, 2], [4, 5], [6, 2]],
    gems: [[0, 0], [2, 0], [4, 0], [7, 7]],
    parBlocks: 10,
    timeLimitSeconds: 105,
    xpReward: 75,
    coinReward: 25,
    prompt: 'Grand Finale! Traverse this 8×8 grid, pick up every star along the perimeter/gates, and finish at top-right (7,0) without hitting red traps.',
    hints: [
      'Head straight North up column 0 (Repeat 7× Forward) to grab (0,0), then Turn Right (East).',
      'Move East 2× to (2,0), then detour South past wall [3,0..3] down to row 4, cross East past column 3, and return to (4,0)!',
      'Drop to (7,7) or skirt row 4→6 to grab (7,7) before heading straight North up column 7 to (7,0).',
    ],
    explanation: 'Combining loops with concise turning sequences solves large grids cleanly while keeping total instructions low.',
  },
  {
    id: 'maze-slalom-7',
    levelNumber: 7,
    title: 'Twin Pillar Slalom',
    concept: 'Multi-Turn Detours',
    size: 7,
    start: { x: 0, y: 3, dir: 'E' },
    goal: { x: 6, y: 3 },
    walls: [[2, 3], [4, 3], [2, 2], [2, 5], [4, 1], [4, 5]],
    traps: [[2, 4], [4, 2]],
    gems: [[1, 3], [3, 2], [5, 3]],
    parBlocks: 10,
    timeLimitSeconds: 105,
    xpReward: 80,
    coinReward: 26,
    prompt: 'Weave through the Twin Pillar Slalom! Collect all 3 stars while dodging both red traps and reaching (6, 3).',
    hints: [
      'Step East to (1, 3) for the first star, then Turn Left (North) and go up 2 cells to row 1.',
      'Cross East to column 3, head South to (3, 2) for the second star and down to (3, 4).',
      'Go East to column 5, North to (5, 3) for the third star, then East to the Flag.',
    ],
    explanation: 'Planning S-curve detours around interleaved walls and traps mirrors maze routing in robotics.',
  },
  {
    id: 'maze-perimeter-8',
    levelNumber: 8,
    title: 'Perimeter Fortress Sweep',
    concept: 'Symmetric Loop Routing',
    size: 8,
    start: { x: 0, y: 0, dir: 'E' },
    goal: { x: 0, y: 7 },
    walls: [
      [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2],
      [1, 3], [1, 4],
      [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5],
    ],
    traps: [[2, 1], [5, 1], [2, 6], [5, 6], [4, 3]],
    gems: [[7, 0], [7, 7], [3, 7]],
    parBlocks: 5,
    timeLimitSeconds: 105,
    xpReward: 85,
    coinReward: 28,
    prompt: 'Sweep the outer U-corridor of the 8×8 fortress using just three Repeat (7×) loops and two right turns!',
    hints: [
      'Repeat 7× Forward East reaches the top-right star at (7, 0).',
      'Turn Right (South), Repeat 7× Forward to reach (7, 7).',
      'Turn Right (West), Repeat 7× Forward to sweep row 7 straight into (0, 7).',
    ],
    explanation: 'Exploiting grid symmetry lets 3 Repeat(7×) blocks traverse 21 tiles cleanly in just 5 blocks.',
  },
  {
    id: 'maze-zigzag-9',
    levelNumber: 9,
    title: 'Laser Gate Zig-Zag',
    concept: 'Precision Gate Sequencing',
    size: 8,
    start: { x: 0, y: 6, dir: 'N' },
    goal: { x: 7, y: 1 },
    walls: [
      [1, 0], [1, 1], [1, 2], [1, 3], [1, 4],
      [3, 7], [3, 6], [3, 5], [3, 4], [3, 3],
      [5, 0], [5, 1], [5, 2], [5, 3], [5, 4],
    ],
    traps: [[0, 1], [2, 6], [4, 1], [6, 6]],
    gems: [[0, 5], [2, 2], [4, 5], [6, 2]],
    parBlocks: 13,
    timeLimitSeconds: 115,
    xpReward: 95,
    coinReward: 32,
    prompt: 'Thread through three alternating laser gates in an 8×8 grid, picking up all 4 stars along the zig-zag.',
    hints: [
      'Move Forward North to (0, 5), Turn Right (East), Forward 2× to (2, 5), Turn Left (North), and Repeat 3× Forward to (2, 2).',
      'Cross East 2× to (4, 2), Turn Right (South), Repeat 3× Forward to (4, 5).',
      'Cross East 2× to (6, 5), Turn Left (North), Repeat 4× Forward to (6, 1), then Turn Right and step East to (7, 1).',
    ],
    explanation: 'Decomposing complex zig-zag corridors into repeatable gate transitions keeps long robot programs readable.',
  },
  {
    id: 'maze-citadel-10',
    levelNumber: 10,
    title: 'Grand Master Spiral Citadel',
    concept: 'Level 10 Spiral Mastery',
    size: 9,
    start: { x: 0, y: 8, dir: 'E' },
    goal: { x: 4, y: 4 },
    walls: [
      [1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7],
      [7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6], [7, 7],
      [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1],
      [1, 2], [1, 3], [1, 4], [1, 5],
      [3, 5], [4, 5], [5, 5], [5, 3], [5, 4], [3, 3],
    ],
    traps: [[0, 7], [2, 5], [4, 3]],
    gems: [[4, 8], [8, 4], [4, 0], [6, 4]],
    parBlocks: 17,
    timeLimitSeconds: 130,
    xpReward: 120,
    coinReward: 45,
    prompt: 'Level 10 Finale! Spiral counter-clockwise inward through the 9×9 Citadel, collect all 4 outer & inner stars, and reach the center core at (4, 4)!',
    hints: [
      'Outer ring: Repeat 8× (E) → Turn Left → Repeat 8× (N) → Turn Left → Repeat 8× (W) → Turn Left → Repeat 6× (S) to reach (0, 6).',
      'Middle ring: Turn Left → Repeat 6× (E) → Turn Left → Repeat 4× (N) → Turn Left → Repeat 4× (W) to reach (2, 2).',
      'Core finish: Turn Left → Repeat 2× (S) → Turn Left → Repeat 2× (E) lands cleanly at (4, 4)!',
    ],
    explanation: 'An inward spiral shrinks step lengths by 2 every two edges (8, 8, 8, 6, 6, 4, 4, 2, 2) — the classic geometric spiral loop invariant!',
  },
];

const DIR_DELTA: Record<Direction, { dx: number; dy: number }> = {
  N: { dx: 0, dy: -1 },
  E: { dx: 1, dy: 0 },
  S: { dx: 0, dy: 1 },
  W: { dx: -1, dy: 0 },
};

const LEFT_TURN: Record<Direction, Direction> = { N: 'W', W: 'S', S: 'E', E: 'N' };
const RIGHT_TURN: Record<Direction, Direction> = { N: 'E', E: 'S', S: 'W', W: 'N' };

const DIR_ROTATION: Record<Direction, number> = {
  N: 0,
  E: 90,
  S: 180,
  W: 270,
};

function cmdLabel(cmd: SimpleCommand): string {
  if (cmd === 'FORWARD') return 'moveForward()';
  if (cmd === 'LEFT') return 'turnLeft()';
  return 'turnRight()';
}

export const CodeMazeGame: React.FC<CodeMazeGameProps> = ({
  arcadeProgress,
  onProfileUpdated,
  onExit,
  isLoggedIn = true,
  onRequestSaveLogin,
}) => {
  const savedIds = arcadeProgress['code-maze']?.completedLevelIds || [];

  const [mode, setMode] = useState<GameMode>('challenge');
  const [levelIdx, setLevelIdx] = useState<number>(0);
  const level = MAZE_LEVELS[levelIdx];

  const [blocks, setBlocks] = useState<MazeBlock[]>([]);
  const [selectedLoopId, setSelectedLoopId] = useState<string | null>(null);

  const [botPos, setBotPos] = useState(level.start);
  const [collectedGems, setCollectedGems] = useState<string[]>([]);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [activeBlockIdx, setActiveBlockIdx] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>('Build your instruction sequence and press Run Bot.');
  const [statusKind, setStatusKind] = useState<'info' | 'ok' | 'err'>('info');

  const [hearts, setHearts] = useState<number>(3);
  const [mistakes, setMistakes] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(level.timeLimitSeconds);
  const [startedAt, setStartedAt] = useState<number>(() => Date.now());
  const [hintsUsed, setHintsUsed] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(() => gameAudio.isMuted());
  const [phase, setPhase] = useState<'PLAYING' | 'VICTORY' | 'GAME_OVER'>('PLAYING');
  const [earnedReward, setEarnedReward] = useState<{ xp: number; coins: number; score: number } | null>(null);

  const runCancelRef = useRef<boolean>(false);

  const resetBotOnly = (lvl: MazeLevel = level) => {
    runCancelRef.current = true;
    setIsRunning(false);
    setActiveBlockIdx(null);
    setBotPos(lvl.start);
    setCollectedGems([]);
  };

  const resetForLevel = (idx: number, nextMode: GameMode = mode) => {
    const lvl = MAZE_LEVELS[idx];
    runCancelRef.current = true;
    setIsRunning(false);
    setLevelIdx(idx);
    setMode(nextMode);
    setBlocks([]);
    setSelectedLoopId(null);
    setBotPos(lvl.start);
    setCollectedGems([]);
    setActiveBlockIdx(null);
    setHearts(3);
    setMistakes(0);
    setTimeLeft(lvl.timeLimitSeconds);
    setStartedAt(Date.now());
    setHintsUsed(0);
    setPhase('PLAYING');
    setEarnedReward(null);
    setStatusMsg('Build your instruction sequence and press Run Bot.');
    setStatusKind('info');
  };

  useEffect(() => {
    return () => {
      runCancelRef.current = true;
    };
  }, []);

  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'challenge') return;
    if (timeLeft <= 0) {
      runCancelRef.current = true;
      gameAudio.playGameOver();
      setPhase('GAME_OVER');
      return;
    }
    const timer = window.setInterval(() => {
      setTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, mode, timeLeft]);

  const addSimpleCommand = (cmd: SimpleCommand) => {
    if (isRunning || phase !== 'PLAYING') return;
    if (selectedLoopId) {
      setBlocks((prev) =>
        prev.map((b) =>
          b.id === selectedLoopId && b.kind === 'repeat'
            ? { ...b, body: [...(b.body || []), cmd] }
            : b
        )
      );
      return;
    }
    setBlocks((prev) => [
      ...prev,
      { id: `blk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, kind: 'cmd', cmd },
    ]);
  };

  const addRepeatBlock = (count: number) => {
    if (isRunning || phase !== 'PLAYING') return;
    const newId = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setBlocks((prev) => [...prev, { id: newId, kind: 'repeat', count, body: [] }]);
    setSelectedLoopId(newId);
  };

  const addIfWallBlock = (turnCmd: 'LEFT' | 'RIGHT') => {
    if (isRunning || phase !== 'PLAYING') return;
    setSelectedLoopId(null);
    setBlocks((prev) => [
      ...prev,
      {
        id: `if_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind: 'if_wall',
        cmd: turnCmd,
      },
    ]);
  };

  const removeBlock = (id: string) => {
    if (isRunning || phase !== 'PLAYING') return;
    if (selectedLoopId === id) setSelectedLoopId(null);
    setBlocks((prev) => prev.filter((b) => b.id !== id));
  };

  const isWallAt = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= level.size || y >= level.size) return true;
    return level.walls.some(([wx, wy]) => wx === x && wy === y);
  };

  const isTrapAt = (x: number, y: number): boolean =>
    level.traps.some(([tx, ty]) => tx === x && ty === y);

  const handleRunBot = async () => {
    if (isRunning || phase !== 'PLAYING') return;
    if (blocks.length === 0) {
      setStatusMsg('Add at least one movement or loop block before running!');
      setStatusKind('err');
      return;
    }

    runCancelRef.current = false;
    setIsRunning(true);
    setStatusKind('info');
    setStatusMsg('Executing bot instructions...');

    let pos = { ...level.start };
    const collected = new Set<string>();
    setBotPos(pos);
    setCollectedGems([]);

    // Expand blocks into runnable step descriptors keeping parent block index for highlight
    const steps: Array<{ blockIndex: number; type: 'cmd' | 'if_wall'; cmd: SimpleCommand }> = [];
    blocks.forEach((blk, bIdx) => {
      if (blk.kind === 'cmd' && blk.cmd) {
        steps.push({ blockIndex: bIdx, type: 'cmd', cmd: blk.cmd });
      } else if (blk.kind === 'repeat') {
        const times = blk.count || 2;
        const body = blk.body || [];
        for (let r = 0; r < times; r++) {
          body.forEach((innerCmd) => {
            steps.push({ blockIndex: bIdx, type: 'cmd', cmd: innerCmd });
          });
        }
      } else if (blk.kind === 'if_wall' && blk.cmd) {
        steps.push({ blockIndex: bIdx, type: 'if_wall', cmd: blk.cmd });
      }
    });

    if (steps.length === 0) {
      setIsRunning(false);
      setStatusMsg('Your repeat loop is empty — select the loop block and tap commands to fill it.');
      setStatusKind('err');
      return;
    }

    let failReason = '';
    for (let s = 0; s < steps.length; s++) {
      if (runCancelRef.current) return;
      const step = steps[s];
      setActiveBlockIdx(step.blockIndex);

      if (step.type === 'if_wall') {
        const d = DIR_DELTA[pos.dir];
        if (isWallAt(pos.x + d.dx, pos.y + d.dy)) {
          pos = { ...pos, dir: step.cmd === 'LEFT' ? LEFT_TURN[pos.dir] : RIGHT_TURN[pos.dir] };
          gameAudio.playPop();
        }
      } else if (step.cmd === 'LEFT') {
        pos = { ...pos, dir: LEFT_TURN[pos.dir] };
        gameAudio.playPop();
      } else if (step.cmd === 'RIGHT') {
        pos = { ...pos, dir: RIGHT_TURN[pos.dir] };
        gameAudio.playPop();
      } else if (step.cmd === 'FORWARD') {
        const d = DIR_DELTA[pos.dir];
        const nx = pos.x + d.dx;
        const ny = pos.y + d.dy;
        if (isWallAt(nx, ny)) {
          failReason = `Bot crashed into a wall or boundary at (${nx}, ${ny})!`;
          break;
        }
        pos = { ...pos, x: nx, y: ny };
        if (isTrapAt(nx, ny)) {
          setBotPos(pos);
          failReason = `Bot stepped on a red hazard trap at (${nx}, ${ny})!`;
          break;
        }
        const gemMatch = level.gems.find(([gx, gy]) => gx === nx && gy === ny);
        if (gemMatch) {
          collected.add(`${nx},${ny}`);
          setCollectedGems(Array.from(collected));
          gameAudio.playHint();
        } else {
          gameAudio.playPop();
        }
      }

      setBotPos(pos);
      await new Promise((r) => window.setTimeout(r, 210));
    }

    if (runCancelRef.current) return;
    setIsRunning(false);
    setActiveBlockIdx(null);

    const reachedGoal = pos.x === level.goal.x && pos.y === level.goal.y;
    const allGems = collected.size === level.gems.length;

    if (!failReason && reachedGoal && allGems) {
      gameAudio.playSuccess();
      confetti({ particleCount: 55, spread: 60, origin: { y: 0.7 } });

      const duration = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      const efficiencyBonus = blocks.length <= level.parBlocks ? 50 : 15;
      const accuracy = Math.min(100, Math.max(40, Math.round((level.parBlocks / Math.max(1, blocks.length)) * 100)));
      const score =
        mode === 'challenge'
          ? Math.max(120, 220 + efficiencyBonus + timeLeft * 2 + hearts * 35 - mistakes * 25 - hintsUsed * 15)
          : Math.max(80, 120 + efficiencyBonus);

      const res = await gameService.recordArcadeResult({
        gameId: 'code-maze',
        gameTitle: 'Code Maze',
        levelId: level.id,
        levelTitle: level.title,
        levelNumber: level.levelNumber,
        mode,
        score,
        xpEarned: mode === 'practice' ? 15 : level.xpReward,
        coinsEarned: mode === 'practice' ? 0 : level.coinReward,
        accuracy,
        mistakes,
        durationSeconds: duration,
        won: true,
      });

      onProfileUpdated(res.updatedProfile, res.arcadeProgress);
      setEarnedReward({ xp: res.xpAwarded, coins: res.coinsAwarded, score });
      setStatusKind('ok');
      setStatusMsg('All stars collected and Exit Flag reached!');
      setPhase('VICTORY');
      return;
    }

    // Did not win
    gameAudio.playError();
    if (!failReason) {
      if (!reachedGoal) {
        failReason = `Bot stopped at (${pos.x}, ${pos.y}) — did not reach the Flag at (${level.goal.x}, ${level.goal.y}).`;
      } else if (!allGems) {
        failReason = `Reached the Flag, but collected ${collected.size}/${level.gems.length} stars! Collect every star.`;
      }
    }

    const nextMistakes = mistakes + 1;
    setMistakes(nextMistakes);
    setStatusKind('err');
    setStatusMsg(failReason);

    if (mode === 'challenge') {
      const nextHearts = Math.max(0, hearts - 1);
      setHearts(nextHearts);
      if (nextHearts <= 0) {
        gameAudio.playGameOver();
        setPhase('GAME_OVER');
        const duration = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
        const res = await gameService.recordArcadeResult({
          gameId: 'code-maze',
          gameTitle: 'Code Maze',
          levelId: level.id,
          levelTitle: level.title,
          levelNumber: level.levelNumber,
          mode,
          score: 0,
          xpEarned: 0,
          coinsEarned: 0,
          accuracy: Math.round((collected.size / Math.max(1, level.gems.length)) * 100),
          mistakes: nextMistakes,
          durationSeconds: duration,
          won: false,
        });
        onProfileUpdated(res.updatedProfile, res.arcadeProgress);
      }
    }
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
            <div className="flex items-center gap-2 text-xs text-teal-600 dark:text-teal-400 font-semibold">
              <Compass className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Code Maze · Level {level.levelNumber}/{MAZE_LEVELS.length} · {level.concept}</span>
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
                  ? 'bg-white dark:bg-slate-900 text-teal-600 dark:text-teal-400 shadow-xs'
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
                  ? 'bg-white dark:bg-slate-900 text-teal-600 dark:text-teal-400 shadow-xs'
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
                <Clock className="w-3.5 h-3.5 text-teal-500" />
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
        {MAZE_LEVELS.map((lvl, idx) => {
          const cleared = savedIds.includes(lvl.id);
          const active = idx === levelIdx;
          return (
            <button
              key={lvl.id}
              type="button"
              onClick={() => resetForLevel(idx)}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 border transition ${
                active
                  ? 'bg-teal-600 border-teal-600 text-white'
                  : cleared
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <span>L{lvl.levelNumber}</span>
              <span className="hidden sm:inline">{lvl.concept}</span>
              {cleared && <CheckCircle2 className="w-3.5 h-3.5" />}
            </button>
          );
        })}
      </div>

      <div className="p-4 sm:p-6 space-y-6">
        {!isLoggedIn && onRequestSaveLogin && (
          <div className="p-3 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-700 dark:text-slate-300">
              Playing as Guest — progress is saved locally in your browser.
            </span>
            <button
              type="button"
              onClick={onRequestSaveLogin}
              className="font-bold text-teal-600 dark:text-teal-400 hover:underline"
            >
              Sign in to Save to Cloud →
            </button>
          </div>
        )}

        <p className="text-sm text-slate-700 dark:text-slate-300">{level.prompt}</p>

        {/* Responsive Grid + Program Builder */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Maze Grid */}
          <div className="lg:col-span-6 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold">
                Stars: {collectedGems.length}/{level.gems.length} · Facing: {botPos.dir}
              </span>
              <span className="font-mono">
                Blocks: {blocks.length} (Par {level.parBlocks})
              </span>
            </div>

            <div
              className="grid gap-1 sm:gap-1.5 mx-auto w-full max-w-[400px]"
              style={{ gridTemplateColumns: `repeat(${level.size}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: level.size * level.size }).map((_, flatIdx) => {
                const x = flatIdx % level.size;
                const y = Math.floor(flatIdx / level.size);
                const isBot = botPos.x === x && botPos.y === y;
                const isGoal = level.goal.x === x && level.goal.y === y;
                const isWall = isWallAt(x, y);
                const isTrap = isTrapAt(x, y);
                const hasGem =
                  level.gems.some(([gx, gy]) => gx === x && gy === y) &&
                  !collectedGems.includes(`${x},${y}`);

                let cellKind: CellKind = 'empty';
                if (isWall) cellKind = 'wall';
                else if (isTrap) cellKind = 'trap';
                else if (isGoal) cellKind = 'goal';
                else if (hasGem) cellKind = 'gem';

                return (
                  <div
                    key={`${x}-${y}`}
                    className={`aspect-square rounded-lg border flex items-center justify-center relative transition-colors ${
                      cellKind === 'wall'
                        ? 'bg-slate-800 dark:bg-slate-950 border-slate-700'
                        : cellKind === 'trap'
                        ? 'bg-rose-100 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800'
                        : cellKind === 'goal'
                        ? 'bg-emerald-100 dark:bg-emerald-950/50 border-emerald-400'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {cellKind === 'trap' && !isBot && (
                      <AlertTriangle className="w-4 h-4 text-rose-500" />
                    )}
                    {cellKind === 'goal' && !isBot && (
                      <Flag className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    )}
                    {cellKind === 'gem' && !isBot && (
                      <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
                    )}
                    {isBot && (
                      <div
                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center shadow-sm transition-transform duration-150"
                        style={{ transform: `rotate(${DIR_ROTATION[botPos.dir]}deg)` }}
                        title={`Bot (${x},${y}) facing ${botPos.dir}`}
                      >
                        <Bot className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] text-slate-500 pt-1">
              <span className="flex items-center gap-1"><Bot className="w-3.5 h-3.5 text-teal-600" /> Bot</span>
              <span className="flex items-center gap-1"><Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" /> Star</span>
              <span className="flex items-center gap-1"><Flag className="w-3.5 h-3.5 text-emerald-600" /> Flag</span>
              <span className="flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5 text-rose-500" /> Trap</span>
            </div>
          </div>

          {/* Instruction Palette & Sequence */}
          <div className="lg:col-span-6 space-y-4">
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                <span>
                  {selectedLoopId
                    ? 'Adding inside selected Repeat Loop (tap Main to exit loop)'
                    : 'Tap commands to append to Main Program:'}
                </span>
                {selectedLoopId && (
                  <button
                    type="button"
                    onClick={() => setSelectedLoopId(null)}
                    className="px-2.5 py-1 rounded-lg bg-teal-600 text-white text-[11px]"
                  >
                    Done Loop
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => addSimpleCommand('FORWARD')}
                  disabled={isRunning || phase !== 'PLAYING'}
                  className="min-h-[44px] px-2 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-500 text-xs font-mono font-bold text-slate-800 dark:text-slate-100"
                >
                  Forward
                </button>
                <button
                  type="button"
                  onClick={() => addSimpleCommand('LEFT')}
                  disabled={isRunning || phase !== 'PLAYING'}
                  className="min-h-[44px] px-2 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-500 text-xs font-mono font-bold text-slate-800 dark:text-slate-100"
                >
                  Turn Left
                </button>
                <button
                  type="button"
                  onClick={() => addSimpleCommand('RIGHT')}
                  disabled={isRunning || phase !== 'PLAYING'}
                  className="min-h-[44px] px-2 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-500 text-xs font-mono font-bold text-slate-800 dark:text-slate-100"
                >
                  Turn Right
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {[2, 4, 5, 7].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => addRepeatBlock(cnt)}
                    disabled={isRunning || phase !== 'PLAYING'}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-xs font-mono font-bold text-indigo-700 dark:text-indigo-300"
                  >
                    + repeat({cnt}×)
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => addIfWallBlock('RIGHT')}
                  disabled={isRunning || phase !== 'PLAYING'}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-mono font-bold text-amber-800 dark:text-amber-300"
                >
                  + if (wallAhead) Right
                </button>
              </div>
            </div>

            {/* Active Program Blocks */}
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 font-mono text-xs space-y-2 min-h-[180px]">
              <div className="flex items-center justify-between text-[11px] text-slate-400 border-b border-slate-800 pb-2">
                <span>bot_program.js</span>
                <button
                  type="button"
                  onClick={() => {
                    setBlocks([]);
                    setSelectedLoopId(null);
                    resetBotOnly();
                  }}
                  disabled={isRunning || blocks.length === 0}
                  className="text-rose-400 hover:text-rose-300 disabled:opacity-40 flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear All
                </button>
              </div>

              {blocks.length === 0 ? (
                <p className="text-slate-500 py-8 text-center">
                  Program is empty. Tap buttons above to build your bot route.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                  {blocks.map((blk, idx) => {
                    const isActive = activeBlockIdx === idx;
                    const isSelectedLoop = selectedLoopId === blk.id;
                    return (
                      <div
                        key={blk.id}
                        onClick={() => blk.kind === 'repeat' && setSelectedLoopId(isSelectedLoop ? null : blk.id)}
                        className={`px-2.5 py-2 rounded-lg border flex items-start justify-between gap-2 transition ${
                          isActive
                            ? 'bg-teal-600/30 border-teal-400 text-white'
                            : isSelectedLoop
                            ? 'bg-indigo-600/25 border-indigo-400'
                            : 'bg-slate-900 border-slate-800'
                        } ${blk.kind === 'repeat' ? 'cursor-pointer' : ''}`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-slate-500">{idx + 1}.</span>
                            {blk.kind === 'cmd' && blk.cmd && (
                              <span className="text-emerald-300">{cmdLabel(blk.cmd)}</span>
                            )}
                            {blk.kind === 'repeat' && (
                              <span className="text-indigo-300 font-bold">
                                repeat ({blk.count}×) &#123;
                              </span>
                            )}
                            {blk.kind === 'if_wall' && blk.cmd && (
                              <span className="text-amber-300">
                                if (wallAhead) &#123; {cmdLabel(blk.cmd)} &#125;
                              </span>
                            )}
                          </div>
                          {blk.kind === 'repeat' && (
                            <div className="pl-5 text-slate-300 space-y-0.5">
                              {(blk.body || []).length === 0 ? (
                                <span className="text-slate-500 italic">
                                  (tap Forward/Left/Right to add inside loop)
                                </span>
                              ) : (
                                (blk.body || []).map((c, ci) => (
                                  <div key={ci} className="text-emerald-300">
                                    {cmdLabel(c)};
                                  </div>
                                ))
                              )}
                              <div className="text-indigo-300 font-bold">&#125;</div>
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeBlock(blk.id);
                          }}
                          disabled={isRunning}
                          aria-label="Delete instruction block"
                          className="text-slate-400 hover:text-rose-400 p-1 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Status Message */}
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium flex items-center gap-2 ${
            statusKind === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : statusKind === 'err'
              ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
          }`}
        >
          {statusKind === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : statusKind === 'err' ? (
            <XCircle className="w-4 h-4 shrink-0" />
          ) : (
            <Sparkles className="w-4 h-4 text-teal-500 shrink-0" />
          )}
          <span>{statusMsg}</span>
        </div>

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

        {phase === 'VICTORY' && earnedReward && (
          <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Trophy className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Maze Level {level.levelNumber} Cleared!
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{level.concept} mastered.</p>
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
              {levelIdx < MAZE_LEVELS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => resetForLevel(levelIdx + 1)}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4" />
                  Next Maze Level
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onExit}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold"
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
              Switch to Practice Mode to test your route freely, or retry Challenge Mode.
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
                Practice Mode
              </button>
            </div>
          </div>
        )}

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
                onClick={() => resetBotOnly()}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                Reset Bot
              </button>
            </div>

            {isRunning ? (
              <button
                type="button"
                onClick={() => resetBotOnly()}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold flex items-center gap-2"
              >
                <Square className="w-4 h-4 fill-white" />
                Stop Bot
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRunBot}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-bold shadow-sm transition flex items-center gap-2"
              >
                <Play className="w-4 h-4 fill-white" />
                Run Bot
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
