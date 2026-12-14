import React from 'react';

interface BoneProps {
  className?: string;
}

export const SkeletonBone: React.FC<BoneProps> = ({ className = '' }) => (
  <div aria-hidden="true" className={`cv-skeleton-bone rounded-lg ${className}`} />
);

interface SkeletonShellProps {
  label: string;
  children: React.ReactNode;
  className?: string;
}

const SkeletonShell: React.FC<SkeletonShellProps> = ({ label, children, className = '' }) => (
  <div role="status" aria-live="polite" aria-busy="true" className={className}>
    <span className="sr-only">{label}</span>
    {children}
  </div>
);

export const HomeSkeleton: React.FC = () => (
  <SkeletonShell
    label="Loading Codevaible homepage..."
    className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-14"
  >
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
      <div className="lg:col-span-6 space-y-5">
        <SkeletonBone className="h-4 w-64" />
        <SkeletonBone className="h-12 w-full max-w-md rounded-xl" />
        <SkeletonBone className="h-12 w-3/4 rounded-xl" />
        <SkeletonBone className="h-5 w-full max-w-lg" />
        <SkeletonBone className="h-5 w-5/6 max-w-md" />
        <div className="flex flex-wrap gap-3 pt-2">
          <SkeletonBone className="h-11 w-40 rounded-xl" />
          <SkeletonBone className="h-11 w-36 rounded-xl" />
          <SkeletonBone className="h-11 w-32 rounded-xl" />
        </div>
      </div>
      <div className="lg:col-span-6">
        <div className="rounded-2xl bg-[#090d16] border border-slate-800 p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <SkeletonBone className="h-4 w-44 bg-slate-800" />
            <SkeletonBone className="h-7 w-24 rounded-lg bg-slate-800" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2.5 p-2">
              <SkeletonBone className="h-4 w-3/4 bg-slate-800" />
              <SkeletonBone className="h-4 w-1/2 bg-slate-800" />
              <SkeletonBone className="h-4 w-5/6 bg-slate-800" />
              <SkeletonBone className="h-4 w-2/3 bg-slate-800" />
            </div>
            <SkeletonBone className="h-44 w-full rounded-xl bg-slate-800" />
          </div>
        </div>
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4"
        >
          <div className="flex items-center justify-between">
            <SkeletonBone className="h-11 w-11 rounded-xl" />
            <SkeletonBone className="h-4 w-20" />
          </div>
          <SkeletonBone className="h-6 w-36" />
          <SkeletonBone className="h-10 w-full" />
          <SkeletonBone className="h-9 w-28 rounded-xl" />
        </div>
      ))}
    </div>
  </SkeletonShell>
);

export const DashboardSkeleton: React.FC = () => (
  <SkeletonShell
    label="Loading student dashboard..."
    className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14"
  >
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
      <div className="space-y-3">
        <SkeletonBone className="h-6 w-28 rounded-full" />
        <SkeletonBone className="h-9 w-64 sm:w-80 rounded-xl" />
        <SkeletonBone className="h-4 w-72 sm:w-96" />
      </div>
      <SkeletonBone className="h-10 w-36 rounded-xl" />
    </div>

    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-10">
      {Array.from({ length: 5 }).map((_, idx) => (
        <div
          key={idx}
          className={`p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 ${
            idx === 4 ? 'col-span-2 sm:col-span-1' : ''
          }`}
        >
          <div className="flex items-center justify-between">
            <SkeletonBone className="h-3 w-16" />
            <SkeletonBone className="h-4 w-4 rounded-md" />
          </div>
          <SkeletonBone className="h-7 w-16" />
          <SkeletonBone className="h-3 w-24" />
        </div>
      ))}
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-7 space-y-6">
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
          <SkeletonBone className="h-5 w-32 bg-slate-800" />
          <SkeletonBone className="h-6 w-56 bg-slate-800" />
          <SkeletonBone className="h-4 w-72 bg-slate-800" />
          <SkeletonBone className="h-9 w-36 rounded-xl mt-2 bg-slate-800" />
        </div>
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <SkeletonBone className="h-5 w-44" />
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="space-y-2 p-2">
              <div className="flex justify-between">
                <SkeletonBone className="h-4 w-40" />
                <SkeletonBone className="h-4 w-10" />
              </div>
              <SkeletonBone className="h-2 w-full rounded-full" />
            </div>
          ))}
        </div>
      </div>

      <div className="lg:col-span-5">
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
          <SkeletonBone className="h-5 w-36" />
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-start gap-3">
              <SkeletonBone className="h-7 w-7 rounded-lg shrink-0" />
              <div className="flex-1 space-y-1.5">
                <SkeletonBone className="h-3.5 w-3/4" />
                <SkeletonBone className="h-3 w-20" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  </SkeletonShell>
);

