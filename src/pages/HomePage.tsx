import React, { useState, useEffect, useCallback } from 'react';
import {
  Play,
  Terminal,
  CheckCircle2,
  ArrowRight,
  Code2,
  Flame,
  Laptop,
  BookOpen,
  Network,
  Sliders,
  AlertTriangle,
  ExternalLink,
} from 'lucide-react';
import { lessonService } from '../services/lessonService';
import { executionService } from '../services/executionService';
import { toCrawlableHref } from '../services/seoService';
import {
  getCachedCmsBootstrap,
  subscribeCmsBootstrap,
  type PublicCmsBootstrap,
} from '../services/cmsService';
import { DEFAULT_HOMEPAGE_CONTENT } from '../server/data/defaultCms';
import { ConsoleOutputMessage } from '../types';
import { LanguageIcon } from '../components/LanguageIcon';
import { HeroAdBanner, usePublicHeroAds } from '../components/HeroAdBanner';

interface HomePageProps {
  onNavigate: (route: string) => void;
}

const DRAFT_HANDOFF_KEY = 'codevaible-draft-handoff';

const INITIAL_HERO_HTML = `<h1>Hello Codevaible</h1>
<p>Edit HTML, CSS, or JS tabs above and press Run.</p>
<button id="demoBtn" class="demo-btn">
  Run Interactive Action
</button>`;

const INITIAL_HERO_CSS = `.demo-btn {
  padding: 10px 18px;
  background: #4f46e5;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  font-weight: 600;
  cursor: pointer;
}
.demo-btn:hover {
  background: #4338ca;
}`;

