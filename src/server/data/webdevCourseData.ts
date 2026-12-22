/**
 * Authoritative server-side curriculum & 300-MCQ randomized examination bank
 * for the Codevaible Web Development Course (HTML, CSS, JavaScript).
 *
 * SECURITY: Never import this module from frontend code — it contains
 * exam answer keys (`correctIndex`) and explanations used strictly for
 * server-side grading.
 */

import { EXTRA_WEBDEV_QUESTIONS } from './webdevQuestionsExtra';

export const WEBDEV_COURSE_ID = 'web-development-course';

export const WEBDEV_EXAM_CONFIG = {
  totalQuestions: 100,
  htmlCount: 35,
  cssCount: 35,
  jsCount: 30,
  durationMinutes: 90,
  passingScore: 70,
  examFeeInr: 49,
  examFeePaise: 4900,
  currency: 'INR',
} as const;

export interface WebDevCourseSeed {
  id: string;
  slug: string;
  title: string;
  description: string;
  objectives: string[];
  requirements: string[];
  passingScore: number;
  totalQuestions: number;
  durationMinutes: number;
}

export interface WebDevModuleSeed {
  id: string;
  slug: 'html' | 'css' | 'javascript';
  title: string;
  description: string;
  sortOrder: number;
}

export interface WebDevNoteSeed {
  id: string;
  moduleId: string;
  slug: string;
  title: string;
  explanation: string;
  syntax: string;
  codeExample: string;
  expectedOutput: string;
  importantPoints: string[];
  sortOrder: number;
}