export const CourseCatalogSkeleton: React.FC = () => (
  <SkeletonShell
    label="Loading coding courses and tracks..."
    className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14"
  >
    <div className="max-w-3xl mb-10 space-y-3">
      <SkeletonBone className="h-4 w-56" />
      <SkeletonBone className="h-10 w-64 rounded-xl" />
      <SkeletonBone className="h-4 w-full max-w-xl" />
    </div>

    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-8 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
      <SkeletonBone className="h-10 w-full sm:w-80 rounded-xl" />
      <div className="flex items-center gap-2 w-full sm:w-auto">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonBone key={i} className="h-9 w-20 rounded-lg" />
        ))}
      </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-10">
      {Array.from({ length: 2 }).map((_, i) => (
        <div key={i} className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <SkeletonBone className="h-4 w-32 bg-slate-800" />
          <SkeletonBone className="h-6 w-3/4 bg-slate-800" />
          <SkeletonBone className="h-4 w-full bg-slate-800" />
          <SkeletonBone className="h-9 w-36 rounded-xl bg-slate-800" />
        </div>
      ))}
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <SkeletonBone className="h-12 w-12 rounded-xl" />
            <SkeletonBone className="h-4 w-28" />
          </div>
          <SkeletonBone className="h-6 w-40" />
          <SkeletonBone className="h-10 w-full" />
          <SkeletonBone className="h-1.5 w-full rounded-full" />
          <div className="pt-2 flex items-center justify-between">
            <SkeletonBone className="h-4 w-20" />
            <SkeletonBone className="h-10 w-28 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  </SkeletonShell>
);

export const CourseDetailSkeleton: React.FC = () => (
  <SkeletonShell
    label="Loading course curriculum..."
    className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 space-y-8"
  >
    <SkeletonBone className="h-4 w-36" />
    <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-3 flex-1">
          <SkeletonBone className="h-6 w-32 rounded-full" />
          <SkeletonBone className="h-9 w-64 sm:w-80 rounded-xl" />
          <SkeletonBone className="h-4 w-full max-w-xl" />
        </div>
        <SkeletonBone className="h-10 w-44 rounded-xl" />
      </div>
      <SkeletonBone className="h-2 w-full rounded-full" />
    </div>
    <div className="space-y-3">
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4"
        >
          <div className="space-y-2 flex-1">
            <SkeletonBone className="h-5 w-56" />
            <SkeletonBone className="h-3.5 w-3/4" />
          </div>
          <SkeletonBone className="h-9 w-24 rounded-xl shrink-0" />
        </div>
      ))}
    </div>
  </SkeletonShell>
);

