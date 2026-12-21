import React, { useState, useEffect } from 'react';
import { Logo } from './Logo';
import {
  Search,
  Sun,
  Moon,
  Menu,
  X,
  Flame,
  LayoutDashboard,
  Code2,
  FolderGit2,
  User,
  ChevronDown,
  Terminal,
  Network,
  FileCode,
  CheckSquare,
  Gamepad2,
  BookOpen,
  GraduationCap,
} from 'lucide-react';
import { authService } from '../services/authService';
import { useAuth } from '../contexts/AuthContext';
import { toCrawlableHref } from '../services/seoService';
import {
  getCachedCmsBootstrap,
  subscribeCmsBootstrap,
  type PublicCmsBootstrap,
} from '../services/cmsService';
import { UserProfile } from '../types';

interface NavbarProps {
  currentRoute: string;
  onNavigate: (route: string) => void;
  onOpenSearch: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentRoute,
  onNavigate,
  onOpenSearch,
  theme,
  onToggleTheme,
}) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [user, setUser] = useState<UserProfile>(authService.getCurrentUser());
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setUser(authService.getCurrentUser());
  }, [currentRoute]);

  useEffect(() => {
    const unsubscribe = authService.subscribeAuthState((updatedUser) => {
      setUser(updatedUser);
    });
    return unsubscribe;
  }, []);

  const {
    isAuthenticated,
    isEmailVerified,
    signOut,
    loading: authLoading,
    profile: sbProfile,
    user: sbUser,
    firebaseUser,
  } = useAuth();

  const [cmsData, setCmsData] = useState<PublicCmsBootstrap | null>(() => getCachedCmsBootstrap());

  useEffect(() => {
    return subscribeCmsBootstrap((data) => setCmsData(data));
  }, []);

  const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
    BookOpen,
    Code2,
    FileCode,
    Terminal,
    Network,
    CheckSquare,
    Gamepad2,
    FolderGit2,
    GraduationCap,
  };

  const defaultNavLinks = [
    { label: 'Learn', route: '#/learn', icon: BookOpen, highlight: false, isExternal: false },
    { label: 'Code Lab', route: '#/code-lab', icon: Code2, highlight: true, isExternal: false },
    { label: 'HTML Docs', route: '#/html-reference', icon: FileCode, highlight: false, isExternal: false },
    { label: 'Practice', route: '#/html-practice', icon: Terminal, highlight: false, isExternal: false },
    { label: 'DSA', route: '#/dsa', icon: Network, highlight: false, isExternal: false },
    { label: 'Quizzes', route: '#/quiz', icon: CheckSquare, highlight: false, isExternal: false },
    { label: 'Game Zone', route: '#/game-zone', icon: Gamepad2, highlight: false, isExternal: false },
    { label: 'Courses', route: '#/courses', icon: GraduationCap, highlight: false, isExternal: false },
  ];

  const cmsNavbarItems = cmsData?.navigation
    ?.filter((n) => n.location === 'navbar' && n.isEnabled)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const navLinks =
    cmsNavbarItems && cmsNavbarItems.length > 0
      ? cmsNavbarItems.map((n) => {
          const isCourseItem = n.href === '#/projects' || n.href === '#/web-development-course';
          return {
            label: isCourseItem ? 'Courses' : n.label,
            route: isCourseItem ? '#/courses' : n.href,
            icon: isCourseItem ? GraduationCap : ICON_MAP[n.icon] || BookOpen,
            highlight: Boolean(n.highlight),
            isExternal: Boolean(n.isExternal || n.href.startsWith('https://')),
          };
        })
      : defaultNavLinks;

  const handleNav = (route: string, isExternal?: boolean) => {
    if (isExternal || route.startsWith('https://')) {
      window.open(route, '_blank', 'noopener,noreferrer');
      setMobileMenuOpen(false);
      setUserDropdownOpen(false);
      return;
    }
    onNavigate(route);
    setMobileMenuOpen(false);
    setUserDropdownOpen(false);
  };

  const handleLogoutClick = async () => {
    setUserDropdownOpen(false);
    setMobileMenuOpen(false);
    try {
      await signOut();
      setUser(authService.getCurrentUser());
      onNavigate('#/');
    } catch {
      // Ignore transient sign-out error
    }
  };

  const isLoggedIn = !authLoading && isAuthenticated && isEmailVerified;
  const displayName =
    sbProfile?.full_name ||
    sbProfile?.username ||
    firebaseUser?.displayName ||
    user.name ||
    sbUser?.email?.split('@')[0] ||
    firebaseUser?.email?.split('@')[0] ||
    'Student';
  const displayEmail = sbUser?.email || firebaseUser?.email || user.email;

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-all duration-200 ${
        isScrolled
          ? 'py-2.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-xs border-b border-slate-200/80 dark:border-slate-800/80'
          : 'py-3 bg-white/85 dark:bg-[#090d16]/85 backdrop-blur-sm border-b border-slate-200/60 dark:border-slate-800/60'
      }`}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-4 lg:gap-6 min-w-0">
        {/* Zone 1: Brand Wordmark */}
        <a
          href={toCrawlableHref('#/')}
          onClick={(e) => {
            e.preventDefault();
            handleNav('#/');
          }}
          className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg text-left no-underline shrink-0"
          aria-label="Codevaible Home"
        >
          <Logo />
        </a>

        {/* Zone 2: Clean Typographic Navigation Links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden xl:flex flex-1 min-w-0 items-center justify-center gap-5 overflow-x-auto no-scrollbar"
        >
          {navLinks.map((link) => {
            const isActive =
              currentRoute === link.route ||
              (link.route !== '#/' && currentRoute.startsWith(link.route)) ||
              (link.route === '#/dsa' && currentRoute.startsWith('#/dsa-questions')) ||
              (link.route === '#/courses' && currentRoute.startsWith('#/web-development-course'));
            return (
              <a
                key={`${link.label}-${link.route}`}
                href={link.isExternal ? link.route : toCrawlableHref(link.route)}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(link.route, link.isExternal);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1.5 text-[13px] font-semibold transition-colors no-underline whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded ${
                  isActive
                    ? 'text-indigo-600 dark:text-indigo-400'
                    : link.highlight
                    ? 'text-slate-900 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>{link.label}</span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-indigo-600 dark:bg-indigo-400"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Search, Theme & Primary Account Control */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            className="flex items-center justify-center gap-1.5 min-w-[40px] min-h-[40px] sm:min-h-[36px] px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:border-slate-300 dark:hover:border-slate-600 transition text-xs font-medium whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            aria-label="Open global search (Ctrl+K)"
            title="Search lessons, tags, & projects (Ctrl+K)"
          >
            <Search className="w-4 h-4 shrink-0" />
            <span className="hidden 2xl:inline">Search</span>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 text-[10px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="min-w-[40px] min-h-[40px] sm:min-h-[36px] p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition border border-transparent hover:border-slate-200 dark:hover:border-slate-700 flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-700" />
            )}
          </button>

          {isLoggedIn ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                aria-expanded={userDropdownOpen}
                aria-label="Open student account menu"
                className="flex items-center gap-2 min-h-[40px] sm:min-h-[36px] pl-2 pr-2.5 py-1 rounded-xl bg-slate-100/90 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 transition whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <div className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {displayName.charAt(0).toUpperCase()}
                </div>
                <div className="hidden sm:flex items-center gap-1.5 text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[90px]">
                    {displayName}
                  </span>
                  <span className="flex items-center text-amber-600 dark:text-amber-400 font-bold tabular-nums">
                    <Flame className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                    {user.streak}d
                  </span>
                </div>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>

              {userDropdownOpen && (
                <div
                  className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 py-2 z-50 animate-in fade-in zoom-in-95"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {displayName}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{displayEmail}</p>
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/60 text-xs tabular-nums">
                      <span className="text-slate-500">Level {user.level}</span>
                      <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                        {user.xp} XP
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleNav('#/dashboard')}
                    className="w-full text-left px-4 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2"
                  >
                    <LayoutDashboard className="w-4 h-4 text-indigo-500" />
                    Student Dashboard
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('#/courses')}
                    className="w-full text-left px-4 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2"
                  >
                    <GraduationCap className="w-4 h-4 text-emerald-500" />
                    Courses
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('#/profile')}
                    className="w-full text-left px-4 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2"
                  >
                    <User className="w-4 h-4 text-slate-400" />
                    Account &amp; Profile
                  </button>

                  <div className="border-t border-slate-100 dark:border-slate-800 mt-1 pt-1">
                    <button
                      type="button"
                      onClick={handleLogoutClick}
                      className="w-full text-left px-4 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/20"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => handleNav('#/login')}
                className="hidden sm:inline-flex items-center min-h-[36px] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() =>
                  handleNav(isAuthenticated && !isEmailVerified ? '#/verify-email' : '#/signup')
                }
                className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] px-3 sm:px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <span>{isAuthenticated && !isEmailVerified ? 'Verify Email' : 'Sign Up'}</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="xl:hidden min-w-[44px] min-h-[44px] p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="xl:hidden px-4 pt-3 pb-5 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md animate-in slide-in-from-top-2 max-h-[80dvh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive =
                currentRoute === link.route ||
                (link.route !== '#/' && currentRoute.startsWith(link.route)) ||
                (link.route === '#/courses' && currentRoute.startsWith('#/web-development-course'));
              return (
                <button
                  type="button"
                  key={`${link.label}-${link.route}`}
                  onClick={() => handleNav(link.route, link.isExternal)}
                  className={`flex items-center justify-between min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium text-left transition ${
                    isActive
                      ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon
                      className={`w-4 h-4 ${
                        isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'
                      }`}
                    />
                    <span>{link.label}</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Appearance
            </span>
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span>Switch to Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-slate-700" />
                  <span>Switch to Dark</span>
                </>
              )}
            </button>
          </div>

          <div className="pt-2.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleNav('#/dashboard')}
              className="flex items-center gap-2 min-h-[44px] px-3 py-2 text-sm font-semibold text-indigo-600 dark:text-indigo-400"
            >
              <LayoutDashboard className="w-4 h-4" />
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => handleNav(isLoggedIn ? '#/profile' : '#/login')}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
            >
              {isLoggedIn ? 'Profile' : 'Login / Register'}
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
