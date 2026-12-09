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
  DailyChallengeConfig,
  GameHistoryEntry,
  GameLevelConfig,
  GameMode,
  GameSourceType,
  LeaderboardEntry,
  UserGameProfile,
} from '../types/game';
import { gameService } from '../services/gameService';
import { auth } from '../services/firebase';
import { HtmlBalloonGame } from '../components/games/HtmlBalloonGame';
import { useToast } from '../components/Toast';

interface GameZonePageProps {
  onNavigate: (route: string) => void;
}

type ZoneTab = 'arcade' | 'levels' | 'badges-history' | 'leaderboard';

export const GameZonePage: React.FC<GameZonePageProps> = ({ onNavigate }) => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<ZoneTab>('arcade');
  const [profile, setProfile] = useState<UserGameProfile>(() => gameService.getLocalGameProfile());
  const [history, setHistory] = useState<GameHistoryEntry[]>(() => gameService.getLocalHistory());
  const [dailyCompletedToday, setDailyCompletedToday] = useState<boolean>(false);

  // Active Game Session Launch Props
  const [playingGame, setPlayingGame] = useState<{
    mode: GameMode;
    sourceType: GameSourceType;
    level?: GameLevelConfig;
    daily?: DailyChallengeConfig;
  } | null>(null);

  // Leaderboard State (strictly real Firestore data)
  const [lbTimeframe, setLbTimeframe] = useState<'weekly' | 'all'>('weekly');
  const [lbEntries, setLbEntries] = useState<LeaderboardEntry[]>([]);
  const [lbLoading, setLbLoading] = useState<boolean>(false);
  const [lbError, setLbError] = useState<string | null>(null);
  const [lbCursor, setLbCursor] = useState<DocumentSnapshot | null>(null);
  const [lbHasMore, setLbHasMore] = useState<boolean>(false);

  const todayKey = getTodayDateKey();
  const dailyChallenge = getDailyChallengeForDate(todayKey);

  const refreshPlayerData = async () => {
    const [loadedProfile, loadedHistory, dailyDone] = await Promise.all([
      gameService.loadProfile(),
      gameService.loadHistory(),
      gameService.hasCompletedDailyChallenge(todayKey),
    ]);
    setProfile(loadedProfile);
    setHistory(loadedHistory);
    setDailyCompletedToday(dailyDone);
  };

  useEffect(() => {
    refreshPlayerData();
  }, []);

  const loadLeaderboard = async (timeframe: 'weekly' | 'all', append = false) => {
    setLbLoading(true);
    setLbError(null);
    const res = await gameService.fetchLeaderboard({
      timeframe,
      pageSize: 15,
      cursor: append ? lbCursor : null,
    });
    if (res.error) {
      setLbError(res.error);
    }
    setLbEntries((prev) => (append ? [...prev, ...res.entries] : res.entries));
    setLbCursor(res.lastDoc);
    setLbHasMore(res.hasMore);
    setLbLoading(false);
  };

  useEffect(() => {
    if (activeTab === 'leaderboard') {
      loadLeaderboard(lbTimeframe, false);
    }
  }, [activeTab, lbTimeframe]);

  const handleLaunchCustom = (mode: GameMode = 'challenge') => {
    setPlayingGame({ mode, sourceType: 'custom' });
  };

  const handleLaunchLevel = (lvl: GameLevelConfig, mode: GameMode = 'challenge') => {
    if (mode === 'challenge' && lvl.levelNumber > profile.unlockedLevel) {
      toast(`Complete Level ${lvl.levelNumber - 1} to unlock Level ${lvl.levelNumber}!`, undefined, 'info');
      return;
    }
    setPlayingGame({ mode, sourceType: 'level', level: lvl });
  };

  const handleLaunchDaily = () => {
    setPlayingGame({
      mode: 'challenge',
      sourceType: 'daily',
      daily: dailyChallenge,
    });
  };

  const handleExitGame = () => {
    setPlayingGame(null);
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
            Build real HTML structure under Challenge Mode with 3 hearts or explore freely in Practice Mode.
          </p>
        </div>

        {!playingGame && (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => handleLaunchCustom('practice')}
              className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold transition whitespace-nowrap shrink-0"
            >
              Practice Custom HTML
            </button>
            <button
              type="button"
              onClick={() => handleLaunchCustom('challenge')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-500/20 transition whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 fill-white" />
              Play HTML Balloon Challenge
            </button>
          </div>
        )}
      </div>

      {/* Player Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-slate-400 mb-1.5">
            <span className="text-xs font-semibold">Game XP</span>
            <Award className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
            {profile.xp}
          </p>
          <span className="text-xs text-slate-500 mt-0.5 block">Level {profile.level}</span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-slate-400 mb-1.5">
            <span className="text-xs font-semibold">Coins</span>
            <Coins className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
            {profile.coins}
          </p>
          <span className="text-xs text-slate-500 mt-0.5 block">Earned in Challenges</span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-slate-400 mb-1.5">
            <span className="text-xs font-semibold">HTML Level</span>
            <Gamepad2 className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
            {profile.unlockedLevel} / {GAME_LEVELS.length}
          </p>
          <span className="text-xs text-slate-500 mt-0.5 block">
            {profile.completedLevels.length} completed
          </span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-slate-400 mb-1.5">
            <span className="text-xs font-semibold">Badges</span>
            <Trophy className="w-4 h-4 text-violet-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
            {profile.earnedBadges.length} / {BADGE_DEFINITIONS.length}
          </p>
          <span className="text-xs text-slate-500 mt-0.5 block">Verified achievements</span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-slate-400 mb-1.5">
            <span className="text-xs font-semibold">Accuracy</span>
            <CheckCircle2 className="w-4 h-4 text-sky-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
            {averageAccuracy}%
          </p>
          <span className="text-xs text-slate-500 mt-0.5 block">
            {profile.gamesWon} wins / {profile.gamesPlayed} games
          </span>
        </div>
      </div>

      {/* Active Game Session vs Hub Tabs */}
      {playingGame ? (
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
        />
      ) : (
        <div className="space-y-8">
          {/* Segmented Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl">
              {(
                [
                  { id: 'arcade', label: 'Games & Daily' },
                  { id: 'levels', label: '10 Levels' },
                  { id: 'badges-history', label: 'Badges & History' },
                  { id: 'leaderboard', label: 'Leaderboard' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                    activeTab === tab.id
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {!auth.currentUser && (
              <button
                type="button"
                onClick={() => onNavigate('#/login')}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Sign in to save cloud progress & join the Leaderboard →
              </button>
            )}
          </div>

          {/* TAB 1: GAMES & DAILY CHALLENGE */}
          {activeTab === 'arcade' && (
            <div className="space-y-10">
              {/* Featured Daily Challenge + Featured Game Split */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* HTML Balloon Challenge Primary Spotlight */}
                <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-5">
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
                  </div>
                </div>

                {/* Daily Challenge Card */}
                <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-5">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-bold text-amber-600 dark:text-amber-400">
                        <Calendar className="w-3.5 h-3.5" />
                        Daily Challenge · {todayKey}
                      </span>
                      <span
                        className={`font-semibold ${
                          dailyCompletedToday
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {dailyCompletedToday ? 'Completed Today' : 'Pending'}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      {dailyChallenge.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {dailyChallenge.description}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      Reward: +{dailyChallenge.bonusXp} Bonus XP · +{dailyChallenge.bonusCoins} Coins
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleLaunchDaily}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
                      dailyCompletedToday
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                        : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5" />
                    {dailyCompletedToday
                      ? 'Replay Daily Challenge (No Duplicate Coins)'
                      : 'Start Today’s Daily Challenge'}
                  </button>
                </div>
              </div>

              {/* Modular Game Catalog (Playable + Upcoming Coming Soon) */}
              <div className="space-y-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    Coding Games Directory
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    HTML Balloon Challenge is live now. Additional language and DSA games are in development.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {GAME_CATALOG.map((game) => {
                    const isPlayable = game.status === 'playable';
                    return (
                      <div
                        key={game.id}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-4"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              {game.language} · {game.difficulty}
                            </span>
                            <span
                              className={`font-bold ${
                                isPlayable
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              {isPlayable ? 'Playable' : 'Coming Soon'}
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

                        {isPlayable ? (
                          <button
                            type="button"
                            onClick={() => handleLaunchCustom('challenge')}
                            className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition flex items-center justify-center gap-1.5"
                          >
                            <Play className="w-3.5 h-3.5 fill-white" />
                            Play Now
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              toast(`${game.title} (${game.language}) is Coming Soon to Codevaible Game Zone.`, undefined, 'info')
                            }
                            className="w-full py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs font-semibold cursor-not-allowed flex items-center justify-center gap-1.5"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            Coming Soon
                          </button>
                        )}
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
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Badges */}
              <div className="lg:col-span-6 space-y-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Achievement Badges ({profile.earnedBadges.length}/{BADGE_DEFINITIONS.length})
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

              {/* Game History */}
              <div className="lg:col-span-6 space-y-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <History className="w-4 h-4 text-indigo-500" />
                  Recent Game History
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

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setLbTimeframe('weekly')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        lbTimeframe === 'weekly'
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
                    onClick={() => loadLeaderboard(lbTimeframe, false)}
                    disabled={lbLoading}
                    aria-label="Refresh leaderboard"
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition"
                  >
                    <RefreshCw className={`w-4 h-4 ${lbLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {lbError && (
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
                  Leaderboard notice: {lbError}
                </div>
              )}

              {lbLoading && lbEntries.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  Loading leaderboard rankings...
                </div>
              ) : lbEntries.length === 0 ? (
                <div className="py-12 text-center space-y-3 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  <Trophy className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    No {lbTimeframe === 'weekly' ? 'weekly' : 'all-time'} Challenge Mode scores recorded yet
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
                          {lbTimeframe === 'weekly' ? 'Weekly XP' : 'Total XP'}
                        </th>
                        <th className="py-3 px-3 font-semibold text-right">Completed</th>
                        <th className="py-3 px-3 font-semibold text-right">Accuracy</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                      {lbEntries.map((entry, idx) => {
                        const isSelf = auth.currentUser?.uid === entry.userId;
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
                              {lbTimeframe === 'weekly' ? entry.weeklyXp : entry.xp} XP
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
                    onClick={() => loadLeaderboard(lbTimeframe, true)}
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