export const LessonDetailSkeleton: React.FC = () => (
  <SkeletonShell
    label="Loading lesson and sandbox..."
    className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6"
  >
    <div className="flex items-center justify-between gap-4">
      <SkeletonBone className="h-4 w-44" />
      <SkeletonBone className="h-8 w-32 rounded-xl" />
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <SkeletonBone className="h-5 w-28" />
        <SkeletonBone className="h-8 w-3/4" />
        <SkeletonBone className="h-4 w-full" />
        <SkeletonBone className="h-4 w-5/6" />
        <SkeletonBone className="h-28 w-full rounded-xl" />
        <SkeletonBone className="h-24 w-full rounded-xl" />
      </div>
      <div className="lg:col-span-7 space-y-4">
        <div className="h-72 rounded-2xl bg-[#0d121f] border border-slate-800 p-4 space-y-3">
          <SkeletonBone className="h-6 w-48 bg-slate-800" />
          <SkeletonBone className="h-4 w-3/4 bg-slate-800" />
          <SkeletonBone className="h-4 w-1/2 bg-slate-800" />
          <SkeletonBone className="h-4 w-2/3 bg-slate-800" />
        </div>
        <div className="h-56 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <SkeletonBone className="h-5 w-36" />
          <SkeletonBone className="h-36 w-full rounded-xl" />
        </div>
      </div>
    </div>
  </SkeletonShell>
);

export const CodeLabSkeleton: React.FC = () => (
  <SkeletonShell
    label="Getting Code Lab ready..."
    className="flex flex-col w-full h-[calc(100dvh-57px)] sm:h-[calc(100dvh-64px)] bg-[#090d16] text-slate-200"
  >
    {/* Toolbar Skeleton */}
    <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 bg-[#090d16] gap-3">
      <div className="flex items-center gap-3">
        <SkeletonBone className="h-5 w-32 bg-slate-800" />
        <SkeletonBone className="h-7 w-28 rounded-lg bg-slate-800" />
      </div>
      <div className="flex items-center gap-2">
        <SkeletonBone className="h-8 w-20 rounded-lg bg-emerald-950/60" />
        <SkeletonBone className="h-8 w-8 rounded-lg bg-slate-800" />
        <SkeletonBone className="h-8 w-20 rounded-lg bg-slate-800 hidden sm:block" />
      </div>
    </div>

    {/* Main IDE Split */}
    <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
      <div className="hidden lg:block lg:col-span-2 border-r border-slate-800 bg-[#070a12] p-3 space-y-2.5">
        <SkeletonBone className="h-4 w-24 bg-slate-800 mb-3" />
        <SkeletonBone className="h-8 w-full rounded-lg bg-slate-800" />
        <SkeletonBone className="h-8 w-full rounded-lg bg-slate-800" />
        <SkeletonBone className="h-8 w-full rounded-lg bg-slate-800" />
      </div>

      <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-800 bg-[#1e1e1e] p-4 space-y-3">
        <SkeletonBone className="h-6 w-44 bg-slate-800" />
        <SkeletonBone className="h-4 w-4/5 bg-slate-800" />
        <SkeletonBone className="h-4 w-2/3 bg-slate-800" />
        <SkeletonBone className="h-4 w-3/4 bg-slate-800" />
        <SkeletonBone className="h-4 w-1/2 bg-slate-800" />
        <SkeletonBone className="h-4 w-5/6 bg-slate-800" />
      </div>

      <div className="lg:col-span-5 bg-[#0b0f19] p-4 space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
          <SkeletonBone className="h-5 w-28 bg-slate-800" />
          <SkeletonBone className="h-5 w-24 bg-slate-800" />
        </div>
        <SkeletonBone className="h-64 w-full rounded-xl bg-slate-900 border border-slate-800" />
      </div>
    </div>
  </SkeletonShell>
);

export const ProjectsSkeleton: React.FC = () => (
  <SkeletonShell
    label="Loading coding projects..."
    className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14"
  >
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
      <div className="space-y-2.5">
        <SkeletonBone className="h-4 w-48" />
        <SkeletonBone className="h-9 w-52 rounded-xl" />
        <SkeletonBone className="h-4 w-80 max-w-full" />
      </div>
      <SkeletonBone className="h-11 w-36 rounded-xl" />
    </div>

    <SkeletonBone className="h-10 w-full max-w-sm rounded-xl mb-8" />

    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <SkeletonBone className="h-4 w-16" />
            <SkeletonBone className="h-6 w-24" />
          </div>
          <SkeletonBone className="h-5 w-44" />
          <SkeletonBone className="h-8 w-full" />
          <SkeletonBone className="h-3 w-2/3" />
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-between">
            <SkeletonBone className="h-3.5 w-20" />
            <SkeletonBone className="h-3.5 w-20" />
          </div>
        </div>
      ))}
    </div>
  </SkeletonShell>
);

