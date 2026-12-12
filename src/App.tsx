import React, { useState, useEffect, useCallback } from 'react';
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
import { AuthProvider } from './contexts/AuthContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { GuestRoute } from './components/auth/GuestRoute';
import { ToastProvider } from './components/Toast';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { SearchModal } from './components/SearchModal';
import { FloatingAiAssistant } from './components/FloatingAiAssistant';

// Pages
import { HomePage } from './pages/HomePage';
import { LearnPage } from './pages/LearnPage';
import { LanguageDetailPage } from './pages/LanguageDetailPage';
import { LessonDetailPage } from './pages/LessonDetailPage';
import { CodeLabPage } from './pages/CodeLabPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { DashboardPage } from './pages/DashboardPage';
import { ResourcesPage } from './pages/ResourcesPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { DsaPage } from './pages/DsaPage';
import { HtmlReferencePage } from './pages/HtmlReferencePage';
import { HtmlPracticePage } from './pages/HtmlPracticePage';
import { DsaQuestionsPage } from './pages/DsaQuestionsPage';
import { QuizPage } from './pages/QuizPage';
import { GameZonePage } from './pages/GameZonePage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { AuthCallbackPage } from './pages/AuthCallbackPage';
import { ProfilePage } from './pages/ProfilePage';
import { AiAgentPage } from './pages/AiAgentPage';
import { LegalPage } from './pages/LegalPage';

import { LanguageId } from './types';
import { updatePageSEO, getRouteMetadata } from './services/seoService';

const KNOWN_ROUTES = new Set([
  'learn', 'languages', 'html-reference', 'html-tags', 'tags',
  'html-practice', 'practice', 'html-playground', 'playground', 'sandbox',
  'dsa', 'dsa-questions', 'dsa-qa', 'questions', 'interview-prep', 'coding-challenges',
  'quiz', 'quizzes', 'game-zone', 'games', 'gamezone', 'ai-agent', 'agent', 'ai',
  'code-lab', 'code', 'codelab', 'live',
  'projects', 'dashboard', 'resources', 'login', 'signup', 'register', 'forgot-password',
  'reset-password', 'verify-email', 'profile', 'account', 'progress', 'certificates',
  'auth', 'about', 'contact',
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
  const lang = (searchParams.get('lang') as LanguageId) || defaultLang;
  return (
    <CodeLabPage
      projectId={projectId}
      templateId={templateId}
      initialLang={lang}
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
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [handlingUrlCallback, setHandlingUrlCallback] = useState<boolean>(() =>
    hasAuthCallbackParams()
  );

  const handleNavigate = useCallback(
    (rawRoute: string) => {
      const target = toRouterPath(rawRoute);
      routerNavigate(target);
      window.scrollTo(0, 0);
    },
    [routerNavigate]
  );

  // Sync SEO metadata & scroll on route changes
  useEffect(() => {
    const pathParts = location.pathname.split('/').filter(Boolean);
    const meta = getRouteMetadata(pathParts);
    updatePageSEO(meta);
    window.scrollTo(0, 0);
  }, [location.pathname, location.search]);

  const currentHashRoute = `#${location.pathname}${location.search}`;
  const firstSegment = location.pathname.split('/').filter(Boolean)[0] || '';
  const isCodeLabRoute = ['code-lab', 'code', 'codelab', 'live', 'html-playground', 'playground', 'sandbox'].includes(firstSegment);

  return (
    <div className="min-h-[100dvh] w-full max-w-full overflow-x-hidden flex flex-col bg-[#fafbfc] dark:bg-[#090d16] text-slate-900 dark:text-slate-100 font-['Plus_Jakarta_Sans',sans-serif] selection:bg-indigo-500 selection:text-white transition-colors duration-200">
      <Navbar
        onOpenSearch={() => setSearchModalOpen(true)}
        currentRoute={currentHashRoute}
        onNavigate={handleNavigate}
        theme={theme}
        onToggleTheme={onToggleTheme}
      />

      <main id="main-content" className="flex-1">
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

            {/* Public Interactive Game Zone, AI Agent & Code Lab Compiler (login optional, prompted on cloud save) */}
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

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>

      {!isCodeLabRoute && <Footer onNavigate={handleNavigate} />}

      <SearchModal
        isOpen={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
        onNavigate={handleNavigate}
      />

      <FloatingAiAssistant currentRoute={location.pathname} />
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
