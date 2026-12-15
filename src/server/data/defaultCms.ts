import {
  FooterContentRecord,
  GameConfigOverride,
  HomepageContentData,
  NavigationItemRecord,
  SeoOverrideRecord,
} from '../types/cms';
import { GAME_CATALOG } from '../../data/gameCatalog';

export const DEFAULT_HOMEPAGE_CONTENT: HomepageContentData = {
  hero: {
    eyebrow: 'Codevaible Coding Learning Lab · Zero-Setup Browser Workspace',
    headingPrefix: 'Learn Code.',
    headingHighlight: 'Build Real Ideas.',
    description:
      'Skip local compiler setup and fragmented tutorials. Understand concepts clearly, run real code directly in your browser, and ship guided projects step by step.',
    primaryCtaText: 'Start Learning Free',
    primaryCtaUrl: '#/learn',
    secondaryCtaText: 'Open Code Lab',
    secondaryCtaUrl: '#/code-lab',
    tertiaryCtaText: 'DSA Visualizer',
    tertiaryCtaUrl: '#/dsa',
    trustBadges: ['No setup required', 'Instant browser preview', '9 structured tracks'],
    heroImageUrl: '',
  },
  dsaSpotlight: {
    eyebrow: 'Visual Computer Science Track',
    heading: 'DSA with HTML — Learn, Visualize, and Practice',
    description:
      'See how arrays, linked lists, trees, and sorting algorithms actually move step by step using visual HTML diagrams and runnable JavaScript implementations.',
    highlights: ['12 Data Structures', '15 Algorithms', 'Step-by-Step Visualizer'],
    primaryCtaText: 'Launch DSA Lab',
    primaryCtaUrl: '#/dsa',
    secondaryCtaText: 'Practice DSA Q&A',
    secondaryCtaUrl: '#/dsa-questions',
  },
  tracksSection: {
    heading: 'Choose Your Language Track',
    subheading:
      'Pick a track designed around real examples, common beginner pitfalls, and instant practice.',
    ctaText: 'Explore all 9 tracks',
    ctaUrl: '#/learn',
  },
  quickLabSection: {
    heading: 'Code. Run. Learn.',
    subheading:
      'Test HTML, JavaScript, SQL, or Python right here — or transfer your code straight into the full IDE.',
  },
  whySection: {
    heading: 'Why Codevaible?',
    subheading:
      'Built to remove environment setup friction so you spend time writing and understanding code.',
    features: [
      {
        id: 'feat-1',
        icon: 'Laptop',
        title: 'Instant Browser Coding',
        description:
          'Run supported code without fighting local PATH errors, SDK installs, or mismatched toolchains.',
      },
      {
        id: 'feat-2',
        icon: 'BookOpen',
        title: 'Clear Concept Flow',
        description:
          'Every lesson explains what a concept does, why it matters, common mistakes to avoid, and live examples.',
      },
      {
        id: 'feat-3',
        icon: 'Code2',
        title: 'Project-Based Practice',
        description:
          'Turn individual concepts into real projects: portfolios, calculators, todo apps, and database tools.',
      },
      {
        id: 'feat-4',
        icon: 'Flame',
        title: 'Progress Tracking',
        description:
          'Track completed lessons, earn XP across quizzes and games, and save projects across sessions.',
      },
    ],
  },
  howItWorksSection: {
    heading: 'How Codevaible Works',
    subheading: 'From reading your first line of syntax to shipping an interactive web app.',
    steps: [
      {
        id: 'step-1',
        number: '01',
        title: 'Pick a Concept',
        description:
          'Choose HTML, CSS, JS, Python, or SQL. Read what the concept is and why it exists.',
      },
      {
        id: 'step-2',
        number: '02',
        title: 'Predict & Test Live',
        description:
          'Inspect syntax blueprints, modify the live example, and verify output right away.',
      },
      {
        id: 'step-3',
        number: '03',
        title: 'Debug & Practice',
        description:
          'Solve built-in lesson checks, timed quizzes, and Bug Hunter challenges to lock in recall.',
      },
      {
        id: 'step-4',
        number: '04',
        title: 'Build a Project',
        description:
          'Open Code Lab, manage multiple files, test live responsiveness, and export your project.',
      },
    ],
  },
  finalCtaSection: {
    heading: 'Start Building With Codevaible.',
    subheading: 'Learn the fundamentals. Practice your skills. Build something real.',
    primaryCtaText: 'Start Learning Free',
    primaryCtaUrl: '#/learn',
    secondaryCtaText: 'Open Code Lab',
    secondaryCtaUrl: '#/code-lab',
  },
  homepageAnnouncement: {
    enabled: false,
    badge: 'Announcement',
    text: '',
    ctaText: 'Learn more',
    ctaUrl: '#/learn',
  },
};