export const ResourcesSkeleton: React.FC = () => (
  <SkeletonShell
    label="Loading developer cheat sheets and resources..."
    className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14"
  >
    <div className="max-w-3xl mb-10 space-y-3">
      <SkeletonBone className="h-6 w-44 rounded-full" />
      <SkeletonBone className="h-10 w-80 max-w-full rounded-xl" />
      <SkeletonBone className="h-4 w-full max-w-xl" />
    </div>

    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-8 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
      <SkeletonBone className="h-9 w-full sm:w-80 rounded-xl" />
      <div className="flex gap-2 w-full sm:w-auto">
        {Array.from({ length: 5 }).map((_, i) => (
          <SkeletonBone key={i} className="h-8 w-16 rounded-lg" />
        ))}
      </div>
    </div>

    <div className="space-y-8">
      {Array.from({ length: 2 }).map((_, i) => (
        <div
          key={i}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6"
        >
          <div className="flex justify-between items-start gap-4">
            <div className="space-y-2 flex-1">
              <SkeletonBone className="h-5 w-28" />
              <SkeletonBone className="h-7 w-64" />
              <SkeletonBone className="h-4 w-80 max-w-full" />
            </div>
            <SkeletonBone className="h-9 w-32 rounded-xl" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((__, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <SkeletonBone className="h-4 w-36" />
                <SkeletonBone className="h-3.5 w-full" />
                <SkeletonBone className="h-24 w-full rounded-xl bg-slate-900" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  </SkeletonShell>
);

export const ProfileSkeleton: React.FC = () => (
  <SkeletonShell
    label="Loading student profile..."
    className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 space-y-8"
  >
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pb-6 border-b border-slate-100 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row items-center gap-5">
          <SkeletonBone className="w-20 h-20 rounded-2xl" />
          <div className="space-y-2.5 text-center sm:text-left">
            <SkeletonBone className="h-5 w-40 rounded-full mx-auto sm:mx-0" />
            <SkeletonBone className="h-8 w-52 mx-auto sm:mx-0" />
            <SkeletonBone className="h-4 w-44 mx-auto sm:mx-0" />
          </div>
        </div>
        <SkeletonBone className="h-10 w-28 rounded-xl" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 space-y-2"
          >
            <SkeletonBone className="h-3.5 w-16" />
            <SkeletonBone className="h-7 w-20" />
          </div>
        ))}
      </div>

      <SkeletonBone className="h-16 w-full rounded-2xl" />
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 space-y-5">
        <SkeletonBone className="h-6 w-48" />
        <SkeletonBone className="h-11 w-full rounded-xl" />
        <SkeletonBone className="h-11 w-full rounded-xl" />
        <SkeletonBone className="h-11 w-full rounded-xl" />
        <SkeletonBone className="h-11 w-36 rounded-xl" />
      </div>
      <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
        <SkeletonBone className="h-6 w-40" />
        <SkeletonBone className="h-24 w-full rounded-2xl" />
        <SkeletonBone className="h-11 w-full rounded-xl" />
      </div>
    </div>
  </SkeletonShell>
);

export const GameZoneSkeleton: React.FC = () => (
  <SkeletonShell
    label="Loading Game Zone..."
    className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12 space-y-8"
  >
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
      <div className="space-y-2.5">
        <SkeletonBone className="h-4 w-40" />
        <SkeletonBone className="h-10 w-72 rounded-xl" />
        <SkeletonBone className="h-4 w-96 max-w-full" />
      </div>
      <div className="flex gap-3">
        <SkeletonBone className="h-11 w-36 rounded-xl" />
        <SkeletonBone className="h-11 w-40 rounded-xl" />
      </div>
    </div>

    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className={`p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5 ${
            i === 4 ? 'col-span-2 sm:col-span-1' : ''
          }`}
        >
          <SkeletonBone className="h-3.5 w-24" />
          <SkeletonBone className="h-7 w-16" />
          <SkeletonBone className="h-3 w-28" />
        </div>
      ))}
    </div>

    <div className="flex gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
      {Array.from({ length: 4 }).map((_, i) => (
        <SkeletonBone key={i} className="h-10 w-32 rounded-xl" />
      ))}
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
        >
          <div className="flex justify-between">
            <SkeletonBone className="h-4 w-28" />
            <SkeletonBone className="h-4 w-20" />
          </div>
          <SkeletonBone className="h-5 w-44" />
          <SkeletonBone className="h-10 w-full" />
          <SkeletonBone className="h-11 w-full rounded-xl" />
        </div>
      ))}
    </div>
  </SkeletonShell>
);

