import React from 'react';
import { Logo } from './Logo';
import { toCrawlableHref } from '../services/seoService';

interface FooterProps {
  onNavigate: (route: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, route: string) => {
    e.preventDefault();
    onNavigate(route);
  };

  return (
    <footer className="border-t border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#070b12] text-slate-600 dark:text-slate-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-10">
          {/* Brand Col */}
          <div className="sm:col-span-2 space-y-4">
            <a
              href={toCrawlableHref('#/')}
              onClick={(e) => handleLinkClick(e, '#/')}
              className="inline-block text-left no-underline"
              aria-label="Codevaible Home"
            >
              <Logo size={38} showTagline={true} />
            </a>
            <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400 max-w-sm">
              Learn programming, write code, run projects, and debug real applications — all in one interactive browser lab.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2 text-slate-400 dark:text-slate-500">
              <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                v2.4 Developer Edition
              </span>
              <span className="text-xs">Learn • Practice • Run • Build</span>
            </div>
          </div>

          {/* Column: Learn & Reference */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200 mb-4">
              Learn &amp; Reference
            </h2>
            <ul className="space-y-2.5 text-sm">
              <li>
                <a
                  href={toCrawlableHref('#/learn')}
                  onClick={(e) => handleLinkClick(e, '#/learn')}
                  className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
                >
                  Interactive Courses
                </a>
              </li>
              <li>
                <a
                  href={toCrawlableHref('#/html-reference')}
                  onClick={(e) => handleLinkClick(e, '#/html-reference')}
                  className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
                >
                  HTML5 Tag Reference
                </a>
              </li>
              <li>
                <a
                  href={toCrawlableHref('#/dsa')}
                  onClick={(e) => handleLinkClick(e, '#/dsa')}
                  className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
                >
                  DSA Visualizer
                </a>
              </li>
              <li>
                <a
                  href={toCrawlableHref('#/resources')}
                  onClick={(e) => handleLinkClick(e, '#/resources')}
                  className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
                >
                  Cheat Sheets &amp; Roadmaps
                </a>
              </li>
            </ul>
          </div>

          {/* Column: Labs & Game Zone */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200 mb-4">
              Labs &amp; Game Zone
            </h2>
            <ul className="space-y-2.5 text-sm">
              <li>
                <a
                  href={toCrawlableHref('#/code-lab')}
                  onClick={(e) => handleLinkClick(e, '#/code-lab')}
                  className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
                >
                  Online Code Lab IDE
                </a>
              </li>
              <li>
                <a
                  href={toCrawlableHref('#/ai-agent')}
                  onClick={(e) => handleLinkClick(e, '#/ai-agent')}
                  className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
                >
                  Codevaible AI Agent
                </a>
              </li>
              <li>
                <a
                  href={toCrawlableHref('#/game-zone')}
                  onClick={(e) => handleLinkClick(e, '#/game-zone')}
                  className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
                >
                  Game Zone &amp; Bug Hunter
                </a>
              </li>
              <li>
                <a
                  href={toCrawlableHref('#/html-practice')}
                  onClick={(e) => handleLinkClick(e, '#/html-practice')}
                  className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
                >
                  HTML &amp; CSS Practice
                </a>
              </li>
              <li>
                <a
                  href={toCrawlableHref('#/dsa-questions')}
                  onClick={(e) => handleLinkClick(e, '#/dsa-questions')}
                  className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
                >
                  DSA Interview Q&amp;A
                </a>
              </li>
            </ul>
          </div>

          {/* Column: Platform */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200 mb-4">
              Platform
            </h2>
            <ul className="space-y-2.5 text-sm">
              <li>
                <a
                  href={toCrawlableHref('#/quiz')}
                  onClick={(e) => handleLinkClick(e, '#/quiz')}
                  className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
                >
                  Coding &amp; DSA Quizzes
                </a>
              </li>
              <li>
                <a
                  href={toCrawlableHref('#/projects')}
                  onClick={(e) => handleLinkClick(e, '#/projects')}
                  className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
                >
                  Guided Web Projects
                </a>
              </li>
              <li>
                <a
                  href={toCrawlableHref('#/about')}
                  onClick={(e) => handleLinkClick(e, '#/about')}
                  className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
                >
                  About Codevaible
                </a>
              </li>
              <li>
                <a
                  href={toCrawlableHref('#/contact')}
                  onClick={(e) => handleLinkClick(e, '#/contact')}
                  className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
                >
                  Contact &amp; Support
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-8 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-col md:flex-row items-center justify-between gap-4 text-xs">
          <p>© 2026 Codevaible Coding Learning Lab. All rights reserved.</p>
          <nav aria-label="Legal & Compliance Links" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <a
              href={toCrawlableHref('#/privacy-policy')}
              onClick={(e) => handleLinkClick(e, '#/privacy-policy')}
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
            >
              Privacy Policy
            </a>
            <a
              href={toCrawlableHref('#/terms-and-conditions')}
              onClick={(e) => handleLinkClick(e, '#/terms-and-conditions')}
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
            >
              Terms &amp; Conditions
            </a>
            <a
              href={toCrawlableHref('#/cookie-policy')}
              onClick={(e) => handleLinkClick(e, '#/cookie-policy')}
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
            >
              Cookie Policy
            </a>
            <a
              href={toCrawlableHref('#/disclaimer')}
              onClick={(e) => handleLinkClick(e, '#/disclaimer')}
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
            >
              Disclaimer
            </a>
            <span className="font-semibold text-slate-800 dark:text-slate-300 hidden lg:inline">
              Learn Code. Build Real Ideas.
            </span>
          </nav>
        </div>
      </div>
    </footer>
  );
};
