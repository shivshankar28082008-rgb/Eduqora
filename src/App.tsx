import React, { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import {
  HashRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { WifiOff } from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { GuestRoute } from './components/auth/GuestRoute';
import { ToastProvider } from './components/Toast';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { SearchModal } from './components/SearchModal';
import { FloatingAiAssistant } from './components/FloatingAiAssistant';
import { BrandedLoader } from './components/loading/BrandedLoader';
import { NavigationProgressBar } from './components/loading/NavigationProgressBar';
import { PageSkeletonResolver } from './components/loading/Skeletons';
import { useOnlineStatus } from './utils/asyncHelpers';

// Eagerly loaded landing page for instant first-screen paint
import { HomePage } from './pages/HomePage';

// Lazy-loaded route pages (route-level code splitting with layout-matched skeleton fallbacks)
const LearnPage = lazy(() => import('./pages/LearnPage').then((m) => ({ default: m.LearnPage })));
const LanguageDetailPage = lazy(() =>
  import('./pages/LanguageDetailPage').then((m) => ({ default: m.LanguageDetailPage }))
);
const LessonDetailPage = lazy(() =>
  import('./pages/LessonDetailPage').then((m) => ({ default: m.LessonDetailPage }))
);
const CodeLabPage = lazy(() =>
  import('./pages/CodeLabPage').then((m) => ({ default: m.CodeLabPage }))
);
const ProjectsPage = lazy(() =>
  import('./pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage }))
);
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const ResourcesPage = lazy(() =>
  import('./pages/ResourcesPage').then((m) => ({ default: m.ResourcesPage }))
);
const AboutPage = lazy(() => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() =>
  import('./pages/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const DsaPage = lazy(() => import('./pages/DsaPage').then((m) => ({ default: m.DsaPage })));
const HtmlReferencePage = lazy(() =>
  import('./pages/HtmlReferencePage').then((m) => ({ default: m.HtmlReferencePage }))
);
const HtmlPracticePage = lazy(() =>
  import('./pages/HtmlPracticePage').then((m) => ({ default: m.HtmlPracticePage }))
);
const DsaQuestionsPage = lazy(() =>
  import('./pages/DsaQuestionsPage').then((m) => ({ default: m.DsaQuestionsPage }))
);
const QuizPage = lazy(() => import('./pages/QuizPage').then((m) => ({ default: m.QuizPage })));
const GameZonePage = lazy(() =>
  import('./pages/GameZonePage').then((m) => ({ default: m.GameZonePage }))
);
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const SignupPage = lazy(() =>
  import('./pages/SignupPage').then((m) => ({ default: m.SignupPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const ResetPasswordPage = lazy(() =>
  import('./pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage }))
);
const VerifyEmailPage = lazy(() =>
  import('./pages/VerifyEmailPage').then((m) => ({ default: m.VerifyEmailPage }))
);
const AuthCallbackPage = lazy(() =>
  import('./pages/AuthCallbackPage').then((m) => ({ default: m.AuthCallbackPage }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const AiAgentPage = lazy(() =>
  import('./pages/AiAgentPage').then((m) => ({ default: m.AiAgentPage }))
);
const LegalPage = lazy(() => import('./pages/LegalPage').then((m) => ({ default: m.LegalPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));

import { LanguageId } from './types';
import { updatePageSEO, getRouteMetadata } from './services/seoService';
import {
  fetchPublicCmsBootstrap,
  getCachedCmsBootstrap,
  subscribeCmsBootstrap,
  type PublicCmsBootstrap,
} from './services/cmsService';

const KNOWN_ROUTES = new Set([
  'learn', 'languages', 'html-reference', 'html-tags', 'tags',
  'html-practice', 'practice', 'html-playground', 'playground', 'sandbox',
  'dsa', 'dsa-questions', 'dsa-qa', 'questions', 'interview-prep', 'coding-challenges',
  'quiz', 'quizzes', 'game-zone', 'games', 'gamezone', 'ai-agent', 'agent', 'ai',
  'code-lab', 'code', 'codelab', 'live',
  'projects', 'dashboard', 'resources', 'login', 'signup', 'register', 'forgot-password',
  'reset-password', 'verify-email', 'profile', 'account', 'progress', 'certificates',
  'auth', 'about', 'contact', 'admin',
  'privacy-policy', 'privacy', 'terms-and-conditions', 'terms', 'terms-of-service',
  'cookie-policy', 'cookies', 'disclaimer',
]);

function hasAuthCallbackParams(): boolean {
  if (typeof window === 'undefined') return false;
  const search = window.location.search || '';
  const hash = window.location.hash || '';
  const pathname = window.location.pathname || '';

  if (pathname.endsWith('/auth/callback')) return true;
  if (/[?&](code|token_hash|error|error_description)=/i.test(search)) return true;
  if (/^#(access_token|refresh_token|provider_token|error)=/i.test(hash)) return true;
  return false;
}

/**
 * Converts direct clean path navigation (e.g. /dashboard, /login, /learn/html)
 * into hash routes before HashRouter mounts, WITHOUT touching Supabase callback tokens.
 */
function normalizeDirectPathToHash(): void {
  if (typeof window === 'undefined') return;
  if (hasAuthCallbackParams()) return;

  try {
    if (window.location.hash && window.location.hash !== '#') return;
    const pathname = window.location.pathname || '';
    const cleanPath = pathname
      .replace(/^\/(Codevaible|Eduqora)\/?/i, '')
      .replace(/^\//, '')
      .replace(/^(index|404)\.html\/?/i, '');

    if (!cleanPath) return;
    const parts = cleanPath.split('/').filter(Boolean);
    const knownRouteIndex = parts.findIndex((p) => KNOWN_ROUTES.has(p.toLowerCase()));
    if (knownRouteIndex !== -1) {
      const routeSegments = parts.slice(knownRouteIndex).join('/');
      const search = window.location.search || '';
      window.history.replaceState(null, '', `/#/${routeSegments}${search}`);
    }
  } catch {
    // Ignore history API restrictions
  }
}

normalizeDirectPathToHash();

function toRouterPath(rawRoute: string): string {
  if (!rawRoute) return '/';
  const cleaned = rawRoute.replace(/^#/, '');
  return cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
}

/**
 * Signals top NavigationProgressBar while a lazy chunk is resolving and renders
 * the layout-matched skeleton for the target route.
 */
const RouteSuspenseFallback: React.FC<{
  pathname: string;
  onPendingChange: (pending: boolean) => void;
}> = ({ pathname, onPendingChange }) => {
  useEffect(() => {
    onPendingChange(true);
    return () => onPendingChange(false);
  }, [onPendingChange]);

  return <PageSkeletonResolver pathname={pathname} />;
};

// Route param adapter wrappers preserving all existing page component prop contracts
const LanguageDetailWrapper: React.FC<{ onNavigate: (r: string) => void }> = ({ onNavigate }) => {
  const { languageId } = useParams<{ languageId: string }>();
  return <LanguageDetailPage languageId={(languageId || 'html') as LanguageId} onNavigate={onNavigate} />;
};

const LessonDetailWrapper: React.FC<{ onNavigate: (r: string) => void }> = ({ onNavigate }) => {
  const { languageId, lessonId } = useParams<{ languageId: string; lessonId: string }>();
  return (
    <LessonDetailPage
      languageId={(languageId || 'html') as LanguageId}
      lessonId={lessonId || ''}
      onNavigate={onNavigate}
    />
  );
};

const HtmlReferenceWrapper: React.FC<{ onNavigate: (r: string) => void }> = ({ onNavigate }) => {
  const { tagId } = useParams<{ tagId?: string }>();
  return <HtmlReferencePage initialTagId={tagId} onNavigate={onNavigate} />;
};

const DsaWrapper: React.FC<{ onNavigate: (r: string) => void }> = ({ onNavigate }) => {
  const { topicId } = useParams<{ topicId?: string }>();
  return <DsaPage initialTopicId={topicId} onNavigate={onNavigate} />;
};

const DsaQuestionsWrapper: React.FC<{ onNavigate: (r: string) => void }> = ({ onNavigate }) => {
  const { questionId } = useParams<{ questionId?: string }>();
  return <DsaQuestionsPage initialQuestionId={questionId} onNavigate={onNavigate} />;
};

const CodeLabWrapper: React.FC<{
  onNavigate: (r: string) => void;
  defaultLang?: LanguageId;
}> = ({ onNavigate, defaultLang }) => {
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('project') || undefined;
  const templateId = searchParams.get('template') || undefined;
  const explicitLang = searchParams.get('lang') as LanguageId | null;
  const lang = explicitLang || defaultLang;
  return (
    <CodeLabPage
      projectId={projectId}
      templateId={templateId}
      initialLang={lang}
      hasExplicitLang={Boolean(explicitLang)}
      onNavigate={onNavigate}
    />
  );
};

interface AppShellProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

const AppShell: React.FC<AppShellProps> = ({ theme, onToggleTheme }) => {
  const location = useLocation();
  const routerNavigate = useNavigate();
  const { loading: authLoading } = useAuth();
  const isOnline = useOnlineStatus();
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [routeChunkLoading, setRouteChunkLoading] = useState(false);
  const [isRouteTransitioning, setIsRouteTransitioning] = useState(false);
  const [handlingUrlCallback, setHandlingUrlCallback] = useState<boolean>(() =>
    hasAuthCallbackParams()
  );
  const [cmsBootstrap, setCmsBootstrap] = useState<PublicCmsBootstrap | null>(() =>
    getCachedCmsBootstrap()
  );

  // Initial Page Loader state (shows official Codevaible logo + animation on open)
  const [bootPhase, setBootPhase] = useState<'loading' | 'fading' | 'ready'>('loading');
  const [bootMessage, setBootMessage] = useState<string>(() => {
    const path = typeof window !== 'undefined' ? `${window.location.pathname}${window.location.hash}` : '';
    return /code-lab|playground|sandbox/i.test(path)
      ? 'Getting Code Lab ready...'
      : 'Preparing your learning experience...';
  });
  const bootMinElapsedRef = useRef(false);
  const lastRoutePathRef = useRef<string>(location.pathname);

  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const minRevealMs = reducedMotion ? 80 : 850;
    const stepMsgTimer = window.setTimeout(() => {
      setBootMessage((prev) =>
        prev === 'Getting Code Lab ready...' ? prev : 'Loading your workspace...'
      );
    }, 380);

    const minTimer = window.setTimeout(() => {
      bootMinElapsedRef.current = true;
      if (!authLoading) {
        setBootPhase((prev) => (prev === 'loading' ? 'fading' : prev));
      }
    }, minRevealMs);

    const maxBootCapTimer = window.setTimeout(() => {
      bootMinElapsedRef.current = true;
      setBootPhase((prev) => (prev === 'loading' ? 'fading' : prev));
    }, 3000);

    return () => {
      window.clearTimeout(stepMsgTimer);
      window.clearTimeout(minTimer);
      window.clearTimeout(maxBootCapTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!authLoading && bootMinElapsedRef.current && bootPhase === 'loading') {
      setBootPhase('fading');
    }
  }, [authLoading, bootPhase]);

  useEffect(() => {
    if (bootPhase !== 'fading') return;
    const fadeTimer = window.setTimeout(() => setBootPhase('ready'), 260);
    return () => window.clearTimeout(fadeTimer);
  }, [bootPhase]);

  // Page Navigation Loader + Skeleton Placeholder transition when moving between pages
  useEffect(() => {
    if (lastRoutePathRef.current === location.pathname) return;
    lastRoutePathRef.current = location.pathname;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) return;

    setIsRouteTransitioning(true);
    const transitionTimer = window.setTimeout(() => {
      setIsRouteTransitioning(false);
    }, 260);

    return () => window.clearTimeout(transitionTimer);
  }, [location.pathname]);

  const handleNavigate = useCallback(
    (rawRoute: string) => {
      const target = toRouterPath(rawRoute);
      routerNavigate(target);
      window.scrollTo(0, 0);
    },
    [routerNavigate]
  );

  // Load published CMS overrides (and optional admin preview version)
  useEffect(() => {
    const params = new URLSearchParams(location.search || '');
    const previewParam = params.get('cmsPreviewVersion');
    const previewVer = previewParam ? parseInt(previewParam, 10) : null;

    const unsub = subscribeCmsBootstrap((data) => {
      setCmsBootstrap(data);
    });
    void fetchPublicCmsBootstrap(Number.isFinite(previewVer) ? previewVer : null);
    return unsub;
  }, [location.search]);

  // Refresh public CMS data whenever navigating back from Admin or refocusing tab
  const prevFirstSegmentRef = useRef<string>(location.pathname.split('/').filter(Boolean)[0] || '');
  useEffect(() => {
    const nextSeg = location.pathname.split('/').filter(Boolean)[0] || '';
    if (prevFirstSegmentRef.current === 'admin' && nextSeg !== 'admin') {
      void fetchPublicCmsBootstrap(null, true);
    }
    prevFirstSegmentRef.current = nextSeg;
  }, [location.pathname]);

  useEffect(() => {
    const onFocus = () => {
      if (!location.pathname.startsWith('/admin')) {
        void fetchPublicCmsBootstrap(null, true);
      }
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [location.pathname]);

  // Sync SEO metadata & scroll on route changes (merging Admin SEO overrides when configured)
  useEffect(() => {
    const pathParts = location.pathname.split('/').filter(Boolean);
    const meta = getRouteMetadata(pathParts);
    const routeKey = pathParts.length === 0 ? '/' : `/${pathParts[0].toLowerCase()}`;
    const fullRouteKey = location.pathname || '/';
    const customSiteName = cmsBootstrap?.settings?.site_name?.trim();
    const override = cmsBootstrap?.seoOverrides?.find(
      (s) => s.routeKey === fullRouteKey || s.routeKey === routeKey
    );
    const applyBrandName = (title: string) =>
      customSiteName && customSiteName !== 'Codevaible'
        ? title.replace(/Codevaible/g, customSiteName)
        : title;

    if (override) {
      updatePageSEO({
        ...meta,
        title: applyBrandName(override.title || meta.title),
        description: override.description || meta.description,
        keywords: override.keywords || meta.keywords,
        socialImage: override.socialImage || meta.socialImage,
        canonicalUrl: override.canonicalUrl || meta.canonicalUrl,
        noindex: typeof override.noindex === 'boolean' ? override.noindex : meta.noindex,
      });
    } else {
      updatePageSEO({
        ...meta,
        title: applyBrandName(meta.title),
      });
    }
    window.scrollTo(0, 0);
  }, [location.pathname, location.search, cmsBootstrap]);

  const currentHashRoute = `#${location.pathname}${location.search}`;
  const firstSegment = location.pathname.split('/').filter(Boolean)[0] || '';
  const isAdminRoute = firstSegment === 'admin';
  const isCodeLabRoute = ['code-lab', 'code', 'codelab', 'live', 'html-playground', 'playground', 'sandbox'].includes(firstSegment);

  return (
    <div className="min-h-[100dvh] w-full max-w-full overflow-x-hidden flex flex-col bg-[#fafbfc] dark:bg-[#090d16] text-slate-900 dark:text-slate-100 font-['Plus_Jakarta_Sans',sans-serif] selection:bg-indigo-500 selection:text-white transition-colors duration-200">
      {/* 1. Initial Page Loader (Logo + Animated Ring on Website Open) */}
      {bootPhase !== 'ready' && (
        <div className="fixed inset-0 z-[100]">
          <BrandedLoader
            variant="fullscreen"
            message={bootMessage}
            isFadingOut={bootPhase === 'fading'}
          />
        </div>
      )}

      {/* 3. Page Navigation Loader (Top Indicator Between Routes) */}
      <NavigationProgressBar active={routeChunkLoading || isRouteTransitioning} />

      {!isAdminRoute && (
        <Navbar
          onOpenSearch={() => setSearchModalOpen(true)}
          currentRoute={currentHashRoute}
          onNavigate={handleNavigate}
          theme={theme}
          onToggleTheme={onToggleTheme}
        />
      )}

      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800/70 px-4 py-2 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-center gap-2 text-center"
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>
            You are offline. Local lessons, quizzes, and browser Code Lab still work; cloud sync and online tools will resume when reconnected.
          </span>
        </div>
      )}

      <main id="main-content" className="flex-1">
        {/* 2. Skeleton Loader (Grey Layout-Matched Placeholder Cards While Page Prepares/Loads) */}
        {isRouteTransitioning ? (
          <PageSkeletonResolver pathname={location.pathname} />
        ) : (
        <div key={location.pathname} className="cv-page-enter">
        <Suspense
          fallback={
            <RouteSuspenseFallback
              pathname={location.pathname}
              onPendingChange={setRouteChunkLoading}
            />
          }
        >
          {handlingUrlCallback ? (
            <AuthCallbackPage onProcessedUrl={() => setHandlingUrlCallback(false)} />
          ) : (
            <Routes>
              {/* Public Core & Curriculum Routes */}
              <Route path="/" element={<HomePage onNavigate={handleNavigate} />} />
              <Route path="/learn" element={<LearnPage onNavigate={handleNavigate} />} />
              <Route path="/languages" element={<LearnPage onNavigate={handleNavigate} />} />
              <Route path="/learn/html/html-reference" element={<HtmlReferenceWrapper onNavigate={handleNavigate} />} />
              <Route path="/learn/html/html-reference/:tagId" element={<HtmlReferenceWrapper onNavigate={handleNavigate} />} />
              <Route path="/learn/html/reference" element={<HtmlReferenceWrapper onNavigate={handleNavigate} />} />
              <Route path="/learn/html/reference/:tagId" element={<HtmlReferenceWrapper onNavigate={handleNavigate} />} />
              <Route path="/learn/html/tags" element={<HtmlReferenceWrapper onNavigate={handleNavigate} />} />
              <Route path="/learn/html/tags/:tagId" element={<HtmlReferenceWrapper onNavigate={handleNavigate} />} />
              <Route path="/learn/:languageId" element={<LanguageDetailWrapper onNavigate={handleNavigate} />} />
              <Route path="/languages/:languageId" element={<LanguageDetailWrapper onNavigate={handleNavigate} />} />
              <Route path="/learn/:languageId/:lessonId" element={<LessonDetailWrapper onNavigate={handleNavigate} />} />
              <Route path="/languages/:languageId/:lessonId" element={<LessonDetailWrapper onNavigate={handleNavigate} />} />

              {/* Public Interactive Reference, Practice, DSA & Quiz Routes */}
              <Route path="/html-reference" element={<HtmlReferenceWrapper onNavigate={handleNavigate} />} />
              <Route path="/html-reference/:tagId" element={<HtmlReferenceWrapper onNavigate={handleNavigate} />} />
              <Route path="/html-tags" element={<HtmlReferenceWrapper onNavigate={handleNavigate} />} />
              <Route path="/tags" element={<HtmlReferenceWrapper onNavigate={handleNavigate} />} />
              <Route path="/html-practice" element={<HtmlPracticePage onNavigate={handleNavigate} />} />
              <Route path="/practice" element={<HtmlPracticePage onNavigate={handleNavigate} />} />
              <Route path="/dsa" element={<DsaWrapper onNavigate={handleNavigate} />} />
              <Route path="/dsa/:topicId" element={<DsaWrapper onNavigate={handleNavigate} />} />
              <Route path="/dsa-questions" element={<DsaQuestionsWrapper onNavigate={handleNavigate} />} />
              <Route path="/dsa-questions/:questionId" element={<DsaQuestionsWrapper onNavigate={handleNavigate} />} />
              <Route path="/dsa-qa" element={<DsaQuestionsWrapper onNavigate={handleNavigate} />} />
              <Route path="/questions" element={<DsaQuestionsWrapper onNavigate={handleNavigate} />} />
              <Route path="/interview-prep" element={<DsaQuestionsWrapper onNavigate={handleNavigate} />} />
              <Route path="/coding-challenges" element={<DsaQuestionsWrapper onNavigate={handleNavigate} />} />
              <Route path="/quiz" element={<QuizPage onNavigate={handleNavigate} />} />
              <Route path="/quizzes" element={<QuizPage onNavigate={handleNavigate} />} />
              <Route path="/resources" element={<ResourcesPage onNavigate={handleNavigate} />} />
              <Route path="/about" element={<AboutPage onNavigate={handleNavigate} />} />
              <Route path="/contact" element={<ContactPage onNavigate={handleNavigate} />} />

              {/* Legal & Ad Compliance Pages */}
              <Route path="/privacy-policy" element={<LegalPage docType="privacy" onNavigate={handleNavigate} />} />
              <Route path="/privacy" element={<LegalPage docType="privacy" onNavigate={handleNavigate} />} />
              <Route path="/terms-and-conditions" element={<LegalPage docType="terms" onNavigate={handleNavigate} />} />
              <Route path="/terms" element={<LegalPage docType="terms" onNavigate={handleNavigate} />} />
              <Route path="/terms-of-service" element={<LegalPage docType="terms" onNavigate={handleNavigate} />} />
              <Route path="/cookie-policy" element={<LegalPage docType="cookies" onNavigate={handleNavigate} />} />
              <Route path="/cookies" element={<LegalPage docType="cookies" onNavigate={handleNavigate} />} />
              <Route path="/disclaimer" element={<LegalPage docType="disclaimer" onNavigate={handleNavigate} />} />

              {/* Auth Callback, Verification & Password Recovery */}
              <Route path="/auth/callback" element={<AuthCallbackPage />} />
              <Route path="/verify-email" element={<VerifyEmailPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />

              {/* Guest-Only Authentication Routes */}
              <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
              <Route path="/signup" element={<GuestRoute><SignupPage /></GuestRoute>} />
              <Route path="/register" element={<GuestRoute><SignupPage /></GuestRoute>} />
              <Route path="/forgot-password" element={<GuestRoute><ForgotPasswordPage /></GuestRoute>} />
              <Route path="/auth" element={<GuestRoute><LoginPage /></GuestRoute>} />

              {/* Public Interactive Game Zone, AI Agent & Code Lab Compiler */}
              <Route path="/game-zone" element={<GameZonePage onNavigate={handleNavigate} />} />
              <Route path="/games" element={<GameZonePage onNavigate={handleNavigate} />} />
              <Route path="/gamezone" element={<GameZonePage onNavigate={handleNavigate} />} />
              <Route path="/ai-agent" element={<AiAgentPage onNavigate={handleNavigate} />} />
              <Route path="/agent" element={<AiAgentPage onNavigate={handleNavigate} />} />
              <Route path="/ai" element={<AiAgentPage onNavigate={handleNavigate} />} />
              <Route path="/code-lab" element={<CodeLabWrapper onNavigate={handleNavigate} />} />
              <Route path="/code" element={<CodeLabWrapper onNavigate={handleNavigate} />} />
              <Route path="/codelab" element={<CodeLabWrapper onNavigate={handleNavigate} />} />
              <Route path="/live" element={<CodeLabWrapper onNavigate={handleNavigate} />} />
              <Route path="/html-playground" element={<CodeLabWrapper onNavigate={handleNavigate} defaultLang="html" />} />
              <Route path="/playground" element={<CodeLabWrapper onNavigate={handleNavigate} defaultLang="html" />} />
              <Route path="/sandbox" element={<CodeLabWrapper onNavigate={handleNavigate} defaultLang="html" />} />
              <Route path="/projects" element={<ProjectsPage onNavigate={handleNavigate} />} />

              {/* Protected Student Workspace Routes */}
              <Route path="/dashboard" element={<ProtectedRoute><DashboardPage onNavigate={handleNavigate} /></ProtectedRoute>} />
              <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
              <Route path="/account" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
              <Route path="/progress" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
              <Route path="/certificates" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />

              {/* Platform Admin CMS Console */}
              <Route path="/admin" element={<AdminPage onNavigate={handleNavigate} />} />
              <Route path="/admin/*" element={<AdminPage onNavigate={handleNavigate} />} />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          )}
        </Suspense>
        </div>
        )}
      </main>

      {!isCodeLabRoute && !isAdminRoute && <Footer onNavigate={handleNavigate} />}

      {!isAdminRoute && (
        <SearchModal
          isOpen={searchModalOpen}
          onClose={() => setSearchModalOpen(false)}
          onNavigate={handleNavigate}
        />
      )}

      {!isAdminRoute && <FloatingAiAssistant currentRoute={location.pathname} />}
    </div>
  );
};

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
        const isExplicit = localStorage.getItem('codevaible-theme-explicit') === '1';
        const saved = localStorage.getItem('codevaible-theme');
        if (isExplicit && (saved === 'light' || saved === 'dark')) return saved;
      }
    } catch {
      // Fallback if localStorage is inaccessible
    }
    return 'light';
  });

  useEffect(() => {
    try {
      const root = document.documentElement;
      if (theme === 'dark') {
        root.classList.add('dark');
        root.style.colorScheme = 'dark';
        document.body.classList.add('dark');
      } else {
        root.classList.remove('dark');
        root.style.colorScheme = 'light';
        document.body.classList.remove('dark');
      }
      if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
        localStorage.setItem('codevaible-theme', theme);
        localStorage.setItem('eduqora-theme', theme);
      }
    } catch {
      // ignore storage quota errors
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('codevaible-theme-explicit', '1');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  return (
    <ErrorBoundary>
      <AuthProvider>
        <ToastProvider>
          <HashRouter>
            <AppShell theme={theme} onToggleTheme={toggleTheme} />
          </HashRouter>
        </ToastProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