export const DEFAULT_NAVIGATION_ITEMS: Omit<NavigationItemRecord, 'id'>[] = [
  // Primary Navbar
  { location: 'navbar', label: 'Learn', href: '#/learn', icon: 'BookOpen', highlight: false, sortOrder: 1, isEnabled: true, isExternal: false },
  { location: 'navbar', label: 'Code Lab', href: '#/code-lab', icon: 'Code2', highlight: true, sortOrder: 2, isEnabled: true, isExternal: false },
  { location: 'navbar', label: 'HTML Docs', href: '#/html-reference', icon: 'FileCode', highlight: false, sortOrder: 3, isEnabled: true, isExternal: false },
  { location: 'navbar', label: 'Practice', href: '#/html-practice', icon: 'Terminal', highlight: false, sortOrder: 4, isEnabled: true, isExternal: false },
  { location: 'navbar', label: 'DSA', href: '#/dsa', icon: 'Network', highlight: false, sortOrder: 5, isEnabled: true, isExternal: false },
  { location: 'navbar', label: 'Quizzes', href: '#/quiz', icon: 'CheckSquare', highlight: false, sortOrder: 6, isEnabled: true, isExternal: false },
  { location: 'navbar', label: 'Game Zone', href: '#/game-zone', icon: 'Gamepad2', highlight: false, sortOrder: 7, isEnabled: true, isExternal: false },
  { location: 'navbar', label: 'Projects', href: '#/projects', icon: 'FolderGit2', highlight: false, sortOrder: 8, isEnabled: true, isExternal: false },

  // Footer Column 1: Learn & Reference
  { location: 'footer_learn', label: 'Interactive Courses', href: '#/learn', icon: 'BookOpen', highlight: false, sortOrder: 1, isEnabled: true, isExternal: false },
  { location: 'footer_learn', label: 'HTML5 Tag Reference', href: '#/html-reference', icon: 'FileCode', highlight: false, sortOrder: 2, isEnabled: true, isExternal: false },
  { location: 'footer_learn', label: 'DSA Visualizer', href: '#/dsa', icon: 'Network', highlight: false, sortOrder: 3, isEnabled: true, isExternal: false },
  { location: 'footer_learn', label: 'Cheat Sheets & Roadmaps', href: '#/resources', icon: 'BookOpen', highlight: false, sortOrder: 4, isEnabled: true, isExternal: false },

  // Footer Column 2: Labs & Game Zone
  { location: 'footer_tools', label: 'Online Code Lab IDE', href: '#/code-lab', icon: 'Code2', highlight: false, sortOrder: 1, isEnabled: true, isExternal: false },
  { location: 'footer_tools', label: 'Codevaible AI Agent', href: '#/ai-agent', icon: 'Sparkles', highlight: false, sortOrder: 2, isEnabled: true, isExternal: false },
  { location: 'footer_tools', label: 'Game Zone & Bug Hunter', href: '#/game-zone', icon: 'Gamepad2', highlight: false, sortOrder: 3, isEnabled: true, isExternal: false },
  { location: 'footer_tools', label: 'HTML & CSS Practice', href: '#/html-practice', icon: 'Terminal', highlight: false, sortOrder: 4, isEnabled: true, isExternal: false },
  { location: 'footer_tools', label: 'DSA Interview Q&A', href: '#/dsa-questions', icon: 'HelpCircle', highlight: false, sortOrder: 5, isEnabled: true, isExternal: false },

  // Footer Column 3: Platform
  { location: 'footer_company', label: 'Coding & DSA Quizzes', href: '#/quiz', icon: 'CheckSquare', highlight: false, sortOrder: 1, isEnabled: true, isExternal: false },
  { location: 'footer_company', label: 'Guided Web Projects', href: '#/projects', icon: 'FolderGit2', highlight: false, sortOrder: 2, isEnabled: true, isExternal: false },
  { location: 'footer_company', label: 'About Codevaible', href: '#/about', icon: 'Info', highlight: false, sortOrder: 3, isEnabled: true, isExternal: false },
  { location: 'footer_company', label: 'Contact & Support', href: '#/contact', icon: 'Mail', highlight: false, sortOrder: 4, isEnabled: true, isExternal: false },

  // Footer Legal Bar
  { location: 'footer_legal', label: 'Privacy Policy', href: '#/privacy-policy', icon: 'Shield', highlight: false, sortOrder: 1, isEnabled: true, isExternal: false },
  { location: 'footer_legal', label: 'Terms & Conditions', href: '#/terms-and-conditions', icon: 'FileText', highlight: false, sortOrder: 2, isEnabled: true, isExternal: false },
  { location: 'footer_legal', label: 'Cookie Policy', href: '#/cookie-policy', icon: 'Cookie', highlight: false, sortOrder: 3, isEnabled: true, isExternal: false },
  { location: 'footer_legal', label: 'Disclaimer', href: '#/disclaimer', icon: 'AlertCircle', highlight: false, sortOrder: 4, isEnabled: true, isExternal: false },
];

