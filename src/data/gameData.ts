import {
  BadgeDefinition,
  DailyChallengeConfig,
  GameLevelConfig,
  HtmlSample,
} from '../types/game';

/**
 * Configurable Scoring, XP & Coin Rules
 */
export const REWARD_CONFIG = {
  scorePerFragmentPopped: 15,
  practiceBaseXp: 25,
  challengeBaseXp: 80,
  challengeXpPerLevel: 12,
  speedBonusXp: 35,
  accuracyPerfectBonusXp: 40,
  accuracySingleMistakeBonusXp: 20,
  challengeBaseCoins: 20,
  challengeCoinsPerLevel: 5,
  dailyChallengeBonusXp: 50,
  dailyChallengeBonusCoins: 40,
  maxHeartsChallengeMode: 3,
  challengeMaxHints: 2,
};

/**
 * Achievement Badges (Awarded strictly when real conditions are met)
 */
export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  {
    id: 'first-game',
    name: 'First Game Completed',
    description: 'Completed your first HTML Balloon Challenge.',
    requirementText: 'Complete 1 round in Practice or Challenge mode',
    iconName: 'trophy',
  },
  {
    id: 'html-beginner',
    name: 'HTML Beginner',
    description: 'Cleared Levels 1, 2, and 3 in HTML fundamentals.',
    requirementText: 'Complete Levels 1, 2, and 3',
    iconName: 'code',
  },
  {
    id: 'html-master',
    name: 'HTML Master',
    description: 'Conquered all 10 progressive HTML Challenge levels.',
    requirementText: 'Complete all 10 progressive levels',
    iconName: 'crown',
  },
  {
    id: 'perfect-arrangement',
    name: 'Perfect Arrangement',
    description: 'Submitted a 100% accurate Challenge arrangement.',
    requirementText: '100% accuracy in Challenge Mode (5+ fragments)',
    iconName: 'sparkles',
  },
  {
    id: 'no-mistakes',
    name: 'No Mistakes',
    description: 'Won Challenge Mode without losing a single heart.',
    requirementText: 'Finish Challenge Mode with 3/3 hearts left',
    iconName: 'shield',
  },
  {
    id: 'speed-coder',
    name: 'Speed Coder',
    description: 'Solved a Challenge Mode round cleanly in record time.',
    requirementText: 'Win Challenge Mode under 35s with 100% accuracy',
    iconName: 'zap',
  },
  {
    id: 'streak-7',
    name: '7-Day Learning Streak',
    description: 'Maintained a 7-day active coding streak on Codevaible.',
    requirementText: 'Reach a 7-day learning streak',
    iconName: 'flame',
  },
];

/**
 * Curated Collection of Valid HTML Samples for "Auto Fill Code"
 * Cycles cleanly across Beginner, Intermediate, and Advanced examples without repeating until all are used.
 */
