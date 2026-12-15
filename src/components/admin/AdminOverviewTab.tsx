import React, { useState } from 'react';
import {
  Users,
  BookOpen,
  FileCode,
  FolderGit2,
  CheckSquare,
  Activity,
  Database,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Upload,
  ShieldCheck,
  Bell,
} from 'lucide-react';
import { adminFetch } from '../../services/cmsService';
import { useToast } from '../Toast';

interface OverviewData {
  metrics: {
    totalStudents: number;
    activeStudents: number;
    totalCourses: number;
    publishedCourses: number;
    totalLessons: number;
    publishedLessons: number;
    totalProjects: number;
    publishedProjects: number;
    publishedQuizzes: number;
    totalQuizAttempts: number;
    activeAnnouncements: number;
  };
  contentStatus: {
    homepagePublishedVersion: number | null;
    homepageHasDraft: boolean;
    homepageUpdatedAt: string | null;
  };
  recentRegistrations: Array<{
    id: string;
    name: string;
    email: string;
    status: string;
    xp: number;
    level: number;
    joinedAt: string;
  }>;
  recentActivities: Array<{
    id: number;
    adminEmail: string;
    action: string;
    entityType: string;
    entityId: string | null;
    createdAt: string;
  }>;
  database: {
    configured: boolean;
    connected: boolean;
    mode: string;
    hostConfigured: boolean;
    databaseName: string | null;
    lastError: string | null;
  };
}

interface AdminOverviewTabProps {
  overview: OverviewData | null;
  loading: boolean;
  onRefresh: () => void;
  onJumpTab: (tab: string) => void;
}