export const LeaderboardRowsSkeleton: React.FC = () => (
  <SkeletonShell label="Loading leaderboard rankings..." className="space-y-3 py-2">
    {Array.from({ length: 5 }).map((_, i) => (
      <div
        key={i}
        className="flex items-center justify-between gap-4 py-3 px-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/30"
      >
        <div className="flex items-center gap-3">
          <SkeletonBone className="h-4 w-8" />
          <SkeletonBone className="h-4 w-32 sm:w-40" />
        </div>
        <div className="flex items-center gap-4">
          <SkeletonBone className="h-4 w-14" />
          <SkeletonBone className="h-4 w-12 hidden sm:block" />
          <SkeletonBone className="h-4 w-10" />
        </div>
      </div>
    ))}
  </SkeletonShell>
);

export const HtmlReferenceSkeleton: React.FC = () => (
  <SkeletonShell
    label="Loading HTML elements reference..."
    className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6"
  >
    <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 sm:p-8 space-y-3">
      <SkeletonBone className="h-5 w-40 rounded-full bg-slate-800" />
      <SkeletonBone className="h-9 w-80 max-w-full rounded-xl bg-slate-800" />
      <SkeletonBone className="h-4 w-full max-w-2xl bg-slate-800" />
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-4 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <SkeletonBone className="h-10 w-full rounded-xl" />
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonBone key={i} className="h-11 w-full rounded-xl" />
          ))}
        </div>
      </div>
      <div className="lg:col-span-8 space-y-5">
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <SkeletonBone className="h-8 w-56" />
          <SkeletonBone className="h-4 w-full" />
          <SkeletonBone className="h-4 w-5/6" />
          <SkeletonBone className="h-44 w-full rounded-xl bg-slate-900" />
        </div>
      </div>
    </div>
  </SkeletonShell>
);

export const DsaSkeleton: React.FC = () => (
  <SkeletonShell
    label="Loading DSA workspace..."
    className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8"
  >
    <div className="rounded-3xl bg-slate-900 border border-slate-800 p-6 sm:p-10 space-y-4">
      <SkeletonBone className="h-5 w-36 rounded-full bg-slate-800" />
      <SkeletonBone className="h-10 w-80 max-w-full rounded-xl bg-slate-800" />
      <SkeletonBone className="h-4 w-full max-w-2xl bg-slate-800" />
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
        >
          <div className="flex justify-between">
            <SkeletonBone className="h-4 w-24" />
            <SkeletonBone className="h-4 w-16 rounded-full" />
          </div>
          <SkeletonBone className="h-6 w-44" />
          <SkeletonBone className="h-10 w-full" />
        </div>
      ))}
    </div>
  </SkeletonShell>
);