export const AUTO_FILL_SAMPLES: HtmlSample[] = [
  {
    id: 'sample-beginner-doc',
    title: 'Clean HTML5 Starter Document',
    difficulty: 'Beginner',
    category: 'Document Structure',
    description: 'Core HTML5 document skeleton with metadata and main heading.',
    code: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>My First Webpage</title>
</head>
<body>
  <h1>Welcome to Codevaible</h1>
  <p>HTML gives structure to every webpage.</p>
</body>
</html>`,
  },
  {
    id: 'sample-beginner-card',
    title: 'Developer Profile Card',
    difficulty: 'Beginner',
    category: 'Headings & Text',
    description: 'Simple personal bio layout with headings, paragraph, and link.',
    code: `<section class="profile-card">
  <h2>Aarav Sharma</h2>
  <p>Frontend learner building semantic web pages.</p>
  <a href="https://codevaible.unigrova.com">View Portfolio</a>
</section>`,
  },
  {
    id: 'sample-beginner-media',
    title: 'Figure & Image Showcase',
    difficulty: 'Beginner',
    category: 'Links & Media',
    description: 'Semantic figure container with an image and descriptive caption.',
    code: `<figure>
  <img src="banner.png" alt="Codevaible IDE preview">
  <figcaption>Live coding workspace preview</figcaption>
  <a href="#preview">Open full view</a>
</figure>`,
  },
  {
    id: 'sample-beginner-list',
    title: 'Study Checklist',
    difficulty: 'Beginner',
    category: 'Lists',
    description: 'Unordered checklist inside a compact learning article.',
    code: `<article>
  <h2>HTML Checklist</h2>
  <ul>
    <li>Add DOCTYPE</li>
    <li>Define head metadata</li>
    <li>Write semantic body tags</li>
  </ul>
</article>`,
  },
  {
    id: 'sample-inter-table',
    title: 'Course Schedule Table',
    difficulty: 'Intermediate',
    category: 'Tables',
    description: 'Accessible table using thead, tbody, header cells, and data rows.',
    code: `<table>
  <thead>
    <tr>
      <th>Module</th>
      <th>Topic</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Week 1</td>
      <td>Semantic HTML5</td>
    </tr>
  </tbody>
</table>`,
  },
  {
    id: 'sample-inter-form',
    title: 'Newsletter Signup Form',
    difficulty: 'Intermediate',
    category: 'Forms & Inputs',
    description: 'Accessible label-input pairing with submit button.',
    code: `<form action="/subscribe" method="post">
  <h2>Join Weekly Tips</h2>
  <label for="email">Email Address</label>
  <input id="email" type="email" required>
  <button type="submit">Subscribe</button>
</form>`,
  },
  {
    id: 'sample-inter-semantic',
    title: 'Semantic Page Layout',
    difficulty: 'Intermediate',
    category: 'Semantic HTML',
    description: 'Modern landmark regions: header, nav, main, and footer.',
    code: `<header>
  <h1>Codevaible Docs</h1>
  <nav>
    <a href="#guides">Guides</a>
    <a href="#tags">Tags</a>
  </nav>
</header>
<main>
  <article>
    <h2>Semantic Landmarks</h2>
    <p>Screen readers navigate landmarks efficiently.</p>
  </article>
</main>
<footer>
  <p>Codevaible Learning Lab</p>
</footer>`,
  },
  {
    id: 'sample-inter-nav',
    title: 'Responsive Breadcrumb Navigation',
    difficulty: 'Intermediate',
    category: 'Navigation & Accessibility',
    description: 'ARIA-labeled breadcrumb list with ordered links.',
    code: `<nav aria-label="Breadcrumb">
  <ol>
    <li><a href="/">Home</a></li>
    <li><a href="/learn">Learn</a></li>
    <li>HTML5 Guide</li>
  </ol>
</nav>`,
  },
  {
    id: 'sample-adv-css',
    title: 'Styled Alert Banner (HTML + CSS)',
    difficulty: 'Advanced',
    category: 'HTML + CSS',
    description: 'Complete HTML5 document embedding a scoped CSS style block.',
    code: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Styled Card</title>
  <style>.card { padding: 16px; border: 1px solid #4f46e5; }</style>
</head>
<body>
  <div class="card">
    <h2>CSS + HTML Ready</h2>
    <p>Styles live cleanly in the head block.</p>
  </div>
</body>
</html>`,
  },
  {
    id: 'sample-adv-js',
    title: 'Interactive Click Counter (HTML + CSS + JS)',
    difficulty: 'Advanced',
    category: 'HTML + CSS + JS',
    description: 'Interactive counter combining semantic markup, CSS, and JavaScript.',
    code: `<!DOCTYPE html>
<html lang="en">
<head>
  <title>Counter App</title>
  <style>.btn { background: #4f46e5; color: #fff; }</style>
</head>
<body>
  <main>
    <h1 id="count">0</h1>
    <button class="btn" id="inc">Add One</button>
  </main>
  <script>document.getElementById('inc').onclick = () => { count.textContent = Number(count.textContent) + 1; };</script>
</body>
</html>`,
  },
  {
    id: 'sample-adv-faq',
    title: 'Native HTML5 FAQ Accordion',
    difficulty: 'Advanced',
    category: 'Interactive Elements',
    description: 'Accessible disclosure widget using details and summary without JavaScript.',
    code: `<section>
  <h2>Frequently Asked Questions</h2>
  <details>
    <summary>What is HTML5?</summary>
    <p>The modern standard markup language for the web.</p>
  </details>
  <details>
    <summary>Why use semantic tags?</summary>
    <p>They improve SEO and screen reader accessibility.</p>
  </details>
</section>`,
  },
  {
    id: 'sample-adv-contact',
    title: 'Full Support Ticket Form',
    difficulty: 'Advanced',
    category: 'Forms & Validation',
    description: 'Structured form with fieldset, legend, textarea, and submit action.',
    code: `<form action="/support" method="post">
  <fieldset>
    <legend>Contact Codevaible</legend>
    <label for="subject">Subject</label>
    <input id="subject" type="text" required>
    <textarea name="message" rows="3"></textarea>
    <button type="submit">Send Message</button>
  </fieldset>
</form>`,
  },
];

