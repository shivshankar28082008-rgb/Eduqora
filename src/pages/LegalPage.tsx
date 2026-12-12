import React from 'react';
import { Shield, FileText, Cookie, AlertCircle, Mail, ArrowRight } from 'lucide-react';

export type LegalDocType = 'privacy' | 'terms' | 'cookies' | 'disclaimer';

interface LegalPageProps {
  docType: LegalDocType;
  onNavigate: (route: string) => void;
}

const LEGAL_TABS: Array<{ id: LegalDocType; label: string; route: string }> = [
  { id: 'privacy', label: 'Privacy Policy', route: '#/privacy-policy' },
  { id: 'terms', label: 'Terms & Conditions', route: '#/terms-and-conditions' },
  { id: 'cookies', label: 'Cookie Policy', route: '#/cookie-policy' },
  { id: 'disclaimer', label: 'Disclaimer', route: '#/disclaimer' },
];

const SUPPORT_EMAIL = 'unigrova6@gmail.com';

export const LegalPage: React.FC<LegalPageProps> = ({ docType, onNavigate }) => {
  const renderIcon = () => {
    switch (docType) {
      case 'privacy':
        return <Shield className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />;
      case 'terms':
        return <FileText className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />;
      case 'cookies':
        return <Cookie className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />;
      case 'disclaimer':
        return <AlertCircle className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />;
    }
  };

  const getTitle = () => {
    switch (docType) {
      case 'privacy':
        return 'Privacy Policy';
      case 'terms':
        return 'Terms & Conditions';
      case 'cookies':
        return 'Cookie Policy';
      case 'disclaimer':
        return 'Disclaimer';
    }
  };

  const getSubtitle = () => {
    switch (docType) {
      case 'privacy':
        return 'How Codevaible collects, processes, and protects data across our courses, Code Lab compiler, optional sign-in, contact form, and ad placements.';
      case 'terms':
        return 'Rules, acceptable use policies, intellectual property ownership, and service terms for Codevaible Coding Learning Lab.';
      case 'cookies':
        return 'Clear details on local browser storage, authentication cookies, analytics, and advertising cookies (including Google AdSense) used on Codevaible.';
      case 'disclaimer':
        return 'Accurate disclosures covering our educational materials, Code Lab sandbox, AI responses, and third-party advertisements.';
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      {/* Top Legal Switcher */}
      <nav
        aria-label="Legal Documents Navigation"
        className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 mb-8"
      >
        {LEGAL_TABS.map((tab) => {
          const active = tab.id === docType;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.route)}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                active
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Header */}
      <header className="pb-8 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-3">
          {renderIcon()}
          <span>Codevaible Legal &amp; Compliance</span>
          <span aria-hidden="true">·</span>
          <span>Effective Date: December 12, 2026</span>
          <span aria-hidden="true">·</span>
          <span>https://codevaible.in</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
          {getTitle()}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-3 leading-relaxed">
          {getSubtitle()}
        </p>
      </header>

      {/* Document Body */}
      <article className="py-8 space-y-8 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
        {docType === 'privacy' && (
          <>
            <section className="space-y-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                1. Who We Are &amp; Scope
              </h2>
              <p>
                This Privacy Policy applies to{' '}
                <strong className="text-slate-900 dark:text-white">
                  Codevaible Coding Learning Lab
                </strong>{' '}
                (<strong className="text-slate-900 dark:text-white">https://codevaible.in</strong>).
                You can contact the site operator anytime at{' '}
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="text-indigo-600 dark:text-indigo-400 underline"
                >
                  {SUPPORT_EMAIL}
                </a>
                . This policy explains truthfully what data is processed when you browse lessons,
                run code in Code Lab, play coding games, take quizzes, use AI helpers, or contact
                support.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                2. Real Data &amp; Services Used on Codevaible
              </h2>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong className="text-slate-900 dark:text-white">
                    Guest Mode &amp; Browser Local Storage:
                  </strong>{' '}
                  No login is required to read tutorials, use Code Lab, take quizzes, or play Game
                  Zone challenges. By default, your theme preference (<code>codevaible-theme</code>
                  ), Code Lab drafts, XP, daily streak, completed lessons, and game scores are
                  stored locally inside your own browser&apos;s <code>localStorage</code> and{' '}
                  <code>sessionStorage</code>.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">
                    Optional Sign-In &amp; Cloud Sync:
                  </strong>{' '}
                  If you choose to create an account or sign in (with Google or email/password) to
                  save your progress, authentication and optional cloud data sync are handled using{' '}
                  <strong className="text-slate-900 dark:text-white">
                    Firebase Authentication &amp; Cloud Firestore
                  </strong>{' '}
                  (and configured project authentication endpoints), storing your email address,
                  display name, and learning/project progress.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">
                    Code Lab Compilation &amp; Execution:
                  </strong>{' '}
                  HTML, CSS, JavaScript, and in-browser SQL queries run directly inside your
                  browser. Code submitted for C, C++, Java, Python, PHP, Go, Rust, or C# execution
                  is sent to our backend sandbox endpoint, compiled and executed inside an isolated
                  temporary directory, and removed immediately after execution finishes.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">
                    AI Coding Agent &amp; Ask AI Helper:
                  </strong>{' '}
                  Common greetings and platform/coding questions are answered locally from built-in
                  offline data. When live AI processing is enabled, your prompt or code question is
                  processed server-side through the Google Gemini API solely to generate your answer
                  or code output.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">
                    Contact Form Submissions (Web3Forms):
                  </strong>{' '}
                  When you submit the Contact Us form, your full name, email address, topic, and
                  message are transmitted securely via{' '}
                  <strong className="text-slate-900 dark:text-white">Web3Forms</strong> to our
                  support inbox (<code>{SUPPORT_EMAIL}</code>) solely to read and reply to your
                  request.
                </li>
              </ul>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                3. Google AdSense &amp; Third-Party Advertising
              </h2>
              <p>
                Codevaible may display third-party advertisements, including{' '}
                <strong className="text-slate-900 dark:text-white">Google AdSense</strong>, so
                that coding lessons, the online compiler, quizzes, and games remain free to use.
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  Third-party vendors, including Google, use cookies (such as the DoubleClick DART
                  cookie) to serve ads based on a user&apos;s prior visits to{' '}
                  <code>https://codevaible.in</code> or other websites on the Internet.
                </li>
                <li>
                  Google&apos;s use of advertising cookies enables Google and its partners to serve
                  ads to users based on their visit to Codevaible and/or other sites across the web.
                </li>
                <li>
                  Codevaible does not control third-party advertiser cookies. You may opt out of
                  personalized advertising anytime by visiting{' '}
                  <a
                    href="https://adssettings.google.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-600 dark:text-indigo-400 underline hover:text-indigo-500"
                  >
                    Google Ads Settings
                  </a>{' '}
                  or{' '}
                  <a
                    href="https://www.aboutads.info/choices/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-600 dark:text-indigo-400 underline hover:text-indigo-500"
                  >
                    www.aboutads.info/choices
                  </a>
                  .
                </li>
              </ul>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                4. Server Log Files
              </h2>
              <p>
                Like standard web hosting platforms, our server infrastructure logs basic technical
                request information (such as IP address, browser user-agent, requested path,
                timestamp, and HTTP status) for reliability, rate limiting, and security protection.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                5. Children&apos;s Privacy (COPPA)
              </h2>
              <p>
                Codevaible does not knowingly collect personally identifiable information from
                children under the age of 13. If a parent or guardian believes a child has submitted
                personal information through optional registration or the contact form, please email{' '}
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="text-indigo-600 dark:text-indigo-400 underline"
                >
                  {SUPPORT_EMAIL}
                </a>{' '}
                for prompt removal.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                6. Your Data Rights (GDPR, CCPA &amp; India DPDP Act)
              </h2>
              <p>
                You may clear your locally stored progress anytime through your browser settings,
                opt out of personalized ads via Google Ads Settings, or email{' '}
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="text-indigo-600 dark:text-indigo-400 underline"
                >
                  {SUPPORT_EMAIL}
                </a>{' '}
                to request access to, correction of, or deletion of any account or support data.
              </p>
            </section>
          </>
        )}

        {docType === 'terms' && (
          <>
            <section className="space-y-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                1. Acceptance of Terms
              </h2>
              <p>
                By accessing or using{' '}
                <strong className="text-slate-900 dark:text-white">https://codevaible.in</strong>{' '}
                (&quot;Codevaible&quot;), including its tutorials, HTML/DSA references, Code Lab
                compiler, AI tools, 30-second course quizzes, and Game Zone, you agree to comply
                with these Terms &amp; Conditions.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                2. Acceptable Use of Code Lab &amp; Platform Services
              </h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  Code Lab and our execution endpoints are strictly for educational coding, testing,
                  and debugging.
                </li>
                <li>
                  You must NOT submit malware, crypto-miners, infinite fork bombs, network scanners,
                  denial-of-service payloads, or scripts designed to probe or overload server
                  resources.
                </li>
                <li>
                  Automated scraping, quiz/reward manipulation, or bypassing rate limits on AI and
                  compiler APIs is prohibited and may result in blocked access.
                </li>
              </ul>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                3. Intellectual Property &amp; Your Code
              </h2>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong className="text-slate-900 dark:text-white">Codevaible Materials:</strong>{' '}
                  The Codevaible brand name, logo, UI layout, lesson text, quizzes, and game
                  challenges are owned by Codevaible and may not be redistributed or resold as a
                  competing platform without permission.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">User-Written Code:</strong>{' '}
                  You retain full ownership of all original code, HTML/CSS/JavaScript files, and
                  projects you write or export in Code Lab.
                </li>
              </ul>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                4. Optional Accounts &amp; Guest Usage
              </h2>
              <p>
                Registration is optional. Guest users rely on browser storage, which clears if
                browser site data is wiped. Users who sign in to sync progress are responsible for
                maintaining the security of their account credentials.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                5. Advertisements &amp; External Websites
              </h2>
              <p>
                Codevaible may display ads served by Google AdSense or other advertising networks and
                link to third-party resources. Codevaible does not control or warrant products,
                services, or content on external advertiser or linked websites.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                6. Limitation of Liability &amp; Changes
              </h2>
              <p>
                Codevaible is provided &quot;as is&quot; and &quot;as available&quot; without
                warranties of uninterrupted uptime. Please export important Code Lab projects using
                the Download button. We may update these Terms at any time, and continued use of the
                site indicates acceptance of the revised Terms.
              </p>
            </section>
          </>
        )}

        {docType === 'cookies' && (
          <>
            <section className="space-y-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                1. Cookies &amp; Browser Storage Used by Codevaible
              </h2>
              <p>
                Codevaible uses small browser cookies and Web Storage (<code>localStorage</code> and{' '}
                <code>sessionStorage</code>) to keep the site functional without forcing login,
                remember your theme, and support third-party advertising.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                2. Specific Storage &amp; Cookie Categories
              </h2>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong className="text-slate-900 dark:text-white">
                    Essential Functional Storage:
                  </strong>{' '}
                  Stores your chosen light/dark theme (<code>codevaible-theme</code>), Code Lab
                  project files, quiz/game progress, XP, and Ask AI widget visibility state so the
                  platform works smoothly as a guest.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">
                    Authentication Cookies &amp; Tokens (Only When Signed In):
                  </strong>{' '}
                  Used by Firebase Authentication / session handlers strictly when you choose to log
                  in to keep your session secure.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">
                    Advertising Cookies (Google AdSense):
                  </strong>{' '}
                  When ads are active on Codevaible, Google and its advertising partners place
                  cookies (including the DoubleClick cookie) to deliver relevant ads based on prior
                  browsing visits, prevent repeated identical ads, and measure ad clicks/views.
                </li>
              </ul>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                3. How to Control or Opt Out
              </h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  Disable personalized ads from Google via{' '}
                  <a
                    href="https://adssettings.google.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-600 dark:text-indigo-400 underline hover:text-indigo-500"
                  >
                    Google Ads Settings
                  </a>
                  .
                </li>
                <li>
                  Manage broader ad-network preferences via{' '}
                  <a
                    href="https://www.aboutads.info/choices/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-600 dark:text-indigo-400 underline hover:text-indigo-500"
                  >
                    www.aboutads.info/choices
                  </a>
                  .
                </li>
                <li>
                  Block or delete cookies and site storage directly inside Chrome, Firefox, Edge,
                  or Safari privacy settings (clearing site storage will reset unsaved guest
                  progress).
                </li>
              </ul>
            </section>
          </>
        )}

        {docType === 'disclaimer' && (
          <>
            <section className="space-y-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                1. Educational Information Disclaimer
              </h2>
              <p>
                All programming tutorials, HTML reference guides, DSA algorithms, quiz questions,
                and examples on Codevaible (<strong>https://codevaible.in</strong>) are provided
                strictly for educational and learning purposes. While we work to keep explanations
                accurate and current, Codevaible makes no guarantee that every example fits
                production requirements without independent testing.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                2. Code Lab Sandbox &amp; AI Output Disclaimer
              </h2>
              <p>
                Code executed inside Code Lab and code or explanations produced by the Codevaible
                AI Agent or Ask AI Helper are intended as learning aids. You are solely responsible
                for reviewing, securing, and testing any code before running it in production
                applications or commercial environments.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                3. Advertising &amp; Sponsored Placement Disclaimer
              </h2>
              <p>
                Codevaible may display third-party advertisements (such as Google AdSense) to help
                cover server, compiler, and hosting expenses while keeping core learning tools
                free. Advertisements are served by third-party networks and do not represent an
                endorsement, partnership, or guarantee by Codevaible regarding any advertised
                product or service.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                4. External Links
              </h2>
              <p>
                External links included on Codevaible (such as privacy opt-out pages or reference
                links) lead to third-party sites beyond our control. Codevaible is not responsible
                for the availability, content, or policies of external websites.
              </p>
            </section>
          </>
        )}
      </article>

      {/* Contact Callout */}
      <footer className="mt-4 pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Mail className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-600 dark:text-slate-400">
            <p className="font-semibold text-slate-900 dark:text-white">
              Questions about these policies or advertising on Codevaible?
            </p>
            <p className="mt-0.5">
              Email us at{' '}
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="text-indigo-600 dark:text-indigo-400 underline"
              >
                {SUPPORT_EMAIL}
              </a>{' '}
              or send a message through our Contact page.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('#/contact')}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition shrink-0"
        >
          Contact Support
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </footer>
    </div>
  );
};
