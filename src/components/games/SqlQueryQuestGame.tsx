import React, { useEffect, useMemo, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { vscodeDark } from '@uiw/codemirror-theme-vscode';
import { sql as sqlLang } from '@codemirror/lang-sql';
import alasql from 'alasql';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Coins,
  Database,
  Heart,
  HelpCircle,
  Lightbulb,
  Play,
  RotateCcw,
  Sparkles,
  Table2,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { GameMode, UserGameProfile } from '../../types/game';
import { ArcadeGameProgressMap, gameService } from '../../services/gameService';
import { gameAudio } from '../../utils/gameAudio';

interface SqlQueryQuestGameProps {
  profile: UserGameProfile;
  arcadeProgress: ArcadeGameProgressMap;
  onProfileUpdated: (updated: UserGameProfile, arcade: ArcadeGameProgressMap) => void;
  onExit: () => void;
  isLoggedIn?: boolean;
  onRequestSaveLogin?: () => void;
}

interface SqlLevelConfig {
  id: string;
  levelNumber: number;
  title: string;
  topic: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  prompt: string;
  starterSql: string;
  expectedSql: string;
  orderMatters?: boolean;
  timeLimitSeconds: number;
  xpReward: number;
  coinReward: number;
  tablesUsed: Array<'students' | 'courses' | 'orders'>;
  hints: string[];
  explanation: string;
}

const SAMPLE_TABLES: Record<
  'students' | 'courses' | 'orders',
  { name: string; columns: string[]; rows: Array<Record<string, string | number>> }
> = {
  students: {
    name: 'students',
    columns: ['id', 'name', 'track', 'xp', 'country'],
    rows: [
      { id: 1, name: 'Asha', track: 'Frontend', xp: 420, country: 'India' },
      { id: 2, name: 'Rohan', track: 'Backend', xp: 890, country: 'India' },
      { id: 3, name: 'Maya', track: 'Fullstack', xp: 610, country: 'Canada' },
      { id: 4, name: 'Liam', track: 'Backend', xp: 310, country: 'UK' },
      { id: 5, name: 'Zara', track: 'Frontend', xp: 950, country: 'India' },
      { id: 6, name: 'Dev', track: 'Data', xp: 740, country: 'USA' },
    ],
  },
  courses: {
    name: 'courses',
    columns: ['id', 'title', 'category', 'lessons', 'price'],
    rows: [
      { id: 101, title: 'HTML5 Core', category: 'Web', lessons: 12, price: 0 },
      { id: 102, title: 'CSS Flexbox', category: 'Web', lessons: 10, price: 29 },
      { id: 103, title: 'SQL Mastery', category: 'Data', lessons: 18, price: 49 },
      { id: 104, title: 'Python Lab', category: 'Data', lessons: 20, price: 39 },
      { id: 105, title: 'DSA Sprint', category: 'Algorithms', lessons: 25, price: 59 },
    ],
  },
  orders: {
    name: 'orders',
    columns: ['id', 'student_id', 'course_id', 'amount'],
    rows: [
      { id: 1, student_id: 1, course_id: 102, amount: 29 },
      { id: 2, student_id: 2, course_id: 103, amount: 49 },
      { id: 3, student_id: 3, course_id: 105, amount: 59 },
      { id: 4, student_id: 5, course_id: 103, amount: 49 },
      { id: 5, student_id: 2, course_id: 105, amount: 59 },
      { id: 6, student_id: 6, course_id: 104, amount: 39 },
    ],
  },
};

const SQL_LEVELS: SqlLevelConfig[] = [
  {
    id: 'sql-select-cols',
    levelNumber: 1,
    title: 'Select Student Names & XP',
    topic: 'SELECT Columns',
    difficulty: 'Beginner',
    prompt: 'Select ONLY the `name` and `xp` columns from the `students` table (all rows).',
    starterSql: `-- Fix to return only name and xp\nSELECT * FROM students;`,
    expectedSql: `SELECT name, xp FROM students;`,
    timeLimitSeconds: 65,
    xpReward: 40,
    coinReward: 12,
    tablesUsed: ['students'],
    hints: [
      'Replace `*` with explicit comma-separated column names.',
      'Query: `SELECT name, xp FROM students;`',
    ],
    explanation: 'Naming explicit columns instead of `SELECT *` reduces network payload and locks query output structure.',
  },
  {
    id: 'sql-where-xp',
    levelNumber: 2,
    title: 'High-XP Filter',
    topic: 'WHERE Clause',
    difficulty: 'Beginner',
    prompt: 'Return `name` and `xp` for students whose `xp` is strictly greater than `600`.',
    starterSql: `SELECT name, xp\nFROM students\nWHERE xp < 600;`,
    expectedSql: `SELECT name, xp FROM students WHERE xp > 600;`,
    timeLimitSeconds: 70,
    xpReward: 45,
    coinReward: 15,
    tablesUsed: ['students'],
    hints: [
      'Strictly greater than uses `>`, not `<`.',
      'Use `WHERE xp > 600`.',
    ],
    explanation: 'The `WHERE` clause filters rows before projection using comparison operators (`>`, `<`, `>=`, `=`).',
  },
  {
    id: 'sql-and-or',
    levelNumber: 3,
    title: 'Dual Condition Filter',
    topic: 'AND / = Logic',
    difficulty: 'Beginner',
    prompt: 'Find `id` and `name` of students who are in `country = \'India\'` AND have `xp >= 500`.',
    starterSql: `SELECT id, name\nFROM students\nWHERE country = 'India' OR xp >= 500;`,
    expectedSql: `SELECT id, name FROM students WHERE country = 'India' AND xp >= 500;`,
    timeLimitSeconds: 75,
    xpReward: 55,
    coinReward: 18,
    tablesUsed: ['students'],
    hints: [
      '`OR` matches either condition separately.',
      'Replace `OR` with `AND` so both criteria must hold.',
    ],
    explanation: '`AND` requires every condition to evaluate true; `OR` passes if any branch is true.',
  },
  {
    id: 'sql-like-pattern',
    levelNumber: 4,
    title: 'Pattern Matching Scout',
    topic: 'LIKE Wildcards',
    difficulty: 'Intermediate',
    prompt: 'Select `title` and `price` from `courses` where `title` contains the word `SQL` or starts with `HTML` — actually find courses whose `category` equals `\'Data\'` OR `title` starts with `\'HTML\'`.',
    starterSql: `SELECT title, price\nFROM courses\nWHERE category = 'Data';`,
    expectedSql: `SELECT title, price FROM courses WHERE category = 'Data' OR title LIKE 'HTML%';`,
    timeLimitSeconds: 80,
    xpReward: 60,
    coinReward: 20,
    tablesUsed: ['courses'],
    hints: [
      'SQL prefix matching uses `LIKE \'HTML%\'` where `%` matches zero or more trailing characters.',
      'Combine with `OR title LIKE \'HTML%\'`.',
    ],
    explanation: 'In SQL, `%` inside `LIKE` matches any sequence of characters (`\'HTML%\'` matches `"HTML5 Core"`).',
  },
  {
    id: 'sql-order-limit',
    levelNumber: 5,
    title: 'Top 3 Leaderboard Query',
    topic: 'ORDER BY & LIMIT',
    difficulty: 'Intermediate',
    prompt: 'Return `name` and `xp` of the TOP 3 highest-XP students ordered from highest `xp` to lowest.',
    starterSql: `SELECT name, xp\nFROM students\nORDER BY xp ASC\nLIMIT 2;`,
    expectedSql: `SELECT name, xp FROM students ORDER BY xp DESC LIMIT 3;`,
    orderMatters: true,
    timeLimitSeconds: 80,
    xpReward: 65,
    coinReward: 22,
    tablesUsed: ['students'],
    hints: [
      'Highest first requires `ORDER BY xp DESC`, not `ASC`.',
      'Update `LIMIT 2` to `LIMIT 3`.',
    ],
    explanation: '`ORDER BY col DESC` sorts greatest-to-least, and `LIMIT 3` slices the top three rows cleanly.',
  },
  {
    id: 'sql-distinct-tracks',
    levelNumber: 6,
    title: 'Unique Tracks Directory',
    topic: 'DISTINCT & ORDER',
    difficulty: 'Intermediate',
    prompt: 'List each unique `track` from `students` once (no duplicates!), sorted alphabetically A–Z.',
    starterSql: `SELECT track\nFROM students\nORDER BY track ASC;`,
    expectedSql: `SELECT DISTINCT track FROM students ORDER BY track ASC;`,
    orderMatters: true,
    timeLimitSeconds: 80,
    xpReward: 75,
    coinReward: 25,
    tablesUsed: ['students'],
    hints: [
      'Without `DISTINCT`, tracks like `Frontend` and `Backend` appear twice.',
      'Write `SELECT DISTINCT track FROM students ORDER BY track ASC;`.',
    ],
    explanation: '`SELECT DISTINCT` deduplicates identical output rows before returning the result set.',
  },
  {
    id: 'sql-aggregate-sum',
    levelNumber: 7,
    title: 'Revenue Summary Aggregates',
    topic: 'COUNT & SUM Aliases',
    difficulty: 'Intermediate',
    prompt: 'Query `orders` to return exact column aliases `total_orders` (COUNT(*)) and `total_revenue` (SUM(amount)).',
    starterSql: `SELECT COUNT(*) AS total_orders, MAX(amount) AS total_revenue\nFROM orders;`,
    expectedSql: `SELECT COUNT(*) AS total_orders, SUM(amount) AS total_revenue FROM orders;`,
    timeLimitSeconds: 85,
    xpReward: 80,
    coinReward: 28,
    tablesUsed: ['orders'],
    hints: [
      '`MAX(amount)` finds only the single largest order instead of summing all revenue.',
      'Replace `MAX(amount)` with `SUM(amount) AS total_revenue`.',
    ],
    explanation: 'Aggregate functions (`COUNT`, `SUM`, `AVG`, `MIN`, `MAX`) collapse table rows into summary metrics with `AS` aliases.',
  },
  {
    id: 'sql-group-by',
    levelNumber: 8,
    title: 'Student Count by Track',
    topic: 'GROUP BY Aggregation',
    difficulty: 'Advanced',
    prompt: 'Group `students` by `track` and return `track` and `student_count` (`COUNT(*) AS student_count`), ordered by `track ASC`.',
    starterSql: `SELECT track, COUNT(*) AS student_count\nFROM students\nORDER BY track ASC;`,
    expectedSql: `SELECT track, COUNT(*) AS student_count FROM students GROUP BY track ORDER BY track ASC;`,
    orderMatters: true,
    timeLimitSeconds: 90,
    xpReward: 90,
    coinReward: 32,
    tablesUsed: ['students'],
    hints: [
      'Selecting a regular column (`track`) alongside `COUNT(*)` requires a `GROUP BY` clause.',
      'Insert `GROUP BY track` right before `ORDER BY track ASC`.',
    ],
    explanation: '`GROUP BY` partitions rows by column value so aggregate functions calculate totals per bucket.',
  },
  {
    id: 'sql-having-filter',
    levelNumber: 9,
    title: 'Popular Courses HAVING Clause',
    topic: 'GROUP BY + HAVING',
    difficulty: 'Advanced',
    prompt: 'Group `students` by `country`, returning `country` and `avg_xp` (`AVG(xp) AS avg_xp`) ONLY for countries where `COUNT(*) >= 2` (or `AVG(xp) > 650` and `COUNT(*) >= 2`). Let’s check countries with `COUNT(*) >= 2`!',
    starterSql: `SELECT country, AVG(xp) AS avg_xp\nFROM students\nWHERE COUNT(*) >= 2\nGROUP BY country;`,
    expectedSql: `SELECT country, AVG(xp) AS avg_xp FROM students GROUP BY country HAVING COUNT(*) >= 2;`,
    timeLimitSeconds: 95,
    xpReward: 100,
    coinReward: 36,
    tablesUsed: ['students'],
    hints: [
      'Aggregate conditions like `COUNT(*) >= 2` cannot appear inside `WHERE`!',
      'Filter aggregated groups AFTER `GROUP BY country` using `HAVING COUNT(*) >= 2`.',
    ],
    explanation: '`WHERE` filters individual rows BEFORE grouping, whereas `HAVING` filters grouped buckets AFTER aggregation.',
  },
  {
    id: 'sql-inner-join',
    levelNumber: 10,
    title: 'Multi-Table Student Orders JOIN',
    topic: 'Level 10 INNER JOIN',
    difficulty: 'Advanced',
    prompt: 'Level 10 Finale! Join `orders` with `students` AND `courses` to return `students.name AS student_name`, `courses.title AS course_title`, and `orders.amount`, sorted by `orders.id ASC`.',
    starterSql: `SELECT students.name AS student_name, courses.title AS course_title, orders.amount\nFROM orders\nINNER JOIN students ON orders.student_id = students.id\nORDER BY orders.id ASC;`,
    expectedSql: `SELECT students.name AS student_name, courses.title AS course_title, orders.amount FROM orders INNER JOIN students ON orders.student_id = students.id INNER JOIN courses ON orders.course_id = courses.id ORDER BY orders.id ASC;`,
    orderMatters: true,
    timeLimitSeconds: 110,
    xpReward: 125,
    coinReward: 48,
    tablesUsed: ['students', 'courses', 'orders'],
    hints: [
      'The starter query references `courses.title` without joining the `courses` table yet!',
      'Add `INNER JOIN courses ON orders.course_id = courses.id` right after joining `students`.',
    ],
    explanation: 'Chaining `INNER JOIN` connects foreign keys (`student_id`, `course_id`) across normalized relational tables into one clean result view.',
  },
];

function runIsolatedSql(queryStr: string): { rows: Array<Record<string, unknown>>; error: string | null } {
  const cleaned = queryStr
    .replace(/--.*$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .trim();

  if (!cleaned) {
    return { rows: [], error: 'Write a SELECT query first.' };
  }
  if (!/^(select|with)\b/i.test(cleaned)) {
    return { rows: [], error: 'Only read-only SELECT queries are permitted in SQL Query Quest.' };
  }
  if (/\b(drop|delete|insert|update|alter|create|truncate|attach|detach)\b/i.test(cleaned)) {
    return { rows: [], error: 'Data-modifying statements are disabled in SQL Query Quest.' };
  }

  try {
    const dbName = `quest_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const db = new (alasql as any).Database(dbName);
    db.exec(`
      CREATE TABLE students (id INT, name STRING, track STRING, xp INT, country STRING);
      CREATE TABLE courses (id INT, title STRING, category STRING, lessons INT, price INT);
      CREATE TABLE orders (id INT, student_id INT, course_id INT, amount INT);
    `);
    db.tables.students.data = SAMPLE_TABLES.students.rows.map((r) => ({ ...r }));
    db.tables.courses.data = SAMPLE_TABLES.courses.rows.map((r) => ({ ...r }));
    db.tables.orders.data = SAMPLE_TABLES.orders.rows.map((r) => ({ ...r }));

    const result = db.exec(cleaned.replace(/;\s*$/, ''));
    const rows = Array.isArray(result) ? result : [];
    return { rows, error: null };
  } catch (err: any) {
    return { rows: [], error: err?.message || 'SQL syntax error' };
  }
}

function normalizeRowsForCompare(
  rows: Array<Record<string, unknown>>,
  orderMatters = false
): string {
  const norm = rows.map((row) => {
    const sortedEntries = Object.keys(row)
      .sort()
      .map((k) => [k.toLowerCase(), typeof row[k] === 'number' ? Math.round((row[k] as number) * 100) / 100 : row[k]]);
    return JSON.stringify(Object.fromEntries(sortedEntries));
  });
  if (!orderMatters) norm.sort();
  return JSON.stringify(norm);
}

export const SqlQueryQuestGame: React.FC<SqlQueryQuestGameProps> = ({
  arcadeProgress,
  onProfileUpdated,
  onExit,
  isLoggedIn = true,
  onRequestSaveLogin,
}) => {
  const savedIds = arcadeProgress['sql-query-quest']?.completedLevelIds || [];

  const [mode, setMode] = useState<GameMode>('challenge');
  const [levelIdx, setLevelIdx] = useState<number>(0);
  const level = SQL_LEVELS[levelIdx];

  const [queryText, setQueryText] = useState<string>(level.starterSql);
  const [previewRows, setPreviewRows] = useState<Array<Record<string, unknown>>>([]);
  const [sqlError, setSqlError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusOk, setStatusOk] = useState<boolean>(false);

  const [hearts, setHearts] = useState<number>(3);
  const [mistakes, setMistakes] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(level.timeLimitSeconds);
  const [startedAt, setStartedAt] = useState<number>(() => Date.now());
  const [hintsUsed, setHintsUsed] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(() => gameAudio.isMuted());
  const [phase, setPhase] = useState<'PLAYING' | 'VICTORY' | 'GAME_OVER'>('PLAYING');
  const [earnedReward, setEarnedReward] = useState<{ xp: number; coins: number; score: number } | null>(null);

  const resetForLevel = (idx: number, nextMode: GameMode = mode) => {
    const lvl = SQL_LEVELS[idx];
    setLevelIdx(idx);
    setMode(nextMode);
    setQueryText(lvl.starterSql);
    setPreviewRows([]);
    setSqlError(null);
    setStatusMsg(null);
    setStatusOk(false);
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

  const expectedPreview = useMemo(() => {
    return runIsolatedSql(level.expectedSql).rows;
  }, [level.expectedSql]);

  const handleRunQuery = () => {
    if (phase !== 'PLAYING') return;
    const res = runIsolatedSql(queryText);
    setSqlError(res.error);
    setPreviewRows(res.rows);
    setStatusMsg(
      res.error
        ? null
        : `Query returned ${res.rows.length} row${res.rows.length === 1 ? '' : 's'}. Inspect the preview and click Submit Answer when ready.`
    );
    setStatusOk(!res.error);
    if (res.error) gameAudio.playError();
    else gameAudio.playPop();
  };

  const handleSubmit = async () => {
    if (phase !== 'PLAYING') return;
    const studentRes = runIsolatedSql(queryText);
    setSqlError(studentRes.error);
    setPreviewRows(studentRes.rows);

    const expectedSig = normalizeRowsForCompare(expectedPreview, level.orderMatters);
    const actualSig = normalizeRowsForCompare(studentRes.rows, level.orderMatters);
    const passed = !studentRes.error && expectedSig === actualSig;

    if (!passed) {
      gameAudio.playError();
      const nextMistakes = mistakes + 1;
      setMistakes(nextMistakes);
      setStatusOk(false);
      if (studentRes.error) {
        setStatusMsg(`SQL Error: ${studentRes.error}`);
      } else if (studentRes.rows.length !== expectedPreview.length) {
        setStatusMsg(
          `Expected ${expectedPreview.length} row(s), but your query returned ${studentRes.rows.length}. Check your WHERE/GROUP BY filters.`
        );
      } else {
        setStatusMsg(
          level.orderMatters
            ? 'Columns, values, or sort order do not match the expected output yet.'
            : 'Returned columns or row values do not match the expected query result yet.'
        );
      }

      if (mode === 'challenge') {
        const nextHearts = Math.max(0, hearts - 1);
        setHearts(nextHearts);
        if (nextHearts <= 0) {
          gameAudio.playGameOver();
          setPhase('GAME_OVER');
          const duration = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
          const res = await gameService.recordArcadeResult({
            gameId: 'sql-query-quest',
            gameTitle: 'SQL Query Quest',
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
      gameId: 'sql-query-quest',
      gameTitle: 'SQL Query Quest',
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
    setStatusOk(true);
    setStatusMsg('Exact relational query match verified!');
    setPhase('VICTORY');
  };

  const resultColumns = useMemo(() => {
    if (previewRows.length === 0) return [];
    return Object.keys(previewRows[0]);
  }, [previewRows]);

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
            <div className="flex items-center gap-2 text-xs text-cyan-600 dark:text-cyan-400 font-semibold">
              <Database className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">SQL Query Quest · Level {level.levelNumber}/{SQL_LEVELS.length} · {level.topic}</span>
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
                  ? 'bg-white dark:bg-slate-900 text-cyan-600 dark:text-cyan-400 shadow-xs'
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
                  ? 'bg-white dark:bg-slate-900 text-cyan-600 dark:text-cyan-400 shadow-xs'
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
                <Clock className="w-3.5 h-3.5 text-cyan-500" />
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
        {SQL_LEVELS.map((lvl, idx) => {
          const cleared = savedIds.includes(lvl.id);
          const active = idx === levelIdx;
          return (
            <button
              key={lvl.id}
              type="button"
              onClick={() => resetForLevel(idx)}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 border transition ${
                active
                  ? 'bg-cyan-600 border-cyan-600 text-white'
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
          <div className="p-3 rounded-xl bg-cyan-50/70 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-700 dark:text-slate-300">
              Playing as Guest — progress is saved locally in your browser.
            </span>
            <button
              type="button"
              onClick={onRequestSaveLogin}
              className="font-bold text-cyan-600 dark:text-cyan-400 hover:underline"
            >
              Sign in to Save to Cloud →
            </button>
          </div>
        )}

        <p className="text-sm text-slate-800 dark:text-slate-200 font-medium leading-relaxed">
          {level.prompt}
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* SQL Editor & Live Result */}
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#1e1e1e]">
              <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-xs text-slate-300">
                <span className="font-mono font-semibold">query.sql</span>
                <button
                  type="button"
                  onClick={() => setQueryText(level.starterSql)}
                  className="inline-flex items-center gap-1 text-slate-400 hover:text-white"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset SQL
                </button>
              </div>
              <CodeMirror
                value={queryText}
                height="200px"
                theme={vscodeDark}
                extensions={[sqlLang()]}
                onChange={(val) => setQueryText(val)}
                editable={phase === 'PLAYING'}
              />
            </div>

            {phase === 'PLAYING' && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRunQuery}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5 transition"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Run Query
                  </button>
                  <button
                    type="button"
                    onClick={handleSubmit}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold flex items-center gap-1.5 transition shadow-sm"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Submit Answer
                  </button>
                </div>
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

            {(sqlError || statusMsg) && (
              <div
                className={`p-3.5 rounded-xl border text-xs flex items-start gap-2 ${
                  sqlError || !statusOk
                    ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                    : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {sqlError || !statusOk ? (
                  <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{sqlError || statusMsg}</span>
              </div>
            )}

            {/* Query Output Table */}
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Table2 className="w-3.5 h-3.5 text-cyan-500" />
                  Query Result Preview
                </span>
                <span className="font-mono text-slate-400">{previewRows.length} rows</span>
              </div>
              {previewRows.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  Press Run Query to preview live table rows.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70">
                        {resultColumns.map((col) => (
                          <th key={col} className="py-2 px-3 font-mono font-bold text-slate-700 dark:text-slate-200">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                      {previewRows.map((row, idx) => (
                        <tr key={idx}>
                          {resultColumns.map((col) => (
                            <td key={col} className="py-1.5 px-3 text-slate-700 dark:text-slate-300">
                              {String(row[col] ?? 'NULL')}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Right Sidebar: Live Database Tables Schema */}
          <div className="lg:col-span-5 space-y-3">
            {level.tablesUsed.map((tblKey) => {
              const tbl = SAMPLE_TABLES[tblKey];
              return (
                <div
                  key={tbl.name}
                  className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-cyan-700 dark:text-cyan-300">
                      TABLE: {tbl.name}
                    </span>
                    <span className="text-slate-400">{tbl.rows.length} rows</span>
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                          {tbl.columns.map((c) => (
                            <th key={c} className="py-1.5 px-2 font-mono font-semibold text-slate-600 dark:text-slate-300">
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                        {tbl.rows.map((r, rIdx) => (
                          <tr key={rIdx}>
                            {tbl.columns.map((c) => (
                              <td key={c} className="py-1 px-2 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                                {String(r[c])}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* End State Panel */}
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
                    {phase === 'VICTORY' ? 'SQL Query Verified!' : 'Challenge Over'}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {phase === 'VICTORY' ? level.explanation : 'Review hints or switch to Practice Mode to try again.'}
                  </p>
                </div>
              </div>

              {earnedReward && phase === 'VICTORY' && (
                <div className="flex items-center gap-3 font-mono text-xs font-bold">
                  <span className="flex items-center gap-1 text-cyan-600 dark:text-cyan-400">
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
              {phase === 'VICTORY' && levelIdx + 1 < SQL_LEVELS.length && (
                <button
                  type="button"
                  onClick={() => resetForLevel(levelIdx + 1, mode)}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold transition"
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
