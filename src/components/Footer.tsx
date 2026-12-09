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
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12">
          {/* Brand Col */}
          <div className="md:col-span-2 space-y-4">
            <a
              href={toCrawlableHref('#/')}
              onClick={(e) => handleLinkClick(e, '#/')}
              className="inline-block text-left no-underline"
              aria-label="Codevaible Home"
            >
              <Logo size={38} showTagline={true} />
            </a>
            <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400 max-w-sm">
              Learn programming, write code, run projects, and build real-world applications — all in one place.
            </p>
            <div className="flex items-center gap-3 pt-2 text-slate-400 dark:text-slate-500">
              <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                v2.4 Developer Edition
              </span>
              <span className="text-xs">Learn • Practice • Run • Build</span>
            </div>
          </div>

          {/* Column: Company */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200 mb-4">
              Company
            </h2>
            <ul className="space-y-2.5 text-sm">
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
                  Contact & Support
                </a>
              </li>
              <li>
                <a
                  href={toCrawlableHref('#/about')}
                  onClick={(e) => handleLinkClick(e, '#/about')}
                  className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
                >
                  Educational Mission
                </a>
              </li>
              <li>
                <a
                  href={toCrawlableHref('#/about')}
                  onClick={(e) => handleLinkClick(e, '#/about')}
                  className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
                >
                  Privacy Policy
                </a>
              </li>
              <li>
                <a
                  href={toCrawlableHref('#/about')}
                  onClick={(e) => handleLinkClick(e, '#/about')}
                  className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
                >
                  Terms of Service
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-8 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <p>© 2026 Codevaible Coding Learning Lab. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <span className="font-semibold text-slate-800 dark:text-slate-300">
              Learn Code. Build Real Ideas.
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