export const AdminOverviewTab: React.FC<AdminOverviewTabProps> = ({
  overview,
  loading,
  onRefresh,
  onJumpTab,
}) => {
  const { toast } = useToast();
  const [testingDb, setTestingDb] = useState(false);
  const [dbTestInfo, setDbTestInfo] = useState<string | null>(null);
  const [migrationJson, setMigrationJson] = useState('');
  const [migrating, setMigrating] = useState(false);
  const [migrationReport, setMigrationReport] = useState<any | null>(null);

  const handleTestDb = async () => {
    setTestingDb(true);
    try {
      const res = await adminFetch<any>('/api/admin/database/test', { method: 'POST' });
      const msg = res?.testResult?.ok
        ? `Connected (${res.testResult.serverVersion || 'MySQL'} · ${res.testResult.tablesCount ?? 0} tables)`
        : res?.testResult?.message || 'MySQL not configured yet.';
      setDbTestInfo(msg);
      toast('Database Check Complete', msg, res?.testResult?.ok ? 'success' : 'info');
      onRefresh();
    } catch (err: any) {
      toast('Database Check Failed', err.message, 'error');
    } finally {
      setTestingDb(false);
    }
  };

  const handleRunMigration = async () => {
    if (!migrationJson.trim()) {
      toast('Export JSON Required', 'Paste your Firestore export JSON payload before running migration.', 'error');
      return;
    }
    setMigrating(true);
    try {
      const parsed = JSON.parse(migrationJson);
      const res = await adminFetch<any>('/api/admin/migration/firestore', {
        method: 'POST',
        body: JSON.stringify({ snapshot: parsed }),
      });
      setMigrationReport(res.report);
      toast('Non-Destructive Migration Completed', 'Record counts verified cleanly.', 'success');
      onRefresh();
    } catch (err: any) {
      toast('Migration Error', err.message || 'Invalid JSON snapshot.', 'error');
    } finally {
      setMigrating(false);
    }
  };

  if (loading && !overview) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800/70" />
        ))}
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
        <p className="text-sm text-slate-500">No overview metrics available yet.</p>
      </div>
    );
  }

  const m = overview.metrics;
  const kpiCards = [
    {
      label: 'Total Students',
      value: m.totalStudents,
      sub: `${m.activeStudents} active accounts`,
      icon: Users,
      color: 'text-indigo-600 bg-indigo-500/10',
      tab: 'students',
    },
    {
      label: 'Courses',
      value: m.totalCourses,
      sub: `${m.publishedCourses} published tracks`,
      icon: BookOpen,
      color: 'text-blue-600 bg-blue-500/10',
      tab: 'courses',
    },
    {
      label: 'Lessons',
      value: m.totalLessons,
      sub: `${m.publishedLessons} published modules`,
      icon: FileCode,
      color: 'text-emerald-600 bg-emerald-500/10',
      tab: 'lessons',
    },
    {
      label: 'Projects',
      value: m.totalProjects,
      sub: `${m.publishedProjects} live submissions`,
      icon: FolderGit2,
      color: 'text-amber-600 bg-amber-500/10',
      tab: 'projects',
    },
    {
      label: 'Quiz Attempts',
      value: m.totalQuizAttempts,
      sub: `${m.publishedQuizzes} active quiz banks`,
      icon: CheckSquare,
      color: 'text-purple-600 bg-purple-500/10',
      tab: 'quizzes',
    },
    {
      label: 'Announcements',
      value: m.activeAnnouncements,
      sub: overview.contentStatus.homepageHasDraft ? 'Homepage draft pending' : 'Homepage synced',
      icon: Bell,
      color: 'text-rose-600 bg-rose-500/10',
      tab: 'announcements',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Database Connection Banner */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              overview.database.connected
                ? 'bg-emerald-500/10 text-emerald-600'
                : 'bg-amber-500/10 text-amber-600'
            }`}
          >
            <Database className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Hostinger MySQL Connection
              </h3>
              {overview.database.connected ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Connected ({overview.database.databaseName})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                  <AlertTriangle className="w-3.5 h-3.5" /> Preview Store Active (Set DB_HOST, DB_NAME, DB_USER, DB_PASSWORD)
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {dbTestInfo ||
                overview.database.lastError ||
                'All CMS and Admin APIs use parameterized MySQL queries when DB credentials are present, with local preview fallback before Hostinger deployment.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleTestDb}
          disabled={testingDb}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 transition shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${testingDb ? 'animate-spin' : ''}`} />
          {testingDb ? 'Testing...' : 'Test MySQL Connection'}
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onJumpTab(card.tab)}
              className="text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400/60 transition group"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {card.label}
                </span>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${card.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                {card.value.toLocaleString()}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 group-hover:text-indigo-500 transition">
                {card.sub}
              </p>
            </button>
          );
        })}
      </div>

      {/* Content Status + Recent Registrations + Activity Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Recent Student Registrations
            </h3>
            <button
              type="button"
              onClick={() => onJumpTab('students')}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Manage all
            </button>
          </div>
          {overview.recentRegistrations.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              No student registrations synced to MySQL yet. Registrations sync automatically on sign-in or via Firestore migration.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {overview.recentRegistrations.map((s) => (
                <div key={s.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-white truncate">{s.name}</p>
                    <p className="text-slate-500 truncate">{s.email}</p>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                      Lvl {s.level} · {s.xp} XP
                    </span>
                    <p className="text-[11px] text-slate-400 capitalize">{s.status}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-indigo-500" />
              Recent Admin Activity Logs
            </h3>
            <span className="text-[11px] text-slate-500">
              Homepage v{overview.contentStatus.homepagePublishedVersion ?? 1} live
            </span>
          </div>
          {overview.recentActivities.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              No admin actions recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
              {overview.recentActivities.map((log) => (
                <div key={log.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {log.action.replace(/_/g, ' ')}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {log.adminEmail} · {log.entityType} {log.entityId ? `(${log.entityId})` : ''}
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                    {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Non-Destructive Firestore -> MySQL Migration Utility */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              Non-Destructive Firestore-to-MySQL Migration Tool
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Idempotently imports exported Firestore JSON (`users`, `projects`, `gameProfiles`, `gameHistory`) into MySQL while keeping all Firebase records untouched.
            </p>
          </div>
        </div>
        <textarea
          value={migrationJson}
          onChange={(e) => setMigrationJson(e.target.value)}
          rows={4}
          placeholder='{"users": [...], "projects": [...], "gameProfiles": [...], "gameHistory": [...]}'
          className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs outline-none focus:border-indigo-500"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleRunMigration}
            disabled={migrating}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold transition"
          >
            <Upload className="w-3.5 h-3.5" />
            {migrating ? 'Migrating & Verifying...' : 'Run Idempotent Migration'}
          </button>
          {migrationReport && (
            <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
              Verified DB Counts — Users: {migrationReport.verifiedCounts?.usersInDb}, Projects:{' '}
              {migrationReport.verifiedCounts?.projectsInDb}, Game Profiles:{' '}
              {migrationReport.verifiedCounts?.gameProfilesInDb}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
