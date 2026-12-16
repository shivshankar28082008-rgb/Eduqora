import React from 'react';
import {
  Users,
  BookOpen,
  FileCode,
  FolderGit2,
  Mail,
  ArrowUpRight,
  Clock,
} from 'lucide-react';

export interface OverviewData {
  metrics: {
    totalStudents: number;
    activeStudents: number;
    totalCourses: number;
    publishedCourses: number;
    totalLessons: number;
    publishedLessons: number;
    totalProjects: number;
    publishedProjects: number;
    unreadMessages?: number;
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
  recentProjects?: Array<{
    id: string;
    title: string;
    language: string;
    authorName: string;
    status: string;
    moderationStatus: string;
    isFeatured: boolean;
    updatedAt: string;
  }>;
  recentMessages?: Array<{
    id: number;
    name: string;
    email: string;
    topic: string;
    message: string;
    status: string;
    createdAt: string;
  }>;
}

interface AdminOverviewTabProps {
  overview: OverviewData | null;
  loading: boolean;
  onJumpTab: (tab: string) => void;
}

export const AdminOverviewTab: React.FC<AdminOverviewTabProps> = ({
  overview,
  loading,
  onJumpTab,
}) => {
  if (loading && !overview) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800/70" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-64 rounded-2xl bg-slate-200 dark:bg-slate-800/70" />
          ))}
        </div>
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
  const recentStudents = overview.recentRegistrations || [];
  const recentProjects = overview.recentProjects || [];
  const recentMessages = overview.recentMessages || [];

  const kpiCards = [
    {
      label: 'Total Students',
      value: m.totalStudents,
      sub: `${m.activeStudents} active`,
      icon: Users,
      accent: 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10',
      tab: 'students',
    },
    {
      label: 'Total Courses',
      value: m.totalCourses,
      sub: `${m.publishedCourses} published`,
      icon: BookOpen,
      accent: 'text-blue-600 dark:text-blue-400 bg-blue-500/10',
      tab: 'courses-lessons',
    },
    {
      label: 'Total Lessons',
      value: m.totalLessons,
      sub: `${m.publishedLessons} published`,
      icon: FileCode,
      accent: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10',
      tab: 'courses-lessons',
    },
    {
      label: 'Total Projects',
      value: m.totalProjects,
      sub: `${m.publishedProjects} published`,
      icon: FolderGit2,
      accent: 'text-amber-600 dark:text-amber-400 bg-amber-500/10',
      tab: 'projects',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Essential 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onJumpTab(card.tab)}
              className="text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400/70 transition group"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {card.label}
                </span>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${card.accent}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                {card.value.toLocaleString()}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-between">
                <span>{card.sub}</span>
                <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 text-indigo-500 transition" />
              </p>
            </button>
          );
        })}
      </div>

      {/* 3 Essential Recent Activity Feeds from Live Database */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Student Registrations */}
        <section className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Recent Student Registrations
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onJumpTab('students')}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
            >
              View all
            </button>
          </div>

          {recentStudents.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
              <Users className="w-7 h-7 text-slate-300 dark:text-slate-700 mb-2" />
              <p className="text-xs text-slate-500">No student registrations yet.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-1">
              {recentStudents.map((s) => (
                <div key={s.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-white truncate">{s.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">{s.email}</p>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      {new Date(s.joinedAt).toLocaleDateString()}
                    </p>
                    <p className="text-[11px] text-slate-400 capitalize">{s.status}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Project Submissions */}
        <section className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <FolderGit2 className="w-4 h-4 text-amber-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Recent Project Submissions
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onJumpTab('projects')}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
            >
              View all
            </button>
          </div>

          {recentProjects.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
              <FolderGit2 className="w-7 h-7 text-slate-300 dark:text-slate-700 mb-2" />
              <p className="text-xs text-slate-500">No project submissions yet.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-1">
              {recentProjects.map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-white truncate">{p.title}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {p.authorName} · <span className="uppercase">{p.language}</span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`text-[11px] font-semibold capitalize ${
                        p.moderationStatus === 'approved'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : p.moderationStatus === 'rejected'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {p.moderationStatus}
                    </span>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      {new Date(p.updatedAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Contact Messages */}
        <section className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-emerald-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Recent Contact Messages
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onJumpTab('messages')}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
            >
              Open inbox
            </button>
          </div>

          {recentMessages.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
              <Mail className="w-7 h-7 text-slate-300 dark:text-slate-700 mb-2" />
              <p className="text-xs text-slate-500">No contact messages received yet.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-1">
              {recentMessages.map((msg) => (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => onJumpTab('messages')}
                  className="w-full text-left py-3 flex items-start justify-between gap-3 text-xs hover:bg-slate-50/70 dark:hover:bg-slate-800/30 px-1 rounded-lg transition"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-white truncate">
                      {msg.name} · <span className="text-indigo-600 dark:text-indigo-400">{msg.topic}</span>
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{msg.message}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`text-[11px] font-semibold capitalize ${
                        msg.status === 'new'
                          ? 'text-indigo-600 dark:text-indigo-400'
                          : msg.status === 'replied'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-500'
                      }`}
                    >
                      {msg.status === 'new' ? 'Unread' : msg.status}
                    </span>
                    <p className="text-[11px] text-slate-400 flex items-center justify-end gap-1 tabular-nums">
                      <Clock className="w-3 h-3" />
                      {new Date(msg.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
