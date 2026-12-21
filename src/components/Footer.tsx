import React, { useEffect, useState } from 'react';
import { Logo } from './Logo';
import { toCrawlableHref } from '../services/seoService';
import {
  getCachedCmsBootstrap,
  subscribeCmsBootstrap,
  type PublicCmsBootstrap,
} from '../services/cmsService';
import type { FooterContentRecord, NavigationLocation } from '../server/types/cms';

interface FooterProps {
  onNavigate: (route: string) => void;
}

const FALLBACK_FOOTER: FooterContentRecord = {
  brandTagline:
    'Learn programming, write code, run projects, and debug real applications — all in one interactive browser lab.',
  editionBadge: 'v2.4 Developer Edition',
  mottoText: 'Learn • Practice • Run • Build',
  copyrightText: '© 2026 Codevaible Coding Learning Lab. All rights reserved.',
  supportEmail: 'unigrova6@gmail.com',
  legalNote: 'Learn Code. Build Real Ideas.',
  socialLinks: [],
};

const FALLBACK_LINKS: Record<
  Exclude<NavigationLocation, 'navbar'>,
  Array<{ label: string; href: string; isExternal?: boolean }>
> = {
  footer_learn: [
    { label: 'Interactive Courses', href: '#/learn' },
    { label: 'HTML5 Tag Reference', href: '#/html-reference' },
    { label: 'DSA Visualizer', href: '#/dsa' },
    { label: 'Cheat Sheets & Roadmaps', href: '#/resources' },
  ],
  footer_tools: [
    { label: 'Online Code Lab IDE', href: '#/code-lab' },
    { label: 'Codevaible AI Agent', href: '#/ai-agent' },
    { label: 'Game Zone & Bug Hunter', href: '#/game-zone' },
    { label: 'HTML & CSS Practice', href: '#/html-practice' },
    { label: 'DSA Interview Q&A', href: '#/dsa-questions' },
  ],
  footer_company: [
    { label: 'Coding & DSA Quizzes', href: '#/quiz' },
    { label: 'Courses', href: '#/courses' },
    { label: 'About Codevaible', href: '#/about' },
    { label: 'Contact & Support', href: '#/contact' },
  ],
  footer_legal: [
    { label: 'Privacy Policy', href: '#/privacy-policy' },
    { label: 'Terms & Conditions', href: '#/terms-and-conditions' },
    { label: 'Cookie Policy', href: '#/cookie-policy' },
    { label: 'Disclaimer', href: '#/disclaimer' },
  ],
};

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const [cmsData, setCmsData] = useState<PublicCmsBootstrap | null>(() => getCachedCmsBootstrap());

  useEffect(() => {
    return subscribeCmsBootstrap((data) => setCmsData(data));
  }, []);

  const footer = cmsData?.footer || FALLBACK_FOOTER;
  const siteDescription = cmsData?.settings?.site_description?.trim();
  const siteSupportEmail = cmsData?.settings?.support_email?.trim() || footer.supportEmail;
  const siteName = cmsData?.settings?.site_name?.trim() || 'Codevaible';

  const getColumnLinks = (loc: Exclude<NavigationLocation, 'navbar'>) => {
    const items = cmsData?.navigation
      ?.filter((n) => n.location === loc && n.isEnabled)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    if (items && items.length > 0) {
      return items.map((i) =>
        i.href === '#/projects' || i.href === '#/web-development-course'
          ? { label: 'Courses', href: '#/courses', isExternal: false }
          : { label: i.label, href: i.href, isExternal: i.isExternal }
      );
    }
    return FALLBACK_LINKS[loc];
  };

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    route: string,
    isExternal?: boolean
  ) => {
    e.preventDefault();
    if (isExternal || route.startsWith('https://')) {
      window.open(route, '_blank', 'noopener,noreferrer');
      return;
    }
    onNavigate(route);
  };

  const learnLinks = getColumnLinks('footer_learn');
  const toolsLinks = getColumnLinks('footer_tools');
  const companyLinks = getColumnLinks('footer_company');
  const legalLinks = getColumnLinks('footer_legal');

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
              aria-label={`${siteName} Home`}
            >
              <Logo size={38} showTagline={true} />
            </a>
            <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400 max-w-sm">
              {siteDescription || footer.brandTagline}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2 text-slate-400 dark:text-slate-500">
              <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {footer.editionBadge}
              </span>
              <span className="text-xs">{footer.mottoText}</span>
              {siteSupportEmail && (
                <a
                  href={`mailto:${siteSupportEmail}`}
                  className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline no-underline"
                >
                  {siteSupportEmail}
                </a>
              )}
            </div>
          </div>

          {/* Column: Learn & Reference */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200 mb-4">
              Learn &amp; Reference
            </h2>
            <ul className="space-y-2.5 text-sm">
              {learnLinks.map((link) => (
                <li key={`${link.label}-${link.href}`}>
                  <a
                    href={link.isExternal ? link.href : toCrawlableHref(link.href)}
                    onClick={(e) => handleLinkClick(e, link.href, link.isExternal)}
                    className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column: Labs & Game Zone */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200 mb-4">
              Labs &amp; Game Zone
            </h2>
            <ul className="space-y-2.5 text-sm">
              {toolsLinks.map((link) => (
                <li key={`${link.label}-${link.href}`}>
                  <a
                    href={link.isExternal ? link.href : toCrawlableHref(link.href)}
                    onClick={(e) => handleLinkClick(e, link.href, link.isExternal)}
                    className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column: Platform */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200 mb-4">
              Platform
            </h2>
            <ul className="space-y-2.5 text-sm">
              {companyLinks.map((link) => (
                <li key={`${link.label}-${link.href}`}>
                  <a
                    href={link.isExternal ? link.href : toCrawlableHref(link.href)}
                    onClick={(e) => handleLinkClick(e, link.href, link.isExternal)}
                    className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-8 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-col md:flex-row items-center justify-between gap-4 text-xs">
          <p>{footer.copyrightText}</p>
          <nav aria-label="Legal & Compliance Links" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            {legalLinks.map((link) => (
              <a
                key={`${link.label}-${link.href}`}
                href={link.isExternal ? link.href : toCrawlableHref(link.href)}
                onClick={(e) => handleLinkClick(e, link.href, link.isExternal)}
                className="hover:text-indigo-600 dark:hover:text-indigo-400 transition no-underline"
              >
                {link.label}
              </a>
            ))}
            <span className="font-semibold text-slate-800 dark:text-slate-300 hidden lg:inline">
              {footer.legalNote}
            </span>
          </nav>
        </div>
      </div>
    </footer>
  );
};