export const QuizSkeleton: React.FC = () => (
  <SkeletonShell
    label="Preparing interactive coding quiz..."
    className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6"
  >
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-2">
        <SkeletonBone className="h-8 w-64 rounded-xl" />
        <SkeletonBone className="h-4 w-80 max-w-full" />
      </div>
      <SkeletonBone className="h-10 w-28 rounded-xl" />
    </div>
    <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
      {Array.from({ length: 9 }).map((_, i) => (
        <SkeletonBone key={i} className="h-14 w-full rounded-xl" />
      ))}
    </div>
    <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
      <SkeletonBone className="h-5 w-48" />
      <SkeletonBone className="h-7 w-full" />
      <div className="space-y-3 pt-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonBone key={i} className="h-12 w-full rounded-xl" />
        ))}
      </div>
    </div>
  </SkeletonShell>
);

export const AiAgentSkeleton: React.FC = () => (
  <SkeletonShell
    label="Loading Codevaible AI Helper..."
    className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6"
  >
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
      <SkeletonBone className="h-7 w-56" />
      <SkeletonBone className="h-4 w-80 max-w-full" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2">
        <SkeletonBone className="lg:col-span-5 h-72 rounded-xl bg-slate-900" />
        <SkeletonBone className="lg:col-span-7 h-72 rounded-xl" />
      </div>
    </div>
  </SkeletonShell>
);

export const GenericPageSkeleton: React.FC = () => (
  <SkeletonShell
    label="Loading workspace..."
    className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 space-y-8"
  >
    <div className="space-y-3 max-w-2xl">
      <SkeletonBone className="h-4 w-36" />
      <SkeletonBone className="h-10 w-72 max-w-full rounded-xl" />
      <SkeletonBone className="h-4 w-full" />
    </div>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {Array.from({ length: 3 }).map((_, i) => (
        <div
          key={i}
          className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
        >
          <SkeletonBone className="h-6 w-40" />
          <SkeletonBone className="h-16 w-full" />
          <SkeletonBone className="h-9 w-28 rounded-xl" />
        </div>
      ))}
    </div>
  </SkeletonShell>
);

export const PageSkeletonResolver: React.FC<{ pathname: string }> = ({ pathname }) => {
  const parts = pathname.split('/').filter(Boolean);
  const first = (parts[0] || '').toLowerCase();

  if (!first) return <HomeSkeleton />;
  if (first === 'dashboard') return <DashboardSkeleton />;
  if (first === 'profile' || first === 'account' || first === 'progress' || first === 'certificates') {
    return <ProfileSkeleton />;
  }
  if (first === 'projects') return <ProjectsSkeleton />;
  if (first === 'resources') return <ResourcesSkeleton />;
  if (first === 'html-reference' || first === 'html-tags' || first === 'tags') {
    return <HtmlReferenceSkeleton />;
  }
  if (
    first === 'dsa' ||
    first === 'dsa-questions' ||
    first === 'dsa-qa' ||
    first === 'questions' ||
    first === 'interview-prep' ||
    first === 'coding-challenges'
  ) {
    return <DsaSkeleton />;
  }
  if (first === 'quiz' || first === 'quizzes') return <QuizSkeleton />;
  if (first === 'ai-agent' || first === 'agent' || first === 'ai') return <AiAgentSkeleton />;
  if (first === 'game-zone' || first === 'games' || first === 'gamezone') {
    return <GameZoneSkeleton />;
  }
  if (
    first === 'code-lab' ||
    first === 'code' ||
    first === 'codelab' ||
    first === 'live' ||
    first === 'html-playground' ||
    first === 'playground' ||
    first === 'sandbox'
  ) {
    return <CodeLabSkeleton />;
  }
  if (first === 'learn' || first === 'languages') {
    const isHtmlRefSubpath =
      parts[1]?.toLowerCase() === 'html' &&
      ['html-reference', 'reference', 'tags'].includes((parts[2] || '').toLowerCase());
    if (isHtmlRefSubpath) return <HtmlReferenceSkeleton />;
    if (parts.length >= 3) return <LessonDetailSkeleton />;
    if (parts.length === 2) return <CourseDetailSkeleton />;
    return <CourseCatalogSkeleton />;
  }
  return <GenericPageSkeleton />;
};
