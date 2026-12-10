import {
  BugHunterCategory,
  BugHunterChallenge,
} from '../types/bugHunter';
import { getTodayDateKey } from './gameData';

export const BUG_HUNTER_REWARD_CONFIG = {
  practiceBaseXp: 25,
  challengeBaseXp: 90,
  xpPerLevelOffset: 15,
  speedBonusXp: 35,
  perfectBonusXp: 40,
  singleMistakeBonusXp: 20,
  dailyBonusXp: 60,
  challengeBaseCoins: 20,
  coinsPerLevelOffset: 5,
  dailyBonusCoins: 45,
  maxHeartsChallengeMode: 3,
  maxHints: 3,
};

export interface BugHunterBadgeDef {
  id: string;
  name: string;
  description: string;
  requirementText: string;
  iconName: 'bug' | 'code' | 'palette' | 'terminal' | 'layers' | 'zap' | 'shield' | 'crown';
}

export const BUG_HUNTER_BADGES: BugHunterBadgeDef[] = [
  {
    id: 'first-bug-squashed',
    name: 'First Bug Squashed',
    description: 'Diagnosed and fixed your first Bug Hunter challenge.',
    requirementText: 'Solve any 1 Bug Hunter challenge',
    iconName: 'bug',
  },
  {
    id: 'html-inspector',
    name: 'HTML Inspector',
    description: 'Cleared all 5 HTML Debugging levels cleanly.',
    requirementText: 'Solve all 5 HTML Debugging levels',
    iconName: 'code',
  },
  {
    id: 'css-architect',
    name: 'CSS Architect',
    description: 'Mastered selectors, box model, Flexbox/Grid, and responsive fixes.',
    requirementText: 'Solve all 5 CSS Debugging levels',
    iconName: 'palette',
  },
  {
    id: 'js-debugger',
    name: 'JS Debugger',
    description: 'Fixed variables, conditions, loops, functions, and DOM scripts.',
    requirementText: 'Solve all 5 JavaScript Debugging levels',
    iconName: 'terminal',
  },
  {
    id: 'full-stack-fixer',
    name: 'Full-Stack Fixer',
    description: 'Completed all Mixed HTML + CSS + JS integration debugging levels.',
    requirementText: 'Solve all 3 Mixed Debugging levels',
    iconName: 'layers',
  },
  {
    id: 'clean-patch',
    name: 'Zero-Mistake Patch',
    description: 'Cleared Challenge Mode with all 3 hearts remaining and 0 hints used.',
    requirementText: 'Pass Challenge Mode with 3/3 hearts & 0 hints',
    iconName: 'shield',
  },
  {
    id: 'hotfix-sprinter',
    name: 'Hotfix Sprinter',
    description: 'Deployed a passing Challenge Mode fix within the par time.',
    requirementText: 'Solve Challenge Mode under par time with 0 mistakes',
    iconName: 'zap',
  },
  {
    id: 'bug-hunter-grandmaster',
    name: 'Bug Hunter Master',
    description: 'Completed every progressive level across all 4 debugging categories.',
    requirementText: 'Complete all 18 levels across HTML, CSS, JS & Mixed',
    iconName: 'crown',
  },
];

export const BUG_HUNTER_CATEGORY_META: Record<
  BugHunterCategory,
  {
    id: BugHunterCategory;
    label: string;
    shortLabel: string;
    totalLevels: number;
    description: string;
    accentHex: string;
    levelTitles: Record<number, string>;
  }
> = {
  html: {
    id: 'html',
    label: 'HTML Debugging',
    shortLabel: 'HTML',
    totalLevels: 5,
    description: 'Fix broken tags, document structure, media attributes, tables, and semantic forms.',
    accentHex: '#ea580c',
    levelTitles: {
      1: 'Opening & Closing Tags',
      2: 'Headings & Paragraphs',
      3: 'Links & Images',
      4: 'Lists & Tables',
      5: 'Forms & Semantic HTML',
    },
  },
  css: {
    id: 'css',
    label: 'CSS Debugging',
    shortLabel: 'CSS',
    totalLevels: 5,
    description: 'Repair selectors, colors, box spacing, Flexbox/Grid layouts, and media queries.',
    accentHex: '#0284c7',
    levelTitles: {
      1: 'Selectors',
      2: 'Colors & Backgrounds',
      3: 'Margin & Padding',
      4: 'Flexbox & Grid',
      5: 'Responsive Design',
    },
  },
  javascript: {
    id: 'javascript',
    label: 'JavaScript Debugging',
    shortLabel: 'JavaScript',
    totalLevels: 5,
    description: 'Untangle variables, branch conditions, loop bounds, return values, and DOM events.',
    accentHex: '#d97706',
    levelTitles: {
      1: 'Variables',
      2: 'Conditions',
      3: 'Loops',
      4: 'Functions',
      5: 'DOM Manipulation',
    },
  },
  mixed: {
    id: 'mixed',
    label: 'Mixed HTML + CSS + JS',
    shortLabel: 'Mixed Stack',
    totalLevels: 3,
    description: 'Debug multi-file interactions spanning markup, styling, and live interactive scripts.',
    accentHex: '#7c3aed',
    levelTitles: {
      1: 'HTML + CSS Integration',
      2: 'JavaScript + HTML Integration',
      3: 'Complete Website Debugging',
    },
  },
};

