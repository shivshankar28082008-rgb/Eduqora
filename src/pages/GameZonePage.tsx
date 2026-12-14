import React, { useState, useEffect } from 'react';
import {
  Gamepad2,
  Coins,
  Award,
  Flame,
  Trophy,
  Play,
  Lock,
  CheckCircle2,
  Calendar,
  History,
  RefreshCw,
  Crown,
  Code2,
  Sparkles,
  Shield,
  Zap,
  ChevronRight,
  Users,
  Bug,
} from 'lucide-react';
import { DocumentSnapshot } from 'firebase/firestore';
import { GAME_CATALOG } from '../data/gameCatalog';
import {
  BADGE_DEFINITIONS,
  GAME_LEVELS,
  getDailyChallengeForDate,
  getTodayDateKey,
} from '../data/gameData';
import {
  BUG_HUNTER_BADGES,
  BUG_HUNTER_CHALLENGES,
  getDailyBugHunterChallenge,
} from '../data/bugHunterData';
import {
  DailyChallengeConfig,
  GameHistoryEntry,
  GameLevelConfig,
  GameMode,
  GameSourceType,
  LeaderboardEntry,
  UserGameProfile,
} from '../types/game';
import {
  BugHunterCategory,
  BugHunterChallenge,
  BugHunterHistoryEntry,
  BugHunterLeaderboardEntry,
  BugHunterMode,
  BugHunterProfile,
} from '../types/bugHunter';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { gameService, ArcadeGameProgressMap } from '../services/gameService';
import { bugHunterService } from '../services/bugHunterService';
import { HtmlBalloonGame } from '../components/games/HtmlBalloonGame';
import { BugHunterGame } from '../components/games/BugHunterGame';
import { CssColorMasterGame } from '../components/games/CssColorMasterGame';
import { CodeMazeGame } from '../components/games/CodeMazeGame';
import { CodingArenaGame } from '../components/games/CodingArenaGame';
import { SqlQueryQuestGame } from '../components/games/SqlQueryQuestGame';
import { RegexDetectiveGame } from '../components/games/RegexDetectiveGame';
import { BinaryBitBlitzGame } from '../components/games/BinaryBitBlitzGame';
import { ArcadeCodingGameId } from '../data/arcadeGamesData';
import { useToast } from '../components/Toast';
import { LeaderboardRowsSkeleton } from '../components/loading/Skeletons';
import { AsyncStatePanel } from '../components/loading/AsyncStatePanel';
import { isOfflineError, useOnlineStatus, withTimeout } from '../utils/asyncHelpers';

interface GameZonePageProps {
  onNavigate: (route: string) => void;
}

type ZoneTab = 'arcade' | 'levels' | 'badges-history' | 'leaderboard';