const INITIAL_HERO_JS = `const btn = document.getElementById("demoBtn");
if (btn) {
  btn.onclick = function () {
    this.innerText = "Running Live in Codevaible";
    this.style.background = "#059669";
  };
}`;

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const [cmsData, setCmsData] = useState<PublicCmsBootstrap | null>(() => getCachedCmsBootstrap());
  const heroAds = usePublicHeroAds();
  const [heroAdDismissed, setHeroAdDismissed] = useState(false);

  useEffect(() => {
    return subscribeCmsBootstrap((data) => setCmsData(data));
  }, []);

  const showHeroAd = heroAds.length > 0 && !heroAdDismissed;
  const hp = cmsData?.homepage || DEFAULT_HOMEPAGE_CONTENT;
  const activeAnnouncement = cmsData?.announcements?.find(
    (a) => a.placement === 'homepage' || a.placement === 'both'
  );

  // Hero interactive multi-file Code Lab preview state
  const [heroFiles, setHeroFiles] = useState<{
    'index.html': string;
    'styles.css': string;
    'script.js': string;
  }>({
    'index.html': INITIAL_HERO_HTML,
    'styles.css': INITIAL_HERO_CSS,
    'script.js': INITIAL_HERO_JS,
  });
  const [activeFileTab, setActiveFileTab] = useState<'index.html' | 'styles.css' | 'script.js'>('index.html');
  const [heroCompiled, setHeroCompiled] = useState('');

  // Quick Code Lab section state
  const [quickLang, setQuickLang] = useState<'html' | 'javascript' | 'sql' | 'python'>('html');
  const [quickCode, setQuickCode] = useState(`<!-- Codevaible Fast HTML5 Canvas -->
<div style="text-align: center; padding: 24px; font-family: sans-serif;">
  <h2 style="color: #4338ca; margin-bottom: 8px;">Interactive Browser Lab</h2>
  <p id="evtOut" style="color: #475569; font-size: 14px;">Edit this markup and press Run or Ctrl+Enter.</p>
  <button style="background: #4f46e5; color: white; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer;" onclick="document.getElementById('evtOut').innerText = 'Codevaible Lab updated live!'">
    Update Text
  </button>
</div>`);
  const [quickPreview, setQuickPreview] = useState('');
  const [quickConsole, setQuickConsole] = useState<ConsoleOutputMessage[]>([]);
  const [quickStatus, setQuickStatus] = useState<'ready' | 'running' | 'error'>('ready');

  const compileHeroFiles = useCallback(
    (filesState = heroFiles) => {
      const bundled = executionService.bundleWebProject([
        { name: 'index.html', content: filesState['index.html'] },
        { name: 'styles.css', content: filesState['styles.css'] },
        { name: 'script.js', content: filesState['script.js'] },
      ]);
      setHeroCompiled(bundled.compiledHtml || '');
    },
    [heroFiles]
  );

  useEffect(() => {
    compileHeroFiles({
      'index.html': INITIAL_HERO_HTML,
      'styles.css': INITIAL_HERO_CSS,
      'script.js': INITIAL_HERO_JS,
    });

    const quickBundled = executionService.bundleWebProject([
      { name: 'index.html', content: quickCode },
    ]);
    setQuickPreview(quickBundled.compiledHtml || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleHeroFileChange = (value: string) => {
    setHeroFiles((prev) => ({
      ...prev,
      [activeFileTab]: value,
    }));
  };

  const handleOpenHeroInCodeLab = () => {
    try {
      sessionStorage.setItem(
        DRAFT_HANDOFF_KEY,
        JSON.stringify({
          title: 'Hero Starter Sandbox',
          language: 'html',
          files: [
            { name: 'index.html', language: 'html', content: heroFiles['index.html'], isEntry: true },
            { name: 'styles.css', language: 'css', content: heroFiles['styles.css'] },
            { name: 'script.js', language: 'javascript', content: heroFiles['script.js'] },
          ],
        })
      );
      onNavigate('#/code-lab?draft=1');
    } catch {
      onNavigate('#/code-lab');
    }
  };

  const handleOpenQuickInCodeLab = () => {
    try {
      if (quickLang === 'html' || quickLang === 'javascript') {
        const htmlContent =
          quickLang === 'html'
            ? quickCode
            : `<div id="app" style="font-family: sans-serif; padding: 20px;">\n  <h2>JavaScript Sandbox Output</h2>\n  <p>Open the Console tab below to inspect logged results.</p>\n</div>`;
        const jsContent = quickLang === 'javascript' ? quickCode : '';
        sessionStorage.setItem(
          DRAFT_HANDOFF_KEY,
          JSON.stringify({
            title: quickLang === 'javascript' ? 'JavaScript Quick Lab' : 'HTML Quick Lab',
            language: 'html',
            files: [
              { name: 'index.html', language: 'html', content: htmlContent, isEntry: true },
              { name: 'styles.css', language: 'css', content: '' },
              { name: 'script.js', language: 'javascript', content: jsContent },
            ],
          })
        );
        onNavigate('#/code-lab?draft=1');
        return;
      }
    } catch {
      // Fallback to default Code Lab route
    }
    onNavigate('#/code-lab');
  };

  const handleQuickRun = async () => {
    setQuickStatus('running');
    setQuickConsole([]);

    if (quickLang === 'html' || quickLang === 'javascript') {
      const codeToRun =
        quickLang === 'javascript'
          ? `<div style="font-family: ui-monospace, monospace; padding: 16px; color: #0f172a; font-size: 13px;">
              <div style="font-weight: 600; margin-bottom: 8px; color: #4338ca;">JavaScript Console Output</div>
              <pre id="js-out" style="margin: 0; white-space: pre-wrap; line-height: 1.5;"></pre>
            </div>
            <script>
              (function() {
                const out = document.getElementById('js-out');
                const origLog = console.log;
                console.log = function(...args) {
                  out.textContent += args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ') + '\\n';
                  origLog.apply(console, args);
                };
                try {
                  ${quickCode}
                } catch (e) {
                  out.style.color = '#dc2626';
                  out.textContent = 'Error: ' + e.message + '\\nCheck syntax, variable names, or missing quotes/parentheses.';
                }
              })();
            </script>`
          : quickCode;
      const bundled = executionService.bundleWebProject([
        { name: 'index.html', content: codeToRun },
      ]);
      setQuickPreview(bundled.compiledHtml || '');
      setQuickConsole(bundled.messages);
      setQuickStatus(bundled.success ? 'ready' : 'error');
    } else if (quickLang === 'sql') {
      const res = await executionService.executeSql(quickCode);
      setQuickConsole(res.messages);
      setQuickStatus(res.success ? 'ready' : 'error');

      if (res.sqlResult && res.sqlResult.columns.length > 0) {
        const cols = res.sqlResult.columns;
        const rows = res.sqlResult.rows;
        const htmlTable = `
          <div style="font-family: ui-monospace, monospace; font-size: 13px; padding: 16px;">
            <div style="margin: 0 0 12px 0; color: #0284c7; font-weight: 600;">SQL Query Result (${rows.length} rows)</div>
            <table border="1" cellpadding="8" style="border-collapse: collapse; width: 100%; border-color: #cbd5e1;">
              <tr style="background: #f1f5f9; text-align: left;">
                ${cols.map((c) => `<th>${c}</th>`).join('')}
              </tr>
              ${rows
                .map(
                  (r) =>
                    `<tr>${cols
                      .map((c) => `<td>${r[c] !== null && r[c] !== undefined ? r[c] : 'NULL'}</td>`)
                      .join('')}</tr>`
                )
                .join('')}
            </table>
          </div>
        `;
        setQuickPreview(htmlTable);
      } else {
        const msgHtml = res.messages
          .map(
            (m) =>
              `<div style="margin-bottom: 6px; color: ${m.type === 'error' ? '#dc2626' : '#0f172a'};">${m.text}</div>`
          )
          .join('');
        setQuickPreview(
          `<div style="font-family: ui-monospace, monospace; font-size: 13px; padding: 16px;">${msgHtml}</div>`
        );
      }
    } else if (quickLang === 'python') {
      const res = await executionService.executePython(quickCode);
      setQuickConsole(res.messages);
      setQuickStatus(res.success ? 'ready' : 'error');
      const outputHtml = `
        <div style="font-family: ui-monospace, monospace; font-size: 13px; padding: 16px; background: #090d16; color: #e2e8f0; min-height: 100%; box-sizing: border-box;">
          <p style="color: #94a3b8; margin: 0 0 10px 0;">$ python main.py</p>
          ${res.messages
            .map(
              (m) =>
                `<div style="margin-bottom: 6px; color: ${
                  m.type === 'error' ? '#f87171' : '#38bdf8'
                };">${m.text}</div>`
            )
            .join('')}
        </div>
      `;
      setQuickPreview(outputHtml);
    }
  };

  const handleSwitchQuickLang = (lang: 'html' | 'javascript' | 'sql' | 'python') => {
    setQuickLang(lang);
    setQuickConsole([]);
    setQuickStatus('ready');
    if (lang === 'html') {
      setQuickCode(`<h2>Hello Codevaible</h2>\n<p id="msg">HTML gives structure to the modern web.</p>\n<button style="padding: 8px 14px; background: #4f46e5; color: #fff; border: 0; border-radius: 6px; cursor: pointer;" onclick="document.getElementById('msg').innerText = 'HTML button clicked!'">Run Action</button>`);
    } else if (lang === 'javascript') {
      setQuickCode(`// JavaScript ES6+ in Codevaible\nconst scores = [85, 92, 98, 79];\nconst total = scores.reduce((a, b) => a + b, 0);\nconst average = total / scores.length;\nconsole.log("Scores:", scores);\nconsole.log("Average score:", average);`);
    } else if (lang === 'sql') {
      setQuickCode(`SELECT id, name, track, xp FROM students WHERE xp > 1000 ORDER BY xp DESC;`);
    } else if (lang === 'python') {
      setQuickCode(`student = "Aarav"\nxp = 1250\nprint(f"Learner {student} has achieved {xp} total XP on Codevaible!")\nprint("Skills unlocked: HTML, CSS, JavaScript, SQL")`);
    }
  };

  const FEATURE_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
    Laptop,
    BookOpen,
    Code2,
    Flame,
  };
  const FEATURE_ACCENTS = [
    'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
    'bg-blue-500/10 text-blue-600 dark:text-blue-400',
    'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  ];

  const publishedCourses =
    cmsData?.courses && cmsData.courses.length > 0
      ? lessonService.getLanguages().slice(0, 6)
      : lessonService.getLanguages().slice(0, 6);

  const bannerEnabled = Boolean(
    (hp.homepageAnnouncement?.enabled && hp.homepageAnnouncement.text) || activeAnnouncement
  );
  const bannerBadge = hp.homepageAnnouncement?.enabled
    ? hp.homepageAnnouncement.badge
    : activeAnnouncement?.badgeText || 'Update';
  const bannerText = hp.homepageAnnouncement?.enabled
    ? hp.homepageAnnouncement.text
    : activeAnnouncement
    ? `${activeAnnouncement.title}: ${activeAnnouncement.message}`
    : '';
  const bannerCtaText = hp.homepageAnnouncement?.enabled
    ? hp.homepageAnnouncement.ctaText
    : activeAnnouncement?.ctaLabel || '';
  const bannerCtaUrl = hp.homepageAnnouncement?.enabled
    ? hp.homepageAnnouncement.ctaUrl
    : activeAnnouncement?.ctaUrl || '#/learn';

  return (
    <div className="flex flex-col min-h-screen bg-[#fafbfc] dark:bg-[#090d16]">
      {bannerEnabled && bannerText && (
        <div className="bg-indigo-600 text-white px-4 py-2.5 text-xs">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-2 text-center">
            {bannerBadge && (
              <span className="px-2 py-0.5 rounded bg-white/20 font-bold uppercase tracking-wider text-[10px]">
                {bannerBadge}
              </span>
            )}
            <span className="font-medium">{bannerText}</span>
            {bannerCtaText && (
              <a
                href={bannerCtaUrl.startsWith('https://') ? bannerCtaUrl : toCrawlableHref(bannerCtaUrl)}
                onClick={(e) => {
                  if (!bannerCtaUrl.startsWith('https://')) {
                    e.preventDefault();
                    onNavigate(bannerCtaUrl);
                  }
                }}
                className="underline font-bold hover:text-indigo-100"
              >
                {bannerCtaText}
              </a>
            )}
          </div>
        </div>
      )}

      {/* 1. HERO SECTION */}
      <section className="relative pt-12 pb-20 lg:pt-16 lg:pb-24 overflow-hidden border-b border-slate-200/70 dark:border-slate-800/70">
        <div
          className={`mx-auto px-4 sm:px-6 lg:px-8 ${
            showHeroAd ? 'max-w-[1600px]' : 'max-w-7xl'
          }`}
        >
          <div className={showHeroAd ? 'flex flex-col xl:flex-row xl:items-center gap-8 2xl:gap-10' : ''}>
            {/* Left-Side Admin-Uploaded Course Ad Rail (Desktop xl+, never overlaps hero text) */}
            {showHeroAd && (
              <aside
                aria-label="Featured Course Promotion"
                className="hidden xl:flex xl:w-[220px] 2xl:w-[260px] shrink-0 items-center justify-center pt-10"
              >
                <HeroAdBanner
                  banners={heroAds}
                  onNavigate={onNavigate}
                  onDismiss={() => setHeroAdDismissed(true)}
                />
              </aside>
            )}

            <div className={`grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center ${showHeroAd ? 'flex-1 min-w-0' : ''}`}>
              {/* Left Hero Content */}
              <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
              <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 tracking-wide">
                {hp.hero.eyebrow}
              </p>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-slate-900 dark:text-white leading-[1.08] text-balance">
                {hp.hero.headingPrefix}{' '}
                <span className="bg-gradient-to-r from-indigo-600 via-indigo-500 to-violet-600 bg-clip-text text-transparent">
                  {hp.hero.headingHighlight}
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mx-auto lg:mx-0">
                {hp.hero.description}
              </p>

              {/* CTA Hierarchy: One dominant primary CTA + clean secondary actions */}
              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 pt-2">
                <a
                  href={toCrawlableHref(hp.hero.primaryCtaUrl || '#/learn')}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(hp.hero.primaryCtaUrl || '#/learn');
                  }}
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-md shadow-indigo-500/20 transition-all hover:scale-[1.01] active:scale-[0.99] no-underline whitespace-nowrap"
                >
                  {hp.hero.primaryCtaText}
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </a>

                <a
                  href={toCrawlableHref(hp.hero.secondaryCtaUrl || '#/code-lab')}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(hp.hero.secondaryCtaUrl || '#/code-lab');
                  }}
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm border border-slate-200 dark:border-slate-700 transition-all no-underline whitespace-nowrap"
                >
                  <Code2 className="w-4 h-4 text-indigo-500 shrink-0" />
                  {hp.hero.secondaryCtaText}
                </a>

                <a
                  href={toCrawlableHref(hp.hero.tertiaryCtaUrl || '#/dsa')}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(hp.hero.tertiaryCtaUrl || '#/dsa');
                  }}
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 font-semibold text-sm transition no-underline whitespace-nowrap"
                >
                  <Network className="w-4 h-4 shrink-0" />
                  {hp.hero.tertiaryCtaText}
                </a>
              </div>

              {/* Clean Trust Indicators */}
              <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
                {(hp.hero.trustBadges || []).map((badge) => (
                  <span key={badge} className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" /> {badge}
                  </span>
                ))}
              </div>
            </div>

            {/* Right: INTERACTIVE MULTI-FILE CODE LAB PREVIEW */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-slate-800 bg-[#090d16] shadow-2xl shadow-indigo-950/25 overflow-hidden">
                {/* IDE Window Bar */}
                <div className="flex items-center justify-between px-4 py-3 bg-[#0d121f] border-b border-slate-800 gap-2">
                  <span className="text-xs font-semibold text-slate-300 font-mono flex items-center gap-2 truncate">
                    <Terminal className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                    <span className="truncate">Codevaible Interactive Preview</span>
                  </span>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleOpenHeroInCodeLab}
                      className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition"
                      title="Open these files inside full Code Lab IDE"
                    >
                      <span>Full IDE</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => compileHeroFiles()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-semibold transition shadow-xs"
                      title="Run code (Ctrl+Enter)"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" />
                      <span>Run</span>
                    </button>
                  </div>
                </div>

                {/* Editor & File Explorer Split */}
                <div className="grid grid-cols-1 sm:grid-cols-12 border-b border-slate-800 min-h-[224px]">
                  <div className="sm:col-span-4 bg-[#070b13] border-b sm:border-b-0 sm:border-r border-slate-800 p-3 select-none">
                    <p className="text-[11px] font-semibold text-slate-400 mb-2">Project Files</p>
                    <div className="flex sm:flex-col gap-1 overflow-x-auto text-xs font-mono">
                      {(['index.html', 'styles.css', 'script.js'] as const).map((fileName) => {
                        const langIcon =
                          fileName === 'index.html'
                            ? 'html'
                            : fileName === 'styles.css'
                            ? 'css'
                            : 'javascript';
                        const isActive = activeFileTab === fileName;
                        return (
                          <button
                            type="button"
                            key={fileName}
                            onClick={() => setActiveFileTab(fileName)}
                            className={`sm:w-full text-left px-2.5 py-2 rounded-lg transition flex items-center gap-2 shrink-0 ${
                              isActive
                                ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 font-semibold'
                                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                            }`}
                          >
                            <LanguageIcon id={langIcon} size={14} />
                            <span className="truncate">{fileName}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Code Editor */}
                  <div className="sm:col-span-8 p-3 font-mono text-xs overflow-auto bg-[#0d121f]">
                    <div className="flex items-center justify-between text-[11px] text-slate-400 pb-2 mb-2 border-b border-slate-800">
                      <label htmlFor="hero-ide-editor" className="font-semibold text-slate-300">
                        {activeFileTab}
                      </label>
                      <span className="text-slate-400">Ctrl+Enter to Run</span>
                    </div>
                    <textarea
                      id="hero-ide-editor"
                      value={heroFiles[activeFileTab]}
                      onChange={(e) => handleHeroFileChange(e.target.value)}
                      onKeyDown={(e) => {
                        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                          e.preventDefault();
                          compileHeroFiles();
                        }
                      }}
                      spellCheck={false}
                      className="w-full h-36 bg-transparent text-slate-200 font-mono text-xs resize-none outline-none leading-relaxed"
                    />
                  </div>
                </div>

                {/* Bottom: LIVE PREVIEW output */}
                <div className="bg-slate-950 p-3">
                  <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-800/80 text-[11px] font-mono text-slate-400">
                    <span className="font-semibold text-slate-300">Live Preview</span>
                    <span className="text-emerald-400 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Sandbox ready
                    </span>
                  </div>
                  <div className="h-28 bg-white rounded-lg overflow-hidden border border-slate-700">
                    <iframe
                      srcDoc={heroCompiled}
                      title="Hero Live Output"
                      loading="lazy"
                      sandbox="allow-scripts allow-modals"
                      className="w-full h-full border-none"
                    />
                  </div>
                </div>
              </div>
            </div>
            </div>
          </div>

          {/* Mobile & Tablet Course Ad Banner (screens below xl) */}
          {showHeroAd && (
            <div className="xl:hidden mt-10 flex justify-center">
              <HeroAdBanner
                banners={heroAds}
                onNavigate={onNavigate}
                onDismiss={() => setHeroAdDismissed(true)}
              />
            </div>
          )}
        </div>
      </section>

      {/* 1.5. DSA WITH HTML FEATURED SECTION */}
      <section className="py-14 bg-gradient-to-b from-slate-50 to-white dark:from-[#090d16] dark:to-[#070a12] border-b border-slate-200/70 dark:border-slate-800/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl p-8 sm:p-10 bg-gradient-to-br from-indigo-950 via-slate-900 to-indigo-900 text-white border border-indigo-700/50 shadow-xl relative overflow-hidden flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="space-y-4 max-w-2xl relative z-10">
              <p className="text-xs font-semibold text-indigo-300 flex items-center gap-1.5">
                <Network className="w-3.5 h-3.5" />
                <span>{hp.dsaSpotlight.eyebrow}</span>
              </p>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight leading-tight text-balance">
                {hp.dsaSpotlight.heading}
              </h2>
              <p className="text-sm sm:text-base text-indigo-100/90 leading-relaxed font-normal">
                {hp.dsaSpotlight.description}
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-indigo-200">
                {(hp.dsaSpotlight.highlights || []).map((item, idx) => (
                  <React.Fragment key={item}>
                    {idx > 0 && <span aria-hidden="true">·</span>}
                    <span>{item}</span>
                  </React.Fragment>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col gap-3 w-full lg:w-auto relative z-10 shrink-0">
              <a
                href={toCrawlableHref(hp.dsaSpotlight.primaryCtaUrl || '#/dsa')}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(hp.dsaSpotlight.primaryCtaUrl || '#/dsa');
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-white text-indigo-950 hover:bg-indigo-50 font-bold text-sm shadow-md transition no-underline whitespace-nowrap"
              >
                <span>{hp.dsaSpotlight.primaryCtaText}</span>
                <ArrowRight className="w-4 h-4 text-indigo-600" />
              </a>
              <a
                href={toCrawlableHref(hp.dsaSpotlight.secondaryCtaUrl || '#/dsa-questions')}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(hp.dsaSpotlight.secondaryCtaUrl || '#/dsa-questions');
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-indigo-800/60 hover:bg-indigo-800 text-white font-semibold text-sm border border-indigo-600/50 transition no-underline whitespace-nowrap"
              >
                <Sliders className="w-4 h-4" />
                <span>{hp.dsaSpotlight.secondaryCtaText}</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 2. POPULAR LANGUAGES SECTION */}
      <section className="py-16 bg-white dark:bg-[#070a12] border-b border-slate-200/70 dark:border-slate-800/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight text-balance">
                {hp.tracksSection.heading}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-2">
                {hp.tracksSection.subheading}
              </p>
            </div>
            <a
              href={toCrawlableHref(hp.tracksSection.ctaUrl || '#/learn')}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(hp.tracksSection.ctaUrl || '#/learn');
              }}
              className="text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 flex items-center gap-1.5 no-underline whitespace-nowrap shrink-0"
            >
              {hp.tracksSection.ctaText}
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {publishedCourses.map((lang) => (
              <div
                key={lang.id}
                className="group relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 hover:shadow-md hover:border-indigo-400/60 dark:hover:border-indigo-600/60 transition-all duration-200 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div
                      style={{ backgroundColor: `${lang.color}15`, borderColor: `${lang.color}30` }}
                      className="w-12 h-12 rounded-xl flex items-center justify-center border"
                    >
                      <LanguageIcon id={lang.id} size={28} />
                    </div>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>{lang.difficulty}</span>
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      <span>{lang.lessonCount} Lessons</span>
                    </div>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                    {lang.name}
                  </h3>

                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed line-clamp-2">
                    {lang.shortDesc}
                  </p>
                </div>

                <div className="pt-5 mt-5 border-t border-slate-100 dark:border-slate-800">
                  <a
                    href={toCrawlableHref(`#/learn/${lang.id}`)}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(`#/learn/${lang.id}`);
                    }}
                    className="w-full min-h-[40px] py-2 px-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 hover:bg-indigo-600 hover:text-white dark:hover:bg-indigo-600 text-slate-800 dark:text-slate-200 font-semibold text-xs transition duration-150 flex items-center justify-center gap-2 no-underline"
                  >
                    Start Learning
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. QUICK CODE LAB SECTION */}
      <section className="py-16 bg-[#f8fafc] dark:bg-[#090d16] border-b border-slate-200/70 dark:border-slate-800/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight text-balance">
              {hp.quickLabSection.heading}
            </h2>
            <p className="text-base text-slate-600 dark:text-slate-400 mt-2">
              {hp.quickLabSection.subheading}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d121f] shadow-lg overflow-hidden">
            {/* Quick Lab Toolbar */}
            <div className="flex flex-wrap items-center justify-between p-3.5 bg-slate-100 dark:bg-[#090d16] border-b border-slate-200 dark:border-slate-800 gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto" role="tablist" aria-label="Quick Code Lab Languages">
                {(['html', 'javascript', 'sql', 'python'] as const).map((lang) => (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={quickLang === lang}
                    key={lang}
                    onClick={() => handleSwitchQuickLang(lang)}
                    className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 ${
                      quickLang === lang
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <LanguageIcon id={lang} size={14} />
                    <span>
                      {lang === 'javascript' ? 'JavaScript' : lang === 'sql' ? 'SQL' : lang.toUpperCase()}
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleQuickRun}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-semibold text-xs shadow-xs transition whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>Run Code</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenQuickInCodeLab}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition whitespace-nowrap"
                >
                  <span>Open in Full IDE</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Split Editor and Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 min-h-[320px]">
              <div className="p-4 bg-[#090d16] text-slate-100 font-mono text-xs flex flex-col justify-between">
                <label htmlFor="quick-lab-editor" className="sr-only">
                  Quick Code Lab Editor
                </label>
                <textarea
                  id="quick-lab-editor"
                  value={quickCode}
                  onChange={(e) => setQuickCode(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      e.preventDefault();
                      handleQuickRun();
                    }
                  }}
                  spellCheck={false}
                  className="w-full h-64 bg-transparent outline-none resize-none font-mono text-xs leading-relaxed"
                />
                <div className="text-[11px] text-slate-400 pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                  <span>Tip: Press Ctrl+Enter or Run Code to execute.</span>
                  <span className="text-slate-500 uppercase">{quickLang}</span>
                </div>
              </div>

              {/* Right Output View */}
              <div className="p-4 bg-white dark:bg-[#070b13] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <span>Live Output</span>
                    {quickStatus === 'error' ? (
                      <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-bold text-[11px]">
                        <AlertTriangle className="w-3.5 h-3.5" /> Needs Fix
                      </span>
                    ) : quickStatus === 'running' ? (
                      <span className="text-indigo-600 dark:text-indigo-400 font-bold text-[11px]">
                        Running...
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold text-[11px]">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Ready
                      </span>
                    )}
                  </div>
                  <div className="h-56 bg-slate-50 dark:bg-[#090d16] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                    <iframe
                      srcDoc={quickPreview}
                      title="Quick Code Lab Preview"
                      loading="lazy"
                      sandbox="allow-scripts allow-modals"
                      className="w-full h-full border-none"
                    />
                  </div>
                  {quickConsole.some((m) => m.type === 'error') && (
                    <div className="mt-2 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        {quickConsole.find((m) => m.type === 'error')?.text}
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-2 text-right">
                  <button
                    type="button"
                    onClick={handleOpenQuickInCodeLab}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    <span>Continue this snippet in Full Code Lab</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. WHY CODEVAIBLE */}
      <section className="py-20 bg-white dark:bg-[#070a12] border-b border-slate-200/70 dark:border-slate-800/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight text-balance">
              {hp.whySection.heading}
            </h2>
            <p className="text-base text-slate-600 dark:text-slate-400 mt-2">
              {hp.whySection.subheading}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {hp.whySection.features.map((feat, idx) => {
              const Icon = FEATURE_ICON_MAP[feat.icon] || Laptop;
              const accentClass = FEATURE_ACCENTS[idx % FEATURE_ACCENTS.length];
              return (
                <div
                  key={feat.id}
                  className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${accentClass}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
                    {feat.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {feat.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. HOW IT WORKS */}
      <section className="py-20 bg-[#fafbfc] dark:bg-[#090d16] border-b border-slate-200/70 dark:border-slate-800/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight text-balance">
              {hp.howItWorksSection.heading}
            </h2>
            <p className="text-base text-slate-600 dark:text-slate-400 mt-2">
              {hp.howItWorksSection.subheading}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 relative">
            {hp.howItWorksSection.steps.map((step) => (
              <div
                key={step.id}
                className="flex flex-col items-start p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              >
                <span className="text-3xl font-black text-indigo-600/30 dark:text-indigo-400/25 font-mono mb-2 tabular-nums">
                  {step.number}
                </span>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                  {step.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. CTA SECTION */}
      <section className="py-20 bg-gradient-to-b from-white to-indigo-50/50 dark:from-[#090d16] dark:to-[#0d1222]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight text-balance">
            {hp.finalCtaSection.heading}
          </h2>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-xl mx-auto">
            {hp.finalCtaSection.subheading}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <a
              href={toCrawlableHref(hp.finalCtaSection.primaryCtaUrl || '#/learn')}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(hp.finalCtaSection.primaryCtaUrl || '#/learn');
              }}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-8 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-lg shadow-indigo-500/20 transition no-underline"
            >
              {hp.finalCtaSection.primaryCtaText}
            </a>
            <a
              href={toCrawlableHref(hp.finalCtaSection.secondaryCtaUrl || '#/code-lab')}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(hp.finalCtaSection.secondaryCtaUrl || '#/code-lab');
              }}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-8 py-3 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition no-underline"
            >
              {hp.finalCtaSection.secondaryCtaText}
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};