export const DEFAULT_FOOTER_CONTENT: FooterContentRecord = {
  brandTagline:
    'Learn programming, write code, run projects, and debug real applications — all in one interactive browser lab.',
  editionBadge: 'v2.4 Developer Edition',
  mottoText: 'Learn • Practice • Run • Build',
  copyrightText: '© 2026 Codevaible Coding Learning Lab. All rights reserved.',
  supportEmail: 'unigrova6@gmail.com',
  legalNote: 'Learn Code. Build Real Ideas.',
  socialLinks: [],
};

export const DEFAULT_SEO_OVERRIDES: SeoOverrideRecord[] = [
  {
    routeKey: '/',
    title: 'Codevaible – Interactive Coding Lab, HTML5 & DSA Platform',
    description:
      'Learn HTML, CSS, JavaScript, Python, SQL, and DSA with interactive lessons, live Code Lab compiler, and real-world projects on Codevaible.',
    keywords:
      'Codevaible, coding learning lab, learn HTML5 CSS3, online code editor, live HTML compiler, DSA visualizer, coding projects',
    ogTitle: 'Codevaible – Interactive Coding Lab, HTML5 & DSA Platform',
    ogDescription:
      'Learn HTML, CSS, JavaScript, Python, SQL, and DSA with interactive lessons, live Code Lab compiler, and real-world projects on Codevaible.',
    socialImage: '/assets/aistudio/51df364f-7587-436e-8c6e-7cd13ccd11f6_f68bf07f.jpg',
    canonicalUrl: 'https://codevaible.in/',
    noindex: false,
  },
  {
    routeKey: '/learn',
    title: 'Interactive Coding Courses & Tracks | Codevaible',
    description:
      'Explore structured programming tracks in HTML5, CSS3, JavaScript, Python, SQL, C, C++, and Java with interactive lessons on Codevaible.',
    keywords: 'coding courses, learn python, learn javascript, html5 course, css3 tutorial, c++ tutorial, codevaible',
    ogTitle: 'Interactive Coding Courses & Tracks | Codevaible',
    ogDescription:
      'Explore structured programming tracks in HTML5, CSS3, JavaScript, Python, SQL, C, C++, and Java with interactive lessons on Codevaible.',
    socialImage: '/assets/aistudio/51df364f-7587-436e-8c6e-7cd13ccd11f6_f68bf07f.jpg',
    canonicalUrl: 'https://codevaible.in/learn',
    noindex: false,
  },
  {
    routeKey: '/code-lab',
    title: 'Code Lab – Online HTML & CSS Editor | Codevaible',
    description:
      'Write, preview, and build web pages in Codevaible Code Lab. Features VS Code Monaco editor, HTML5 Emmet snippets, auto-closing tags, and live preview.',
    keywords: 'online code editor, html css editor, code lab, online ide, live html preview, emmet editor, codevaible',
    ogTitle: 'Code Lab – Online HTML & CSS Editor | Codevaible',
    ogDescription:
      'Write, preview, and build web pages in Codevaible Code Lab with Monaco editor and instant live preview.',
    socialImage: '/assets/aistudio/51df364f-7587-436e-8c6e-7cd13ccd11f6_f68bf07f.jpg',
    canonicalUrl: 'https://codevaible.in/code-lab',
    noindex: false,
  },
  {
    routeKey: '/game-zone',
    title: 'Game Zone – Bug Hunter & 12 Coding Games | Codevaible',
    description:
      'Play 12 interactive coding games up to Level 10 including Bug Hunter, SQL Query Quest, Regex Detective, Binary Blitz, HTML Balloon, and DSA Race.',
    keywords: 'bug hunter game, sql query game, regex game, coding games, codevaible game zone',
    ogTitle: 'Game Zone – Bug Hunter & 12 Coding Games | Codevaible',
    ogDescription:
      'Play 12 interactive coding games up to Level 10 including Bug Hunter and SQL Query Quest.',
    socialImage: '/assets/aistudio/51df364f-7587-436e-8c6e-7cd13ccd11f6_f68bf07f.jpg',
    canonicalUrl: 'https://codevaible.in/game-zone',
    noindex: false,
  },
];

export const DEFAULT_GAME_CONFIGS: GameConfigOverride[] = GAME_CATALOG.map((item) => ({
  gameId: item.id,
  title: item.title,
  subtitle: item.subtitle,
  difficulty: item.difficulty,
  xpMultiplier: 1,
  coinMultiplier: 1,
  isEnabled: item.status === 'playable',
  dailyChallengeTitle: `${item.title} Daily Sprint`,
  dailyBonusXp: 50,
  dailyBonusCoins: 25,
}));