export const GameZonePage: React.FC<GameZonePageProps> = ({ onNavigate }) => {
  const { toast } = useToast();
  const { isAuthenticated, isEmailVerified, firebaseUser, user } = useAuth();
  const isOnline = useOnlineStatus();
  const navigate = useNavigate();
  const isLoggedIn = isAuthenticated && isEmailVerified;
  const activeUid = firebaseUser?.uid || user?.id || null;
  const handleRequestSaveLogin = () => {
    navigate('/login', { state: { from: { pathname: '/game-zone' } } });
  };
  const [activeTab, setActiveTab] = useState<ZoneTab>('arcade');
  const [profile, setProfile] = useState<UserGameProfile>(() => gameService.getLocalGameProfile());
  const [history, setHistory] = useState<GameHistoryEntry[]>(() => gameService.getLocalHistory());
  const [dailyCompletedToday, setDailyCompletedToday] = useState<boolean>(false);

  // Bug Hunter State
  const [bhProfile, setBhProfile] = useState<BugHunterProfile>(() => bugHunterService.getLocalProfile());
  const [bhHistory, setBhHistory] = useState<BugHunterHistoryEntry[]>(() => bugHunterService.getLocalHistory());
  const [bhDailyDone, setBhDailyDone] = useState<boolean>(false);

  // Arcade multi-game progress & active session
  const [arcadeProgress, setArcadeProgress] = useState<ArcadeGameProgressMap>(() =>
    gameService.getLocalArcadeProgress()
  );
  const [playingArcadeGameId, setPlayingArcadeGameId] = useState<string | null>(null);

  // Active Game Session Launch Props
  const [playingGame, setPlayingGame] = useState<{
    mode: GameMode;
    sourceType: GameSourceType;
    level?: GameLevelConfig;
    daily?: DailyChallengeConfig;
  } | null>(null);

  const [playingBugHunter, setPlayingBugHunter] = useState<{
    challenge?: BugHunterChallenge;
    mode?: BugHunterMode;
    isDaily?: boolean;
    category?: BugHunterCategory;
  } | null>(null);

  // Leaderboard State (strictly real Firestore data)
  const [lbGameFilter, setLbGameFilter] = useState<'html-balloon' | 'bug-hunter'>('html-balloon');
  const [lbTimeframe, setLbTimeframe] = useState<'daily' | 'weekly' | 'all'>('weekly');
  const [lbEntries, setLbEntries] = useState<LeaderboardEntry[]>([]);
  const [bhLbEntries, setBhLbEntries] = useState<BugHunterLeaderboardEntry[]>([]);
  const [bhOwnEntry, setBhOwnEntry] = useState<BugHunterLeaderboardEntry | null>(null);
  const [bhOwnRank, setBhOwnRank] = useState<number | null>(null);
  const [lbLoading, setLbLoading] = useState<boolean>(false);
  const [lbError, setLbError] = useState<string | null>(null);
  const [lbCursor, setLbCursor] = useState<DocumentSnapshot | null>(null);
  const [lbHasMore, setLbHasMore] = useState<boolean>(false);

  const todayKey = getTodayDateKey();
  const dailyChallenge = getDailyChallengeForDate(todayKey);
  const dailyBugHunter = getDailyBugHunterChallenge(todayKey);

  const refreshPlayerData = async () => {
    const [loadedProfile, loadedHistory, dailyDone, loadedBhProfile, loadedBhHistory, bhDailyCompleted] = await Promise.all([
      gameService.loadProfile(),
      gameService.loadHistory(),
      gameService.hasCompletedDailyChallenge(todayKey),
      bugHunterService.loadProfile(),
      bugHunterService.loadHistory(),
      bugHunterService.hasCompletedDaily(todayKey),
    ]);
    setProfile(loadedProfile);
    setHistory(loadedHistory);
    setDailyCompletedToday(dailyDone);
    setBhProfile(loadedBhProfile);
    setBhHistory(loadedBhHistory);
    setBhDailyDone(bhDailyCompleted);
    setArcadeProgress(gameService.getLocalArcadeProgress());
  };

  useEffect(() => {
    refreshPlayerData();
  }, []);

  const loadLeaderboard = async (
    gameFilter: 'html-balloon' | 'bug-hunter',
    timeframe: 'daily' | 'weekly' | 'all',
    append = false
  ) => {
    setLbLoading(true);
    setLbError(null);
    try {
      if (gameFilter === 'bug-hunter') {
        const res = await withTimeout(
          bugHunterService.fetchLeaderboard({
            timeframe,
            pageSize: 20,
            cursor: append ? lbCursor : null,
          }),
          12000,
          'Leaderboard request timed out. Please try again.'
        );
        if (res.error) setLbError(res.error);
        setBhLbEntries((prev) => (append ? [...prev, ...res.entries] : res.entries));
        setBhOwnEntry(res.ownEntry);
        setBhOwnRank(res.ownRank);
        setLbCursor(res.lastDoc);
        setLbHasMore(res.hasMore);
      } else {
        const htmlTf: 'weekly' | 'all' = timeframe === 'all' ? 'all' : 'weekly';
        const res = await withTimeout(
          gameService.fetchLeaderboard({
            timeframe: htmlTf,
            pageSize: 15,
            cursor: append ? lbCursor : null,
          }),
          12000,
          'Leaderboard request timed out. Please try again.'
        );
        if (res.error) setLbError(res.error);
        setLbEntries((prev) => (append ? [...prev, ...res.entries] : res.entries));
        setLbCursor(res.lastDoc);
        setLbHasMore(res.hasMore);
      }
    } catch (err: any) {
      setLbError(
        isOfflineError(err)
          ? 'You appear to be offline. Reconnect to view live leaderboard scores.'
          : err?.message || 'Unable to load leaderboard right now.'
      );
    } finally {
      setLbLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'leaderboard') {
      loadLeaderboard(lbGameFilter, lbTimeframe, false);
    }
  }, [activeTab, lbGameFilter, lbTimeframe]);

  const handleLaunchCustom = (mode: GameMode = 'challenge') => {
    setPlayingBugHunter(null);
    setPlayingArcadeGameId(null);
    setPlayingGame({ mode, sourceType: 'custom' });
  };

  const handleLaunchLevel = (lvl: GameLevelConfig, mode: GameMode = 'challenge') => {
    if (mode === 'challenge' && lvl.levelNumber > profile.unlockedLevel) {
      toast(`Complete Level ${lvl.levelNumber - 1} to unlock Level ${lvl.levelNumber}!`, undefined, 'info');
      return;
    }
    setPlayingBugHunter(null);
    setPlayingArcadeGameId(null);
    setPlayingGame({ mode, sourceType: 'level', level: lvl });
  };

  const handleLaunchDaily = () => {
    setPlayingBugHunter(null);
    setPlayingArcadeGameId(null);
    setPlayingGame({
      mode: 'challenge',
      sourceType: 'daily',
      daily: dailyChallenge,
    });
  };

  const handleLaunchBugHunter = (opts?: {
    challenge?: BugHunterChallenge;
    mode?: BugHunterMode;
    isDaily?: boolean;
    category?: BugHunterCategory;
  }) => {
    setPlayingGame(null);
    setPlayingArcadeGameId(null);
    setPlayingBugHunter(opts || {});
  };

  const handleLaunchCatalogGame = (gameId: string) => {
    if (gameId === 'bug-hunter') {
      handleLaunchBugHunter({ mode: 'challenge' });
      return;
    }
    if (gameId === 'html-balloon-challenge') {
      handleLaunchCustom('challenge');
      return;
    }
    setPlayingGame(null);
    setPlayingBugHunter(null);
    setPlayingArcadeGameId(gameId);
  };

  const handleExitGame = () => {
    setPlayingGame(null);
    setPlayingBugHunter(null);
    setPlayingArcadeGameId(null);
    refreshPlayerData();
  };

  const averageAccuracy =
    profile.gamesPlayed > 0
      ? Math.round(profile.totalAccuracySum / profile.gamesPlayed)
      : 0;

  const renderBadgeIcon = (iconName: string) => {
    switch (iconName) {
      case 'trophy':
        return <Trophy className="w-5 h-5" />;
      case 'code':
        return <Code2 className="w-5 h-5" />;
      case 'crown':
        return <Crown className="w-5 h-5" />;
      case 'sparkles':
        return <Sparkles className="w-5 h-5" />;
      case 'shield':
        return <Shield className="w-5 h-5" />;
      case 'zap':
        return <Zap className="w-5 h-5" />;
      case 'flame':
      default:
        return <Flame className="w-5 h-5" />;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12 space-y-8">
      {/* Top Game Zone Header & Stats */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider mb-1.5">
            Codevaible Game Zone
          </p>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
            Play. Debug. Master Code.
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
            Play 12 interactive coding games (up to Level 10 each) across HTML, CSS, JavaScript, Python, SQL, Regex, Binary, C, C++, DSA, and Logic — no login required to play.
          </p>
        </div>

        {!playingGame && !playingBugHunter && !playingArcadeGameId && (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => handleLaunchBugHunter()}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md shadow-rose-500/20 transition whitespace-nowrap shrink-0"
            >
              <Bug className="w-4 h-4" />
              Play Bug Hunter
            </button>
            <button
              type="button"
              onClick={() => handleLaunchCustom('challenge')}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-500/20 transition whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 fill-white" />
              Play HTML Balloon
            </button>
          </div>
        )}
      </div>

      {/* Player Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-slate-400 mb-1.5">
            <span className="text-xs font-semibold">Game Zone XP</span>
            <Award className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
            {profile.xp + bhProfile.xp}
          </p>
          <span className="text-xs text-slate-500 mt-0.5 block">
            Balloon L{profile.level} · Bug L{bhProfile.level}
          </span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-slate-400 mb-1.5">
            <span className="text-xs font-semibold">Total Coins</span>
            <Coins className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
            {profile.coins + bhProfile.coins}
          </p>
          <span className="text-xs text-slate-500 mt-0.5 block">Earned in Challenges</span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-slate-400 mb-1.5">
            <span className="text-xs font-semibold">Bugs Fixed</span>
            <Bug className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
            {bhProfile.completedChallengeIds.length} / {BUG_HUNTER_CHALLENGES.length}
          </p>
          <span className="text-xs text-slate-500 mt-0.5 block">
            Best Score: {bhProfile.bestScore}
          </span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-slate-400 mb-1.5">
            <span className="text-xs font-semibold">Badges</span>
            <Trophy className="w-4 h-4 text-violet-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
            {profile.earnedBadges.length + bhProfile.earnedBadges.length} / {BADGE_DEFINITIONS.length + BUG_HUNTER_BADGES.length}
          </p>
          <span className="text-xs text-slate-500 mt-0.5 block">Verified achievements</span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-slate-400 mb-1.5">
            <span className="text-xs font-semibold">HTML Level</span>
            <Gamepad2 className="w-4 h-4 text-sky-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
            {profile.unlockedLevel} / {GAME_LEVELS.length}
          </p>
          <span className="text-xs text-slate-500 mt-0.5 block">
            Balloon accuracy: {averageAccuracy}%
          </span>
        </div>
      </div>

      {/* Active Game Session vs Hub Tabs */}
      {playingArcadeGameId === 'css-color-master' ? (
        <CssColorMasterGame
          profile={profile}
          arcadeProgress={arcadeProgress}
          onProfileUpdated={(updated, arcade) => {
            setProfile(updated);
            setArcadeProgress(arcade);
            setHistory(gameService.getLocalHistory());
          }}
          onExit={handleExitGame}
          isLoggedIn={isLoggedIn}
          onRequestSaveLogin={handleRequestSaveLogin}
        />
      ) : playingArcadeGameId === 'code-maze' ? (
        <CodeMazeGame
          profile={profile}
          arcadeProgress={arcadeProgress}
          onProfileUpdated={(updated, arcade) => {
            setProfile(updated);
            setArcadeProgress(arcade);
            setHistory(gameService.getLocalHistory());
          }}
          onExit={handleExitGame}
          isLoggedIn={isLoggedIn}
          onRequestSaveLogin={handleRequestSaveLogin}
        />
      ) : playingArcadeGameId === 'sql-query-quest' ? (
        <SqlQueryQuestGame
          profile={profile}
          arcadeProgress={arcadeProgress}
          onProfileUpdated={(updated, arcade) => {
            setProfile(updated);
            setArcadeProgress(arcade);
            setHistory(gameService.getLocalHistory());
          }}
          onExit={handleExitGame}
          isLoggedIn={isLoggedIn}
          onRequestSaveLogin={handleRequestSaveLogin}
        />
      ) : playingArcadeGameId === 'regex-detective' ? (
        <RegexDetectiveGame
          profile={profile}
          arcadeProgress={arcadeProgress}
          onProfileUpdated={(updated, arcade) => {
            setProfile(updated);
            setArcadeProgress(arcade);
            setHistory(gameService.getLocalHistory());
          }}
          onExit={handleExitGame}
          isLoggedIn={isLoggedIn}
          onRequestSaveLogin={handleRequestSaveLogin}
        />
      ) : playingArcadeGameId === 'binary-bit-blitz' ? (
        <BinaryBitBlitzGame
          profile={profile}
          arcadeProgress={arcadeProgress}
          onProfileUpdated={(updated, arcade) => {
            setProfile(updated);
            setArcadeProgress(arcade);
            setHistory(gameService.getLocalHistory());
          }}
          onExit={handleExitGame}
          isLoggedIn={isLoggedIn}
          onRequestSaveLogin={handleRequestSaveLogin}
        />
      ) : playingArcadeGameId ? (
        <CodingArenaGame
          gameId={playingArcadeGameId as ArcadeCodingGameId}
          profile={profile}
          arcadeProgress={arcadeProgress}
          onProfileUpdated={(updated, arcade) => {
            setProfile(updated);
            setArcadeProgress(arcade);
            setHistory(gameService.getLocalHistory());
          }}
          onExit={handleExitGame}
          isLoggedIn={isLoggedIn}
          onRequestSaveLogin={handleRequestSaveLogin}
        />
      ) : playingBugHunter ? (
        <BugHunterGame
          profile={bhProfile}
          history={bhHistory}
          dailyCompletedToday={bhDailyDone}
          onProfileUpdated={(updated) => {
            setBhProfile(updated);
            if (updated.completedDailyDates.includes(todayKey)) {
              setBhDailyDone(true);
            }
          }}
          onHistoryUpdated={(entries) => setBhHistory(entries)}
          onExitToZone={handleExitGame}
          initialChallenge={playingBugHunter.challenge}
          initialMode={playingBugHunter.mode}
          initialIsDaily={playingBugHunter.isDaily}
          initialCategory={playingBugHunter.category}
          isLoggedIn={isLoggedIn}
          onRequestSaveLogin={handleRequestSaveLogin}
        />
      ) : playingGame ? (
        <HtmlBalloonGame
          profile={profile}
          onProfileUpdated={(updated) => {
            setProfile(updated);
            setHistory(gameService.getLocalHistory());
            if (updated.completedDailyDates.includes(todayKey)) {
              setDailyCompletedToday(true);
            }
          }}
          onExit={handleExitGame}
          initialMode={playingGame.mode}
          initialSourceType={playingGame.sourceType}
          initialLevel={playingGame.level}
          initialDaily={playingGame.daily}
          isLoggedIn={isLoggedIn}
          onRequestSaveLogin={handleRequestSaveLogin}
        />
      ) : (
        <div className="space-y-8">
          {/* Segmented Tabs */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl overflow-x-auto no-scrollbar max-w-full">
              {(
                [
                  { id: 'arcade', label: 'All 12 Games' },
                  { id: 'levels', label: 'Balloon Levels' },
                  { id: 'badges-history', label: 'Badges & History' },
                  { id: 'leaderboard', label: 'Leaderboard' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                    activeTab === tab.id
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {!isLoggedIn && (
              <button
                type="button"
                onClick={handleRequestSaveLogin}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Playing as Guest · Sign in to save cloud progress &amp; join Leaderboard →
              </button>
            )}
          </div>

          {/* TAB 1: GAMES & DAILY CHALLENGE */}
          {activeTab === 'arcade' && (
            <div className="space-y-10">
              {/* Featured Dual Game Spotlights: Bug Hunter & HTML Balloon */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Bug Hunter Featured Card */}
                <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-5">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
                      <span className="text-rose-600 dark:text-rose-400 font-bold">New Playable Game</span>
                      <span aria-hidden="true">·</span>
                      <span>HTML · CSS · JS · Mixed</span>
                      <span aria-hidden="true">·</span>
                      <span>18 Progressive Levels</span>
                    </div>
                    <h2 className="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2.5">
                      <Bug className="w-6 h-6 text-rose-600" />
                      Bug Hunter Debugging Arena
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      Step into a VS Code-inspired sandbox editor to diagnose and fix broken markup, stylesheets, JavaScript logic, and full-stack DOM interactions against real test suites.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => handleLaunchBugHunter({ mode: 'challenge' })}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition whitespace-nowrap shrink-0"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" />
                      Open Bug Hunter Arena
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleLaunchBugHunter({
                          challenge: dailyBugHunter.challenge,
                          mode: 'challenge',
                          isDaily: true,
                        })
                      }
                      className="px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs font-semibold transition whitespace-nowrap shrink-0"
                    >
                      {bhDailyDone ? 'Daily Bug Done ✓' : 'Daily Bug Challenge (+60 XP)'}
                    </button>
                  </div>
                </div>

                {/* HTML Balloon Challenge Card */}
                <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-5">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
                      <span className="text-indigo-600 dark:text-indigo-400 font-bold">Playable Now</span>
                      <span aria-hidden="true">·</span>
                      <span>HTML5</span>
                      <span aria-hidden="true">·</span>
                      <span>10 Progressive Levels</span>
                    </div>
                    <h2 className="text-2xl font-black text-slate-900 dark:text-white">
                      HTML Balloon Challenge
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      Paste your own HTML or auto-fill curated Beginner to Advanced snippets, pop animated code balloons, and arrange opening and closing tags in valid order.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        const nextLvl =
                          GAME_LEVELS.find((l) => l.levelNumber === profile.unlockedLevel) ||
                          GAME_LEVELS[0];
                        handleLaunchLevel(nextLvl, 'challenge');
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition whitespace-nowrap shrink-0"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" />
                      Continue Level {profile.unlockedLevel}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleLaunchCustom('challenge')}
                      className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold transition whitespace-nowrap shrink-0"
                    >
                      Paste / Auto-Fill HTML
                    </button>

                    <button
                      type="button"
                      onClick={handleLaunchDaily}
                      className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold transition whitespace-nowrap shrink-0"
                    >
                      {dailyCompletedToday ? 'Daily Balloon Done ✓' : 'Daily Balloon Challenge'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Complete Playable Game Catalog (All 12 Games Live) */}
              <div className="space-y-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    Coding Games Directory
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    All 12 interactive coding games (up to Level 10) are live and playable right now in Practice &amp; Challenge modes.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {GAME_CATALOG.map((game) => {
                    const clearedCount =
                      game.id === 'html-balloon-challenge'
                        ? profile.completedLevels.length
                        : game.id === 'bug-hunter'
                        ? bhProfile.completedChallengeIds.length
                        : arcadeProgress[game.id]?.completedLevelIds?.length || 0;
                    const totalLevels = game.id === 'bug-hunter' ? BUG_HUNTER_CHALLENGES.length : 10;
                    return (
                      <div
                        key={game.id}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-4 hover:border-slate-300 dark:hover:border-slate-700 transition"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 gap-2">
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              {game.language} · {game.difficulty}
                            </span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400 shrink-0 font-mono tabular-nums">
                              {clearedCount}/{totalLevels} Levels
                            </span>
                          </div>

                          <h3 className="text-base font-bold text-slate-900 dark:text-white">
                            {game.title}
                          </h3>
                          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                            {game.description}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {game.skills.join(' · ')}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleLaunchCatalogGame(game.id)}
                          style={{ backgroundColor: game.accentColor }}
                          className="min-h-[44px] w-full py-2.5 px-4 rounded-xl text-white text-xs font-bold hover:opacity-90 transition flex items-center justify-center gap-1.5"
                        >
                          <Play className="w-3.5 h-3.5 fill-white" />
                          Play Now
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: 10 PROGRESSIVE LEVELS */}
          {activeTab === 'levels' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  HTML Balloon Progressive Levels (1–10)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Clear each level in Challenge Mode or Practice Mode to unlock the next stage and earn milestone badges.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {GAME_LEVELS.map((lvl) => {
                  const isUnlocked = lvl.levelNumber <= profile.unlockedLevel;
                  const isCompleted = profile.completedLevels.includes(lvl.levelNumber);
                  const coinsClaimed = profile.claimedCoinLevels.includes(lvl.levelNumber);

                  return (
                    <div
                      key={lvl.levelNumber}
                      className={`bg-white dark:bg-slate-900 border rounded-2xl p-5 flex flex-col justify-between space-y-4 ${
                        isUnlocked
                          ? 'border-slate-200 dark:border-slate-800'
                          : 'border-slate-200/70 dark:border-slate-800/60 opacity-75'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                            Level {lvl.levelNumber} · {lvl.difficulty}
                          </span>
                          <span className="font-semibold text-slate-500 dark:text-slate-400">
                            {isCompleted ? 'Completed' : isUnlocked ? 'Unlocked' : 'Locked'}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          {lvl.title}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          {lvl.description}
                        </p>
                        <p className="text-[11px] font-mono tabular-nums text-slate-500">
                          {lvl.baseXp} XP · {coinsClaimed ? 'Coins claimed' : `+${lvl.baseCoins} Coins`} · Par {lvl.parSeconds}s
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => handleLaunchLevel(lvl, 'challenge')}
                          disabled={!isUnlocked}
                          className="flex-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          {isUnlocked ? <Play className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                          Challenge (3 Hearts)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLaunchLevel(lvl, 'practice')}
                          className="py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition whitespace-nowrap"
                        >
                          Practice
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: BADGES & GAME HISTORY */}
          {activeTab === 'badges-history' && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Bug Hunter Badges */}
                <div className="lg:col-span-6 space-y-4">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Bug className="w-4 h-4 text-rose-500" />
                    Bug Hunter Badges ({bhProfile.earnedBadges.length}/{BUG_HUNTER_BADGES.length})
                  </h2>
                  <div className="space-y-3">
                    {BUG_HUNTER_BADGES.map((badge) => {
                      const earned = bhProfile.earnedBadges.includes(badge.id);
                      return (
                        <div
                          key={badge.id}
                          className={`p-4 rounded-2xl border flex items-start gap-3.5 ${
                            earned
                              ? 'bg-white dark:bg-slate-900 border-rose-300 dark:border-rose-700'
                              : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 opacity-75'
                          }`}
                        >
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                              earned
                                ? 'bg-rose-600 text-white'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-400'
                            }`}
                          >
                            <Bug className="w-5 h-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                                {badge.name}
                              </h3>
                              <span
                                className={`text-xs font-semibold ${
                                  earned ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                                }`}
                              >
                                {earned ? 'Earned' : 'Locked'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                              {badge.description}
                            </p>
                            <p className="text-[11px] text-slate-400 mt-1">
                              Requirement: {badge.requirementText}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Bug Hunter History */}
                <div className="lg:col-span-6 space-y-4">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <History className="w-4 h-4 text-rose-500" />
                    Bug Hunter Attempt History
                  </h2>
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
                    {bhHistory.length === 0 ? (
                      <div className="py-10 text-center space-y-2">
                        <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                          No Bug Hunter attempts yet
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Launch Bug Hunter to debug HTML, CSS, JavaScript, or Mixed challenges.
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {bhHistory.slice(0, 10).map((item) => (
                          <div key={item.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 dark:text-white truncate">
                                {item.challengeTitle}
                              </p>
                              <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                                {item.category.toUpperCase()} L{item.levelNumber} ·{' '}
                                {item.mode === 'challenge' ? 'Challenge' : 'Practice'} ·{' '}
                                {item.passed ? 'Passed' : 'Failed'} ({item.testsPassed}/{item.testsTotal} tests) ·{' '}
                                {new Date(item.playedAt).toLocaleDateString()}
                              </p>
                            </div>
                            <div className="text-right font-mono tabular-nums shrink-0">
                              <span className="font-bold text-rose-600 dark:text-rose-400 block">
                                +{item.xpEarned} XP
                              </span>
                              <span className="text-[11px] text-slate-500">Score {item.score}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* HTML Balloon Badges */}
                <div className="lg:col-span-6 space-y-4">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    HTML Balloon Badges ({profile.earnedBadges.length}/{BADGE_DEFINITIONS.length})
                  </h2>
                  <div className="space-y-3">
                    {BADGE_DEFINITIONS.map((badge) => {
                      const earned = profile.earnedBadges.includes(badge.id);
                      return (
                        <div
                          key={badge.id}
                          className={`p-4 rounded-2xl border flex items-start gap-3.5 ${
                            earned
                              ? 'bg-white dark:bg-slate-900 border-indigo-300 dark:border-indigo-700'
                              : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 opacity-75'
                          }`}
                        >
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                              earned
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-400'
                            }`}
                          >
                            {renderBadgeIcon(badge.iconName)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                                {badge.name}
                              </h3>
                              <span
                                className={`text-xs font-semibold ${
                                  earned
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-slate-400'
                                }`}
                              >
                                {earned ? 'Earned' : 'Locked'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                              {badge.description}
                            </p>
                            <p className="text-[11px] text-slate-400 mt-1">
                              Requirement: {badge.requirementText}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* HTML Balloon History */}
                <div className="lg:col-span-6 space-y-4">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <History className="w-4 h-4 text-indigo-500" />
                    HTML Balloon Game History
                  </h2>
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
                    {history.length === 0 ? (
                      <div className="py-12 text-center space-y-2">
                        <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                          No game attempts recorded yet
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Complete or attempt any HTML Balloon Challenge round to see your history here.
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {history.map((item) => (
                          <div key={item.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 dark:text-white truncate">
                                {item.gameTitle}
                              </p>
                              <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                                {item.mode === 'challenge' ? 'Challenge' : 'Practice'} ·{' '}
                                {item.won ? 'Won' : 'Game Over'} · {item.accuracy}% accuracy ·{' '}
                                {new Date(item.playedAt).toLocaleDateString()}
                              </p>
                            </div>
                            <div className="text-right font-mono tabular-nums shrink-0">
                              <span className="font-bold text-indigo-600 dark:text-indigo-400 block">
                                +{item.xpEarned} XP
                              </span>
                              <span className="text-[11px] text-slate-500">
                                Score {item.score}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: REAL FIRESTORE LEADERBOARD */}
          {activeTab === 'leaderboard' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Users className="w-4 h-4 text-indigo-500" />
                    Codevaible Student Leaderboard
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Real authenticated Challenge Mode rankings from Firestore. Private email addresses are never displayed.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Game Selector */}
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setLbGameFilter('html-balloon');
                        if (lbTimeframe === 'daily') setLbTimeframe('weekly');
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        lbGameFilter === 'html-balloon'
                          ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      HTML Balloon
                    </button>
                    <button
                      type="button"
                      onClick={() => setLbGameFilter('bug-hunter')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        lbGameFilter === 'bug-hunter'
                          ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Bug Hunter
                    </button>
                  </div>

                  {/* Timeframe Selector (Daily supported for Bug Hunter; Weekly & All-Time for both) */}
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                    {lbGameFilter === 'bug-hunter' && (
                      <button
                        type="button"
                        onClick={() => setLbTimeframe('daily')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                          lbTimeframe === 'daily'
                            ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Daily
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setLbTimeframe('weekly')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        lbTimeframe === 'weekly' || (lbGameFilter === 'html-balloon' && lbTimeframe === 'daily')
                          ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Weekly
                    </button>
                    <button
                      type="button"
                      onClick={() => setLbTimeframe('all')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        lbTimeframe === 'all'
                          ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      All-Time
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => loadLeaderboard(lbGameFilter, lbTimeframe, false)}
                    disabled={lbLoading}
                    aria-label="Refresh leaderboard"
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition"
                  >
                    <RefreshCw className={`w-4 h-4 ${lbLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {lbError && (
                <AsyncStatePanel
                  compact
                  title={isOnline ? 'Leaderboard notice' : 'Offline — Leaderboard unavailable'}
                  message={lbError}
                  isOffline={!isOnline}
                  onRetry={() => loadLeaderboard(lbGameFilter, lbTimeframe, false)}
                  retryLabel="Retry Leaderboard"
                />
              )}

              {/* Signed-In Student's Own Bug Hunter Rank Card */}
              {lbGameFilter === 'bug-hunter' && bhOwnEntry && (
                <div className="p-4 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="font-bold text-rose-700 dark:text-rose-300">
                      Your Bug Hunter Ranking: {bhOwnRank ? `#${bhOwnRank}` : 'Ranked'}
                    </span>
                    <span className="ml-2 text-slate-600 dark:text-slate-400">
                      ({bhOwnEntry.displayName})
                    </span>
                  </div>
                  <div className="flex items-center gap-4 font-mono tabular-nums font-bold text-slate-800 dark:text-slate-200">
                    <span>
                      {lbTimeframe === 'daily'
                        ? `${bhOwnEntry.dailyXp} Daily XP`
                        : lbTimeframe === 'weekly'
                        ? `${bhOwnEntry.weeklyXp} Weekly XP`
                        : `${bhOwnEntry.xp} Total XP`}
                    </span>
                    <span>Best {bhOwnEntry.bestScore}</span>
                    <span>{bhOwnEntry.accuracy}% acc</span>
                  </div>
                </div>
              )}

              {lbGameFilter === 'bug-hunter' ? (
                lbLoading && bhLbEntries.length === 0 ? (
                  <LeaderboardRowsSkeleton />
                ) : bhLbEntries.length === 0 ? (
                  <div className="py-12 text-center space-y-3 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                    <Bug className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                      No {lbTimeframe === 'daily' ? 'daily' : lbTimeframe === 'weekly' ? 'weekly' : 'all-time'} Bug Hunter Challenge scores recorded yet
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                      Sign in and solve a Bug Hunter challenge in Challenge Mode to post your real verified score here.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs">
                          <th className="py-3 px-3 font-semibold">Rank</th>
                          <th className="py-3 px-3 font-semibold">Student</th>
                          <th className="py-3 px-3 font-semibold text-right">
                            {lbTimeframe === 'daily' ? 'Daily XP' : lbTimeframe === 'weekly' ? 'Weekly XP' : 'Total XP'}
                          </th>
                          <th className="py-3 px-3 font-semibold text-right">Best Score</th>
                          <th className="py-3 px-3 font-semibold text-right">Bugs Fixed</th>
                          <th className="py-3 px-3 font-semibold text-right">Accuracy</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                        {bhLbEntries.map((entry, idx) => {
                          const isSelf = Boolean(activeUid && activeUid === entry.userId);
                          return (
                            <tr
                              key={entry.userId}
                              className={
                                isSelf
                                  ? 'bg-rose-50/50 dark:bg-rose-950/20'
                                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                              }
                            >
                              <td className="py-3 px-3 font-bold text-slate-700 dark:text-slate-200">
                                #{idx + 1}
                              </td>
                              <td className="py-3 px-3 font-sans font-semibold text-slate-900 dark:text-white">
                                {entry.displayName}
                                {isSelf && (
                                  <span className="ml-2 text-xs text-rose-600 dark:text-rose-400">
                                    (You)
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-3 text-right font-bold text-rose-600 dark:text-rose-400">
                                {lbTimeframe === 'daily'
                                  ? entry.dailyXp
                                  : lbTimeframe === 'weekly'
                                  ? entry.weeklyXp
                                  : entry.xp}{' '}
                                XP
                              </td>
                              <td className="py-3 px-3 text-right text-slate-700 dark:text-slate-300">
                                {entry.bestScore}
                              </td>
                              <td className="py-3 px-3 text-right text-slate-700 dark:text-slate-300">
                                {entry.solvedCount}
                              </td>
                              <td className="py-3 px-3 text-right text-emerald-600 dark:text-emerald-400 font-bold">
                                {entry.accuracy}%
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )
              ) : lbLoading && lbEntries.length === 0 ? (
                <LeaderboardRowsSkeleton />
              ) : lbEntries.length === 0 ? (
                <div className="py-12 text-center space-y-3 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  <Trophy className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    No {lbTimeframe === 'all' ? 'all-time' : 'weekly'} Challenge Mode scores recorded yet
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    Sign in with Google or Email and complete a Challenge Mode game to post your real score here.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs">
                        <th className="py-3 px-3 font-semibold">Rank</th>
                        <th className="py-3 px-3 font-semibold">Student</th>
                        <th className="py-3 px-3 font-semibold text-right">
                          {lbTimeframe === 'all' ? 'Total XP' : 'Weekly XP'}
                        </th>
                        <th className="py-3 px-3 font-semibold text-right">Completed</th>
                        <th className="py-3 px-3 font-semibold text-right">Accuracy</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                      {lbEntries.map((entry, idx) => {
                        const isSelf = Boolean(activeUid && activeUid === entry.userId);
                        return (
                          <tr
                            key={entry.userId}
                            className={
                              isSelf
                                ? 'bg-indigo-50/50 dark:bg-indigo-950/20'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                            }
                          >
                            <td className="py-3 px-3 font-bold text-slate-700 dark:text-slate-200">
                              #{idx + 1}
                            </td>
                            <td className="py-3 px-3 font-sans font-semibold text-slate-900 dark:text-white">
                              {entry.displayName}
                              {isSelf && (
                                <span className="ml-2 text-xs text-indigo-600 dark:text-indigo-400">
                                  (You)
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-right font-bold text-indigo-600 dark:text-indigo-400">
                              {lbTimeframe === 'all' ? entry.xp : entry.weeklyXp} XP
                            </td>
                            <td className="py-3 px-3 text-right text-slate-700 dark:text-slate-300">
                              {entry.completedChallenges}
                            </td>
                            <td className="py-3 px-3 text-right text-emerald-600 dark:text-emerald-400 font-bold">
                              {entry.accuracy}%
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {lbHasMore && (
                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => loadLeaderboard(lbGameFilter, lbTimeframe, true)}
                    disabled={lbLoading}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition"
                  >
                    Load More <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