export const BUG_HUNTER_CHALLENGES: BugHunterChallenge[] = [
  // =========================================================
  // HTML DEBUGGING — LEVEL 1: Opening and Closing Tags
  // =========================================================
  {
    id: 'html-l1-c1',
    category: 'html',
    levelNumber: 1,
    levelTitle: 'Opening & Closing Tags',
    title: 'Mismatched Banner Tag',
    difficulty: 'Beginner',
    language: 'HTML',
    summary: 'The hero banner opens an <h1> heading tag, but closes with the wrong tag name.',
    expectedBehavior: 'Render a valid <h1> heading reading "Welcome to Codevaible" followed by a properly closed <p> paragraph.',
    activeTabs: ['html'],
    defaultTab: 'html',
    buggyCode: {
      html: `<section class="banner">
  <h1>Welcome to Codevaible</h2>
  <p>Start building clean web pages today.</p>
</section>`,
      css: `body { font-family: system-ui, sans-serif; padding: 20px; color: #0f172a; }
.banner { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; }`,
      js: '',
    },
    errorIndicator: {
      tab: 'html',
      line: 2,
      message: 'Opening tag <h1> does not match closing tag </h2>.',
    },
    hints: [
      'Inspect line 2 carefully — check both the start tag and the end tag.',
      'Line 2 opens with <h1>, so its closing tag must also be </h1> instead of </h2>.',
      'Every HTML container element needs matching opening and closing tag names to keep the DOM tree valid.',
    ],
    explanation: {
      whatWasWrong: 'Line 2 opened an <h1> element but closed it with </h2>.',
      whyItWasWrong: 'Mismatched end tags break HTML validation and can cause browsers to mis-nest surrounding elements.',
      howItWasFixed: 'Replaced </h2> with </h1> so the opening and closing tags match.',
      conceptLearned: 'Matched opening and closing tags in HTML elements.',
    },
    testSpecs: [
      { id: 't1', label: 'All HTML opening and closing tags are balanced', kind: 'html_balanced_tags', requiredTags: ['section', 'h1', 'p'] },
      { id: 't2', label: '<h1> heading renders "Welcome to Codevaible"', kind: 'dom_text', selector: '.banner h1', contains: 'Welcome to Codevaible' },
      { id: 't3', label: '<h2> mismatch is removed', kind: 'source_matches', tab: 'html', regexPattern: '<\\/h2>', mustNotMatch: true },
    ],
    parSeconds: 35,
    timeLimitSeconds: 90,
    baseXp: 90,
    baseCoins: 20,
  },
  {
    id: 'html-l1-c2',
    category: 'html',
    levelNumber: 1,
    levelTitle: 'Opening & Closing Tags',
    title: 'Unclosed Card Container',
    difficulty: 'Beginner',
    language: 'HTML',
    summary: 'The status paragraph inside the card is missing its forward slash in the closing tag.',
    expectedBehavior: 'Display two sibling <p> elements inside <article class="notice"> without nesting the second paragraph inside the first.',
    activeTabs: ['html'],
    defaultTab: 'html',
    buggyCode: {
      html: `<article class="notice">
  <h3>Build Status</h3>
  <p>All lessons loaded.<p>
  <p>Ready to code!</p>
</article>`,
      css: `.notice { padding: 16px; border-left: 4px solid #4f46e5; background: #eef2ff; font-family: system-ui; }`,
      js: '',
    },
    errorIndicator: {
      tab: 'html',
      line: 3,
      message: 'Unclosed <p> on line 3 — wrote <p> instead of </p> at the end.',
    },
    hints: [
      'Check the end of line 3. Does it actually close the paragraph?',
      'On line 3, the second <p> is missing its slash (/). Change it to </p>.',
      'Closing tags always begin with </ followed by the tag name (for example, </p>).',
    ],
    explanation: {
      whatWasWrong: 'Line 3 ended with another opening <p> tag instead of a closing </p> tag.',
      whyItWasWrong: 'Writing <p> instead of </p> opens a second empty paragraph instead of closing the first one.',
      howItWasFixed: 'Changed the trailing <p> on line 3 to </p>.',
      conceptLearned: 'Forward-slash syntax in HTML closing tags.',
    },
    testSpecs: [
      { id: 't1', label: 'All HTML tags are cleanly closed and balanced', kind: 'html_balanced_tags', requiredTags: ['article', 'h3', 'p'] },
      { id: 't2', label: 'Exactly 2 <p> elements inside .notice', kind: 'dom_count', selector: '.notice p', exact: 2 },
      { id: 't3', label: 'Second paragraph displays "Ready to code!"', kind: 'dom_text', selector: '.notice p:last-of-type', contains: 'Ready to code!' },
    ],
    parSeconds: 35,
    timeLimitSeconds: 90,
    baseXp: 90,
    baseCoins: 20,
  },

  // =========================================================
  // HTML DEBUGGING — LEVEL 2: Headings and Paragraphs
  // =========================================================
  {
    id: 'html-l2-c1',
    category: 'html',
    levelNumber: 2,
    levelTitle: 'Headings & Paragraphs',
    title: 'Broken Heading Hierarchy',
    difficulty: 'Beginner',
    language: 'HTML',
    summary: 'The article title uses a tiny <h6> instead of the main <h1>, and body text sits inside an <h4> instead of <p>.',
    expectedBehavior: 'Use <h1> for "JavaScript Basics", <h2> for "Variables & Scope", and <p> for the explanatory paragraph.',
    activeTabs: ['html'],
    defaultTab: 'html',
    buggyCode: {
      html: `<main class="lesson">
  <h6>JavaScript Basics</h6>
  <h2>Variables & Scope</h2>
  <h4>Variables store data values your program can update and reuse.</h4>
</main>`,
      css: `.lesson { font-family: system-ui; padding: 20px; max-width: 540px; }
.lesson h1 { color: #1e293b; margin-bottom: 8px; }
.lesson p { color: #475569; line-height: 1.6; }`,
      js: '',
    },
    errorIndicator: {
      tab: 'html',
      line: 2,
      message: 'Main page title uses <h6> instead of <h1>, and body copy uses <h4> instead of <p>.',
    },
    hints: [
      'A page should start with a primary <h1> heading and use <p> for paragraph prose.',
      'Update line 2 from <h6> to <h1> and line 4 from <h4> to <p>.',
      'Semantic headings (h1 -> h2) preserve accessibility outline order, while <p> denotes paragraph text.',
    ],
    explanation: {
      whatWasWrong: 'The main heading used <h6> and the paragraph text used <h4>.',
      whyItWasWrong: 'Skipping heading levels hurts screen-reader navigation, and wrapping prose in heading tags misrepresents document structure.',
      howItWasFixed: 'Updated the main title to <h1> and converted the body text into a <p> element.',
      conceptLearned: 'Semantic heading hierarchy (<h1>–<h2>) vs <p> paragraph elements.',
    },
    testSpecs: [
      { id: 't1', label: 'Tags are balanced and properly closed', kind: 'html_balanced_tags' },
      { id: 't2', label: '<h1> exists with "JavaScript Basics"', kind: 'dom_text', selector: '.lesson h1', contains: 'JavaScript Basics' },
      { id: 't3', label: '<h2> subheading exists with "Variables & Scope"', kind: 'dom_text', selector: '.lesson h2', contains: 'Variables & Scope' },
      { id: 't4', label: 'Body explanation is rendered inside a <p> element', kind: 'dom_text', selector: '.lesson p', contains: 'Variables store data values' },
    ],
    parSeconds: 40,
    timeLimitSeconds: 100,
    baseXp: 105,
    baseCoins: 25,
  },
  {
    id: 'html-l2-c2',
    category: 'html',
    levelNumber: 2,
    levelTitle: 'Headings & Paragraphs',
    title: 'Merged Paragraph Block',
    difficulty: 'Beginner',
    language: 'HTML',
    summary: 'Two separate paragraphs were accidentally crammed inside a single <p> tag using a stray tag inside it.',
    expectedBehavior: 'Split into an <h2> titled "Summary" and two distinct <p> elements.',
    activeTabs: ['html'],
    defaultTab: 'html',
    buggyCode: {
      html: `<section class="notes">
  <h2>Summary
  <p>HTML builds page structure. CSS controls visual presentation.
</section>`,
      css: `.notes { font-family: system-ui; padding: 16px; background: #f8fafc; border-radius: 10px; }`,
      js: '',
    },
    errorIndicator: {
      tab: 'html',
      line: 2,
      message: 'Unclosed <h2> and <p>; split into 2 closed <p> blocks.',
    },
    hints: [
      'Notice that neither <h2> on line 2 nor <p> on line 3 is closed before </section>.',
      'Close <h2>Summary</h2> on line 2, then create two separate <p>...</p> elements for each sentence.',
      'Wrapping each distinct idea in its own <p> element prevents browsers from collapsing spacing or mis-nesting tags.',
    ],
    explanation: {
      whatWasWrong: 'Both <h2> and <p> lacked closing tags, merging two sentences into an unclosed block.',
      whyItWasWrong: 'Without </h2>, browsers interpret following text incorrectly or treat subsequent markup unexpectedly.',
      howItWasFixed: 'Closed <h2>Summary</h2> and separated the two statements into two valid <p>...</p> elements.',
      conceptLearned: 'Properly closing headings and separating distinct paragraphs.',
    },
    testSpecs: [
      { id: 't1', label: 'Balanced HTML tags in .notes', kind: 'html_balanced_tags', requiredTags: ['section', 'h2', 'p'] },
      { id: 't2', label: '<h2> contains only "Summary"', kind: 'dom_text', selector: '.notes h2', equals: 'Summary' },
      { id: 't3', label: 'Two distinct <p> elements inside .notes', kind: 'dom_count', selector: '.notes p', exact: 2 },
    ],
    parSeconds: 45,
    timeLimitSeconds: 100,
    baseXp: 105,
    baseCoins: 25,
  },

  // =========================================================
  // HTML DEBUGGING — LEVEL 3: Links and Images
  // =========================================================
  {
    id: 'html-l3-c1',
    category: 'html',
    levelNumber: 3,
    levelTitle: 'Links & Images',
    title: 'Broken Anchor Attribute',
    difficulty: 'Beginner',
    language: 'HTML',
    summary: 'The navigation link uses "src" instead of "href", so clicking it goes nowhere.',
    expectedBehavior: 'Make the <a> link point to "https://codevaible.unigrova.com" using href and open safely with target="_blank".',
    activeTabs: ['html'],
    defaultTab: 'html',
    buggyCode: {
      html: `<nav class="cta-box">
  <p>Explore interactive coding lessons:</p>
  <a src="https://codevaible.unigrova.com" target="_blank">Open Codevaible</a>
</nav>`,
      css: `.cta-box { font-family: system-ui; padding: 18px; }
a { display: inline-block; margin-top: 8px; padding: 8px 14px; background: #4f46e5; color: #fff; text-decoration: none; border-radius: 6px; }`,
      js: '',
    },
    errorIndicator: {
      tab: 'html',
      line: 3,
      message: '<a> element uses "src" instead of "href".',
    },
    hints: [
      'Check the attribute on the <a> tag on line 3.',
      'Replace src="..." with href="..." on the <a> element.',
      '<img> and <script> use src, whereas <a> anchor hyperlinks require href.',
    ],
    explanation: {
      whatWasWrong: 'The <a> tag used the src attribute instead of href.',
      whyItWasWrong: 'Browsers only treat <a> tags as clickable hyperlinks when the href attribute is present.',
      howItWasFixed: 'Changed src="https://codevaible.unigrova.com" to href="https://codevaible.unigrova.com".',
      conceptLearned: 'Using href for <a> links vs src for embedded resources.',
    },
    testSpecs: [
      { id: 't1', label: 'Balanced HTML tags', kind: 'html_balanced_tags' },
      { id: 't2', label: '<a> has valid href pointing to codevaible.unigrova.com', kind: 'dom_attr', selector: '.cta-box a', attr: 'href', contains: 'https://codevaible.unigrova.com' },
      { id: 't3', label: '<a> does not retain broken src attribute', kind: 'source_matches', tab: 'html', regexPattern: '<a[^>]+src=', mustNotMatch: true },
    ],
    parSeconds: 35,
    timeLimitSeconds: 90,
    baseXp: 120,
    baseCoins: 30,
  },
  {
    id: 'html-l3-c2',
    category: 'html',
    levelNumber: 3,
    levelTitle: 'Links & Images',
    title: 'Inaccessible Image Element',
    difficulty: 'Beginner',
    language: 'HTML',
    summary: 'The avatar image mistakenly uses "href" instead of "src" and lacks descriptive "alt" text.',
    expectedBehavior: 'Use src with a valid SVG/data or HTTPS image URL and provide descriptive non-empty alt text.',
    activeTabs: ['html'],
    defaultTab: 'html',
    buggyCode: {
      html: `<figure class="media-card">
  <img href="data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='80'><rect width='120' height='80' fill='%234f46e5' rx='10'/><text x='60' y='46' fill='white' font-size='14' text-anchor='middle' font-family='sans-serif'>HTML5</text></svg>">
  <figcaption>Frontend Badge</figcaption>
</figure>`,
      css: `.media-card { font-family: system-ui; padding: 16px; border: 1px solid #e2e8f0; border-radius: 10px; display: inline-block; }`,
      js: '',
    },
    errorIndicator: {
      tab: 'html',
      line: 2,
      message: '<img> uses "href" instead of "src" and is missing an "alt" attribute.',
    },
    hints: [
      '<img> needs two key attributes: one for the image source and one for screen-reader text.',
      'Change href= to src= and add a descriptive alt="HTML5 Frontend Badge" attribute.',
      'Every informative <img> element must use src for its resource path and alt for accessibility.',
    ],
    explanation: {
      whatWasWrong: 'The <img> tag used href instead of src and omitted the alt attribute.',
      whyItWasWrong: '<img> ignores href so no image renders, and omitting alt breaks screen-reader accessibility.',
      howItWasFixed: 'Renamed href to src and added a descriptive alt attribute.',
      conceptLearned: '<img> src and alt attributes for rendering and accessibility.',
    },
    testSpecs: [
      { id: 't1', label: '<img> uses src attribute with image data', kind: 'dom_attr', selector: '.media-card img', attr: 'src', nonEmpty: true },
      { id: 't2', label: '<img> includes descriptive alt attribute', kind: 'dom_attr', selector: '.media-card img', attr: 'alt', nonEmpty: true },
      { id: 't3', label: 'Broken href attribute removed from <img>', kind: 'source_matches', tab: 'html', regexPattern: '<img[^>]+href=', mustNotMatch: true },
    ],
    parSeconds: 45,
    timeLimitSeconds: 100,
    baseXp: 120,
    baseCoins: 30,
  },

  // =========================================================
  // HTML DEBUGGING — LEVEL 4: Lists and Tables
  // =========================================================
  {
    id: 'html-l4-c1',
    category: 'html',
    levelNumber: 4,
    levelTitle: 'Lists & Tables',
    title: 'Orphaned List Items',
    difficulty: 'Intermediate',
    language: 'HTML',
    summary: 'The <li> items sit directly inside a <div> instead of an unordered <ul> or ordered <ol> list.',
    expectedBehavior: 'Wrap all three <li> items inside a single <ul> element.',
    activeTabs: ['html'],
    defaultTab: 'html',
    buggyCode: {
      html: `<section class="checklist">
  <h3>Release Checklist</h3>
  <div class="items">
    <li>Run linter</li>
    <li>Test preview</li>
    <li>Deploy rules</li>
  </div>
</section>`,
      css: `.checklist { font-family: system-ui; padding: 16px; }
ul { padding-left: 20px; line-height: 1.8; }`,
      js: '',
    },
    errorIndicator: {
      tab: 'html',
      line: 3,
      message: '<li> elements cannot be direct children of <div>; wrap them in <ul> or <ol>.',
    },
    hints: [
      'Look at the parent container wrapping the three <li> tags.',
      'Replace <div class="items">...</div> with <ul class="items">...</ul>.',
      'HTML specification requires <li> items to be nested directly inside <ul>, <ol>, or <menu>.',
    ],
    explanation: {
      whatWasWrong: '<li> tags were placed inside a generic <div> instead of a <ul> or <ol>.',
      whyItWasWrong: 'Invalid list parents confuse assistive technologies and break semantic list semantics.',
      howItWasFixed: 'Changed the wrapper <div class="items">...</div> to <ul class="items">...</ul>.',
      conceptLearned: 'Semantic parent-child relationship between <ul>/<ol> and <li>.',
    },
    testSpecs: [
      { id: 't1', label: 'All HTML tags are balanced', kind: 'html_balanced_tags', requiredTags: ['ul', 'li'] },
      { id: 't2', label: '3 <li> elements exist inside <ul>', kind: 'dom_count', selector: '.checklist ul > li', exact: 3 },
      { id: 't3', label: 'Every <li> is a child of <ul>', kind: 'dom_parent', childSelector: '.checklist li', parentTag: 'ul' },
    ],
    parSeconds: 40,
    timeLimitSeconds: 95,
    baseXp: 135,
    baseCoins: 30,
  },
  {
    id: 'html-l4-c2',
    category: 'html',
    levelNumber: 4,
    levelTitle: 'Lists & Tables',
    title: 'Malformed Scores Table',
    difficulty: 'Intermediate',
    language: 'HTML',
    summary: 'The data row puts <td> cells directly inside <tbody> without a <tr> row wrapper, and uses <td> in the header row.',
    expectedBehavior: 'Ensure <thead> uses <tr> with 2 <th> headers, and <tbody> wraps its 2 <td> cells inside a <tr>.',
    activeTabs: ['html'],
    defaultTab: 'html',
    buggyCode: {
      html: `<table class="scores">
  <thead>
    <tr>
      <td>Language</td>
      <td>Track</td>
    </tr>
  </thead>
  <tbody>
    <td>JavaScript</td>
    <td>Intermediate</td>
  </tbody>
</table>`,
      css: `.scores { border-collapse: collapse; font-family: system-ui; width: 100%; }
th, td { border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; }
th { background: #f1f5f9; }`,
      js: '',
    },
    errorIndicator: {
      tab: 'html',
      line: 9,
      message: '<tbody> cells on lines 9–10 are missing a <tr> wrapper, and header cells should use <th>.',
    },
    hints: [
      'Check both <thead> (column headers) and <tbody> (row container).',
      'Change the header <td> tags to <th>, and wrap lines 9–10 inside <tr>...</tr>.',
      'Tables require rows (<tr>) around all cells, and column headers should use <th> for accessibility.',
    ],
    explanation: {
      whatWasWrong: 'Header cells used <td> instead of <th>, and the body cells lacked a wrapping <tr> row.',
      whyItWasWrong: 'Cells directly under <tbody> violate HTML table structure and headers without <th> lack table header semantics.',
      howItWasFixed: 'Used <th> inside <thead><tr> and wrapped body <td> cells in a <tr> inside <tbody>.',
      conceptLearned: 'Valid HTML table anatomy: <table>, <thead>, <tbody>, <tr>, <th>, <td>.',
    },
    testSpecs: [
      { id: 't1', label: 'Balanced HTML tags in table', kind: 'html_balanced_tags', requiredTags: ['table', 'thead', 'tbody', 'tr', 'th', 'td'] },
      { id: 't2', label: '2 <th> header cells inside <thead> tr', kind: 'dom_count', selector: '.scores thead tr th', exact: 2 },
      { id: 't3', label: '2 <td> cells inside <tbody> tr', kind: 'dom_count', selector: '.scores tbody tr td', exact: 2 },
    ],
    parSeconds: 50,
    timeLimitSeconds: 110,
    baseXp: 135,
    baseCoins: 30,
  },

  // =========================================================
  // HTML DEBUGGING — LEVEL 5: Forms and Semantic HTML
  // =========================================================
  {
    id: 'html-l5-c1',
    category: 'html',
    levelNumber: 5,
    levelTitle: 'Forms & Semantic HTML',
    title: 'Unlinked Form Input & Button',
    difficulty: 'Intermediate',
    language: 'HTML',
    summary: 'The email label does not match the input ID, input type is "text", and the submit control is a <div> instead of a <button>.',
    expectedBehavior: 'Match <label for="studentEmail"> with <input id="studentEmail" type="email" required>, and use <button type="submit">.',
    activeTabs: ['html'],
    defaultTab: 'html',
    buggyCode: {
      html: `<form class="signup-form">
  <label for="emailField">Email Address</label>
  <input id="studentEmail" type="text" placeholder="you@example.com">
  <div class="btn">Create Account</div>
</form>`,
      css: `.signup-form { font-family: system-ui; display: grid; gap: 10px; max-width: 320px; padding: 16px; }
input { padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 6px; }
button, .btn { padding: 10px 14px; background: #4f46e5; color: #fff; border: 0; border-radius: 6px; cursor: pointer; text-align: center; }`,
      js: '',
    },
    errorIndicator: {
      tab: 'html',
      line: 2,
      message: 'Label "for" mismatches input "id", input needs type="email" + required, and <div> should be a <button>.',
    },
    hints: [
      'Check 3 things: <label for="...">, <input type="..." required>, and replacing the fake button <div>.',
      'Set label for="studentEmail", input type="email" with required, and change <div class="btn"> to <button type="submit" class="btn">.',
      'Matching label[for] to input[id] focuses the input when clicked, while native <button type="submit"> enables keyboard form submission.',
    ],
    explanation: {
      whatWasWrong: 'Mismatched label/input IDs, plain text input type without required, and non-semantic clickable <div>.',
      whyItWasWrong: 'Mismatched for/id breaks click-to-focus & screen readers, and a <div> is not keyboard focusable or a form submit button.',
      howItWasFixed: 'Matched for="studentEmail" to id="studentEmail", set type="email" required, and replaced the <div> with <button type="submit">.',
      conceptLearned: 'Accessible HTML5 form labels, validation attributes, and native submit buttons.',
    },
    testSpecs: [
      { id: 't1', label: 'Balanced HTML tags', kind: 'html_balanced_tags' },
      { id: 't2', label: '<label for="studentEmail"> matches input', kind: 'dom_attr', selector: '.signup-form label', attr: 'for', equals: 'studentEmail' },
      { id: 't3', label: 'Input uses type="email" and required', kind: 'dom_exists', selector: '.signup-form input#studentEmail[type="email"][required]' },
      { id: 't4', label: 'Form uses native <button type="submit">', kind: 'dom_exists', selector: '.signup-form button[type="submit"]' },
    ],
    parSeconds: 55,
    timeLimitSeconds: 120,
    baseXp: 150,
    baseCoins: 35,
  },
  {
    id: 'html-l5-c2',
    category: 'html',
    levelNumber: 5,
    levelTitle: 'Forms & Semantic HTML',
    title: 'Div-Soup Article Layout',
    difficulty: 'Intermediate',
    language: 'HTML',
    summary: 'This page uses meaningless <div> tags for the header, navigation, main content, and footer landmarks.',
    expectedBehavior: 'Refactor the outer landmarks into semantic <header>, <nav>, <main>, and <footer> elements.',
    activeTabs: ['html'],
    defaultTab: 'html',
    buggyCode: {
      html: `<div class="top-bar">
  <div class="nav-links"><a href="#docs">Docs</a></div>
</div>
<div class="content-area">
  <h1>Semantic Markup</h1>
  <p>Landmarks help browsers and assistive tools understand layout regions.</p>
</div>
<div class="bottom-bar">Codevaible Education</div>`,
      css: `header, main, footer, .top-bar, .content-area, .bottom-bar { font-family: system-ui; padding: 12px 16px; border: 1px solid #e2e8f0; margin-bottom: 8px; border-radius: 8px; }`,
      js: '',
    },
    errorIndicator: {
      tab: 'html',
      line: 1,
      message: 'Page uses generic <div> tags instead of <header>, <nav>, <main>, and <footer>.',
    },
    hints: [
      'Replace each generic region <div> with its semantic HTML5 landmark element.',
      'Convert .top-bar -> <header>, .nav-links -> <nav>, .content-area -> <main>, and .bottom-bar -> <footer>.',
      'Semantic HTML landmarks clearly communicate page structure without changing visual layout.',
    ],
    explanation: {
      whatWasWrong: 'Generic <div> tags were used for header, nav, main, and footer sections.',
      whyItWasWrong: '"Div soup" hides page landmarks from screen readers and automated accessibility outlines.',
      howItWasFixed: 'Replaced the four region containers with <header>, <nav>, <main>, and <footer>.',
      conceptLearned: 'HTML5 semantic landmark elements (<header>, <nav>, <main>, <footer>).',
    },
    testSpecs: [
      { id: 't1', label: 'All HTML tags are balanced', kind: 'html_balanced_tags', requiredTags: ['header', 'nav', 'main', 'footer'] },
      { id: 't2', label: '<header> contains <nav>', kind: 'dom_exists', selector: 'header nav a' },
      { id: 't3', label: '<main> contains <h1>', kind: 'dom_exists', selector: 'main h1' },
      { id: 't4', label: '<footer> exists with footer text', kind: 'dom_text', selector: 'footer', contains: 'Codevaible Education' },
    ],
    parSeconds: 55,
    timeLimitSeconds: 120,
    baseXp: 150,
    baseCoins: 35,
  },

  // =========================================================
  // CSS DEBUGGING — LEVEL 1: Selectors
  // =========================================================
  {
    id: 'css-l1-c1',
    category: 'css',
    levelNumber: 1,
    levelTitle: 'Selectors',
    title: 'Class vs ID Selector Mix-Up',
    difficulty: 'Beginner',
    language: 'CSS',
    summary: 'The alert card has class="alert-box", but the CSS targets #alert-box (an ID).',
    expectedBehavior: 'Apply the amber highlight background (rgb(254, 243, 199)) and bold border to .alert-box.',
    activeTabs: ['css', 'html'],
    defaultTab: 'css',
    buggyCode: {
      html: `<div class="alert-box">
  <strong>Heads up:</strong> Save your changes before testing!
</div>`,
      css: `body { font-family: system-ui; padding: 16px; }
#alert-box {
  background-color: #fef3c7;
  border-left: 4px solid #d97706;
  padding: 14px;
  border-radius: 8px;
}`,
      js: '',
    },
    errorIndicator: {
      tab: 'css',
      line: 2,
      message: 'Selector #alert-box targets an ID, but the HTML element uses class="alert-box".',
    },
    hints: [
      'Check line 2 of CSS — how do you select a class attribute in CSS?',
      'Change #alert-box to .alert-box on line 2.',
      'In CSS, "#" matches id="..." whereas "." matches class="...".',
    ],
    explanation: {
      whatWasWrong: 'The CSS rule used #alert-box (ID selector) while the HTML had class="alert-box".',
      whyItWasWrong: 'Because no element had id="alert-box", none of the alert styles matched.',
      howItWasFixed: 'Changed #alert-box to .alert-box in the CSS tab.',
      conceptLearned: 'Class selectors (.) vs ID selectors (#) in CSS.',
    },
    testSpecs: [
      { id: 't1', label: 'CSS syntax is valid', kind: 'css_syntax_valid', requiredSelectors: ['.alert-box'] },
      { id: 't2', label: '.alert-box receives background #fef3c7 (rgb(254, 243, 199))', kind: 'computed_style', selector: '.alert-box', property: 'backgroundColor', equals: 'rgb(254, 243, 199)' },
      { id: 't3', label: '.alert-box gets 14px padding', kind: 'computed_style', selector: '.alert-box', property: 'paddingTop', equals: '14px' },
    ],
    parSeconds: 30,
    timeLimitSeconds: 90,
    baseXp: 90,
    baseCoins: 20,
  },
  {
    id: 'css-l1-c2',
    category: 'css',
    levelNumber: 1,
    levelTitle: 'Selectors',
    title: 'Descendant Selector Typo',
    difficulty: 'Beginner',
    language: 'CSS',
    summary: 'The primary button text color is overridden because the CSS selector targets ".card.button" instead of a descendant.',
    expectedBehavior: 'Style the <button> inside <div class="card"> with background rgb(79, 70, 229) and white text rgb(255, 255, 255).',
    activeTabs: ['css', 'html'],
    defaultTab: 'css',
    buggyCode: {
      html: `<div class="card">
  <h3>Course Enrolled</h3>
  <button class="action">Continue Learning</button>
</div>`,
      css: `.card { font-family: system-ui; padding: 18px; border: 1px solid #cbd5e1; border-radius: 10px; }
.card.button {
  background-color: #4f46e5;
  color: #ffffff;
  border: none;
  padding: 10px 16px;
  border-radius: 6px;
}`,
      js: '',
    },
    errorIndicator: {
      tab: 'css',
      line: 2,
      message: '.card.button looks for one element with classes "card" AND "button" instead of a <button> inside .card.',
    },
    hints: [
      'Look closely at ".card.button" on line 2 — there is no space, and button is a tag name!',
      'Change .card.button to ".card button" (with a space and no dot before button).',
      'A space between selectors selects descendants, and element tags do not use a leading dot.',
    ],
    explanation: {
      whatWasWrong: '".card.button" matched only a single element having both class="card" and class="button".',
      whyItWasWrong: 'Without a space it is a compound selector, and ".button" searched for a class instead of the <button> tag.',
      howItWasFixed: 'Changed the selector to ".card button".',
      conceptLearned: 'CSS descendant combinators (space) vs compound class selectors.',
    },
    testSpecs: [
      { id: 't1', label: 'CSS syntax is valid', kind: 'css_syntax_valid' },
      { id: 't2', label: 'Button background becomes #4f46e5 (rgb(79, 70, 229))', kind: 'computed_style', selector: '.card button', property: 'backgroundColor', equals: 'rgb(79, 70, 229)' },
      { id: 't3', label: 'Button text color becomes white (rgb(255, 255, 255))', kind: 'computed_style', selector: '.card button', property: 'color', equals: 'rgb(255, 255, 255)' },
    ],
    parSeconds: 35,
    timeLimitSeconds: 90,
    baseXp: 90,
    baseCoins: 20,
  },

  // =========================================================
  // CSS DEBUGGING — LEVEL 2: Colors and Backgrounds
  // =========================================================
  {
    id: 'css-l2-c1',
    category: 'css',
    levelNumber: 2,
    levelTitle: 'Colors & Backgrounds',
    title: 'Invalid Hex & Unreadable Contrast',
    difficulty: 'Beginner',
    language: 'CSS',
    summary: 'The hero badge uses an invalid 5-digit hex color and sets text color equal to background color.',
    expectedBehavior: 'Fix the dark navy background (#1e293b / rgb(30, 41, 59)) and set readable white text (#ffffff).',
    activeTabs: ['css', 'html'],
    defaultTab: 'css',
    buggyCode: {
      html: `<div class="hero-badge">Pro Developer Track</div>`,
      css: `body { font-family: system-ui; padding: 16px; }
.hero-badge {
  background-color: #1e293;
  color: #1e293b;
  padding: 14px 20px;
  border-radius: 10px;
  font-weight: 600;
}`,
      js: '',
    },
    errorIndicator: {
      tab: 'css',
      line: 3,
      message: '#1e293 only has 5 hex characters (invalid), and color matches dark slate.',
    },
    hints: [
      'Count the characters after # on line 3, and compare color with background-color.',
      'Complete background-color to #1e293b (6 digits) and set color to #ffffff.',
      'Valid CSS hex codes must be 3, 4, 6, or 8 hex digits; foreground text needs contrast against its background.',
    ],
    explanation: {
      whatWasWrong: 'background-color had a 5-character invalid hex (#1e293) and text color blended with dark slate.',
      whyItWasWrong: 'Browsers ignore malformed hex values, leaving background transparent or mismatched.',
      howItWasFixed: 'Set background-color: #1e293b; and color: #ffffff;.',
      conceptLearned: 'Valid CSS hex color notation and foreground/background contrast.',
    },
    testSpecs: [
      { id: 't1', label: 'CSS syntax is valid', kind: 'css_syntax_valid' },
      { id: 't2', label: '.hero-badge has dark slate background rgb(30, 41, 59)', kind: 'computed_style', selector: '.hero-badge', property: 'backgroundColor', equals: 'rgb(30, 41, 59)' },
      { id: 't3', label: '.hero-badge has white text rgb(255, 255, 255)', kind: 'computed_style', selector: '.hero-badge', property: 'color', equals: 'rgb(255, 255, 255)' },
    ],
    parSeconds: 35,
    timeLimitSeconds: 95,
    baseXp: 105,
    baseCoins: 25,
  },
  {
    id: 'css-l2-c2',
    category: 'css',
    levelNumber: 2,
    levelTitle: 'Colors & Backgrounds',
    title: 'Broken Gradient Property',
    difficulty: 'Beginner',
    language: 'CSS',
    summary: 'A linear-gradient was placed inside "background-color" instead of "background-image", plus a missing semicolon broke the text color.',
    expectedBehavior: 'Render the gradient using "background-image" or "background" and ensure white text applies cleanly.',
    activeTabs: ['css', 'html'],
    defaultTab: 'css',
    buggyCode: {
      html: `<section class="promo">Upgrade Your Coding Skills</section>`,
      css: `.promo {
  font-family: system-ui;
  padding: 20px;
  border-radius: 10px;
  background-color: linear-gradient(135deg, #2563eb, #4f46e5)
  color: #ffffff;
}`,
      js: '',
    },
    errorIndicator: {
      tab: 'css',
      line: 5,
      message: 'linear-gradient cannot be assigned to background-color, and line 5 is missing a semicolon.',
    },
    hints: [
      'Gradients are CSS images, not flat colors — and inspect the end of line 5.',
      'Use background-image (or background) with a trailing semicolon (;).',
      'Missing semicolons merge two declarations into one invalid rule, causing the next rule (color) to be dropped.',
    ],
    explanation: {
      whatWasWrong: 'Used background-color for a linear-gradient and omitted the semicolon at the end of line 5.',
      whyItWasWrong: 'background-color only accepts color values, and the missing semicolon broke the following color property.',
      howItWasFixed: 'Changed to background-image: linear-gradient(135deg, #2563eb, #4f46e5);.',
      conceptLearned: 'CSS background vs background-color for gradients and declaration semicolons.',
    },
    testSpecs: [
      { id: 't1', label: 'CSS syntax is valid', kind: 'css_syntax_valid' },
      { id: 't2', label: '.promo renders a linear-gradient backgroundImage', kind: 'computed_style', selector: '.promo', property: 'backgroundImage', contains: 'linear-gradient' },
      { id: 't3', label: '.promo text color is white (rgb(255, 255, 255))', kind: 'computed_style', selector: '.promo', property: 'color', equals: 'rgb(255, 255, 255)' },
    ],
    parSeconds: 40,
    timeLimitSeconds: 100,
    baseXp: 105,
    baseCoins: 25,
  },

  // =========================================================
  // CSS DEBUGGING — LEVEL 3: Margin and Padding
  // =========================================================
  {
    id: 'css-l3-c1',
    category: 'css',
    levelNumber: 3,
    levelTitle: 'Margin & Padding',
    title: 'Unitless Spacing Ignored',
    difficulty: 'Beginner',
    language: 'CSS',
    summary: 'The card box spacing has no length units ("24" instead of "24px"), so browsers ignore both padding and margin.',
    expectedBehavior: 'Apply 24px padding on all sides and 16px bottom margin to .panel.',
    activeTabs: ['css', 'html'],
    defaultTab: 'css',
    buggyCode: {
      html: `<div class="panel">Panel 1</div>
<div class="panel">Panel 2</div>`,
      css: `body { font-family: system-ui; }
.panel {
  background: #f1f5f9;
  border: 1px solid #cbd5e1;
  padding: 24;
  margin-bottom: 16;
}`,
      js: '',
    },
    errorIndicator: {
      tab: 'css',
      line: 5,
      message: 'Non-zero CSS lengths on lines 5–6 are missing units like px.',
    },
    hints: [
      'Check lines 5 and 6 — non-zero measurements in CSS need a unit.',
      'Add px to both padding: 24px; and margin-bottom: 16px;.',
      'Only 0 can omit a CSS unit; numbers like 24 or 16 without px/rem/em are invalid and ignored.',
    ],
    explanation: {
      whatWasWrong: 'padding and margin-bottom used unitless numbers (24 and 16).',
      whyItWasWrong: 'CSS parsers discard non-zero length values that lack units such as px or rem.',
      howItWasFixed: 'Updated to padding: 24px; and margin-bottom: 16px;.',
      conceptLearned: 'Required length units in CSS box model spacing.',
    },
    testSpecs: [
      { id: 't1', label: 'CSS syntax is valid', kind: 'css_syntax_valid' },
      { id: 't2', label: '.panel paddingTop resolves to 24px', kind: 'computed_style', selector: '.panel', property: 'paddingTop', equals: '24px' },
      { id: 't3', label: '.panel marginBottom resolves to 16px', kind: 'computed_style', selector: '.panel', property: 'marginBottom', equals: '16px' },
    ],
    parSeconds: 35,
    timeLimitSeconds: 95,
    baseXp: 120,
    baseCoins: 30,
  },
  {
    id: 'css-l3-c2',
    category: 'css',
    levelNumber: 3,
    levelTitle: 'Margin & Padding',
    title: 'Centering Container Bug',
    difficulty: 'Intermediate',
    language: 'CSS',
    summary: 'Using padding: auto cannot center a block box, and a typo breaks box-sizing.',
    expectedBehavior: 'Center .wrapper horizontally with margin: 0 auto; and use box-sizing: border-box; so 300px width includes padding.',
    activeTabs: ['css', 'html'],
    defaultTab: 'css',
    buggyCode: {
      html: `<div class="wrapper">Centered Box</div>`,
      css: `body { font-family: system-ui; }
.wrapper {
  width: 300px;
  padding: 20px;
  padding-inline: auto;
  border: 2px solid #4f46e5;
  box-sizing: padding-box;
}`,
      js: '',
    },
    errorIndicator: {
      tab: 'css',
      line: 5,
      message: '"auto" does not work with padding, and "padding-box" is invalid for box-sizing.',
    },
    hints: [
      'Look at lines 5 and 7: which property accepts "auto" for horizontal centering, and what are the two valid box-sizing values?',
      'Replace padding-inline: auto; with margin: 0 auto; and set box-sizing: border-box;.',
      'Only margin (not padding) supports auto centering, and box-sizing: border-box keeps width inclusive of padding and border.',
    ],
    explanation: {
      whatWasWrong: 'Used padding-inline: auto for centering and invalid box-sizing: padding-box.',
      whyItWasWrong: 'Padding cannot take auto values, and padding-box is unsupported in CSS box-sizing.',
      howItWasFixed: 'Set margin: 0 auto; and box-sizing: border-box;.',
      conceptLearned: 'Block horizontal centering with margin: 0 auto and box-sizing: border-box.',
    },
    testSpecs: [
      { id: 't1', label: 'CSS syntax is valid', kind: 'css_syntax_valid' },
      { id: 't2', label: 'box-sizing is border-box', kind: 'computed_style', selector: '.wrapper', property: 'boxSizing', equals: 'border-box' },
      { id: 't3', label: 'Margin top/bottom 0 and auto centering applied', kind: 'source_matches', tab: 'css', regexPattern: 'margin\\s*:\\s*0\\s+auto|margin-inline\\s*:\\s*auto' },
    ],
    parSeconds: 45,
    timeLimitSeconds: 105,
    baseXp: 120,
    baseCoins: 30,
  },

  // =========================================================
  // CSS DEBUGGING — LEVEL 4: Flexbox and Grid
  // =========================================================
  {
    id: 'css-l4-c1',
    category: 'css',
    levelNumber: 4,
    levelTitle: 'Flexbox & Grid',
    title: 'Broken Flex Alignment',
    difficulty: 'Intermediate',
    language: 'CSS',
    summary: 'The toolbar items stack vertically because "display: flexbox" is invalid.',
    expectedBehavior: 'Make .toolbar a horizontal Flexbox container with space-between alignment and vertically centered items.',
    activeTabs: ['css', 'html'],
    defaultTab: 'css',
    buggyCode: {
      html: `<header class="toolbar">
  <span class="brand">Codevaible</span>
  <button>Sign In</button>
</header>`,
      css: `.toolbar {
  font-family: system-ui;
  display: flexbox;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
}`,
      js: '',
    },
    errorIndicator: {
      tab: 'css',
      line: 3,
      message: '"display: flexbox" is invalid; use "display: flex".',
    },
    hints: [
      'Check the value of "display" on line 3.',
      'Change display: flexbox; to display: flex;.',
      'justify-content and align-items only take effect when display is set to flex (or inline-flex).',
    ],
    explanation: {
      whatWasWrong: 'Used nonexistent display: flexbox instead of display: flex.',
      whyItWasWrong: 'Browsers fall back to display: block when display has an invalid value, disabling Flexbox.',
      howItWasFixed: 'Changed line 3 to display: flex;.',
      conceptLearned: 'Enabling Flexbox layout with display: flex.',
    },
    testSpecs: [
      { id: 't1', label: 'CSS syntax is valid', kind: 'css_syntax_valid' },
      { id: 't2', label: '.toolbar has display: flex', kind: 'computed_style', selector: '.toolbar', property: 'display', equals: 'flex' },
      { id: 't3', label: '.toolbar has justifyContent: space-between', kind: 'computed_style', selector: '.toolbar', property: 'justifyContent', equals: 'space-between' },
      { id: 't4', label: '.toolbar has alignItems: center', kind: 'computed_style', selector: '.toolbar', property: 'alignItems', equals: 'center' },
    ],
    parSeconds: 35,
    timeLimitSeconds: 95,
    baseXp: 135,
    baseCoins: 30,
  },
  {
    id: 'css-l4-c2',
    category: 'css',
    levelNumber: 4,
    levelTitle: 'Flexbox & Grid',
    title: 'Collapsed CSS Grid Columns',
    difficulty: 'Intermediate',
    language: 'CSS',
    summary: 'The 3-card feature grid stays in one column because "grid-columns" is not a valid CSS Grid property.',
    expectedBehavior: 'Configure .feature-grid as a 3-column CSS Grid (repeat(3, 1fr)) with 16px gap.',
    activeTabs: ['css', 'html'],
    defaultTab: 'css',
    buggyCode: {
      html: `<div class="feature-grid">
  <div class="tile">HTML</div>
  <div class="tile">CSS</div>
  <div class="tile">JS</div>
</div>`,
      css: `.feature-grid {
  font-family: system-ui;
  display: grid;
  grid-columns: repeat(3, 1fr);
  gap: 16px;
}
.tile { padding: 14px; background: #e0e7ff; text-align: center; border-radius: 8px; }`,
      js: '',
    },
    errorIndicator: {
      tab: 'css',
      line: 4,
      message: '"grid-columns" is invalid; standard CSS property is "grid-template-columns".',
    },
    hints: [
      'Inspect line 4 — what is the full standard CSS property name for defining grid column tracks?',
      'Change grid-columns: to grid-template-columns: repeat(3, 1fr);.',
      'CSS Grid defines column track templates with grid-template-columns.',
    ],
    explanation: {
      whatWasWrong: 'Used nonexistent property name grid-columns instead of grid-template-columns.',
      whyItWasWrong: 'Browsers ignore unknown CSS properties, leaving the grid in a single implicit column.',
      howItWasFixed: 'Replaced grid-columns with grid-template-columns.',
      conceptLearned: 'Defining multi-column Grid tracks with grid-template-columns.',
    },
    testSpecs: [
      { id: 't1', label: 'CSS syntax is valid', kind: 'css_syntax_valid' },
      { id: 't2', label: '.feature-grid uses display: grid', kind: 'computed_style', selector: '.feature-grid', property: 'display', equals: 'grid' },
      { id: 't3', label: 'grid-template-columns is configured', kind: 'source_matches', tab: 'css', regexPattern: 'grid-template-columns\\s*:\\s*repeat\\(\\s*3\\s*,\\s*1fr\\s*\\)|grid-template-columns\\s*:\\s*1fr\\s+1fr\\s+1fr' },
    ],
    parSeconds: 40,
    timeLimitSeconds: 100,
    baseXp: 135,
    baseCoins: 30,
  },

  // =========================================================
  // CSS DEBUGGING — LEVEL 5: Responsive Design
  // =========================================================
  {
    id: 'css-l5-c1',
    category: 'css',
    levelNumber: 5,
    levelTitle: 'Responsive Design',
    title: 'Broken Mobile Media Query',
    difficulty: 'Advanced',
    language: 'CSS',
    summary: 'The mobile media query is missing parentheses around max-width: 600px and forgets to switch .row to column direction.',
    expectedBehavior: 'Fix the @media (max-width: 600px) rule so .row changes flex-direction to column on small viewports.',
    activeTabs: ['css', 'html'],
    defaultTab: 'css',
    buggyCode: {
      html: `<div class="row">
  <aside class="pane">Sidebar</aside>
  <section class="pane">Content</section>
</div>`,
      css: `.row {
  font-family: system-ui;
  display: flex;
  flex-direction: row;
  gap: 12px;
}
.pane { padding: 14px; background: #f1f5f9; flex: 1; }
@media max-width: 600px {
  .row {
    flex-direction: row;
  }
}`,
      js: '',
    },
    errorIndicator: {
      tab: 'css',
      line: 8,
      message: '@media feature condition needs parentheses (max-width: 600px), and .row should switch to flex-direction: column.',
    },
    hints: [
      'Media features in @media must be wrapped in parentheses (...), and mobile stacking needs column direction.',
      'Update line 8 to @media (max-width: 600px) { and line 10 to flex-direction: column;.',
      'Wrapping media features in parentheses is mandatory CSS syntax; without them the entire @media block fails to parse.',
    ],
    explanation: {
      whatWasWrong: 'The @media query omitted parentheses around max-width: 600px and kept flex-direction: row.',
      whyItWasWrong: 'Malformed media conditions cause CSS parsers to skip the whole media rule, and keeping row prevents stacking.',
      howItWasFixed: 'Changed to @media (max-width: 600px) with flex-direction: column;.',
      conceptLearned: 'Parenthesized CSS media query syntax and responsive Flexbox stacking.',
    },
    testSpecs: [
      { id: 't1', label: 'CSS syntax is valid', kind: 'css_syntax_valid' },
      { id: 't2', label: '@media (max-width: 600px) rule parses cleanly', kind: 'media_rule_exists', mediaQueryContains: 'max-width: 600px', cssProperty: 'flexDirection', cssValueContains: 'column' },
      { id: 't3', label: 'Default .row display is flex', kind: 'computed_style', selector: '.row', property: 'display', equals: 'flex' },
    ],
    parSeconds: 50,
    timeLimitSeconds: 115,
    baseXp: 155,
    baseCoins: 35,
  },
  {
    id: 'css-l5-c2',
    category: 'css',
    levelNumber: 5,
    levelTitle: 'Responsive Design',
    title: 'Overflowing Fixed-Width Card',
    difficulty: 'Advanced',
    language: 'CSS',
    summary: 'A fixed min-width of 800px causes horizontal overflow on mobile screens.',
    expectedBehavior: 'Ensure .responsive-box allows shrinking down to 100% width cleanly with max-width: 640px and width: 100%.',
    activeTabs: ['css', 'html'],
    defaultTab: 'css',
    buggyCode: {
      html: `<article class="responsive-box">
  <h3>Mobile Friendly Card</h3>
  <p>This box should fit inside small viewports without horizontal scrolling.</p>
</article>`,
      css: `.responsive-box {
  font-family: system-ui;
  min-width: 800px;
  padding: 16px;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  box-sizing: border-box;
}`,
      js: '',
    },
    errorIndicator: {
      tab: 'css',
      line: 3,
      message: 'min-width: 800px forces overflow on screens narrower than 800px.',
    },
    hints: [
      'Why does a mobile screen scroll horizontally when min-width: 800px is set?',
      'Replace min-width: 800px; with max-width: 640px; and width: 100%;.',
      'Fluid widths (width: 100% + max-width) let containers shrink on phones while capping line length on desktop.',
    ],
    explanation: {
      whatWasWrong: 'min-width: 800px prevented the card from shrinking below 800px.',
      whyItWasWrong: 'Phone and tablet screens narrower than 800px cannot fit a forced 800px box, triggering overflow.',
      howItWasFixed: 'Replaced min-width: 800px with width: 100%; max-width: 640px;.',
      conceptLearned: 'Fluid containers using width: 100% and max-width.',
    },
    testSpecs: [
      { id: 't1', label: 'CSS syntax is valid', kind: 'css_syntax_valid' },
      { id: 't2', label: 'Hardcoded min-width: 800px removed', kind: 'source_matches', tab: 'css', regexPattern: 'min-width\\s*:\\s*800px', mustNotMatch: true },
      { id: 't3', label: 'box-sizing is border-box and responsive width/max-width applied', kind: 'source_matches', tab: 'css', regexPattern: 'max-width\\s*:' },
    ],
    parSeconds: 45,
    timeLimitSeconds: 105,
    baseXp: 155,
    baseCoins: 35,
  },

  // =========================================================
  // JAVASCRIPT DEBUGGING — LEVEL 1: Variables
  // =========================================================
  {
    id: 'js-l1-c1',
    category: 'javascript',
    levelNumber: 1,
    levelTitle: 'Variables',
    title: 'Reassigning a Const Variable',
    difficulty: 'Beginner',
    language: 'JavaScript',
    summary: 'The counter starts with const score = 10, then attempts to increment score += 5, causing a TypeError.',
    expectedBehavior: 'Fix the variable declaration so score starts at 10, adds 5, and logs 15.',
    activeTabs: ['js'],
    defaultTab: 'js',
    buggyCode: {
      html: `<div class="output-note">Check the Console Output panel after running!</div>`,
      css: `.output-note { font-family: system-ui; padding: 14px; color: #334155; }`,
      js: `const score = 10;
score += 5;
console.log("Final Score:", score);`,
    },
    errorIndicator: {
      tab: 'js',
      line: 2,
      message: 'TypeError: Assignment to constant variable "score".',
    },
    hints: [
      'A variable declared with const cannot be reassigned.',
      'Change "const score = 10;" on line 1 to "let score = 10;".',
      'Use let for bindings that change over time, and reserve const for bindings that are not reassigned.',
    ],
    explanation: {
      whatWasWrong: 'Declared score with const before updating it with score += 5.',
      whyItWasWrong: 'Reassigning a const binding throws a runtime TypeError in JavaScript.',
      howItWasFixed: 'Changed const score = 10; to let score = 10;.',
      conceptLearned: 'Difference between let (mutable binding) and const (read-only binding).',
    },
    testSpecs: [
      { id: 't1', label: 'Zero runtime errors', kind: 'no_runtime_error' },
      { id: 't2', label: 'Console logs "Final Score: 15"', kind: 'console_contains', contains: 'Final Score: 15' },
    ],
    parSeconds: 30,
    timeLimitSeconds: 90,
    baseXp: 90,
    baseCoins: 20,
  },
  {
    id: 'js-l1-c2',
    category: 'javascript',
    levelNumber: 1,
    levelTitle: 'Variables',
    title: 'String vs Number Addition Bug',
    difficulty: 'Beginner',
    language: 'JavaScript',
    summary: 'Price and tax are concatenated as strings ("100" + 18 -> "10018") instead of numerically added.',
    expectedBehavior: 'Ensure basePrice is a numeric value (100) so total equals 118 and logs "Total: 118".',
    activeTabs: ['js'],
    defaultTab: 'js',
    buggyCode: {
      html: `<div class="output-note">Inspect console total calculation.</div>`,
      css: `.output-note { font-family: system-ui; padding: 14px; color: #334155; }`,
      js: `const basePrice = "100";
const tax = 18;
const total = basePrice + tax;
console.log("Total:", total);`,
    },
    errorIndicator: {
      tab: 'js',
      line: 1,
      message: 'basePrice is a string ("100"), causing "100" + 18 to concatenate to "10018".',
    },
    hints: [
      'Notice the quotes around "100" on line 1.',
      'Remove the quotes on line 1 (const basePrice = 100;) or convert it with Number(basePrice).',
      'The + operator performs string concatenation whenever either operand is a string.',
    ],
    explanation: {
      whatWasWrong: 'basePrice was initialized as string "100" instead of number 100.',
      whyItWasWrong: 'In JS, "100" + 18 coerces 18 to a string and produces "10018" instead of arithmetic sum 118.',
      howItWasFixed: 'Changed basePrice = 100 (number) so basePrice + tax computes 118.',
      conceptLearned: 'JavaScript numeric vs string types with the + operator.',
    },
    testSpecs: [
      { id: 't1', label: 'Zero runtime errors', kind: 'no_runtime_error' },
      { id: 't2', label: 'Console prints "Total: 118"', kind: 'console_contains', contains: 'Total: 118' },
      { id: 't3', label: 'Does not output "10018"', kind: 'console_contains', contains: 'Total:', notContains: '10018' },
    ],
    parSeconds: 35,
    timeLimitSeconds: 90,
    baseXp: 90,
    baseCoins: 20,
  },

  // =========================================================
  // JAVASCRIPT DEBUGGING — LEVEL 2: Conditions
  // =========================================================
  {
    id: 'js-l2-c1',
    category: 'javascript',
    levelNumber: 2,
    levelTitle: 'Conditions',
    title: 'Assignment Inside if() Condition',
    difficulty: 'Beginner',
    language: 'JavaScript',
    summary: 'Using "=" instead of "===" inside the if condition overwrites isAdmin to true and grants access to guests!',
    expectedBehavior: 'Fix getRoleAccess(role) so "guest" returns "Read Only" and "admin" returns "Full Access".',
    activeTabs: ['js'],
    defaultTab: 'js',
    buggyCode: {
      html: `<div class="output-note">Testing role access conditions...</div>`,
      css: `.output-note { font-family: system-ui; padding: 14px; color: #334155; }`,
      js: `function getRoleAccess(role) {
  let isAdmin = false;
  if (role = "admin") {
    isAdmin = true;
  }
  return isAdmin ? "Full Access" : "Read Only";
}
console.log("Guest:", getRoleAccess("guest"));
console.log("Admin:", getRoleAccess("admin"));`,
    },
    errorIndicator: {
      tab: 'js',
      line: 3,
      message: 'if (role = "admin") assigns "admin" instead of comparing with ===.',
    },
    hints: [
      'Check the operator inside the if(...) condition on line 3.',
      'Replace "=" with strict equality "===" on line 3: if (role === "admin").',
      '"=" is assignment (which always evaluates to the assigned truthy string "admin"); "===" performs strict equality comparison.',
    ],
    explanation: {
      whatWasWrong: 'Used assignment operator (=) instead of comparison operator (===) on line 3.',
      whyItWasWrong: 'Assigning role = "admin" returned the truthy string "admin", forcing the condition to always pass.',
      howItWasFixed: 'Replaced "=" with "===" in if (role === "admin").',
      conceptLearned: 'Strict equality comparison (===) vs assignment (=) in conditionals.',
    },
    testSpecs: [
      { id: 't1', label: 'Zero runtime errors', kind: 'no_runtime_error' },
      { id: 't2', label: 'getRoleAccess("guest") returns "Read Only"', kind: 'js_call_equals', fnName: 'getRoleAccess', args: ['guest'], expected: 'Read Only' },
      { id: 't3', label: 'getRoleAccess("admin") returns "Full Access"', kind: 'js_call_equals', fnName: 'getRoleAccess', args: ['admin'], expected: 'Full Access' },
      { id: 't4', label: 'Console prints "Guest: Read Only"', kind: 'console_contains', contains: 'Guest: Read Only' },
    ],
    parSeconds: 40,
    timeLimitSeconds: 100,
    baseXp: 110,
    baseCoins: 25,
  },
  {
    id: 'js-l2-c2',
    category: 'javascript',
    levelNumber: 2,
    levelTitle: 'Conditions',
    title: 'Inverted Pass/Fail Threshold',
    difficulty: 'Intermediate',
    language: 'JavaScript',
    summary: 'A boundary bug marks exact passing score 50 as "Fail" and wrong else-if order hides "Distinction".',
    expectedBehavior: 'classifyGrade(92) -> "Distinction", classifyGrade(50) -> "Pass", classifyGrade(40) -> "Fail".',
    activeTabs: ['js'],
    defaultTab: 'js',
    buggyCode: {
      html: `<div class="output-note">Testing grade classification...</div>`,
      css: `.output-note { font-family: system-ui; padding: 14px; color: #334155; }`,
      js: `function classifyGrade(marks) {
  if (marks > 50) {
    return "Pass";
  } else if (marks >= 85) {
    return "Distinction";
  } else {
    return "Fail";
  }
}
console.log(classifyGrade(92), classifyGrade(50), classifyGrade(40));`,
    },
    errorIndicator: {
      tab: 'js',
      line: 2,
      message: 'marks > 50 intercepts 92 before >= 85 runs, and excludes exact score 50.',
    },
    hints: [
      'Notice the order of checks: marks > 50 triggers first even for 92! Also 50 fails "> 50".',
      'Check >= 85 first for "Distinction", then >= 50 for "Pass", else "Fail".',
      'In if / else-if chains, place more specific higher-threshold conditions before broader ones.',
    ],
    explanation: {
      whatWasWrong: 'Broad check marks > 50 ran before marks >= 85 and used > instead of >=.',
      whyItWasWrong: 'Scores >= 85 matched > 50 first so "Distinction" was unreachable, and 50 failed to pass.',
      howItWasFixed: 'Checked marks >= 85 first, then marks >= 50, otherwise "Fail".',
      conceptLearned: 'Branch ordering and inclusive boundary operators (>=) in if/else-if chains.',
    },
    testSpecs: [
      { id: 't1', label: 'Zero runtime errors', kind: 'no_runtime_error' },
      { id: 't2', label: 'classifyGrade(92) returns "Distinction"', kind: 'js_call_equals', fnName: 'classifyGrade', args: [92], expected: 'Distinction' },
      { id: 't3', label: 'classifyGrade(50) returns "Pass"', kind: 'js_call_equals', fnName: 'classifyGrade', args: [50], expected: 'Pass' },
      { id: 't4', label: 'classifyGrade(40) returns "Fail"', kind: 'js_call_equals', fnName: 'classifyGrade', args: [40], expected: 'Fail' },
    ],
    parSeconds: 45,
    timeLimitSeconds: 110,
    baseXp: 110,
    baseCoins: 25,
  },

  // =========================================================
  // JAVASCRIPT DEBUGGING — LEVEL 3: Loops
  // =========================================================
  {
    id: 'js-l3-c1',
    category: 'javascript',
    levelNumber: 3,
    levelTitle: 'Loops',
    title: 'Off-By-One Array Loop Bug',
    difficulty: 'Intermediate',
    language: 'JavaScript',
    summary: 'Using i <= items.length steps one index past the end of the array, adding undefined and producing NaN.',
    expectedBehavior: 'sumArray([10, 20, 30]) must return 60 and log "Sum: 60".',
    activeTabs: ['js'],
    defaultTab: 'js',
    buggyCode: {
      html: `<div class="output-note">Calculating array sum...</div>`,
      css: `.output-note { font-family: system-ui; padding: 14px; color: #334155; }`,
      js: `function sumArray(nums) {
  let total = 0;
  for (let i = 0; i <= nums.length; i++) {
    total += nums[i];
  }
  return total;
}
console.log("Sum:", sumArray([10, 20, 30]));`,
    },
    errorIndicator: {
      tab: 'js',
      line: 3,
      message: 'Loop condition "i <= nums.length" accesses out-of-bounds undefined element.',
    },
    hints: [
      'Check the loop stop condition on line 3: what is the last valid index of a 3-item array?',
      'Change "i <= nums.length" to "i < nums.length".',
      'Zero-indexed arrays run from 0 to length - 1; adding undefined turns total into NaN.',
    ],
    explanation: {
      whatWasWrong: 'Used <= instead of < in the for-loop termination condition.',
      whyItWasWrong: 'At i === nums.length, nums[i] is undefined, and total + undefined produces NaN.',
      howItWasFixed: 'Changed i <= nums.length to i < nums.length.',
      conceptLearned: 'Zero-based array loop bounds (i < arr.length).',
    },
    testSpecs: [
      { id: 't1', label: 'Zero runtime errors', kind: 'no_runtime_error' },
      { id: 't2', label: 'sumArray([10, 20, 30]) returns 60', kind: 'js_call_equals', fnName: 'sumArray', args: [[10, 20, 30]], expected: 60 },
      { id: 't3', label: 'sumArray([5, 15]) returns 20', kind: 'js_call_equals', fnName: 'sumArray', args: [[5, 15]], expected: 20 },
      { id: 't4', label: 'Console prints "Sum: 60"', kind: 'console_contains', contains: 'Sum: 60' },
    ],
    parSeconds: 40,
    timeLimitSeconds: 100,
    baseXp: 125,
    baseCoins: 30,
  },
  {
    id: 'js-l3-c2',
    category: 'javascript',
    levelNumber: 3,
    levelTitle: 'Loops',
    title: 'Accumulator Reset Inside Loop',
    difficulty: 'Intermediate',
    language: 'JavaScript',
    summary: 'Because "count" is reset inside the loop body on every iteration, countEvens always returns 0 or 1.',
    expectedBehavior: 'countEvens([2, 3, 4, 6, 7]) should return 3 and log "Even Count: 3".',
    activeTabs: ['js'],
    defaultTab: 'js',
    buggyCode: {
      html: `<div class="output-note">Counting even numbers...</div>`,
      css: `.output-note { font-family: system-ui; padding: 14px; color: #334155; }`,
      js: `function countEvens(arr) {
  for (let i = 0; i < arr.length; i++) {
    let count = 0;
    if (arr[i] % 2 === 0) {
      count++;
    }
  }
  return count;
}
console.log("Even Count:", countEvens([2, 3, 4, 6, 7]));`,
    },
    errorIndicator: {
      tab: 'js',
      line: 3,
      message: '"let count = 0" is declared inside the loop block and is inaccessible at "return count".',
    },
    hints: [
      'Where should an accumulator variable live so it survives every loop iteration and can be returned afterward?',
      'Move "let count = 0;" BEFORE the for loop (line 2), outside the loop braces.',
      'let is block-scoped: declaring it inside for(...) resets it each turn and throws a ReferenceError outside.',
    ],
    explanation: {
      whatWasWrong: 'let count = 0 was declared inside the for loop body instead of before the loop.',
      whyItWasWrong: 'Block scope prevented return count from seeing count, and each iteration would re-zero it.',
      howItWasFixed: 'Moved let count = 0; before the for loop.',
      conceptLearned: 'Block scope and placing loop accumulators outside the loop body.',
    },
    testSpecs: [
      { id: 't1', label: 'Zero runtime errors', kind: 'no_runtime_error' },
      { id: 't2', label: 'countEvens([2, 3, 4, 6, 7]) returns 3', kind: 'js_call_equals', fnName: 'countEvens', args: [[2, 3, 4, 6, 7]], expected: 3 },
      { id: 't3', label: 'countEvens([1, 3, 5]) returns 0', kind: 'js_call_equals', fnName: 'countEvens', args: [[1, 3, 5]], expected: 0 },
      { id: 't4', label: 'Console prints "Even Count: 3"', kind: 'console_contains', contains: 'Even Count: 3' },
    ],
    parSeconds: 45,
    timeLimitSeconds: 105,
    baseXp: 125,
    baseCoins: 30,
  },

  // =========================================================
  // JAVASCRIPT DEBUGGING — LEVEL 4: Functions
  // =========================================================
  {
    id: 'js-l4-c1',
    category: 'javascript',
    levelNumber: 4,
    levelTitle: 'Functions',
    title: 'Missing Return Statement',
    difficulty: 'Intermediate',
    language: 'JavaScript',
    summary: 'calculateDiscount computes finalPrice properly but forgets to return it, resulting in undefined.',
    expectedBehavior: 'calculateDiscount(100, 20) must return 80 and log "Discounted: 80".',
    activeTabs: ['js'],
    defaultTab: 'js',
    buggyCode: {
      html: `<div class="output-note">Testing discount helper...</div>`,
      css: `.output-note { font-family: system-ui; padding: 14px; color: #334155; }`,
      js: `function calculateDiscount(price, percentOff) {
  const discount = price * (percentOff / 100);
  const finalPrice = price - discount;
}
console.log("Discounted:", calculateDiscount(100, 20));`,
    },
    errorIndicator: {
      tab: 'js',
      line: 3,
      message: 'Function does not return finalPrice, so caller receives undefined.',
    },
    hints: [
      'A function without a return statement automatically yields undefined.',
      'Add "return finalPrice;" right after line 3 inside calculateDiscount.',
      'Use return to send computed values back to the expression that invoked the function.',
    ],
    explanation: {
      whatWasWrong: 'calculateDiscount stored finalPrice locally without a return statement.',
      whyItWasWrong: 'JavaScript functions implicitly return undefined when no return statement executes.',
      howItWasFixed: 'Added return finalPrice; before the closing brace.',
      conceptLearned: 'Returning computed values from JavaScript functions.',
    },
    testSpecs: [
      { id: 't1', label: 'Zero runtime errors', kind: 'no_runtime_error' },
      { id: 't2', label: 'calculateDiscount(100, 20) returns 80', kind: 'js_call_equals', fnName: 'calculateDiscount', args: [100, 20], expected: 80 },
      { id: 't3', label: 'calculateDiscount(200, 15) returns 170', kind: 'js_call_equals', fnName: 'calculateDiscount', args: [200, 15], expected: 170 },
      { id: 't4', label: 'Console outputs "Discounted: 80"', kind: 'console_contains', contains: 'Discounted: 80' },
    ],
    parSeconds: 35,
    timeLimitSeconds: 95,
    baseXp: 140,
    baseCoins: 30,
  },
  {
    id: 'js-l4-c2',
    category: 'javascript',
    levelNumber: 4,
    levelTitle: 'Functions',
    title: 'Swapped Parameter Order',
    difficulty: 'Intermediate',
    language: 'JavaScript',
    summary: 'formatBadge(name, level) concatenates arguments in reverse order and omits default fallback for missing level.',
    expectedBehavior: 'formatBadge("Riya", 4) returns "Riya - Level 4", and formatBadge("Kabir") returns "Kabir - Level 1".',
    activeTabs: ['js'],
    defaultTab: 'js',
    buggyCode: {
      html: `<div class="output-note">Formatting user badge...</div>`,
      css: `.output-note { font-family: system-ui; padding: 14px; color: #334155; }`,
      js: `function formatBadge(level, name) {
  return name + " - Level " + level;
}
console.log(formatBadge("Riya", 4));
console.log(formatBadge("Kabir"));`,
    },
    errorIndicator: {
      tab: 'js',
      line: 1,
      message: 'Parameters (level, name) are reversed relative to calls and lack level = 1 default.',
    },
    hints: [
      'Compare how formatBadge("Riya", 4) is called vs its parameter list (level, name).',
      'Change parameter signature to (name, level = 1) on line 1.',
      'Positional parameters match call-site argument order; default parameters avoid "undefined" when optional args are omitted.',
    ],
    explanation: {
      whatWasWrong: 'Function parameters were reversed (level, name) and lacked a default value for level.',
      whyItWasWrong: 'Passing ("Riya", 4) assigned level="Riya" and name=4, and calling with one arg gave undefined.',
      howItWasFixed: 'Updated signature to function formatBadge(name, level = 1).',
      conceptLearned: 'Positional function parameter matching and ES6 default parameter values.',
    },
    testSpecs: [
      { id: 't1', label: 'Zero runtime errors', kind: 'no_runtime_error' },
      { id: 't2', label: 'formatBadge("Riya", 4) returns "Riya - Level 4"', kind: 'js_call_equals', fnName: 'formatBadge', args: ['Riya', 4], expected: 'Riya - Level 4' },
      { id: 't3', label: 'formatBadge("Kabir") returns "Kabir - Level 1"', kind: 'js_call_equals', fnName: 'formatBadge', args: ['Kabir'], expected: 'Kabir - Level 1' },
    ],
    parSeconds: 45,
    timeLimitSeconds: 105,
    baseXp: 140,
    baseCoins: 30,
  },

  // =========================================================
  // JAVASCRIPT DEBUGGING — LEVEL 5: DOM Manipulation
  // =========================================================
  {
    id: 'js-l5-c1',
    category: 'javascript',
    levelNumber: 5,
    levelTitle: 'DOM Manipulation',
    title: 'Missing Hash in querySelector & Null Click',
    difficulty: 'Intermediate',
    language: 'JavaScript',
    summary: 'document.querySelector("likeBtn") forgets "#" for an ID, throwing Cannot read properties of null.',
    expectedBehavior: 'Clicking #likeBtn increments #likeCount text from 0 to 1, 2, etc.',
    activeTabs: ['js', 'html'],
    defaultTab: 'js',
    buggyCode: {
      html: `<div class="like-widget">
  <button id="likeBtn">Like Lesson</button>
  <span id="likeCount">0</span>
</div>`,
      css: `.like-widget { font-family: system-ui; padding: 16px; display: flex; gap: 12px; align-items: center; }
button { padding: 8px 14px; background: #4f46e5; color: #fff; border: 0; border-radius: 6px; cursor: pointer; }`,
      js: `let likes = 0;
const btn = document.querySelector("likeBtn");
const countEl = document.querySelector("#likeCount");
btn.addEventListener("click", () => {
  likes += 1;
  countEl.textContent = likes;
});`,
    },
    errorIndicator: {
      tab: 'js',
      line: 2,
      message: 'querySelector("likeBtn") looks for a <likeBtn> tag instead of id="#likeBtn".',
    },
    hints: [
      'Look at line 2: how does querySelector target an element by ID?',
      'Change "likeBtn" to "#likeBtn" on line 2.',
      'Unlike getElementById, querySelector requires CSS selector prefixes (# for IDs, . for classes).',
    ],
    explanation: {
      whatWasWrong: 'document.querySelector("likeBtn") omitted the "#" ID prefix.',
      whyItWasWrong: 'querySelector searched for a tag named <likeBtn>, returned null, and crashed on btn.addEventListener.',
      howItWasFixed: 'Changed document.querySelector("likeBtn") to document.querySelector("#likeBtn").',
      conceptLearned: 'CSS selector prefixes in document.querySelector().',
    },
    testSpecs: [
      { id: 't1', label: 'Zero runtime errors', kind: 'no_runtime_error' },
      { id: 't2', label: 'Clicking #likeBtn increments #likeCount from 0 to 1', kind: 'js_event_dom', triggerSelector: '#likeBtn', eventType: 'click', targetSelector: '#likeCount', expectedEquals: '1' },
    ],
    parSeconds: 40,
    timeLimitSeconds: 100,
    baseXp: 155,
    baseCoins: 35,
  },
  {
    id: 'js-l5-c2',
    category: 'javascript',
    levelNumber: 5,
    levelTitle: 'DOM Manipulation',
    title: 'Input Value vs TextContent Bug',
    difficulty: 'Advanced',
    language: 'JavaScript',
    summary: 'Reading nameInput.textContent instead of nameInput.value always yields an empty string on greeting.',
    expectedBehavior: 'Typing "Ananya" into #nameInput and clicking #greetBtn updates #greetingMsg to "Hello, Ananya!".',
    activeTabs: ['js', 'html'],
    defaultTab: 'js',
    buggyCode: {
      html: `<div class="greeter">
  <input id="nameInput" type="text" placeholder="Enter your name" />
  <button id="greetBtn">Greet</button>
  <p id="greetingMsg">Waiting...</p>
</div>`,
      css: `.greeter { font-family: system-ui; padding: 16px; display: flex; flex-direction: column; gap: 10px; max-width: 280px; }
input { padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; }
button { padding: 8px 12px; background: #0f766e; color: #fff; border: 0; border-radius: 6px; }`,
      js: `const input = document.getElementById("nameInput");
const btn = document.getElementById("greetBtn");
const msg = document.getElementById("greetingMsg");

btn.addEventListener("click", () => {
  const userName = input.textContent.trim();
  msg.textContent = userName ? "Hello, " + userName + "!" : "Please enter a name";
});`,
    },
    errorIndicator: {
      tab: 'js',
      line: 6,
      message: 'HTML <input> stores user text in ".value", not ".textContent".',
    },
    hints: [
      'Look at line 6: does an <input> element use .textContent to hold what the user typed?',
      'Change input.textContent on line 6 to input.value.',
      'Void form inputs (<input>, <textarea>, <select>) expose entered text via the .value property.',
    ],
    explanation: {
      whatWasWrong: 'Read input.textContent instead of input.value on line 6.',
      whyItWasWrong: '<input> elements do not store typed text inside child text nodes, so textContent is always empty.',
      howItWasFixed: 'Changed input.textContent to input.value.',
      conceptLearned: 'Reading form element input via .value vs DOM text via .textContent.',
    },
    testSpecs: [
      { id: 't1', label: 'Zero runtime errors', kind: 'no_runtime_error' },
      { id: 't2', label: 'Typing "Ananya" and clicking #greetBtn displays "Hello, Ananya!"', kind: 'js_event_dom', triggerSelector: '#greetBtn', eventType: 'click', inputValues: [{ selector: '#nameInput', value: 'Ananya' }], targetSelector: '#greetingMsg', expectedEquals: 'Hello, Ananya!' },
    ],
    parSeconds: 45,
    timeLimitSeconds: 110,
    baseXp: 155,
    baseCoins: 35,
  },

  // =========================================================
  // MIXED DEBUGGING — LEVEL 1: HTML + CSS Integration
  // =========================================================
  {
    id: 'mixed-l1-c1',
    category: 'mixed',
    levelNumber: 1,
    levelTitle: 'HTML + CSS Integration',
    title: 'Mismatched Pricing Card Class & Hidden Badge',
    difficulty: 'Intermediate',
    language: 'HTML + CSS',
    summary: 'The pricing card uses class="pricing-box" while CSS styles ".pricing-card", and the badge uses an unclosed <span> plus white-on-white text.',
    expectedBehavior: 'Align the HTML and CSS class name to ".pricing-card", close <span> properly, and style the badge with readable #ffffff text on #4f46e5.',
    activeTabs: ['html', 'css'],
    defaultTab: 'html',
    buggyCode: {
      html: `<article class="pricing-box">
  <span class="tier-badge">Popular
  <h3>Pro Learner</h3>
  <p class="price">$19 / month</p>
</article>`,
      css: `body { font-family: system-ui; padding: 16px; }
.pricing-card {
  max-width: 280px;
  padding: 20px;
  border: 2px solid #4f46e5;
  border-radius: 12px;
  background: #f8fafc;
}
.tier-badge {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 6px;
  background-color: #ffffff;
  color: #ffffff;
  font-size: 12px;
}`,
      js: '',
    },
    errorIndicator: {
      tab: 'html',
      line: 1,
      message: 'HTML uses .pricing-box while CSS styles .pricing-card, <span> is unclosed, and .tier-badge has white text on white background.',
    },
    hints: [
      'Check both the HTML and CSS tabs for class names, tag closing, and color contrast.',
      'In HTML: change class="pricing-box" to "pricing-card" and close <span>Popular</span>. In CSS: set .tier-badge background-color: #4f46e5;.',
      'Consistent class contracts across HTML and CSS prevent silent unstyled blocks and contrast bugs.',
    ],
    explanation: {
      whatWasWrong: 'HTML class "pricing-box" mismatched CSS ".pricing-card", <span> lacked </span>, and .tier-badge set white text on white background.',
      whyItWasWrong: 'Class mismatch prevented card styling, unclosed span wrapped the heading, and zero contrast hid the badge.',
      howItWasFixed: 'Unified class to pricing-card, closed </span>, and changed badge background-color to #4f46e5.',
      conceptLearned: 'Coordinating HTML/CSS class contracts, tag closure, and contrast.',
    },
    testSpecs: [
      { id: 't1', label: 'Balanced HTML tags', kind: 'html_balanced_tags', requiredTags: ['article', 'span', 'h3', 'p'] },
      { id: 't2', label: 'Valid CSS rules', kind: 'css_syntax_valid' },
      { id: 't3', label: '.pricing-card has background rgb(248, 250, 252)', kind: 'computed_style', selector: '.pricing-card', property: 'backgroundColor', equals: 'rgb(248, 250, 252)' },
      { id: 't4', label: '.tier-badge text does not equal white background (not rgb(255, 255, 255))', kind: 'computed_style', selector: '.tier-badge', property: 'backgroundColor', equals: 'rgb(79, 70, 229)' },
    ],
    parSeconds: 60,
    timeLimitSeconds: 130,
    baseXp: 150,
    baseCoins: 35,
  },
  {
    id: 'mixed-l1-c2',
    category: 'mixed',
    levelNumber: 1,
    levelTitle: 'HTML + CSS Integration',
    title: 'Broken Flex Navbar Layout',
    difficulty: 'Intermediate',
    language: 'HTML + CSS',
    summary: 'The navigation links are not inside a <ul>, use inline links without href, and the CSS navbar misses display: flex.',
    expectedBehavior: 'Put <ul class="nav-list"> with valid <a href="..."> links inside <nav class="navbar">, and make both .navbar and .nav-list use display: flex.',
    activeTabs: ['html', 'css'],
    defaultTab: 'css',
    buggyCode: {
      html: `<nav class="navbar">
  <span class="logo">Codevaible</span>
  <div class="nav-list">
    <li><a src="#home">Home</a></li>
    <li><a src="#games">Games</a></li>
  </div>
</nav>`,
      css: `.navbar {
  font-family: system-ui;
  justify-content: space-between;
  align-items: center;
  padding: 12px 18px;
  background: #0f172a;
  color: #ffffff;
}
.nav-list {
  list-style: none;
  margin: 0;
  padding: 0;
  gap: 14px;
}
.nav-list a { color: #e2e8f0; text-decoration: none; }`,
      js: '',
    },
    errorIndicator: {
      tab: 'css',
      line: 1,
      message: '.navbar & .nav-list need display: flex, HTML wraps <li> in <div> instead of <ul>, and <a> uses src instead of href.',
    },
    hints: [
      'Fix both structural HTML tags and Flexbox display properties.',
      'In HTML: change <div class="nav-list"> to <ul class="nav-list"> and a src= to a href=. In CSS: add display: flex; to .navbar and .nav-list.',
      'Flexbox alignment properties do nothing without display: flex, and <li> items require a <ul>/<ol> parent.',
    ],
    explanation: {
      whatWasWrong: 'Missing display: flex on .navbar/.nav-list, <li> inside <div>, and src instead of href on <a> links.',
      whyItWasWrong: 'Items stayed stacked without display: flex, list semantics were broken, and links lacked href.',
      howItWasFixed: 'Added display: flex to .navbar and .nav-list, replaced div with ul, and fixed href attributes.',
      conceptLearned: 'Integrating semantic HTML nav lists with Flexbox CSS.',
    },
    testSpecs: [
      { id: 't1', label: 'Balanced HTML tags with <nav> and <ul>', kind: 'html_balanced_tags', requiredTags: ['nav', 'ul', 'li', 'a'] },
      { id: 't2', label: 'Links use href instead of src', kind: 'dom_attr', selector: '.nav-list a', attr: 'href', nonEmpty: true },
      { id: 't3', label: '.navbar uses display: flex', kind: 'computed_style', selector: '.navbar', property: 'display', equals: 'flex' },
      { id: 't4', label: '.nav-list uses display: flex', kind: 'computed_style', selector: '.nav-list', property: 'display', equals: 'flex' },
    ],
    parSeconds: 65,
    timeLimitSeconds: 135,
    baseXp: 150,
    baseCoins: 35,
  },

  // =========================================================
  // MIXED DEBUGGING — LEVEL 2: JavaScript + HTML Integration
  // =========================================================
  {
    id: 'mixed-l2-c1',
    category: 'mixed',
    levelNumber: 2,
    levelTitle: 'JavaScript + HTML Integration',
    title: 'Broken Todo Item Adder',
    difficulty: 'Intermediate',
    language: 'HTML + JS',
    summary: 'Clicking Add Task fails because the HTML input uses a class instead of id="#taskInput" and JS assigns the string "<li>...</li>" to textContent instead of creating a real <li>.',
    expectedBehavior: 'Typing "Debug JS" into #taskInput and clicking #addTaskBtn appends a real <li> inside #taskList with text "Debug JS".',
    activeTabs: ['js', 'html'],
    defaultTab: 'js',
    buggyCode: {
      html: `<div class="todo-app">
  <input class="taskInput" type="text" placeholder="New task..." />
  <button id="addTaskBtn">Add Task</button>
  <ul id="taskList"></ul>
</div>`,
      css: `.todo-app { font-family: system-ui; padding: 16px; max-width: 320px; }
input { padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; }
button { padding: 8px 12px; background: #4f46e5; color: #fff; border: 0; border-radius: 6px; margin-left: 6px; }`,
      js: `const input = document.querySelector("#taskInput");
const btn = document.querySelector("#addTaskBtn");
const list = document.querySelector("#taskList");

btn.addEventListener("click", () => {
  const title = input.value.trim();
  if (!title) return;
  const li = document.createElement("li");
  li.innerText = title;
  // Bug: missing appendChild to attach li to list!
  input.value = "";
});`,
    },
    errorIndicator: {
      tab: 'html',
      line: 2,
      message: 'Input needs id="taskInput" (HTML) and JS creates <li> without calling list.appendChild(li).',
    },
    hints: [
      'Check how JS selects #taskInput (in HTML it only has class!) and what JS forgets to do with the new <li>.',
      'In HTML: add id="taskInput" to the <input>. In JS: add list.appendChild(li); after setting li.textContent / li.innerText.',
      'Newly created DOM nodes stay detached in memory until attached via appendChild() or append().',
    ],
    explanation: {
      whatWasWrong: 'The HTML <input> lacked id="taskInput" (causing input to be null) and JS forgot list.appendChild(li).',
      whyItWasWrong: 'Calling input.value on null threw a TypeError, and unappended <li> nodes never appear in the DOM.',
      howItWasFixed: 'Added id="taskInput" to HTML and list.appendChild(li); in JS.',
      conceptLearned: 'Matching DOM ID hooks across HTML/JS and appending dynamically created elements.',
    },
    testSpecs: [
      { id: 't1', label: 'Zero runtime errors', kind: 'no_runtime_error' },
      { id: 't2', label: '#taskInput element exists in HTML', kind: 'dom_exists', selector: '#taskInput' },
      { id: 't3', label: 'Adding "Debug JS" inserts <li> inside #taskList', kind: 'js_event_dom', triggerSelector: '#addTaskBtn', eventType: 'click', inputValues: [{ selector: '#taskInput', value: 'Debug JS' }], targetSelector: '#taskList li', expectedContains: 'Debug JS' },
    ],
    parSeconds: 65,
    timeLimitSeconds: 135,
    baseXp: 170,
    baseCoins: 40,
  },
  {
    id: 'mixed-l2-c2',
    category: 'mixed',
    levelNumber: 2,
    levelTitle: 'JavaScript + HTML Integration',
    title: 'Form Reload & Missing Output Target',
    difficulty: 'Advanced',
    language: 'HTML + JS',
    summary: 'Submitting the feedback form triggers a full page reload because e.preventDefault() is missing, and the HTML lacks #feedbackResult.',
    expectedBehavior: 'Prevent form default reload on submit, validate non-empty text, and display "Submitted: <text>" inside #feedbackResult.',
    activeTabs: ['js', 'html'],
    defaultTab: 'js',
    buggyCode: {
      html: `<form id="feedbackForm">
  <input id="feedbackInput" type="text" placeholder="Your note" />
  <button type="submit">Send</button>
  <p id="feedbackOutput"></p>
</form>`,
      css: `#feedbackForm { font-family: system-ui; padding: 16px; display: grid; gap: 10px; max-width: 300px; }
input { padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; }
button { padding: 8px 12px; background: #0f766e; color: #fff; border: 0; border-radius: 6px; }`,
      js: `const form = document.querySelector("#feedbackForm");
const input = document.querySelector("#feedbackInput");
const resultEl = document.querySelector("#feedbackResult");

form.addEventListener("submit", (e) => {
  const val = input.value.trim();
  if (!val) {
    resultEl.textContent = "Note required";
    return;
  }
  resultEl.textContent = "Submitted: " + val;
});`,
    },
    errorIndicator: {
      tab: 'js',
      line: 5,
      message: 'Submit handler misses e.preventDefault() and targets #feedbackResult while HTML has id="feedbackOutput".',
    },
    hints: [
      'Inspect the paragraph ID in HTML vs what JS queries, and what happens when a <form> submits without preventDefault().',
      'Call e.preventDefault(); inside the submit handler, and match the paragraph ID ("feedbackResult") across HTML and JS.',
      'Form submit events reload the page unless event.preventDefault() stops the browser default navigation.',
    ],
    explanation: {
      whatWasWrong: 'JS omitted e.preventDefault() in submit listener, and ID #feedbackResult mismatched HTML id="feedbackOutput".',
      whyItWasWrong: 'resultEl was null, throwing a TypeError on submit, and omitting preventDefault reloads the frame.',
      howItWasFixed: 'Matched id="feedbackResult" across HTML and JS, and called e.preventDefault() at start of submit handler.',
      conceptLearned: 'Preventing default form submission and synchronizing element IDs.',
    },
    testSpecs: [
      { id: 't1', label: 'Zero runtime errors', kind: 'no_runtime_error' },
      { id: 't2', label: 'e.preventDefault() prevents form reload', kind: 'source_matches', tab: 'js', regexPattern: 'preventDefault\\(\\)' },
      { id: 't3', label: 'Submitting "Great lesson" updates output to "Submitted: Great lesson"', kind: 'js_event_dom', triggerSelector: '#feedbackForm', eventType: 'submit', inputValues: [{ selector: '#feedbackInput', value: 'Great lesson' }], targetSelector: '#feedbackResult', expectedEquals: 'Submitted: Great lesson' },
    ],
    parSeconds: 70,
    timeLimitSeconds: 140,
    baseXp: 170,
    baseCoins: 40,
  },

  // =========================================================
  // MIXED DEBUGGING — LEVEL 3: Complete Website Debugging
  // =========================================================
  {
    id: 'mixed-l3-c1',
    category: 'mixed',
    levelNumber: 3,
    levelTitle: 'Complete Website Debugging',
    title: 'Interactive Theme Toggle Mini-Site',
    difficulty: 'Advanced',
    language: 'HTML + CSS + JS',
    summary: 'Bugs across all 3 tabs break this theme switcher: unclosed <h1> in HTML, invalid dark class selector in CSS, and wrong element ID + missing class toggle in JS.',
    expectedBehavior: 'Properly close <h1>, style .site-shell.dark with background rgb(15, 23, 42) and white text, and clicking #themeBtn toggles "dark" on .site-shell & updates #themeLabel.',
    activeTabs: ['html', 'css', 'js'],
    defaultTab: 'html',
    buggyCode: {
      html: `<main id="siteShell" class="site-shell">
  <h1>Codevaible Studio</h2>
  <p id="themeLabel">Current Mode: Light</p>
  <button id="themeToggle">Switch Theme</button>
</main>`,
      css: `.site-shell {
  font-family: system-ui;
  padding: 20px;
  border-radius: 12px;
  background-color: #ffffff;
  color: #0f172a;
  transition: background-color 0.2s;
}
#dark {
  background-color: #0f172a;
  color: #ffffff;
}
button { padding: 8px 14px; background: #4f46e5; color: #fff; border: 0; border-radius: 6px; cursor: pointer; }`,
      js: `const shell = document.querySelector("#siteShell");
const label = document.querySelector("#themeLabel");
const btn = document.querySelector("#themeBtn");

btn.addEventListener("click", () => {
  shell.classList.add("dark");
  const isDark = shell.classList.contains("dark");
  label.textContent = isDark ? "Current Mode: Dark" : "Current Mode: Light";
});`,
    },
    errorIndicator: {
      tab: 'html',
      line: 2,
      message: '3-tab bugs: <h1> closed with </h2> (HTML), #dark instead of .site-shell.dark (CSS), and #themeBtn mismatch + add() instead of toggle() (JS).',
    },
    hints: [
      'Inspect every tab systematically: HTML tag balance, CSS selector for ".dark", and JS button ID + toggle method.',
      '1) HTML: </h1>; 2) CSS: change #dark to .site-shell.dark (or .dark); 3) JS: select #themeToggle and use classList.toggle("dark").',
      'Full-stack UI features depend on matching markup structure, class selectors, and event-driven state toggles.',
    ],
    explanation: {
      whatWasWrong: 'HTML had <h1>...</h2> mismatch, CSS styled #dark instead of .dark, and JS queried nonexistent #themeBtn and used classList.add instead of toggle.',
      whyItWasWrong: 'Clicking the button crashed on null btn, dark styles used an ID selector instead of a class, and add() could not switch back to light.',
      howItWasFixed: 'Closed </h1>, updated CSS selector to .site-shell.dark, matched #themeToggle, and used shell.classList.toggle("dark").',
      conceptLearned: 'End-to-end HTML, CSS, and JavaScript state synchronization.',
    },
    testSpecs: [
      { id: 't1', label: 'Balanced HTML tags (<h1> closed cleanly)', kind: 'html_balanced_tags', requiredTags: ['main', 'h1', 'p', 'button'] },
      { id: 't2', label: 'Valid CSS syntax targeting .dark', kind: 'css_syntax_valid', requiredSelectors: ['.dark'] },
      { id: 't3', label: 'Zero JavaScript runtime errors', kind: 'no_runtime_error' },
      { id: 't4', label: 'Clicking #themeToggle activates Dark Mode label', kind: 'js_event_dom', triggerSelector: '#themeToggle', eventType: 'click', targetSelector: '#themeLabel', expectedEquals: 'Current Mode: Dark' },
      { id: 't5', label: 'Shell receives dark background rgb(15, 23, 42) when toggled', kind: 'computed_style', selector: '#siteShell.dark', property: 'backgroundColor', equals: 'rgb(15, 23, 42)' },
    ],
    parSeconds: 80,
    timeLimitSeconds: 160,
    baseXp: 200,
    baseCoins: 50,
  },
  {
    id: 'mixed-l3-c2',
    category: 'mixed',
    levelNumber: 3,
    levelTitle: 'Complete Website Debugging',
    title: 'Shopping Cart Quantity & Price Calculator',
    difficulty: 'Advanced',
    language: 'HTML + CSS + JS',
    summary: 'Bugs across HTML, CSS, and JS break this checkout card: missing <tr>/<td> structure, invalid flex alignment, and string multiplication / broken selector in JS.',
    expectedBehavior: 'Render valid HTML table + summary, style .cart-footer with display: flex, and clicking #addQtyBtn updates #cartTotal from "$25" to "$50".',
    activeTabs: ['html', 'css', 'js'],
    defaultTab: 'js',
    buggyCode: {
      html: `<section class="cart-card">
  <h2>Course Bundle</h3>
  <div class="cart-footer">
    <span>Qty: <strong id="qtyVal">1</strong></span>
    <span>Total: <strong id="cartTotal">$25</strong></span>
    <button id="addQtyBtn">+ Add 1</button>
  </div>
</section>`,
      css: `.cart-card { font-family: system-ui; padding: 18px; border: 1px solid #cbd5e1; border-radius: 10px; }
.cart-footer {
  display: inline;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
}
button { padding: 8px 12px; background: #4f46e5; color: #fff; border: 0; border-radius: 6px; cursor: pointer; }`,
      js: `const unitPrice = "25";
let qty = 1;
const qtyEl = document.querySelector("#qtyVal");
const totalEl = document.querySelector(".cartTotal");
const addBtn = document.querySelector("#addQtyBtn");

addBtn.addEventListener("click", () => {
  qty = qty + 1;
  qtyEl.textContent = qty;
  totalEl.textContent = "$" + (Number(unitPrice) * qty);
});`,
    },
    errorIndicator: {
      tab: 'js',
      line: 4,
      message: '3-tab bugs: <h2>...</h3> mismatch (HTML), display: inline instead of flex (CSS), and .cartTotal instead of #cartTotal (JS).',
    },
    hints: [
      'Check each tab for one bug: tag mismatch in HTML, flex container in CSS, and selector prefix in JS.',
      '1) HTML: change </h3> to </h2>; 2) CSS: change display: inline; to display: flex;; 3) JS: change ".cartTotal" to "#cartTotal" and use numeric unitPrice = 25.',
      'Full-page debugging combines structural tag matching, CSS layout activation, and exact DOM ID bindings.',
    ],
    explanation: {
      whatWasWrong: 'HTML mismatched <h2>/</h3>, CSS used display: inline instead of flex, and JS queried .cartTotal instead of #cartTotal.',
      whyItWasWrong: 'totalEl became null so clicking + Add 1 crashed, inline ignored flex justification, and heading tags mismatched.',
      howItWasFixed: 'Closed </h2>, changed .cart-footer to display: flex, set unitPrice = 25, and selected #cartTotal.',
      conceptLearned: 'Holistic debugging across HTML markup, CSS layout, and JS DOM calculations.',
    },
    testSpecs: [
      { id: 't1', label: 'Balanced HTML tags (<h2> closed with </h2>)', kind: 'html_balanced_tags', requiredTags: ['section', 'h2', 'button'] },
      { id: 't2', label: '.cart-footer uses display: flex', kind: 'computed_style', selector: '.cart-footer', property: 'display', equals: 'flex' },
      { id: 't3', label: 'Zero JavaScript runtime errors', kind: 'no_runtime_error' },
      { id: 't4', label: 'Clicking #addQtyBtn updates #cartTotal to "$50"', kind: 'js_event_dom', triggerSelector: '#addQtyBtn', eventType: 'click', targetSelector: '#cartTotal', expectedEquals: '$50' },
    ],
    parSeconds: 80,
    timeLimitSeconds: 160,
    baseXp: 200,
    baseCoins: 50,
  },
];

export function getBugHunterChallengeById(id: string): BugHunterChallenge | undefined {
  return BUG_HUNTER_CHALLENGES.find((c) => c.id === id);
}

export function getBugHunterChallengesByCategory(category: BugHunterCategory): BugHunterChallenge[] {
  return BUG_HUNTER_CHALLENGES.filter((c) => c.category === category);
}

/**
 * Deterministic Daily Bug Hunter Challenge rotating cleanly across all 36 challenges by UTC YYYY-MM-DD date.
 */
export function getDailyBugHunterChallenge(dateKey: string = getTodayDateKey()): {
  dateKey: string;
  challenge: BugHunterChallenge;
} {
  // Prioritize Intermediate & Advanced or Mixed challenges for rich daily puzzles
  const pool = BUG_HUNTER_CHALLENGES.filter((c) => c.levelNumber >= 2);
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  const challenge = pool[hash % pool.length] || BUG_HUNTER_CHALLENGES[0];
  return { dateKey, challenge };
}