export interface WebDevQuestionSeed {
  id: string;
  moduleId: string;
  questionNumber: number;
  questionText: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export const WEBDEV_COURSE: WebDevCourseSeed = {
  id: WEBDEV_COURSE_ID,
  slug: 'web-development-course',
  title: 'Web Development Course',
  description: 'Learn HTML, CSS and JavaScript from beginner to practical development.',
  objectives: [
    'Build clean, accessible, and semantic web pages using HTML5.',
    'Style modern, responsive layouts with CSS3, Flexbox, Grid, and animations.',
    'Add interactivity, logic, DOM updates, and event handling with JavaScript.',
    'Combine HTML, CSS, and JavaScript to create practical web interfaces.',
    'Earn a verifiable Codevaible certificate by passing the 100-question final exam.',
  ],
  requirements: [
    'Enroll for FREE with your accurate full name (printed on your certificate).',
    'Study all 3 FREE modules: HTML (8 topics), CSS (10 topics), and JavaScript (10 topics).',
    'Pay the ₹49 examination fee per attempt (including retakes) to take the 90-minute randomized 100-question final exam (HTML: 35, CSS: 35, JS: 30) drawn from a 300-question bank.',
    'Score at least 70% (70/100) to pass and automatically receive your FREE official A4 PDF certificate with QR verification.',
  ],
  passingScore: WEBDEV_EXAM_CONFIG.passingScore,
  totalQuestions: WEBDEV_EXAM_CONFIG.totalQuestions,
  durationMinutes: WEBDEV_EXAM_CONFIG.durationMinutes,
};

export const WEBDEV_MODULES: WebDevModuleSeed[] = [
  {
    id: 'mod-html',
    slug: 'html',
    title: 'Module 1: HTML',
    description: 'Master the structure of the web with semantic HTML5 elements, forms, tables, and media.',
    sortOrder: 1,
  },
  {
    id: 'mod-css',
    slug: 'css',
    title: 'Module 2: CSS',
    description: 'Design responsive, polished interfaces using selectors, box model, Flexbox, Grid, and animations.',
    sortOrder: 2,
  },
  {
    id: 'mod-javascript',
    slug: 'javascript',
    title: 'Module 3: JavaScript',
    description: 'Bring websites to life with variables, logic, functions, arrays, objects, DOM manipulation, and events.',
    sortOrder: 3,
  },
];

export const WEBDEV_NOTES: WebDevNoteSeed[] = [
  // ================= MODULE 1: HTML (8 Topics) =================
  {
    id: 'note-html-1',
    moduleId: 'mod-html',
    slug: 'introduction-to-html',
    title: 'Introduction to HTML',
    sortOrder: 1,
    explanation:
      'HTML (HyperText Markup Language) is the standard markup language used to structure content on the web. It is not a programming language; instead, it uses tags enclosed in angle brackets to describe headings, paragraphs, links, images, lists, forms, and page sections so browsers know how to render them.',
    syntax: `<tagname attribute="value">Content</tagname>\n<void-element attribute="value" />`,
    codeExample: `<h1>Welcome to Web Development</h1>\n<p>HTML defines the structure and meaning of a web page.</p>\n<a href="https://codevaible.in">Visit Codevaible</a>`,
    expectedOutput:
      'A large bold heading reading "Welcome to Web Development", followed by a paragraph and a clickable blue link labeled "Visit Codevaible".',
    importantPoints: [
      'HTML files use the .html or .htm file extension.',
      'Most HTML elements have an opening tag, content, and a closing tag.',
      'Void elements such as <img>, <br>, <hr>, <input>, and <meta> do not have closing tags.',
      'Attributes are always written inside the opening tag using name="value" pairs.',
    ],
  },
  {
    id: 'note-html-2',
    moduleId: 'mod-html',
    slug: 'html-document-structure',
    title: 'HTML Document Structure',
    sortOrder: 2,
    explanation:
      'Every modern HTML5 document follows a predictable boilerplate structure. The <!DOCTYPE html> declaration tells the browser to use standards mode. Inside <html>, the <head> stores metadata (title, character encoding, viewport settings, linked CSS), while <body> contains all visible page content.',
    syntax: `<!DOCTYPE html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <title>Page Title</title>\n  </head>\n  <body>\n    <!-- Visible content -->\n  </body>\n</html>`,
    codeExample: `<!DOCTYPE html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <title>My First Page</title>\n  </head>\n  <body>\n    <h1>Hello, World!</h1>\n    <p>My document is properly structured.</p>\n  </body>\n</html>`,
    expectedOutput:
      'The browser tab displays "My First Page", and the page shows the heading "Hello, World!" and paragraph underneath.',
    importantPoints: [
      'Always place <!DOCTYPE html> as the very first line of an HTML file.',
      'Set lang="en" on <html> to help screen readers and search engines.',
      '<meta charset="UTF-8"> ensures emojis and international characters render properly.',
      'The viewport meta tag is required for responsive mobile layouts.',
    ],
  },
  {
    id: 'note-html-3',
    moduleId: 'mod-html',
    slug: 'headings-and-paragraphs',
    title: 'Headings and Paragraphs',
    sortOrder: 3,
    explanation:
      'HTML offers six levels of headings from <h1> (most important) to <h6> (least important). Use headings to outline your document hierarchy rather than just to make text bold or large. Paragraphs use <p>, while inline tags like <strong>, <em>, <mark>, and <code> add meaning inside text blocks.',
    syntax: `<h1>Main Title</h1>\n<h2>Section Title</h2>\n<p>Text with <strong>important</strong> and <em>emphasized</em> words.</p>`,
    codeExample: `<h1>Web Development Guide</h1>\n<h2>Frontend Basics</h2>\n<p>HTML provides <strong>structure</strong> and CSS handles <em>presentation</em>.</p>\n<p>Press <kbd>Ctrl</kbd> + <kbd>S</kbd> to save.<br />Keep practicing daily.</p>`,
    expectedOutput:
      'A clear hierarchy with a large H1 title, medium H2 subtitle, and two formatted paragraphs with bold text, italics, and a line break.',
    importantPoints: [
      'Aim for one main <h1> per page for accessibility and SEO clarity.',
      'Do not skip heading levels unnecessarily (e.g., jumping from <h1> directly to <h4>).',
      'Browsers collapse extra spaces and newlines in HTML unless wrapped in <pre>.',
      'Use <strong> and <em> for semantic importance rather than purely visual <b> and <i>.',
    ],
  },
  {
    id: 'note-html-4',
    moduleId: 'mod-html',
    slug: 'links-and-images',
    title: 'Links and Images',
    sortOrder: 4,
    explanation:
      'Hyperlinks are created with the anchor tag <a> and the href attribute to connect web pages, sections (#id), email addresses (mailto:), or external URLs. Images are embedded using the self-closing <img> tag with src (image path/URL) and alt (accessible text description).',
    syntax: `<a href="https://example.com" target="_blank" rel="noopener noreferrer">Link Text</a>\n<img src="photo.jpg" alt="Clear description" width="400" height="250" />`,
    codeExample: `<a href="#about">Jump to About</a>\n<a href="https://codevaible.in" target="_blank" rel="noopener noreferrer">Open Codevaible</a>\n<img src="campus.jpg" alt="Students learning web development in a lab" width="320" height="200" />`,
    expectedOutput:
      'An in-page jump link, an external link that opens safely in a new tab, and an image displaying its alt text if the file fails to load.',
    importantPoints: [
      'Always include rel="noopener noreferrer" when using target="_blank".',
      'Every meaningful <img> must have descriptive alt text for screen readers and SEO.',
      'Providing width and height prevents layout shift while images load.',
      'Use relative paths (./images/logo.png) for local assets and full https:// URLs for external links.',
    ],
  },
  {
    id: 'note-html-5',
    moduleId: 'mod-html',
    slug: 'lists-and-tables',
    title: 'Lists and Tables',
    sortOrder: 5,
    explanation:
      'HTML supports unordered lists (<ul> with bullets), ordered lists (<ol> with numbers), and description lists (<dl> with <dt> and <dd>). For structured tabular data (like schedules or scorecards), use <table> with <thead>, <tbody>, <tr> (row), <th> (header cell), and <td> (data cell).',
    syntax: `<ul><li>Item</li></ul>\n<ol><li>First</li></ol>\n<table>\n  <thead><tr><th>Header</th></tr></thead>\n  <tbody><tr><td>Data</td></tr></tbody>\n</table>`,
    codeExample: `<h3>Frontend Stack</h3>\n<ul>\n  <li>HTML</li>\n  <li>CSS</li>\n  <li>JavaScript</li>\n</ul>\n\n<table>\n  <thead>\n    <tr><th>Module</th><th>Questions</th></tr>\n  </thead>\n  <tbody>\n    <tr><td>HTML</td><td>35</td></tr>\n    <tr><td>CSS</td><td>35</td></tr>\n    <tr><td>JavaScript</td><td>30</td></tr>\n  </tbody>\n</table>`,
    expectedOutput:
      'A bulleted list of three technologies followed by a clean two-column table showing question counts per module.',
    importantPoints: [
      'Use <th> inside <thead> for table headers; browsers bold and center them by default.',
      'Use colspan and rowspan attributes when a cell should span multiple columns or rows.',
      'Never use HTML tables to build overall page layouts — use CSS Flexbox or Grid.',
      'Lists can be nested inside <li> elements to represent sub-items or menus.',
    ],
  },
  {
    id: 'note-html-6',
    moduleId: 'mod-html',
    slug: 'forms-and-input-fields',
    title: 'Forms and Input Fields',
    sortOrder: 6,
    explanation:
      'Forms collect user input and submit it to a server or JavaScript handler. Inside <form>, use <label> linked to each input via matching for and id attributes. HTML5 provides specialized input types (email, password, number, date, checkbox, radio, file) plus built-in validation attributes like required, minlength, and pattern.',
    syntax: `<form action="/submit" method="POST">\n  <label for="email">Email</label>\n  <input id="email" name="email" type="email" required />\n  <button type="submit">Submit</button>\n</form>`,
    codeExample: `<form action="/enroll" method="POST">\n  <label for="fullName">Full Name</label>\n  <input id="fullName" name="fullName" type="text" placeholder="Aarav Sharma" required />\n\n  <label for="role">Track</label>\n  <select id="role" name="track">\n    <option value="frontend">Frontend</option>\n    <option value="fullstack">Full Stack</option>\n  </select>\n\n  <button type="submit">Enroll Now</button>\n</form>`,
    expectedOutput:
      'A labeled registration form with a required text input, dropdown select menu, and submit button.',
    importantPoints: [
      'Always associate every <input> with a <label> using matching for and id values.',
      'The name attribute determines the key sent when the form is submitted.',
      'Radio buttons sharing the same name attribute act as a single exclusive group.',
      'Use method="POST" for sensitive or state-changing submissions rather than GET.',
    ],
  },
  {
    id: 'note-html-7',
    moduleId: 'mod-html',
    slug: 'semantic-html',
    title: 'Semantic HTML',
    sortOrder: 7,
    explanation:
      'Semantic HTML elements clearly describe their purpose to both developers and browsers. Instead of wrapping everything in generic <div> tags, use <header>, <nav>, <main>, <section>, <article>, <aside>, <figure>, <figcaption>, and <footer> to improve accessibility, maintainability, and SEO.',
    syntax: `<header><nav>...</nav></header>\n<main>\n  <section><article>...</article></section>\n  <aside>...</aside>\n</main>\n<footer>...</footer>`,
    codeExample: `<header>\n  <h1>Codevaible Blog</h1>\n  <nav aria-label="Main">\n    <a href="/">Home</a>\n    <a href="/courses">Courses</a>\n  </nav>\n</header>\n<main>\n  <article>\n    <h2>Why Semantic HTML Matters</h2>\n    <p>Screen readers navigate landmarks like main, nav, and footer quickly.</p>\n  </article>\n</main>\n<footer><p>© 2026 Codevaible</p></footer>`,
    expectedOutput:
      'A structured web page where header, navigation, main article, and footer carry clear semantic meaning.',
    importantPoints: [
      'Each page should have only one visible <main> element representing primary content.',
      '<article> represents self-contained content (blog post, card, comment); <section> groups related themes.',
      'Use <button> for actions (submitting, opening modals) and <a> for navigation.',
      'Semantic tags work seamlessly with assistive technologies without extra ARIA hacks.',
    ],
  },
  {
    id: 'note-html-8',
    moduleId: 'mod-html',
    slug: 'html-practice-examples',
    title: 'HTML Practice Examples',
    sortOrder: 8,
    explanation:
      'Combining document structure, headings, links, images, lists, tables, and forms lets you build complete real-world pages with pure HTML. Below is a compact student profile card and course summary page combining semantic elements and interactive contact links.',
    syntax: `<section>\n  <h2>Profile</h2>\n  <figure><img src="..." alt="..." /><figcaption>...</figcaption></figure>\n  <dl><dt>Skill</dt><dd>HTML5</dd></dl>\n</section>`,
    codeExample: `<main>\n  <section id="profile">\n    <h1>Ananya Verma</h1>\n    <p>Aspiring Frontend Developer</p>\n    <figure>\n      <img src="avatar.png" alt="Portrait of Ananya Verma" width="120" height="120" />\n      <figcaption>Learning at Codevaible</figcaption>\n    </figure>\n    <h2>Skills</h2>\n    <ul>\n      <li>Semantic HTML5</li>\n      <li>Accessible Forms</li>\n      <li>Responsive Tables</li>\n    </ul>\n    <a href="mailto:ananya@example.com">Send Email</a>\n  </section>\n</main>`,
    expectedOutput:
      'A clean semantic profile section displaying the student name, image with caption, bulleted skills list, and mailto link.',
    importantPoints: [
      'Validate your markup regularly to catch unclosed tags or duplicate IDs.',
      'Write meaningful comments <!-- Section name --> to keep large HTML files readable.',
      'Keep content (HTML) separate from styling (CSS) and behavior (JavaScript).',
      'Test keyboard navigation using the Tab key to verify form and link accessibility.',
    ],
  },

  // ================= MODULE 2: CSS (10 Topics) =================
  {
    id: 'note-css-1',
    moduleId: 'mod-css',
    slug: 'introduction-to-css',
    title: 'Introduction to CSS',
    sortOrder: 1,
    explanation:
      'CSS (Cascading Style Sheets) controls the visual appearance of HTML documents — colors, fonts, spacing, layout, responsiveness, and animations. CSS can be applied in three ways: inline (style attribute), internal (<style> tag inside <head>), or external (.css file linked via <link>). External stylesheets are best for real projects.',
    syntax: `selector {\n  property: value;\n}\n/* Link external CSS in <head> */\n<link rel="stylesheet" href="styles.css" />`,
    codeExample: `/* styles.css */\nbody {\n  font-family: Arial, sans-serif;\n  background-color: #f8fafc;\n  color: #0f172a;\n}\n\nh1 {\n  color: #2563eb;\n}`,
    expectedOutput:
      'The entire page adopts a clean sans-serif font, soft slate background, dark text, and blue main headings.',
    importantPoints: [
      'External CSS keeps styles reusable across multiple pages and improves caching.',
      'The "Cascade" resolves conflicts using origin, specificity, and source order.',
      'Inline styles have higher specificity than internal and external stylesheet rules.',
      'CSS comments use /* comment */ syntax (not <!-- -->).',
    ],
  },
  {
    id: 'note-css-2',
    moduleId: 'mod-css',
    slug: 'css-selectors',
    title: 'CSS Selectors',
    sortOrder: 2,
    explanation:
      'Selectors target which HTML elements receive styling rules. Core selectors include element (p), class (.card), ID (#hero), universal (*), attribute ([type="email"]), combinators (descendant space, child >, adjacent +), pseudo-classes (:hover, :focus, :nth-child), and pseudo-elements (::before, ::after).',
    syntax: `element { }\n.class-name { }\n#unique-id { }\nparent > child { }\na:hover { }`,
    codeExample: `.btn {\n  background: #2563eb;\n  color: #ffffff;\n}\n.btn:hover {\n  background: #1d4ed8;\n}\n#main-title {\n  font-size: 2rem;\n}\ninput[type="email"] {\n  border: 2px solid #94a3b8;\n}`,
    expectedOutput:
      'Buttons turn blue and darken on hover; the element with id="main-title" enlarges; email inputs display a slate border.',
    importantPoints: [
      'Specificity order (low to high): element < class/pseudo-class/attribute < ID < inline style.',
      'Classes (.card) are reusable and preferred over IDs (#card) for styling.',
      'Avoid overusing !important because it makes styles difficult to override and debug.',
      'Use :focus-visible to preserve clear keyboard focus outlines for accessibility.',
    ],
  },
  {
    id: 'note-css-3',
    moduleId: 'mod-css',
    slug: 'colors-and-backgrounds',
    title: 'Colors and Backgrounds',
    sortOrder: 3,
    explanation:
      'CSS supports multiple color formats: named colors (navy), hex (#1d4ed8), RGB/RGBA (rgba(37, 99, 235, 0.2)), and HSL/HSLA (hsl(221, 83%, 53%)). Backgrounds can hold solid colors, images, repeat rules, sizing (cover/contain), positions, and linear or radial gradients.',
    syntax: `color: #0f172a;\nbackground: linear-gradient(135deg, #2563eb, #0ea5e9);\nbackground-size: cover;\nbackground-position: center;`,
    codeExample: `.hero-banner {\n  color: #ffffff;\n  background-image: linear-gradient(to right, #1e3a8a, #2563eb);\n  padding: 2rem;\n  border-radius: 12px;\n}\n.badge {\n  background-color: rgba(255, 255, 255, 0.2);\n}`,
    expectedOutput:
      'A rounded banner with a smooth dark-to-bright blue gradient, crisp white text, and a translucent badge.',
    importantPoints: [
      'Ensure strong color contrast between text and background for readability.',
      'rgba() and hsla() let you apply transparency to only the color without fading child elements.',
      'opacity fades the entire element including text and children.',
      'background-size: cover fills the container while preserving the image aspect ratio.',
    ],
  },
  {
    id: 'note-css-4',
    moduleId: 'mod-css',
    slug: 'margin-and-padding',
    title: 'Margin and Padding',
    sortOrder: 4,
    explanation:
      'Padding creates inner space between an element’s content and its border, while margin creates outer space between an element’s border and surrounding elements. Both support shorthand notation: 1 value (all sides), 2 values (top/bottom, left/right), 3 values (top, left/right, bottom), or 4 values (clockwise: top, right, bottom, left).',
    syntax: `padding: top right bottom left;\nmargin: top right bottom left;\nmargin: 0 auto; /* Center block element horizontally */`,
    codeExample: `.card {\n  width: 300px;\n  padding: 20px 24px;\n  margin: 16px auto;\n  border: 1px solid #cbd5e1;\n}`,
    expectedOutput:
      'A 300px-wide bordered card centered horizontally with 20px top/bottom and 24px left/right internal breathing room.',
    importantPoints: [
      'Vertical margins of adjacent block elements can collapse into the larger single margin.',
      'Padding expands the background area; margin is always transparent.',
      'margin: 0 auto centers a block element horizontally only when it has an explicit width.',
      'Negative margins are valid and pull elements closer, whereas negative padding is invalid.',
    ],
  },
  {
    id: 'note-css-5',
    moduleId: 'mod-css',
    slug: 'box-model',
    title: 'CSS Box Model',
    sortOrder: 5,
    explanation:
      'Every HTML element is rendered as a rectangular box composed of four concentric layers from inside to outside: Content, Padding, Border, and Margin. By default, CSS uses content-box (where padding and border add to declared width). Setting box-sizing: border-box includes padding and border inside the declared width, making layouts much easier to size.',
    syntax: `*,\n*::before,\n*::after {\n  box-sizing: border-box;\n}`,
    codeExample: `.box {\n  box-sizing: border-box;\n  width: 240px;\n  padding: 20px;\n  border: 4px solid #2563eb;\n  margin: 16px;\n}`,
    expectedOutput:
      'The box renders with an exact total visible width of 240px (192px content + 40px padding + 8px border), plus 16px outer margin.',
    importantPoints: [
      'Under content-box, width: 200px + padding: 20px + border: 5px results in 250px total width.',
      'Under border-box, width: 200px remains 200px total regardless of padding or border.',
      'outline sits outside the border and does not take up layout space.',
      'Use browser DevTools to inspect the live Box Model diagram for any element.',
    ],
  },
  {
    id: 'note-css-6',
    moduleId: 'mod-css',
    slug: 'flexbox',
    title: 'Flexbox Layout',
    sortOrder: 6,
    explanation:
      'Flexbox (Flexible Box Layout) is a one-dimensional layout system for arranging items in a row or column. Applying display: flex to a container lets you align children along the main axis with justify-content, align along the cross axis with align-items, wrap items with flex-wrap, and add even spacing with gap.',
    syntax: `.container {\n  display: flex;\n  flex-direction: row;\n  justify-content: space-between;\n  align-items: center;\n  gap: 1rem;\n}`,
    codeExample: `.navbar {\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  padding: 12px 24px;\n}\n.nav-links {\n  display: flex;\n  gap: 16px;\n  flex-wrap: wrap;\n}`,
    expectedOutput:
      'A navigation bar with the logo on the left, links evenly spaced on the right, and everything vertically centered.',
    importantPoints: [
      'justify-content controls the main axis; align-items controls the cross axis.',
      'When flex-direction is column, the main axis becomes vertical and cross axis horizontal.',
      'flex: 1 lets a child grow to share available remaining space.',
      'gap adds clean spacing between flex items without awkward outer edge margins.',
    ],
  },
  {
    id: 'note-css-7',
    moduleId: 'mod-css',
    slug: 'css-grid',
    title: 'CSS Grid Layout',
    sortOrder: 7,
    explanation:
      'CSS Grid is a two-dimensional layout system that manages both rows and columns simultaneously. With grid-template-columns, grid-template-rows, the fractional unit (fr), repeat(), and minmax(), you can create complex responsive dashboards and card galleries with minimal code.',
    syntax: `.grid {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));\n  gap: 1.25rem;\n}`,
    codeExample: `.course-grid {\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  gap: 20px;\n}\n.featured-card {\n  grid-column: span 2;\n}`,
    expectedOutput:
      'A three-column grid where cards align cleanly in rows and columns, and the featured card spans across two columns.',
    importantPoints: [
      '1fr represents one fraction of the remaining free space in the grid container.',
      'Use repeat(auto-fit, minmax(240px, 1fr)) for responsive grids without media queries.',
      'grid-column: 1 / -1 spans an item across all columns of an explicit grid.',
      'Combine Grid for overall page structure and Flexbox for alignment inside individual cards.',
    ],
  },
  {
    id: 'note-css-8',
    moduleId: 'mod-css',
    slug: 'responsive-design',
    title: 'Responsive Design',
    sortOrder: 8,
    explanation:
      'Responsive design ensures your website adapts smoothly across mobile phones, tablets, laptops, and large monitors. Key techniques include fluid widths (%, max-width), relative units (rem, vw, vh), flexible images (max-width: 100%), mobile-first media queries (@media), and CSS clamp().',
    syntax: `@media (min-width: 768px) {\n  .layout { grid-template-columns: 1fr 1fr; }\n}\nimg { max-width: 100%; height: auto; }`,
    codeExample: `.cards {\n  display: grid;\n  grid-template-columns: 1fr;\n  gap: 16px;\n}\n@media (min-width: 768px) {\n  .cards {\n    grid-template-columns: repeat(2, 1fr);\n  }\n}\n@media (min-width: 1024px) {\n  .cards {\n    grid-template-columns: repeat(3, 1fr);\n  }\n}`,
    expectedOutput:
      'Cards stack in 1 column on phones, expand to 2 columns on tablets, and display 3 columns on desktop screens.',
    importantPoints: [
      'Mobile-first design starts with base phone styles and adds min-width media queries for larger screens.',
      'rem scales relative to the root <html> font-size, whereas em scales relative to the parent element.',
      'Always include <meta name="viewport" content="width=device-width, initial-scale=1.0"> in HTML.',
      'Avoid fixed pixel widths on main containers so mobile devices do not scroll horizontally.',
    ],
  },
  {
    id: 'note-css-9',
    moduleId: 'mod-css',
    slug: 'css-animations',
    title: 'CSS Transitions & Animations',
    sortOrder: 9,
    explanation:
      'CSS transitions smoothly interpolate property changes triggered by states like :hover, while @keyframes animations run multi-step motion sequences automatically or on repeat. Animating transform and opacity keeps motion silky smooth because browsers accelerate them on the GPU.',
    syntax: `transition: transform 0.2s ease, opacity 0.2s ease;\n@keyframes fadeIn {\n  from { opacity: 0; transform: translateY(8px); }\n  to { opacity: 1; transform: translateY(0); }\n}`,
    codeExample: `.card {\n  transition: transform 0.25s ease, box-shadow 0.25s ease;\n}\n.card:hover {\n  transform: translateY(-4px);\n}\n@keyframes pulse {\n  0%, 100% { transform: scale(1); }\n  50% { transform: scale(1.06); }\n}\n.cta-badge {\n  animation: pulse 2s infinite ease-in-out;\n}`,
    expectedOutput:
      'Cards lift smoothly on hover, and the badge gently pulses in size every two seconds.',
    importantPoints: [
      'Prefer animating transform and opacity instead of width, height, top, or left.',
      'animation-fill-mode: forwards keeps the element at its final keyframe style.',
      'Respect prefers-reduced-motion media query for users sensitive to motion.',
      'transition requires a state trigger; @keyframes can play immediately upon load.',
    ],
  },
  {
    id: 'note-css-10',
    moduleId: 'mod-css',
    slug: 'practical-styling-examples',
    title: 'Practical Styling Examples',
    sortOrder: 10,
    explanation:
      'Real-world CSS combines custom properties (CSS variables), box-sizing, Flexbox/Grid, spacing scale, subtle borders, and hover transitions to build reusable components such as pricing cards, headers, and responsive alerts.',
    syntax: `:root { --brand: #2563eb; --surface: #ffffff; }\n.component { background: var(--surface); color: var(--brand); }`,
    codeExample: `:root {\n  --primary: #2563eb;\n  --text: #0f172a;\n  --radius: 14px;\n}\n.course-card {\n  max-width: 340px;\n  padding: 24px;\n  border: 1px solid #e2e8f0;\n  border-radius: var(--radius);\n  background: #ffffff;\n  color: var(--text);\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n}\n.course-card button {\n  background: var(--primary);\n  color: #ffffff;\n  border: none;\n  border-radius: 10px;\n  padding: 10px 16px;\n  cursor: pointer;\n}`,
    expectedOutput:
      'A crisp, modern course card styled with CSS variables, vertical Flexbox gap, rounded corners, and a primary blue action button.',
    importantPoints: [
      'Define theme tokens inside :root using --variable-name and access them via var(--variable-name).',
      'Consistent spacing and border-radius values create a cohesive visual design system.',
      'Use position: sticky for headers that stay visible while scrolling inside their container.',
      'Test both light text and button hover states across narrow and wide viewports.',
    ],
  },

  // ================= MODULE 3: JAVASCRIPT (10 Topics) =================
  {
    id: 'note-js-1',
    moduleId: 'mod-javascript',
    slug: 'introduction-to-javascript',
    title: 'Introduction to JavaScript',
    sortOrder: 1,
    explanation:
      'JavaScript is the programming language of the web that adds logic, data processing, and interactivity to HTML and CSS pages. It runs natively in browsers and also on servers via Node.js. Include scripts with <script src="app.js" defer></script> so HTML finishes parsing before the script executes.',
    syntax: `<script src="app.js" defer></script>\nconsole.log("Hello, JavaScript!");`,
    codeExample: `// Basic output in browser console\nconsole.log("Welcome to Codevaible!");\nconst course = "Web Development";\nconsole.log(\`Learning \${course}\`);`,
    expectedOutput:
      'Console prints:\nWelcome to Codevaible!\nLearning Web Development',
    importantPoints: [
      'Use defer on external <script> tags in <head> to avoid blocking HTML rendering.',
      'JavaScript is case-sensitive: userName and username are different identifiers.',
      'Single-line comments use // and multi-line comments use /* ... */.',
      'Use console.log() in browser DevTools to inspect variables and debug code.',
    ],
  },
  {
    id: 'note-js-2',
    moduleId: 'mod-javascript',
    slug: 'variables-and-data-types',
    title: 'Variables and Data Types',
    sortOrder: 2,
    explanation:
      'Variables store values using let (block-scoped, reassignable) or const (block-scoped, cannot be reassigned). Avoid legacy var because it is function-scoped and hoisted unexpectedly. Core primitive types are string, number, boolean, undefined, null, symbol, and bigint; non-primitive reference types include objects and arrays.',
    syntax: `const siteName = "Codevaible";\nlet score = 0;\nscore = 85;`,
    codeExample: `const studentName = "Riya";\nlet progress = 45;\nconst passed = false;\nlet certificateId = null;\nlet nextLesson; // undefined\n\nconsole.log(typeof studentName, typeof progress, typeof passed, typeof nextLesson);`,
    expectedOutput:
      'Console prints: string number boolean undefined',
    importantPoints: [
      'Prefer const by default; use let only when you need to reassign the variable.',
      'typeof null returns "object" due to a historic JavaScript quirk — check value === null directly.',
      'const prevents reassigning the variable reference, though properties of a const object can still change.',
      'Template literals use backticks (`) and ${expression} for clean string interpolation.',
    ],
  },
  {
    id: 'note-js-3',
    moduleId: 'mod-javascript',
    slug: 'operators',
    title: 'Operators in JavaScript',
    sortOrder: 3,
    explanation:
      'Operators let you calculate, compare, and combine values. Arithmetic operators include +, -, *, /, % (remainder), and ** (exponent). Comparison operators include === (strict equality) and !== (strict inequality). Logical operators include && (AND), || (OR), ! (NOT), and ?? (nullish coalescing).',
    syntax: `const total = a + b;\nconst isEqual = (x === y);\nconst safeName = input ?? "Guest";`,
    codeExample: `const score = 78;\nconst passed = score >= 70 && score <= 100;\nconsole.log(5 == "5");  // true (loose)\nconsole.log(5 === "5"); // false (strict)\nconsole.log(10 % 3);    // 1\nconsole.log(passed);    // true`,
    expectedOutput:
      'Console prints:\ntrue\nfalse\n1\ntrue',
    importantPoints: [
      'Always use === and !== to prevent unexpected automatic type coercion bugs.',
      'The modulo operator % returns the remainder (useful for even/odd checks: n % 2 === 0).',
      'Nullish coalescing (??) falls back only for null or undefined, unlike || which treats 0 and "" as falsy.',
      'Shorthand assignment operators (+=, -=, *=) update variables concisely.',
    ],
  },
  {
    id: 'note-js-4',
    moduleId: 'mod-javascript',
    slug: 'conditions',
    title: 'Conditional Statements',
    sortOrder: 4,
    explanation:
      'Conditionals control which block of code runs based on boolean expressions. Use if / else if / else for general branching, switch for matching one value against several discrete cases, and the ternary operator (condition ? a : b) for concise inline expressions.',
    syntax: `if (condition) {\n  // true branch\n} else {\n  // false branch\n}\nconst label = score >= 70 ? "Pass" : "Retake";`,
    codeExample: `const score = 82;\nif (score >= 90) {\n  console.log("Grade A");\n} else if (score >= 70) {\n  console.log("Pass - Certificate Unlocked");\n} else {\n  console.log("Review Notes & Retake");\n}`,
    expectedOutput:
      'Console prints: Pass - Certificate Unlocked',
    importantPoints: [
      'Falsy values in JS are: false, 0, -0, 0n, "", null, undefined, and NaN.',
      'In a switch statement, include break to prevent execution falling through to the next case.',
      'Keep nested if statements shallow by returning early from functions when possible.',
      'Ternary expressions are best for simple one-line choices; avoid deeply nesting them.',
    ],
  },
  {
    id: 'note-js-5',
    moduleId: 'mod-javascript',
    slug: 'loops',
    title: 'Loops and Iteration',
    sortOrder: 5,
    explanation:
      'Loops repeat a block of code while a condition holds true. Use for when you know the number of iterations, while when repeating until a condition changes, for...of to iterate array values, and for...in to iterate object keys. Control flow with break (exit loop) and continue (skip iteration).',
    syntax: `for (let i = 0; i < items.length; i++) { }\nfor (const item of items) { }\nwhile (condition) { }`,
    codeExample: `const modules = ["HTML", "CSS", "JavaScript"];\nfor (const mod of modules) {\n  console.log("Studying:", mod);\n}\nlet sum = 0;\nfor (let i = 1; i <= 5; i++) {\n  sum += i;\n}\nconsole.log("Sum 1..5 =", sum);`,
    expectedOutput:
      'Console prints:\nStudying: HTML\nStudying: CSS\nStudying: JavaScript\nSum 1..5 = 15',
    importantPoints: [
      'Always ensure loop conditions eventually become false to avoid infinite loops.',
      'for...of iterates values of arrays/strings; for...in iterates enumerable property keys.',
      'Use continue to skip the current iteration and break to exit the loop early.',
      'do...while always executes its body at least once before checking the condition.',
    ],
  },
  {
    id: 'note-js-6',
    moduleId: 'mod-javascript',
    slug: 'functions',
    title: 'Functions',
    sortOrder: 6,
    explanation:
      'Functions package reusable logic that accepts inputs (parameters) and optionally outputs a value using return. JavaScript supports function declarations, function expressions, and arrow functions (() => {}). Parameters can define default values, and functions are first-class values that can be passed as callbacks.',
    syntax: `function add(a, b = 0) {\n  return a + b;\n}\nconst multiply = (a, b) => a * b;`,
    codeExample: `function calculatePercent(correct, total = 100) {\n  return Math.round((correct / total) * 100);\n}\nconst isPassed = (pct) => pct >= 70;\n\nconst score = calculatePercent(76, 100);\nconsole.log(\`\${score}% -> Passed:\`, isPassed(score));`,
    expectedOutput:
      'Console prints: 76% -> Passed: true',
    importantPoints: [
      'Without a return statement, a function returns undefined by default.',
      'Function declarations are hoisted; arrow functions and const expressions are not.',
      'Arrow functions inherit this from their surrounding lexical scope.',
      'Prefer small, pure functions that do one clear task.',
    ],
  },
  {
    id: 'note-js-7',
    moduleId: 'mod-javascript',
    slug: 'arrays-and-objects',
    title: 'Arrays and Objects',
    sortOrder: 7,
    explanation:
      'Arrays store ordered lists accessed by zero-based index and offer powerful methods like push, pop, map, filter, reduce, and find. Objects store key-value pairs accessed via dot or bracket notation. Destructuring and the spread operator (...) make working with both clean and concise.',
    syntax: `const arr = [1, 2, 3];\nconst doubled = arr.map((n) => n * 2);\nconst user = { name: "Kiran", role: "student" };\nconst { name } = user;`,
    codeExample: `const scores = [55, 72, 91, 68, 84];\nconst passing = scores.filter((s) => s >= 70);\nconsole.log("Passing:", passing);\n\nconst student = { name: "Kiran", city: "Jaipur", completed: true };\nconst { name, city } = student;\nconsole.log(\`\${name} from \${city}\`);`,
    expectedOutput:
      'Console prints:\nPassing: [72, 91, 84]\nKiran from Jaipur',
    importantPoints: [
      'Array indices start at 0, so the last item is at array[array.length - 1].',
      'map() returns a new array of equal length; filter() returns items matching a condition.',
      'Use bracket notation obj[key] when the property name is stored in a variable.',
      'Spread syntax ({ ...obj } or [...arr]) creates a shallow copy.',
    ],
  },
  {
    id: 'note-js-8',
    moduleId: 'mod-javascript',
    slug: 'dom-manipulation',
    title: 'DOM Manipulation',
    sortOrder: 8,
    explanation:
      'The DOM (Document Object Model) represents an HTML page as a tree of objects that JavaScript can read and modify dynamically. Select elements with querySelector / querySelectorAll or getElementById, update text safely with textContent, toggle CSS classes with classList, and create new nodes with createElement.',
    syntax: `const title = document.querySelector("#title");\ntitle.textContent = "Updated";\ntitle.classList.add("active");`,
    codeExample: `const statusEl = document.getElementById("status");\nstatusEl.textContent = "Module completed!";\nstatusEl.classList.add("text-emerald-600");\n\nconst item = document.createElement("li");\nitem.textContent = "DOM Manipulation";\ndocument.querySelector("#done-list").appendChild(item);`,
    expectedOutput:
      'The status element updates its text and turns green, and a new list item "DOM Manipulation" appears inside #done-list.',
    importantPoints: [
      'Use textContent instead of innerHTML for untrusted text to prevent XSS injection.',
      'querySelector() returns the first match; querySelectorAll() returns a static NodeList.',
      'classList.toggle("open") cleanly adds or removes a CSS class.',
      'Batch DOM updates when modifying many elements to keep rendering fast.',
    ],
  },
  {
    id: 'note-js-9',
    moduleId: 'mod-javascript',
    slug: 'events',
    title: 'Events and Event Listeners',
    sortOrder: 9,
    explanation:
      'Events notify JavaScript when users interact with a page — click, input, submit, change, keydown, mouseover, and more. Attach handlers with addEventListener(eventType, callback). The callback receives an event object providing event.target, event.key, and event.preventDefault().',
    syntax: `element.addEventListener("click", (event) => {\n  event.preventDefault();\n});`,
    codeExample: `const form = document.querySelector("#enroll-form");\nform.addEventListener("submit", (event) => {\n  event.preventDefault();\n  const name = document.querySelector("#name-input").value.trim();\n  console.log("Submitted:", name);\n});`,
    expectedOutput:
      'Submitting the form prevents a full page reload and logs the trimmed name entered by the user.',
    importantPoints: [
      'addEventListener is preferred over inline onclick HTML attributes and supports multiple listeners.',
      'Events bubble up from the target element toward document unless stopPropagation() is called.',
      'Always call event.preventDefault() inside form submit handlers handled by JavaScript.',
      'Event delegation attaches one listener on a parent element to handle clicks on many child items.',
    ],
  },
  {
    id: 'note-js-10',
    moduleId: 'mod-javascript',
    slug: 'basic-interactive-projects',
    title: 'Basic Interactive Projects',
    sortOrder: 10,
    explanation:
      'Combining state variables, functions, DOM updates, and event listeners lets you build interactive tools like counters, quizzes, to-do lists, live search filters, and calculators. Keep data in JavaScript variables (single source of truth) and re-render the UI whenever state changes.',
    syntax: `let count = 0;\nfunction render() { display.textContent = String(count); }\nbtn.addEventListener("click", () => { count++; render(); });`,
    codeExample: `let count = 0;\nconst valueEl = document.querySelector("#count");\nconst incBtn = document.querySelector("#inc");\nconst resetBtn = document.querySelector("#reset");\n\nfunction updateUI() {\n  valueEl.textContent = String(count);\n}\nincBtn.addEventListener("click", () => {\n  count += 1;\n  updateUI();\n});\nresetBtn.addEventListener("click", () => {\n  count = 0;\n  updateUI();\n});`,
    expectedOutput:
      'Clicking the increment button increases the displayed count by 1 each time; clicking reset returns it to 0.',
    importantPoints: [
      'Separate state (data), logic (functions), and UI updates (render helpers).',
      'Store simple client preferences with localStorage using JSON.stringify and JSON.parse.',
      'Handle empty inputs and invalid values gracefully before processing.',
      'Verify user input and critical scoring logic on the server in production web apps.',
    ],
  },
];

// ================= 300 GENUINE MCQs (HTML: 105, CSS: 105, JS: 90) =================
// Base 100 questions (q-001 to q-100) + 200 extra questions (q-101 to q-300)
const BASE_WEBDEV_QUESTIONS: WebDevQuestionSeed[] = [
  // ---------- HTML (Questions 1–35) ----------
  {
    id: 'q-001', moduleId: 'mod-html', questionNumber: 1, difficulty: 'easy',
    questionText: 'What does HTML stand for?',
    options: [
      'HyperText Markup Language',
      'HighText Machine Language',
      'Hyperlink and Text Management Language',
      'Home Tool Markup Language',
    ],
    correctIndex: 0,
    explanation: 'HTML stands for HyperText Markup Language, used to structure web documents.',
  },
  {
    id: 'q-002', moduleId: 'mod-html', questionNumber: 2, difficulty: 'easy',
    questionText: 'Which declaration must appear at the very top of an HTML5 document?',
    options: ['<html5>', '<!DOCTYPE html>', '<meta version="5">', '<document html>'],
    correctIndex: 1,
    explanation: '<!DOCTYPE html> instructs the browser to render the document in HTML5 standards mode.',
  },
  {
    id: 'q-003', moduleId: 'mod-html', questionNumber: 3, difficulty: 'easy',
    questionText: 'Which HTML element holds metadata such as <title> and linked stylesheets?',
    options: ['<body>', '<header>', '<head>', '<meta>'],
    correctIndex: 2,
    explanation: 'The <head> element contains document metadata, links, styles, and the page title.',
  },
  {
    id: 'q-004', moduleId: 'mod-html', questionNumber: 4, difficulty: 'easy',
    questionText: 'Which heading tag represents the highest level of importance?',
    options: ['<h6>', '<head>', '<h1>', '<heading>'],
    correctIndex: 2,
    explanation: '<h1> is the top-level heading; <h6> is the lowest level.',
  },
  {
    id: 'q-005', moduleId: 'mod-html', questionNumber: 5, difficulty: 'easy',
    questionText: 'Which tag is used to define a paragraph in HTML?',
    options: ['<para>', '<p>', '<pg>', '<text>'],
    correctIndex: 1,
    explanation: 'The <p> element represents a paragraph of text.',
  },
  {
    id: 'q-006', moduleId: 'mod-html', questionNumber: 6, difficulty: 'easy',
    questionText: 'Which element inserts a single line break inside text without starting a new paragraph?',
    options: ['<lb>', '<break>', '<br>', '<hr>'],
    correctIndex: 2,
    explanation: '<br> inserts a line break; <hr> creates a thematic horizontal rule.',
  },
  {
    id: 'q-007', moduleId: 'mod-html', questionNumber: 7, difficulty: 'easy',
    questionText: 'Which attribute specifies the destination URL of an <a> hyperlink?',
    options: ['src', 'link', 'href', 'url'],
    correctIndex: 2,
    explanation: 'The href attribute sets the destination URL for anchor (<a>) elements.',
  },
  {
    id: 'q-008', moduleId: 'mod-html', questionNumber: 8, difficulty: 'medium',
    questionText: 'Which attribute combination is recommended when opening an external link in a new tab?',
    options: [
      'target="_blank" rel="noopener noreferrer"',
      'open="new" safe="true"',
      'target="_new" href="external"',
      'rel="blank" target="_self"',
    ],
    correctIndex: 0,
    explanation: 'rel="noopener noreferrer" improves security and privacy when using target="_blank".',
  },
  {
    id: 'q-009', moduleId: 'mod-html', questionNumber: 9, difficulty: 'easy',
    questionText: 'Which attribute on <img> provides alternative text for screen readers and broken images?',
    options: ['title', 'caption', 'alt', 'desc'],
    correctIndex: 2,
    explanation: 'The alt attribute provides descriptive fallback text for images.',
  },
  {
    id: 'q-010', moduleId: 'mod-html', questionNumber: 10, difficulty: 'easy',
    questionText: 'Which tag is used to create a bulleted (unordered) list?',
    options: ['<ol>', '<ul>', '<dl>', '<list>'],
    correctIndex: 1,
    explanation: '<ul> creates an unordered bulleted list, while <ol> creates a numbered list.',
  },
  {
    id: 'q-011', moduleId: 'mod-html', questionNumber: 11, difficulty: 'easy',
    questionText: 'Which element defines each item inside both <ul> and <ol> lists?',
    options: ['<item>', '<li>', '<dt>', '<td>'],
    correctIndex: 1,
    explanation: '<li> stands for list item and is used inside <ul> and <ol>.',
  },
  {
    id: 'q-012', moduleId: 'mod-html', questionNumber: 12, difficulty: 'easy',
    questionText: 'Which HTML tag defines a table row?',
    options: ['<td>', '<th>', '<tr>', '<row>'],
    correctIndex: 2,
    explanation: '<tr> defines a row inside an HTML table.',
  },
  {
    id: 'q-013', moduleId: 'mod-html', questionNumber: 13, difficulty: 'easy',
    questionText: 'Which HTML tag defines a header cell inside a table?',
    options: ['<td>', '<th>', '<thead>', '<caption>'],
    correctIndex: 1,
    explanation: '<th> marks a header cell in a table, conveying header semantics to browsers and assistive tech.',
  },
  {
    id: 'q-014', moduleId: 'mod-html', questionNumber: 14, difficulty: 'medium',
    questionText: 'Which attribute makes a single table cell stretch across two columns?',
    options: ['rowspan="2"', 'colspan="2"', 'span="2"', 'merge="2"'],
    correctIndex: 1,
    explanation: 'colspan merges a cell horizontally across the specified number of columns.',
  },
  {
    id: 'q-015', moduleId: 'mod-html', questionNumber: 15, difficulty: 'easy',
    questionText: 'Which attribute links a <label> element to a specific <input> element?',
    options: ['id matching name', 'for matching id', 'label matching type', 'href matching id'],
    correctIndex: 1,
    explanation: 'A <label for="x"> connects directly to the form control with id="x".',
  },
  {
    id: 'q-016', moduleId: 'mod-html', questionNumber: 16, difficulty: 'easy',
    questionText: 'Which input type masks typed characters for passwords?',
    options: ['text', 'hidden', 'password', 'secret'],
    correctIndex: 2,
    explanation: '<input type="password"> obscures characters as they are entered.',
  },
  {
    id: 'q-017', moduleId: 'mod-html', questionNumber: 17, difficulty: 'medium',
    questionText: 'How do you make a group of radio buttons allow only one selection at a time?',
    options: [
      'Give them the same id attribute',
      'Give them the same name attribute',
      'Give them the same value attribute',
      'Add the unique attribute to each',
    ],
    correctIndex: 1,
    explanation: 'Radio buttons sharing the same name form a mutually exclusive group.',
  },
  {
    id: 'q-018', moduleId: 'mod-html', questionNumber: 18, difficulty: 'easy',
    questionText: 'Which attribute forces a user to fill in an input before submitting a form?',
    options: ['mandatory', 'validate', 'required', 'nonempty'],
    correctIndex: 2,
    explanation: 'The boolean required attribute enables built-in browser validation preventing empty submission.',
  },
  {
    id: 'q-019', moduleId: 'mod-html', questionNumber: 19, difficulty: 'easy',
    questionText: 'Which HTML element creates a multi-line text input box?',
    options: ['<input type="multiline">', '<textbox>', '<textarea>', '<textblock>'],
    correctIndex: 2,
    explanation: '<textarea> allows users to enter multiple lines of text.',
  },
  {
    id: 'q-020', moduleId: 'mod-html', questionNumber: 20, difficulty: 'easy',
    questionText: 'Which element creates a dropdown list of selectable options in a form?',
    options: ['<dropdown>', '<select>', '<datalist-menu>', '<options>'],
    correctIndex: 1,
    explanation: '<select> paired with child <option> elements renders a dropdown menu.',
  },
  {
    id: 'q-021', moduleId: 'mod-html', questionNumber: 21, difficulty: 'easy',
    questionText: 'Which semantic tag represents the primary navigation links of a site?',
    options: ['<menu-bar>', '<nav>', '<links>', '<section>'],
    correctIndex: 1,
    explanation: '<nav> identifies a major block of navigation links for accessibility and SEO.',
  },
  {
    id: 'q-022', moduleId: 'mod-html', questionNumber: 22, difficulty: 'medium',
    questionText: 'How many visible <main> elements should a properly structured HTML document contain?',
    options: ['Zero', 'Exactly one', 'One per section', 'Unlimited'],
    correctIndex: 1,
    explanation: 'There should only be one visible <main> element representing the dominant page content.',
  },
  {
    id: 'q-023', moduleId: 'mod-html', questionNumber: 23, difficulty: 'medium',
    questionText: 'Which semantic element best wraps a self-contained blog post that makes sense on its own?',
    options: ['<span>', '<article>', '<div>', '<aside>'],
    correctIndex: 1,
    explanation: '<article> represents independent, self-contained content such as a post or news story.',
  },
  {
    id: 'q-024', moduleId: 'mod-html', questionNumber: 24, difficulty: 'medium',
    questionText: 'Which tag is used to provide a caption for an image inside a <figure> element?',
    options: ['<caption-img>', '<figcaption>', '<alt-text>', '<label>'],
    correctIndex: 1,
    explanation: '<figcaption> adds a semantic caption inside a <figure>.',
  },
  {
    id: 'q-025', moduleId: 'mod-html', questionNumber: 25, difficulty: 'easy',
    questionText: 'Which of the following is a void (self-closing) HTML element?',
    options: ['<p>', '<div>', '<img>', '<section>'],
    correctIndex: 2,
    explanation: '<img> is a void element and cannot contain child content or a closing tag.',
  },
  {
    id: 'q-026', moduleId: 'mod-html', questionNumber: 26, difficulty: 'medium',
    questionText: 'Which meta tag ensures UTF-8 character encoding in HTML5?',
    options: [
      '<meta encoding="utf-8">',
      '<meta charset="UTF-8">',
      '<meta http-equiv="utf8">',
      '<charset type="UTF-8">',
    ],
    correctIndex: 1,
    explanation: '<meta charset="UTF-8"> declares Unicode UTF-8 encoding for the document.',
  },
  {
    id: 'q-027', moduleId: 'mod-html', questionNumber: 27, difficulty: 'medium',
    questionText: 'Which attribute on <html> tells browsers and screen readers the primary language of the page?',
    options: ['locale', 'lang', 'language', 'dir'],
    correctIndex: 1,
    explanation: 'The lang attribute (e.g., lang="en") declares the human language of the document.',
  },
  {
    id: 'q-028', moduleId: 'mod-html', questionNumber: 28, difficulty: 'medium',
    questionText: 'Which HTML tag indicates strong semantic importance (typically rendered bold)?',
    options: ['<b>', '<strong>', '<important>', '<bold>'],
    correctIndex: 1,
    explanation: '<strong> communicates semantic importance, whereas <b> is stylistic.',
  },
  {
    id: 'q-029', moduleId: 'mod-html', questionNumber: 29, difficulty: 'easy',
    questionText: 'What is the correct syntax for an HTML comment?',
    options: ['// comment', '/* comment */', '<!-- comment -->', '# comment'],
    correctIndex: 2,
    explanation: 'HTML comments begin with <!-- and end with -->.',
  },
  {
    id: 'q-030', moduleId: 'mod-html', questionNumber: 30, difficulty: 'medium',
    questionText: 'Which tag creates an HTML link that opens the user’s default email client?',
    options: [
      '<a href="email:test@example.com">',
      '<a href="mailto:test@example.com">',
      '<mail to="test@example.com">',
      '<a mail="test@example.com">',
    ],
    correctIndex: 1,
    explanation: 'The mailto: URI scheme inside href opens the default mail application.',
  },
  {
    id: 'q-031', moduleId: 'mod-html', questionNumber: 31, difficulty: 'medium',
    questionText: 'Which HTML5 input type provides built-in email format validation?',
    options: ['type="text"', 'type="email"', 'type="address"', 'type="mail"'],
    correctIndex: 1,
    explanation: '<input type="email"> validates email format and shows mobile email keyboards.',
  },
  {
    id: 'q-032', moduleId: 'mod-html', questionNumber: 32, difficulty: 'medium',
    questionText: 'Which HTTP method is recommended in <form method="..."> when sending private user data?',
    options: ['GET', 'POST', 'HEAD', 'FETCH'],
    correctIndex: 1,
    explanation: 'POST sends data in the request body instead of appending it to the URL query string.',
  },
  {
    id: 'q-033', moduleId: 'mod-html', questionNumber: 33, difficulty: 'medium',
    questionText: 'Which tag groups description terms (<dt>) and their descriptions (<dd>)?',
    options: ['<ul>', '<ol>', '<dl>', '<desc>'],
    correctIndex: 2,
    explanation: '<dl> represents a description list made up of <dt> terms and <dd> definitions.',
  },
  {
    id: 'q-034', moduleId: 'mod-html', questionNumber: 34, difficulty: 'hard',
    questionText: 'Which element should you use for an interactive action like opening a modal (not navigating to a URL)?',
    options: ['<div onclick>', '<a href="#">', '<button type="button">', '<span role="text">'],
    correctIndex: 2,
    explanation: '<button type="button"> provides native keyboard accessibility and semantics for actions.',
  },
  {
    id: 'q-035', moduleId: 'mod-html', questionNumber: 35, difficulty: 'medium',
    questionText: 'Which meta tag is essential so browsers scale pages properly on mobile devices?',
    options: [
      '<meta name="mobile" content="true">',
      '<meta name="viewport" content="width=device-width, initial-scale=1.0">',
      '<meta name="responsive" content="auto">',
      '<meta name="screen" content="100%">',
    ],
    correctIndex: 1,
    explanation: 'The viewport meta tag sets the page width to match the device screen at 1.0 zoom.',
  },

  // ---------- CSS (Questions 36–70) ----------
  {
    id: 'q-036', moduleId: 'mod-css', questionNumber: 36, difficulty: 'easy',
    questionText: 'What does CSS stand for?',
    options: [
      'Cascading Style Sheets',
      'Creative Styling System',
      'Computer Style Syntax',
      'Cascading Script Sheets',
    ],
    correctIndex: 0,
    explanation: 'CSS stands for Cascading Style Sheets, used to style and lay out web pages.',
  },
  {
    id: 'q-037', moduleId: 'mod-css', questionNumber: 37, difficulty: 'easy',
    questionText: 'Which HTML tag links an external CSS file inside the <head> section?',
    options: ['<style src="style.css">', '<link rel="stylesheet" href="style.css">', '<css href="style.css">', '<script href="style.css">'],
    correctIndex: 1,
    explanation: '<link rel="stylesheet" href="..."> loads an external stylesheet.',
  },
  {
    id: 'q-038', moduleId: 'mod-css', questionNumber: 38, difficulty: 'easy',
    questionText: 'Which CSS selector targets all elements with class="card"?',
    options: ['#card', '.card', '*card', 'card'],
    correctIndex: 1,
    explanation: 'A leading dot (.) selects elements by class name.',
  },
  {
    id: 'q-039', moduleId: 'mod-css', questionNumber: 39, difficulty: 'easy',
    questionText: 'Which CSS selector targets the element with id="header"?',
    options: ['.header', '#header', 'header', '@header'],
    correctIndex: 1,
    explanation: 'A leading hash (#) selects an element by its unique ID attribute.',
  },
  {
    id: 'q-040', moduleId: 'mod-css', questionNumber: 40, difficulty: 'medium',
    questionText: 'Which selector has the HIGHEST CSS specificity?',
    options: ['p', '.card', '#banner', 'div p span'],
    correctIndex: 2,
    explanation: 'An ID selector (#banner) outweighs class and element selectors in specificity.',
  },
  {
    id: 'q-041', moduleId: 'mod-css', questionNumber: 41, difficulty: 'easy',
    questionText: 'Which CSS property changes the text color of an element?',
    options: ['font-color', 'text-color', 'color', 'foreground'],
    correctIndex: 2,
    explanation: 'The color property sets the foreground text color of an element.',
  },
  {
    id: 'q-042', moduleId: 'mod-css', questionNumber: 42, difficulty: 'easy',
    questionText: 'What is the correct syntax for a comment in CSS?',
    options: ['// comment', '<!-- comment -->', '/* comment */', '# comment'],
    correctIndex: 2,
    explanation: 'CSS comments use /* and */ delimiters.',
  },
  {
    id: 'q-043', moduleId: 'mod-css', questionNumber: 43, difficulty: 'medium',
    questionText: 'Which background-size value scales an image to completely fill its container while keeping aspect ratio?',
    options: ['stretch', 'cover', 'repeat', 'auto'],
    correctIndex: 1,
    explanation: 'background-size: cover fills the box cleanly without distorting the image.',
  },
  {
    id: 'q-044', moduleId: 'mod-css', questionNumber: 44, difficulty: 'easy',
    questionText: 'Which property adds transparent space OUTSIDE an element’s border?',
    options: ['padding', 'margin', 'gap', 'spacing'],
    correctIndex: 1,
    explanation: 'margin creates outer spacing around the border of an element.',
  },
  {
    id: 'q-045', moduleId: 'mod-css', questionNumber: 45, difficulty: 'easy',
    questionText: 'Which property adds inner space BETWEEN content and an element’s border?',
    options: ['margin', 'border-gap', 'padding', 'indent'],
    correctIndex: 2,
    explanation: 'padding adds inner space inside the border around the content.',
  },
  {
    id: 'q-046', moduleId: 'mod-css', questionNumber: 46, difficulty: 'medium',
    questionText: 'In padding: 10px 20px 30px 40px;, which side receives 20px of padding?',
    options: ['Top', 'Right', 'Bottom', 'Left'],
    correctIndex: 1,
    explanation: 'Four-value shorthand applies clockwise: top (10), right (20), bottom (30), left (40).',
  },
  {
    id: 'q-047', moduleId: 'mod-css', questionNumber: 47, difficulty: 'easy',
    questionText: 'What are the four layers of the CSS Box Model from inside to outside?',
    options: [
      'Margin, Border, Padding, Content',
      'Content, Padding, Border, Margin',
      'Content, Margin, Padding, Border',
      'Border, Content, Padding, Margin',
    ],
    correctIndex: 1,
    explanation: 'From innermost to outermost: Content → Padding → Border → Margin.',
  },
  {
    id: 'q-048', moduleId: 'mod-css', questionNumber: 48, difficulty: 'medium',
    questionText: 'What does box-sizing: border-box; do?',
    options: [
      'Removes all borders from an element',
      'Includes padding and border inside the declared width and height',
      'Adds margin inside the declared width',
      'Turns inline elements into blocks',
    ],
    correctIndex: 1,
    explanation: 'border-box keeps total rendered width/height equal to the declared value.',
  },
  {
    id: 'q-049', moduleId: 'mod-css', questionNumber: 49, difficulty: 'medium',
    questionText: 'With default box-sizing: content-box, what is the total visible width of a div with width: 200px; padding: 20px; border: 5px solid black;?',
    options: ['200px', '225px', '245px', '250px'],
    correctIndex: 3,
    explanation: '200 + (20×2) padding + (5×2) border = 250px.',
  },
  {
    id: 'q-050', moduleId: 'mod-css', questionNumber: 50, difficulty: 'easy',
    questionText: 'Which declaration horizontally centers a block element that has a defined width?',
    options: ['text-align: center;', 'margin: 0 auto;', 'padding: auto;', 'float: center;'],
    correctIndex: 1,
    explanation: 'Setting left and right margins to auto centers a fixed/max-width block horizontally.',
  },
  {
    id: 'q-051', moduleId: 'mod-css', questionNumber: 51, difficulty: 'easy',
    questionText: 'Which CSS property enables Flexbox on a container?',
    options: ['layout: flex;', 'display: flex;', 'position: flex;', 'flex: container;'],
    correctIndex: 1,
    explanation: 'display: flex turns an element into a flex container.',
  },
  {
    id: 'q-052', moduleId: 'mod-css', questionNumber: 52, difficulty: 'medium',
    questionText: 'In Flexbox with default flex-direction: row, which property aligns items horizontally along the main axis?',
    options: ['align-items', 'justify-content', 'place-self', 'vertical-align'],
    correctIndex: 1,
    explanation: 'justify-content aligns items along the main axis (horizontal for row).',
  },
  {
    id: 'q-053', moduleId: 'mod-css', questionNumber: 53, difficulty: 'medium',
    questionText: 'In Flexbox, which property allows items to wrap onto multiple lines when space runs out?',
    options: ['flex-flow: nowrap', 'flex-wrap: wrap', 'word-wrap: break-word', 'overflow: wrap'],
    correctIndex: 1,
    explanation: 'flex-wrap: wrap lets flex items move onto additional rows or columns.',
  },
  {
    id: 'q-054', moduleId: 'mod-css', questionNumber: 54, difficulty: 'easy',
    questionText: 'Which CSS property adds uniform space between Flexbox or Grid items?',
    options: ['item-margin', 'gap', 'space-around', 'gutter'],
    correctIndex: 1,
    explanation: 'The gap property defines spacing between rows and columns inside Flex and Grid containers.',
  },
  {
    id: 'q-055', moduleId: 'mod-css', questionNumber: 55, difficulty: 'easy',
    questionText: 'Which layout system is best suited for two-dimensional layouts (rows AND columns together)?',
    options: ['Float', 'CSS Grid', 'Inline-block', 'Position relative'],
    correctIndex: 1,
    explanation: 'CSS Grid natively controls both rows and columns simultaneously.',
  },
  {
    id: 'q-056', moduleId: 'mod-css', questionNumber: 56, difficulty: 'medium',
    questionText: 'What does 1fr represent in CSS Grid?',
    options: ['1 pixel frame', '1 fraction of available free space', '1% of viewport height', '1 fixed row'],
    correctIndex: 1,
    explanation: 'fr is a fractional unit distributing remaining free space proportionally.',
  },
  {
    id: 'q-057', moduleId: 'mod-css', questionNumber: 57, difficulty: 'hard',
    questionText: 'Which Grid rule creates responsive columns that automatically wrap at a minimum width of 240px?',
    options: [
      'grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));',
      'grid-template-columns: flex(240px);',
      'grid-columns: responsive(240px);',
      'grid-auto-columns: wrap(240px);',
    ],
    correctIndex: 0,
    explanation: 'repeat(auto-fit, minmax(240px, 1fr)) builds fluid columns without needing breakpoints.',
  },
  {
    id: 'q-058', moduleId: 'mod-css', questionNumber: 58, difficulty: 'medium',
    questionText: 'Which CSS rule applies styles only when the viewport width is 768px or wider?',
    options: [
      '@media (max-width: 768px) { }',
      '@media (min-width: 768px) { }',
      '@screen (width > 768px) { }',
      '@responsive (768px) { }',
    ],
    correctIndex: 1,
    explanation: 'min-width: 768px targets viewports 768px wide and larger (mobile-first approach).',
  },
  {
    id: 'q-059', moduleId: 'mod-css', questionNumber: 59, difficulty: 'medium',
    questionText: 'Which relative CSS unit is always based on the root <html> font-size?',
    options: ['em', 'rem', 'px', 'ch'],
    correctIndex: 1,
    explanation: 'rem (root em) scales strictly relative to the <html> element’s font size.',
  },
  {
    id: 'q-060', moduleId: 'mod-css', questionNumber: 60, difficulty: 'easy',
    questionText: 'Which rule ensures images never overflow outside their parent container?',
    options: ['width: 1000px;', 'max-width: 100%; height: auto;', 'overflow: scroll;', 'display: fixed;'],
    correctIndex: 1,
    explanation: 'max-width: 100% with height: auto shrinks images proportionally inside smaller boxes.',
  },
  {
    id: 'q-061', moduleId: 'mod-css', questionNumber: 61, difficulty: 'easy',
    questionText: 'Which pseudo-class applies styles when a user moves their mouse pointer over an element?',
    options: [':click', ':hover', ':active', ':visited'],
    correctIndex: 1,
    explanation: ':hover activates while the pointer is positioned over an element.',
  },
  {
    id: 'q-062', moduleId: 'mod-css', questionNumber: 62, difficulty: 'medium',
    questionText: 'Which CSS at-rule defines the stages of a custom keyframe animation?',
    options: ['@animate', '@transition', '@keyframes', '@frames'],
    correctIndex: 2,
    explanation: '@keyframes specifies intermediate styles along an animation timeline.',
  },
  {
    id: 'q-063', moduleId: 'mod-css', questionNumber: 63, difficulty: 'hard',
    questionText: 'Which two CSS properties are generally smoothest and most GPU-friendly to animate?',
    options: ['width and height', 'top and left', 'transform and opacity', 'margin and padding'],
    correctIndex: 2,
    explanation: 'transform and opacity avoid expensive layout reflows and repainting.',
  },
  {
    id: 'q-064', moduleId: 'mod-css', questionNumber: 64, difficulty: 'medium',
    questionText: 'Which CSS property smoothly animates a change from one state to another (e.g., on hover)?',
    options: ['transform', 'transition', 'animation-delay', 'filter'],
    correctIndex: 1,
    explanation: 'transition interpolates property value changes over a specified duration.',
  },
  {
    id: 'q-065', moduleId: 'mod-css', questionNumber: 65, difficulty: 'medium',
    questionText: 'How do you declare and reference a CSS custom property (variable)?',
    options: [
      '$primary: blue; color: $primary;',
      '--primary: blue; color: var(--primary);',
      '@primary: blue; color: @primary;',
      'var primary = blue; color: primary;',
    ],
    correctIndex: 1,
    explanation: 'CSS variables start with -- and are read using the var() function.',
  },
  {
    id: 'q-066', moduleId: 'mod-css', questionNumber: 66, difficulty: 'medium',
    questionText: 'What is the difference between rgba() alpha transparency and the opacity property?',
    options: [
      'They behave identically',
      'opacity fades the entire element and its children; rgba() only affects that color',
      'rgba() hides the element from screen readers',
      'opacity works only on images',
    ],
    correctIndex: 1,
    explanation: 'opacity lowers transparency on the element and all descendants, whereas rgba() only affects that color property.',
  },
  {
    id: 'q-067', moduleId: 'mod-css', questionNumber: 67, difficulty: 'medium',
    questionText: 'Which selector selects ONLY direct <p> children inside a <div>?',
    options: ['div p', 'div > p', 'div + p', 'div ~ p'],
    correctIndex: 1,
    explanation: 'The child combinator (>) matches only immediate direct children.',
  },
  {
    id: 'q-068', moduleId: 'mod-css', questionNumber: 68, difficulty: 'easy',
    questionText: 'Which property rounds the corners of a button or card?',
    options: ['corner-style', 'border-radius', 'box-curve', 'edge-radius'],
    correctIndex: 1,
    explanation: 'border-radius defines the curvature of an element’s outer border corners.',
  },
  {
    id: 'q-069', moduleId: 'mod-css', questionNumber: 69, difficulty: 'medium',
    questionText: 'Which position value keeps a header pinned to the top of the viewport once scrolled past it?',
    options: ['position: static', 'position: relative', 'position: sticky', 'position: float'],
    correctIndex: 2,
    explanation: 'position: sticky toggles between relative and fixed behavior based on scroll offset.',
  },
  {
    id: 'q-070', moduleId: 'mod-css', questionNumber: 70, difficulty: 'hard',
    questionText: 'Which value of animation-fill-mode keeps an element styled with the final keyframe after the animation ends?',
    options: ['backwards', 'forwards', 'none', 'infinite'],
    correctIndex: 1,
    explanation: 'forwards retains the computed styles from the last keyframe after playback finishes.',
  },

  // ---------- JavaScript (Questions 71–100) ----------
  {
    id: 'q-071', moduleId: 'mod-javascript', questionNumber: 71, difficulty: 'easy',
    questionText: 'Which keyword declares a block-scoped variable that CANNOT be reassigned?',
    options: ['var', 'let', 'const', 'static'],
    correctIndex: 2,
    explanation: 'const creates a block-scoped binding that cannot be reassigned.',
  },
  {
    id: 'q-072', moduleId: 'mod-javascript', questionNumber: 72, difficulty: 'easy',
    questionText: 'Which attribute on a <script> tag in <head> downloads the script in parallel and executes it after HTML parsing?',
    options: ['async', 'defer', 'lazy', 'wait'],
    correctIndex: 1,
    explanation: 'defer ensures HTML finishes parsing before executing scripts in order.',
  },
  {
    id: 'q-073', moduleId: 'mod-javascript', questionNumber: 73, difficulty: 'easy',
    questionText: 'Which method prints debugging output to the browser console?',
    options: ['print()', 'console.log()', 'echo()', 'System.out()'],
    correctIndex: 1,
    explanation: 'console.log() outputs values to the browser developer console.',
  },
  {
    id: 'q-074', moduleId: 'mod-javascript', questionNumber: 74, difficulty: 'medium',
    questionText: 'What does typeof null evaluate to in JavaScript?',
    options: ['"null"', '"undefined"', '"object"', '"boolean"'],
    correctIndex: 2,
    explanation: 'Due to a historic bug in JavaScript, typeof null returns "object".',
  },
  {
    id: 'q-075', moduleId: 'mod-javascript', questionNumber: 75, difficulty: 'easy',
    questionText: 'What is the result of the expression 5 === "5"?',
    options: ['true', 'false', 'NaN', 'TypeError'],
    correctIndex: 1,
    explanation: 'Strict equality (===) checks both value and data type; number !== string.',
  },
  {
    id: 'q-076', moduleId: 'mod-javascript', questionNumber: 76, difficulty: 'easy',
    questionText: 'What does the modulo expression 10 % 3 return?',
    options: ['3', '3.33', '1', '0'],
    correctIndex: 2,
    explanation: '10 divided by 3 leaves a remainder of 1.',
  },
  {
    id: 'q-077', moduleId: 'mod-javascript', questionNumber: 77, difficulty: 'medium',
    questionText: 'Which operator provides a fallback ONLY when the left-hand side is null or undefined?',
    options: ['||', '&&', '??', '?:'],
    correctIndex: 2,
    explanation: 'Nullish coalescing (??) does not treat 0, false, or "" as missing values.',
  },
  {
    id: 'q-078', moduleId: 'mod-javascript', questionNumber: 78, difficulty: 'easy',
    questionText: 'Which of the following values is TRUTHY in JavaScript?',
    options: ['0', '""', 'null', '"false"'],
    correctIndex: 3,
    explanation: 'Any non-empty string — including "false" — is truthy.',
  },
  {
    id: 'q-079', moduleId: 'mod-javascript', questionNumber: 79, difficulty: 'medium',
    questionText: 'In a switch statement, what keyword stops execution from falling through into the next case?',
    options: ['stop', 'exit', 'break', 'return-case'],
    correctIndex: 2,
    explanation: 'break exits the switch block after a matching case completes.',
  },
  {
    id: 'q-080', moduleId: 'mod-javascript', questionNumber: 80, difficulty: 'easy',
    questionText: 'Which loop is guaranteed to run its body at least once even if the condition is initially false?',
    options: ['for', 'while', 'do...while', 'for...of'],
    correctIndex: 2,
    explanation: 'do...while evaluates its condition after executing the loop body.',
  },
  {
    id: 'q-081', moduleId: 'mod-javascript', questionNumber: 81, difficulty: 'medium',
    questionText: 'Which loop directly iterates over the VALUES of an array?',
    options: ['for...in', 'for...of', 'switch', 'Object.keys'],
    correctIndex: 1,
    explanation: 'for...of iterates over values of iterable objects like arrays and strings.',
  },
  {
    id: 'q-082', moduleId: 'mod-javascript', questionNumber: 82, difficulty: 'easy',
    questionText: 'What does a JavaScript function return if it has no return statement?',
    options: ['null', '0', 'undefined', 'false'],
    correctIndex: 2,
    explanation: 'Functions without an explicit return statement return undefined.',
  },
  {
    id: 'q-083', moduleId: 'mod-javascript', questionNumber: 83, difficulty: 'medium',
    questionText: 'Which syntax correctly writes an arrow function that returns the square of x?',
    options: ['const sq = (x) => x * x;', 'const sq = function => x * x;', 'const sq(x) -> x * x;', 'arrow sq(x) { return x * x; }'],
    correctIndex: 0,
    explanation: 'Arrow functions use (params) => expression for an implicit return.',
  },
  {
    id: 'q-084', moduleId: 'mod-javascript', questionNumber: 84, difficulty: 'easy',
    questionText: 'Which method adds a new element to the END of an array?',
    options: ['shift()', 'unshift()', 'push()', 'pop()'],
    correctIndex: 2,
    explanation: 'push() appends one or more elements to the end of an array.',
  },
  {
    id: 'q-085', moduleId: 'mod-javascript', questionNumber: 85, difficulty: 'medium',
    questionText: 'Which array method creates a NEW array containing only elements that pass a test function?',
    options: ['map()', 'filter()', 'forEach()', 'splice()'],
    correctIndex: 1,
    explanation: 'filter() returns a new array containing elements for which the callback returns true.',
  },
  {
    id: 'q-086', moduleId: 'mod-javascript', questionNumber: 86, difficulty: 'medium',
    questionText: 'Which array method transforms every element and returns a new array of the SAME length?',
    options: ['find()', 'map()', 'filter()', 'push()'],
    correctIndex: 1,
    explanation: 'map() applies a callback to every item and returns a transformed array of equal length.',
  },
  {
    id: 'q-087', moduleId: 'mod-javascript', questionNumber: 87, difficulty: 'easy',
    questionText: 'What is the index of the FIRST element in a JavaScript array?',
    options: ['1', '0', '-1', 'Depends on length'],
    correctIndex: 1,
    explanation: 'JavaScript arrays are zero-indexed; the first item is at index 0.',
  },
  {
    id: 'q-088', moduleId: 'mod-javascript', questionNumber: 88, difficulty: 'medium',
    questionText: 'How do you access a property of an object when the key name is stored in a variable called key?',
    options: ['obj.key', 'obj[key]', 'obj->key', 'obj(key)'],
    correctIndex: 1,
    explanation: 'Bracket notation obj[key] evaluates the variable key dynamically.',
  },
  {
    id: 'q-089', moduleId: 'mod-javascript', questionNumber: 89, difficulty: 'medium',
    questionText: 'Which syntax uses destructuring to extract name from const user = { name: "Dev", age: 21 };?',
    options: ['const [name] = user;', 'const { name } = user;', 'const name = { user };', 'extract(name) from user;'],
    correctIndex: 1,
    explanation: 'Object destructuring uses curly braces matching property names.',
  },
  {
    id: 'q-090', moduleId: 'mod-javascript', questionNumber: 90, difficulty: 'easy',
    questionText: 'What do template literals use to embed variables like ${name} inside strings?',
    options: ['Single quotes', 'Double quotes', 'Backticks (`)', 'Square brackets'],
    correctIndex: 2,
    explanation: 'Template literals are enclosed in backticks (`) and interpolate ${expression}.',
  },
  {
    id: 'q-091', moduleId: 'mod-javascript', questionNumber: 91, difficulty: 'easy',
    questionText: 'What does DOM stand for?',
    options: [
      'Document Object Model',
      'Data Output Manager',
      'Dynamic Order Method',
      'Document Orientation Module',
    ],
    correctIndex: 0,
    explanation: 'DOM stands for Document Object Model, the tree representation of a web page.',
  },
  {
    id: 'q-092', moduleId: 'mod-javascript', questionNumber: 92, difficulty: 'easy',
    questionText: 'Which method returns the FIRST element matching a CSS selector?',
    options: ['document.querySelector()', 'document.querySelectorAll()', 'document.getElementsByClass()', 'document.findSelector()'],
    correctIndex: 0,
    explanation: 'querySelector() returns the first matching Element or null.',
  },
  {
    id: 'q-093', moduleId: 'mod-javascript', questionNumber: 93, difficulty: 'medium',
    questionText: 'Which property is SAFEST for inserting plain user-provided text into a DOM element?',
    options: ['innerHTML', 'outerHTML', 'textContent', 'document.write'],
    correctIndex: 2,
    explanation: 'textContent treats input strictly as text, preventing HTML/XSS script injection.',
  },
  {
    id: 'q-094', moduleId: 'mod-javascript', questionNumber: 94, difficulty: 'easy',
    questionText: 'Which method adds or removes a CSS class depending on whether it is already present?',
    options: ['element.classList.switch()', 'element.classList.toggle()', 'element.className.flip()', 'element.style.toggle()'],
    correctIndex: 1,
    explanation: 'classList.toggle("active") adds the class if missing and removes it if present.',
  },
  {
    id: 'q-095', moduleId: 'mod-javascript', questionNumber: 95, difficulty: 'easy',
    questionText: 'Which method is the standard way to attach an event handler to a DOM element?',
    options: ['onEvent()', 'addEventListener()', 'bindListener()', 'attachClick()'],
    correctIndex: 1,
    explanation: 'addEventListener(type, handler) attaches listeners cleanly and supports multiple callbacks.',
  },
  {
    id: 'q-096', moduleId: 'mod-javascript', questionNumber: 96, difficulty: 'medium',
    questionText: 'What does event.preventDefault() do inside a form submit listener?',
    options: [
      'Clears all input fields',
      'Stops the browser from reloading/submitting the page normally',
      'Deletes the form from the DOM',
      'Blocks all JavaScript execution',
    ],
    correctIndex: 1,
    explanation: 'preventDefault() cancels the browser’s default form navigation so JS can handle submission.',
  },
  {
    id: 'q-097', moduleId: 'mod-javascript', questionNumber: 97, difficulty: 'medium',
    questionText: 'Which method converts a JavaScript object into a JSON string for storage or API transport?',
    options: ['JSON.parse()', 'JSON.stringify()', 'Object.toJSON()', 'String.encode()'],
    correctIndex: 1,
    explanation: 'JSON.stringify() serializes JS values into JSON text.',
  },
  {
    id: 'q-098', moduleId: 'mod-javascript', questionNumber: 98, difficulty: 'medium',
    questionText: 'Which method creates a brand new HTML element node in memory before appending it to the page?',
    options: ['document.newElement()', 'document.createElement()', 'document.addTag()', 'document.makeNode()'],
    correctIndex: 1,
    explanation: 'document.createElement(tagName) constructs a new DOM element node.',
  },
  {
    id: 'q-099', moduleId: 'mod-javascript', questionNumber: 99, difficulty: 'hard',
    questionText: 'What is "event delegation" in JavaScript?',
    options: [
      'Attaching a separate listener to every child button',
      'Attaching one listener on a parent element to handle events bubbling from children',
      'Preventing click events from reaching parent elements',
      'Running events only inside setTimeout',
    ],
    correctIndex: 1,
    explanation: 'Event delegation leverages bubbling so a single parent listener handles dynamic child elements efficiently.',
  },
  {
    id: 'q-100', moduleId: 'mod-javascript', questionNumber: 100, difficulty: 'medium',
    questionText: 'In a quiz or exam web app, where MUST final grading and pass/fail evaluation happen for security?',
    options: [
      'Inside browser JavaScript only',
      'Inside HTML data attributes',
      'On the backend server before issuing any certificate',
      'Inside CSS pseudo-classes',
    ],
    correctIndex: 2,
    explanation: 'Only server-side grading prevents users from reading answer keys or tampering with scores.',
  },
];

export const WEBDEV_QUESTIONS: WebDevQuestionSeed[] = [
  ...BASE_WEBDEV_QUESTIONS,
  ...EXTRA_WEBDEV_QUESTIONS,
];