/**
 * 10 Progressive Levels for HTML Balloon Challenge
 */
export const GAME_LEVELS: GameLevelConfig[] = [
  {
    levelNumber: 1,
    title: 'HTML5 Document Skeleton',
    topic: 'Basic HTML document structure',
    difficulty: 'Beginner',
    description: 'Assemble the core HTML5 document blueprint from DOCTYPE to closing html tag.',
    objective: 'Place <!DOCTYPE html>, <html>, <head>, and <body> in valid order.',
    timeLimitSeconds: 90,
    parSeconds: 30,
    baseXp: 80,
    baseCoins: 25,
    starterHtml: `<!DOCTYPE html>
<html lang="en">
<head>
  <title>Hello Web</title>
</head>
<body>
  <h1>First Page</h1>
</body>
</html>`,
    structureExplanation: 'Every modern HTML5 document begins with <!DOCTYPE html>, wraps everything in <html>, puts metadata in <head>, and renders visible content inside <body>.',
  },
  {
    levelNumber: 2,
    title: 'Headings & Content Flow',
    topic: 'Headings and paragraphs',
    difficulty: 'Beginner',
    description: 'Build a clear editorial hierarchy using h1, h2 subheadings, and paragraph blocks.',
    objective: 'Order heading levels and paragraphs inside the article container.',
    timeLimitSeconds: 95,
    parSeconds: 32,
    baseXp: 90,
    baseCoins: 30,
    starterHtml: `<main>
  <h1>HTML Typography</h1>
  <p>Headings organize page sections logically.</p>
  <h2>Subtopic Section</h2>
  <p>Paragraphs keep body copy readable.</p>
</main>`,
    structureExplanation: 'Use one primary <h1> title, follow with nested <h2> subheadings, and keep supporting prose inside <p> tags.',
  },
  {
    levelNumber: 3,
    title: 'Hyperlinks & Visual Media',
    topic: 'Links and images',
    difficulty: 'Beginner',
    description: 'Connect pages with anchor links and embed accessible images with alt text.',
    objective: 'Arrange the figure container, image, caption, and navigation link cleanly.',
    timeLimitSeconds: 100,
    parSeconds: 34,
    baseXp: 100,
    baseCoins: 35,
    starterHtml: `<section>
  <h2>Featured Project</h2>
  <figure>
    <img src="demo.png" alt="Project screenshot">
    <figcaption>Built in Code Lab</figcaption>
  </figure>
  <a href="/projects">Explore More</a>
</section>`,
    structureExplanation: '<img> is a self-closing void tag paired inside <figure> with <figcaption>, while <a> creates clickable links.',
  },
  {
    levelNumber: 4,
    title: 'Structured Lists & Data Tables',
    topic: 'Lists and tables',
    difficulty: 'Intermediate',
    description: 'Organize structured data using ordered lists and semantic table sections.',
    objective: 'Wrap table headers inside <thead> and data rows inside <tbody>.',
    timeLimitSeconds: 115,
    parSeconds: 40,
    baseXp: 115,
    baseCoins: 40,
    starterHtml: `<section>
  <h2>Leaderboard Snapshot</h2>
  <table>
    <thead>
      <tr>
        <th>Rank</th>
        <th>Topic</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>1</td>
        <td>HTML5</td>
      </tr>
    </tbody>
  </table>
</section>`,
    structureExplanation: 'Tables separate header rows (<thead>) from body rows (<tbody>), using <th> for headings and <td> for data cells.',
  },
  {
    levelNumber: 5,
    title: 'Interactive Forms & Inputs',
    topic: 'Forms and inputs',
    difficulty: 'Intermediate',
    description: 'Construct an accessible login form with labels, inputs, and submit action.',
    objective: 'Connect labels, required inputs, and submit button inside <form>.',
    timeLimitSeconds: 120,
    parSeconds: 42,
    baseXp: 125,
    baseCoins: 45,
    starterHtml: `<form action="/login" method="post">
  <h2>Student Sign In</h2>
  <label for="email">Email</label>
  <input id="email" type="email" required>
  <label for="pass">Password</label>
  <input id="pass" type="password" required>
  <button type="submit">Sign In</button>
</form>`,
    structureExplanation: '<form> wraps accessible <label> elements paired with self-closing <input> fields and ends with a submit <button>.',
  },
  {
    levelNumber: 6,
    title: 'Semantic HTML5 Landmarks',
    topic: 'Semantic HTML',
    difficulty: 'Intermediate',
    description: 'Replace generic divs with meaningful header, nav, main, article, and footer regions.',
    objective: 'Arrange the landmark regions in standard top-to-bottom document order.',
    timeLimitSeconds: 125,
    parSeconds: 44,
    baseXp: 140,
    baseCoins: 50,
    starterHtml: `<header>
  <h1>Codevaible Journal</h1>
  <nav>
    <a href="#articles">Articles</a>
  </nav>
</header>
<main>
  <article>
    <h2>Why Semantics Matter</h2>
    <p>Meaningful tags boost SEO and accessibility.</p>
  </article>
</main>
<footer>
  <p>Codevaible Platform</p>
</footer>`,
    structureExplanation: 'Landmark order flows cleanly from <header> (containing <nav>) to <main> (containing <article>) down to <footer>.',
  },
  {
    levelNumber: 7,
    title: 'HTML Document with Embedded CSS',
    topic: 'HTML with CSS',
    difficulty: 'Intermediate',
    description: 'Integrate a CSS <style> block inside <head> to style elements in <body>.',
    objective: 'Keep metadata and <style> inside <head>, then open styled content in <body>.',
    timeLimitSeconds: 135,
    parSeconds: 45,
    baseXp: 155,
    baseCoins: 55,
    starterHtml: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Styled Box</title>
  <style>.box { padding: 20px; color: #4f46e5; }</style>
</head>
<body>
  <section class="box">
    <h1>Styled Headline</h1>
    <p>CSS rules belong in head or linked stylesheets.</p>
  </section>
</body>
</html>`,
    structureExplanation: 'Placing <style> inside <head> ensures styles are parsed before the browser paints elements inside <body>.',
  },
  {
    levelNumber: 8,
    title: 'Full Web Triad: HTML + CSS + JS',
    topic: 'HTML, CSS, and JavaScript combined',
    difficulty: 'Advanced',
    description: 'Combine document structure, visual styling, and interactive script behavior.',
    objective: 'Order head styles first, interactive DOM buttons in body, and script last.',
    timeLimitSeconds: 150,
    parSeconds: 50,
    baseXp: 175,
    baseCoins: 60,
    starterHtml: `<!DOCTYPE html>
<html lang="en">
<head>
  <title>Live Counter</title>
  <style>.badge { color: #059669; font-weight: bold; }</style>
</head>
<body>
  <main>
    <h1 class="badge" id="status">Ready</h1>
    <button id="goBtn">Activate</button>
  </main>
  <script>document.getElementById('goBtn').onclick = () => { status.textContent = 'Running'; };</script>
</body>
</html>`,
    structureExplanation: 'Placing <script> right before </body> ensures DOM elements like #goBtn already exist when the script runs.',
  },
  {
    levelNumber: 9,
    title: 'Debug & Repair Broken HTML',
    topic: 'Debugging and fixing HTML',
    difficulty: 'Advanced',
    description: 'Spot nesting errors from a broken snippet and assemble the fixed, valid HTML tree.',
    objective: 'Fix the mismatched </head>/<body> order and overlapping tags into valid markup.',
    buggyPreviewNote: 'Buggy input had <body> opened before </head> and unclosed <section>. Arrange the repaired sequence cleanly!',
    timeLimitSeconds: 155,
    parSeconds: 52,
    baseXp: 190,
    baseCoins: 65,
    starterHtml: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Fixed Layout</title>
</head>
<body>
  <section>
    <h1>Valid Nesting</h1>
    <p>Every tag closes in reverse opening order.</p>
  </section>
</body>
</html>`,
    structureExplanation: 'HTML tags follow LIFO (Last-In, First-Out) nesting: inner <p> and <h1> close before <section>, and </head> closes before <body>.',
  },
  {
    levelNumber: 10,
    title: 'Master Full-Stack Page Architecture',
    topic: 'Advanced HTML challenge',
    difficulty: 'Advanced',
    description: 'Complete the master HTML5 architecture with metadata, CSS, form, landmarks, and JS.',
    objective: 'Build the entire production-grade document without losing your 3 hearts.',
    timeLimitSeconds: 180,
    parSeconds: 60,
    baseXp: 220,
    baseCoins: 80,
    starterHtml: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Codevaible App</title>
  <style>.panel { padding: 16px; border-radius: 8px; }</style>
</head>
<body>
  <header>
    <h1>Dashboard</h1>
  </header>
  <main class="panel">
    <form id="taskForm">
      <label for="task">Task</label>
      <input id="task" type="text" required>
      <button type="submit">Save</button>
    </form>
  </main>
  <footer>
    <p>Codevaible Mastery</p>
  </footer>
  <script>console.log('Dashboard initialized');</script>
</body>
</html>`,
    structureExplanation: 'Master HTML5 combines UTF-8/viewport metadata, scoped CSS in <head>, semantic <header>/<main>/<footer> landmarks, accessible <form> controls, and bottom-loaded <script>.',
  },
];

const DAILY_CHALLENGE_POOL: Omit<DailyChallengeConfig, 'dateKey' | 'id'>[] = [
  {
    title: 'Semantic Hero Card Sprint',
    difficulty: 'Beginner',
    description: 'Assemble a clean semantic hero section with call-to-action link and caption.',
    bonusXp: REWARD_CONFIG.dailyChallengeBonusXp,
    bonusCoins: REWARD_CONFIG.dailyChallengeBonusCoins,
    timeLimitSeconds: 100,
    starterHtml: `<section>
  <header>
    <h1>Daily Code Sprint</h1>
    <p>Master HTML structure one round a day.</p>
  </header>
  <a href="/code-lab">Open Code Lab</a>
</section>`,
    structureExplanation: 'Sections can contain an internal <header> grouping title and subtitle before an action link.',
  },
  {
    title: 'Accessible Feedback Form',
    difficulty: 'Intermediate',
    description: 'Build a valid feedback form pairing fieldset, legend, label, input, and button.',
    bonusXp: REWARD_CONFIG.dailyChallengeBonusXp,
    bonusCoins: REWARD_CONFIG.dailyChallengeBonusCoins,
    timeLimitSeconds: 120,
    starterHtml: `<form action="/feedback" method="post">
  <fieldset>
    <legend>Rate Today's Challenge</legend>
    <label for="note">Your Feedback</label>
    <input id="note" type="text" required>
    <button type="submit">Submit</button>
  </fieldset>
</form>`,
    structureExplanation: '<fieldset> and <legend> group related inputs accessibly inside a <form>.',
  },
  {
    title: 'Data Metrics Table Build',
    difficulty: 'Intermediate',
    description: 'Structure a weekly progress metrics table with caption, thead, and tbody.',
    bonusXp: REWARD_CONFIG.dailyChallengeBonusXp,
    bonusCoins: REWARD_CONFIG.dailyChallengeBonusCoins,
    timeLimitSeconds: 120,
    starterHtml: `<table>
  <caption>Weekly Progress</caption>
  <thead>
    <tr>
      <th>Day</th>
      <th>XP</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Monday</td>
      <td>120</td>
    </tr>
  </tbody>
</table>`,
    structureExplanation: '<caption> appears immediately inside <table> before <thead> and <tbody>.',
  },
  {
    title: 'HTML + CSS Theme Banner',
    difficulty: 'Advanced',
    description: 'Wire a responsive HTML5 document with scoped CSS variables and semantic footer.',
    bonusXp: REWARD_CONFIG.dailyChallengeBonusXp,
    bonusCoins: REWARD_CONFIG.dailyChallengeBonusCoins,
    timeLimitSeconds: 140,
    starterHtml: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Theme Banner</title>
  <style>.banner { background: #1e293b; color: #f8fafc; }</style>
</head>
<body>
  <main class="banner">
    <h1>Clean Markup Daily</h1>
    <p>Consistent structure powers every interface.</p>
  </main>
</body>
</html>`,
    structureExplanation: 'CSS classes declared inside <head><style> style matching classes in <body>.',
  },
  {
    title: 'Interactive Toggle Widget',
    difficulty: 'Advanced',
    description: 'Assemble an accessible toggle panel combining HTML5, CSS, and JavaScript.',
    bonusXp: REWARD_CONFIG.dailyChallengeBonusXp,
    bonusCoins: REWARD_CONFIG.dailyChallengeBonusCoins,
    timeLimitSeconds: 150,
    starterHtml: `<!DOCTYPE html>
<html lang="en">
<head>
  <title>Daily Toggle</title>
  <style>.active { color: #10b981; }</style>
</head>
<body>
  <section>
    <h2 id="state">Off</h2>
    <button id="toggleBtn">Switch</button>
  </section>
  <script>document.getElementById('toggleBtn').onclick = () => { state.classList.toggle('active'); };</script>
</body>
</html>`,
    structureExplanation: 'Keeping <script> after <section> lets event listeners attach cleanly to DOM IDs.',
  },
];

/**
 * Returns today's date string (YYYY-MM-DD in UTC) for deterministic Daily Challenge selection.
 */
export function getTodayDateKey(date: Date = new Date()): string {
  return date.toISOString().split('T')[0];
}

/**
 * Returns current ISO week identifier (e.g. "2026-W50") for weekly leaderboard tracking.
 */
export function getCurrentWeekKey(date: Date = new Date()): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/**
 * Deterministic date-based daily challenge selector (identical across all users on the same UTC date).
 */
export function getDailyChallengeForDate(dateKey: string = getTodayDateKey()): DailyChallengeConfig {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  const item = DAILY_CHALLENGE_POOL[hash % DAILY_CHALLENGE_POOL.length];
  return {
    ...item,
    id: `daily-${dateKey}`,
    dateKey,
  };
}
