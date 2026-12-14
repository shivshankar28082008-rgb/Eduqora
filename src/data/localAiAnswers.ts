export interface LocalAiResponse {
  answer: string;
  stepsToSolve: string[];
  codeHint: string;
  followUps: string[];
}

interface StoredTopicEntry {
  id: string;
  tier: 'instant' | 'fallback';
  patterns: RegExp[];
  keywords: string[];
  english: LocalAiResponse;
  hindi: LocalAiResponse;
}

function detectExplicitHindi(text: string): boolean {
  return /(\b(?:in|reply in|answer in|explain in|write in|speak in|use)\s+hindi\b|\bhindi\s+(?:me|mein|m|language)\b|\bहिंदी\b)/i.test(
    text || ''
  );
}

function normalizeQuery(text: string): string {
  return (text || '')
    .toLowerCase()
    .replace(/[?!.,;:'"()[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STORED_TOPICS: StoredTopicEntry[] = [
  // 1. Greetings
  {
    id: 'greeting',
    tier: 'instant',
    patterns: [
      /^(hi+|hlo|hello+|hey+|helo|namaste|namaskar|hola|yo|sup|good\s+(morning|afternoon|evening|night))(\s+.*)?$/i,
      /\b(how\s+are\s+you|kaise\s+ho|kya\s+haal|all\s+good)\b/i,
    ],
    keywords: ['hello', 'hi', 'hey', 'hlo', 'namaste'],
    english: {
      answer:
        'Hello! I am the Codevaible AI Helper. Ask me anything about Code Lab, Quizzes, Game Zone, HTML, CSS, JavaScript, Python, SQL, C, C++, Java, or DSA.',
      stepsToSolve: [
        'Ask any platform question (e.g. "What can I do in Code Lab?").',
        'Ask any programming concept or paste an error message to debug.',
        'Add "in Hindi" anytime if you prefer Hindi explanations.',
      ],
      codeHint: '',
      followUps: [
        'What can I do in Code Lab?',
        'How do I center a div cleanly in CSS?',
        'What is the difference between == and === in JS?',
      ],
    },
    hindi: {
      answer:
        'Namaste! Main Codevaible AI Helper hoon. Aap mujhse Code Lab, Quizzes, Game Zone, HTML, CSS, JavaScript, Python, SQL, C, C++, Java, ya DSA ke baare me pooch sakte hain.',
      stepsToSolve: [
        'Platform ke baare me poochein (jaise "Code Lab me kya kar sakte hai?").',
        'Apna koi coding doubt ya error message paste karein.',
      ],
      codeHint: '',
      followUps: [
        'Code Lab me kya kar sakte hai in Hindi',
        'How do Quizzes work?',
      ],
    },
  },

  // 2. Identity / Name
  {
    id: 'identity-name',
    tier: 'instant',
    patterns: [
      /\b(what\s+is\s+your\s+name|your\s+name|who\s+are\s+you|tell\s+me\s+your\s+name|introduce\s+yourself)\b/i,
      /\b(kya\s+name\s+hai|naam\s+kya\s+hai|tumhara\s+naam|aapka\s+naam|tum\s+kaun\s+ho|kon\s+ho|name\s+kya\s+h)\b/i,
    ],
    keywords: ['your name', 'kya name hai', 'naam kya hai', 'who are you'],
    english: {
      answer:
        'My name is Codevaible AI Helper! I am your built-in coding tutor and guide inside Codevaible.',
      stepsToSolve: [
        'I answer doubts across HTML, CSS, JS, Python, SQL, C, C++, Java, and DSA.',
        'I also help fix compiler/runtime errors and guide you across Codevaible tools.',
      ],
      codeHint: '',
      followUps: [
        'What can I do in Code Lab?',
        'What games are in Game Zone?',
        'What is Binary Search?',
      ],
    },
    hindi: {
      answer:
        'Mera naam Codevaible AI Helper hai! Main Codevaible ka built-in coding tutor aur guide hoon.',
      stepsToSolve: [
        'Main coding doubts aur errors ko step-by-step solve karne me madad karta hoon.',
        'Aap mujhse Code Lab, Quizzes, Games, aur DSA ke sawaal pooch sakte hain.',
      ],
      codeHint: '',
      followUps: [
        'Code Lab me kya kar sakte hai in Hindi',
        'Quizzes kaise khele in Hindi',
      ],
    },
  },

  // 3. Thanks
  {
    id: 'thanks',
    tier: 'instant',
    patterns: [
      /^(thanks|thank\s+you|thx|ty|shukriya|dhanyawad|ok|okay|got\s+it|cool|nice|great)(\s+.*)?$/i,
    ],
    keywords: ['thank', 'thanks', 'shukriya'],
    english: {
      answer:
        'You are welcome! Ask anytime if you run into another coding question or bug.',
      stepsToSolve: [],
      codeHint: '',
      followUps: ['What can I do in Code Lab?', 'How do Quizzes work?'],
    },
    hindi: {
      answer:
        'Aapka swagat hai! Jab bhi koi naya coding sawaal ho, aap pooch sakte hain.',
      stepsToSolve: [],
      codeHint: '',
      followUps: ['What can I do in Code Lab?'],
    },
  },

  // 4. Capabilities / Help
  {
    id: 'capabilities',
    tier: 'instant',
    patterns: [
      /\b(what\s+can\s+you\s+do|how\s+can\s+you\s+help|kya\s+kar\s+sakte\s+ho|tum\s+kya\s+karte\s+ho|help\s+me)\b/i,
    ],
    keywords: ['what can you do', 'kya kar sakte ho', 'help me'],
    english: {
      answer:
        'I answer programming questions, explain common runtime/syntax errors with step-by-step fixes, and help you navigate Codevaible.',
      stepsToSolve: [
        'Ask about Codevaible features: Code Lab, Quizzes, Game Zone, DSA, HTML Reference, or Projects.',
        'Ask language concepts across HTML, CSS, JavaScript, Python, SQL, C, C++, and Java.',
        'Paste an error line (like SyntaxError, NullPointerException, or Segmentation Fault) to see why it happens and how to fix it.',
      ],
      codeHint: '',
      followUps: [
        'What can I do in Code Lab?',
        'How do I center a div cleanly in CSS?',
      ],
    },
    hindi: {
      answer:
        'Main programming doubts ke answer deta hoon, runtime aur syntax errors fix karne ke steps batata hoon, aur Codevaible tools use karne me madad karta hoon.',
      stepsToSolve: [
        'Code Lab, Quizzes, Game Zone, DSA, ya HTML Practice ke baare me poochein.',
        'Kisi bhi language ka concept ya error message paste karein.',
      ],
      codeHint: '',
      followUps: ['Code Lab me kya kar sakte hai in Hindi'],
    },
  },

  // 5. Code Lab
  {
    id: 'code-lab',
    tier: 'instant',
    patterns: [
      /\b(code\s*lab|compiler|ide|sandbox|online\s+editor|code\s+run|run\s+code|execute\s+code)\b/i,
      /\b(code\s*lab\s+me\s+kya\s+kar\s+sakte|codelab\s+kya\s+hai)\b/i,
    ],
    keywords: ['code lab', 'codelab', 'compiler', 'run code', 'ide'],
    english: {
      answer:
        'In Codevaible Code Lab, you can write, edit, and preview web code directly in your browser with zero setup and automatic draft saving.',
      stepsToSolve: [
        'Create multi-file HTML, CSS, and JavaScript projects with instant Live Preview.',
        'Use the Explorer panel to add, rename, or delete files, or switch split/fullscreen layouts.',
        'Your code stays saved in your browser while navigating other pages, and you can sign in anytime to sync projects to your account.',
      ],
      codeHint: `<!-- Try running this in index.html inside Code Lab -->
<h1>Hello from Codevaible Code Lab!</h1>`,
      followUps: [
        'Can I use Code Lab without login?',
        'What games are in Game Zone?',
        'How do Quizzes work?',
      ],
    },
    hindi: {
      answer:
        'Codevaible Code Lab me aap bina kisi setup ya login ke seedhe browser me code likh, edit aur preview kar sakte hain.',
      stepsToSolve: [
        'HTML, CSS, aur JavaScript ke multi-file projects banakar Live Preview me turant output dekh sakte hain.',
        'Explorer se nayi files add ya rename kar sakte hain aur split/fullscreen layout badal sakte hain.',
        'Aapka code browser me auto-save rehta hai aur login karke cloud me bhi save kar sakte hain.',
      ],
      codeHint: `<h1>Codevaible Code Lab ready!</h1>`,
      followUps: ['How do Quizzes work?', 'What games are in Game Zone?'],
    },
  },

  // 6. Login / Cloud Save / Free Access
  {
    id: 'login-optional',
    tier: 'instant',
    patterns: [
      /\b(login|sign\s*in|sign\s*up|account|without\s+login|bina\s+login|save\s+data|save\s+progress|cloud\s+save|free|price|cost|support|contact|email)\b/i,
    ],
    keywords: ['login', 'signup', 'without login', 'save progress', 'free', 'support', 'contact'],
    english: {
      answer:
        'Codevaible is free to use and login is completely optional! Code Lab, Quizzes, Lessons, DSA, and Games all work immediately without signing in.',
      stepsToSolve: [
        'Your active Code Lab draft, XP, and lesson progress are saved locally in your browser automatically.',
        'Sign in with Google or email only if you want cloud sync across devices.',
        'Need help or want to report a bug? Visit Contact or email unigrova6@gmail.com.',
      ],
      codeHint: '',
      followUps: ['What can I do in Code Lab?', 'What games are in Game Zone?'],
    },
    hindi: {
      answer:
        'Codevaible bilkul free hai aur login optional hai! Code Lab, Quizzes, Lessons, DSA, aur Games sab bina login kiye chalte hain.',
      stepsToSolve: [
        'Aapka active Code Lab code aur progress browser me automatically save rehta hai.',
        'Cloud sync ke liye Google ya email se login kar sakte hain. Support email: unigrova6@gmail.com.',
      ],
      codeHint: '',
      followUps: ['Code Lab me kya kar sakte hai in Hindi'],
    },
  },

  // 7. Quiz System
  {
    id: 'quiz-system',
    tier: 'instant',
    patterns: [
      /\b(quiz|quizzes|mcq|timer|30\s*s|30\s*sec|assessment|test\s+questions)\b/i,
    ],
    keywords: ['quiz', 'quizzes', 'mcq', 'timer', 'assessment'],
    english: {
      answer:
        'The Interactive Course Quiz System spans 9 courses (HTML, CSS, JavaScript, Python, SQL, C, C++, Java, and DSA) with 100 unique questions per track.',
      stepsToSolve: [
        'Pick any course tab to load 100 randomized questions with shuffled options.',
        'Answer within the 30-second countdown per question to earn +15 XP per correct answer.',
        'Review explanations immediately or click Finish & Review anytime to retry incorrect questions.',
      ],
      codeHint: '',
      followUps: ['What games are in Game Zone?', 'What can I do in Code Lab?'],
    },
    hindi: {
      answer:
        'Codevaible Quiz System me 9 courses (HTML, CSS, JS, Python, SQL, C, C++, Java, DSA) hain aur har course me 100 unique MCQs milte hain.',
      stepsToSolve: [
        'Kisi bhi course ko select karein — questions aur options har baar shuffle hote hain.',
        'Har question ke liye 30 second ka timer hota hai aur sahi answer par +15 XP milta hai.',
      ],
      codeHint: '',
      followUps: ['Code Lab me kya kar sakte hai in Hindi'],
    },
  },

  // 8. Game Zone
  {
    id: 'game-zone',
    tier: 'instant',
    patterns: [
      /\b(game\s*zone|games|bug\s*hunter|code\s*maze|css\s*color\s*master|algorithm\s*race|play\s+game|khel)\b/i,
    ],
    keywords: ['game', 'games', 'game zone', 'bug hunter', 'code maze'],
    english: {
      answer:
        'Game Zone turns coding practice into playable arcade challenges with levels, XP, coins, and badges.',
      stepsToSolve: [
        'Play Bug Hunter to spot and fix real HTML/CSS/JS bugs in an interactive editor.',
        'Challenge yourself with CSS Color Master, JS Logic Battle, Python Puzzle, C/C++ Challenges, DSA Algorithm Race, and Code Maze.',
      ],
      codeHint: '',
      followUps: ['How do Quizzes work?', 'What can I do in Code Lab?'],
    },
    hindi: {
      answer:
        'Game Zone me aap coding games khelkar XP, coins, aur badges jeet sakte hain.',
      stepsToSolve: [
        'Bug Hunter me HTML/CSS/JS bugs fix karein.',
        'CSS Color Master, JS Logic Battle, Python, C, C++, DSA Race, aur Code Maze try karein.',
      ],
      codeHint: '',
      followUps: ['Code Lab me kya kar sakte hai in Hindi'],
    },
  },

  // 9. DSA & Learning Pages
  {
    id: 'dsa-learn',
    tier: 'instant',
    patterns: [
      /\b(dsa\s*q&a|dsa\s+questions|html\s+reference|html\s+practice|html\s+docs|learn\s+page|curriculum|lessons|projects\s+page|resources)\b/i,
    ],
    keywords: ['html reference', 'html practice', 'dsa questions', 'projects', 'curriculum', 'lesson'],
    english: {
      answer:
        'Codevaible offers guided lessons (unlocked by hand-typed code verification), complete HTML Reference & Practice, visual DSA guides & Interview Q&A, Projects, and Resources.',
      stepsToSolve: [
        'Inside any lesson, read the Question and Syntax Blueprint, then type the solution by hand in the Live Sandbox and click Run to verify & complete it.',
        'Open Learn -> HTML Reference for a full tag-by-tag guide, or open DSA & DSA Q&A for visual algorithm walkthroughs.',
      ],
      codeHint: '',
      followUps: ['What is Binary Search?', 'What can I do in Code Lab?'],
    },
    hindi: {
      answer:
        'Codevaible me structured lessons, HTML Reference, HTML Practice, visual DSA guides, DSA interview Q&A, aur Projects milte hain.',
      stepsToSolve: [
        'Lesson complete karne ke liye Syntax Blueprint dekhkar Live Sandbox me haath se code likhein aur Run karke verify karein.',
        'HTML Reference aur DSA Q&A sections se interview prep aur revision karein.',
      ],
      codeHint: '',
      followUps: ['Code Lab me kya kar sakte hai in Hindi'],
    },
  },

  // ==================== HTML ====================
  {
    id: 'html-semantic-structure',
    tier: 'fallback',
    patterns: [
      /\b(semantic\s+html|doctype|html\s+structure|header\s+main\s+footer|article\s+vs\s+section|html5\s+tags?)\b/i,
    ],
    keywords: ['semantic html', 'doctype', 'article', 'section', 'header', 'footer', 'main', 'html5'],
    english: {
      answer:
        'Semantic HTML uses descriptive tags (<header>, <nav>, <main>, <article>, <section>, <footer>) so browsers, search engines, and screen readers understand page meaning—not just layout.',
      stepsToSolve: [
        'Always start your document with <!DOCTYPE html> and wrap your page in <html lang="en">.',
        'Use one <main> for primary page content, <nav> for main links, and <article> for standalone posts/cards.',
        'Keep headings sequential (<h1> once as the main title, then <h2>, <h3> without skipping levels).',
      ],
      codeHint: `<!DOCTYPE html>
<html lang="en">
  <head><meta charset="UTF-8"><title>Page</title></head>
  <body>
    <header><nav>Menu</nav></header>
    <main><article><h1>Title</h1><p>Content</p></article></main>
  </body>
</html>`,
      followUps: ['What is the difference between div and span?', 'How do HTML forms and labels work?'],
    },
    hindi: {
      answer:
        'Semantic HTML (<header>, <nav>, <main>, <article>, <footer>) browser, SEO aur screen readers ko page ke hisson ka asli matlab batata hai.',
      stepsToSolve: [
        'Document ki shuruat <!DOCTYPE html> se karein.',
        'Main content ko <main> me aur standalone content ko <article> me rakhein.',
      ],
      codeHint: `<main><article><h1>Title</h1><p>Text</p></article></main>`,
      followUps: ['What is the difference between div and span?'],
    },
  },

  {
    id: 'html-div-span-id-class',
    tier: 'fallback',
    patterns: [
      /\b(div\s+vs\s+span|span\s+vs\s+div|id\s+vs\s+class|class\s+vs\s+id|block\s+vs\s+inline)\b/i,
    ],
    keywords: ['div vs span', 'id vs class', 'block vs inline', 'div', 'span'],
    english: {
      answer:
        '<div> is a block-level container (starts on a new line) while <span> is an inline wrapper (stays inside text). Similarly, id uniquely identifies ONE element, whereas class styles MANY elements.',
      stepsToSolve: [
        'Use <div> to group layout sections when no semantic tag fits; use <span> to style specific words inside a sentence.',
        'Use id="..." once per page (e.g., linking <label for="email"> to <input id="email"> or anchor #section jumps).',
        'Use class="..." for reusable CSS styling across multiple cards or buttons.',
      ],
      codeHint: `<div id="hero" class="card">
  <p>Learn <span class="accent">clean HTML</span> fast.</p>
</div>`,
      followUps: ['How do HTML forms and labels work?', 'How do I center a div cleanly in CSS?'],
    },
    hindi: {
      answer:
        '<div> ek block element hai (nayi line se shuru hota hai) jabki <span> inline hai. id page par sirf ek unique element ke liye hoti hai aur class multiple elements ke liye.',
      stepsToSolve: [
        'Layout blocks ke liye <div> aur inline words highlight karne ke liye <span> lagayein.',
        'Reusable styling ke liye class use karein aur unique target ke liye id.',
      ],
      codeHint: `<div class="box"><span>Inline text</span></div>`,
      followUps: [],
    },
  },

  {
    id: 'html-forms-accessibility',
    tier: 'fallback',
    patterns: [
      /\b(html\s+form|label\s+for|aria-label|accessible\s+button|a\s+vs\s+button|button\s+vs\s+link|img\s+alt|table\s+tag|colspan|rowspan)\b/i,
    ],
    keywords: ['form', 'label', 'input', 'aria-label', 'alt', 'accessibility', 'table', 'colspan'],
    english: {
      answer:
        'Accessible HTML pairs every <input> with a matching <label for="...">, uses <button> for actions and <a href="..."> for navigation, and gives icon buttons an aria-label.',
      stepsToSolve: [
        'Match <label for="username"> to <input id="username"> so clicking the label focuses the field.',
        'Always add type="button" on non-submit buttons inside a <form> so clicking does not reload the page.',
        'Provide descriptive alt="..." on informative <img> tags (or alt="" for purely decorative icons).',
      ],
      codeHint: `<form>
  <label for="email">Email</label>
  <input id="email" type="email" required />
  <button type="submit">Join</button>
</form>`,
      followUps: ['What is semantic HTML?', 'How do I center a div cleanly in CSS?'],
    },
    hindi: {
      answer:
        'Accessible HTML me har <input> ke saath <label for="...">, actions ke liye <button>, navigation ke liye <a href="...">, aur images par alt attribute lagana zaroori hai.',
      stepsToSolve: [
        '<label> ka for aur <input> ka id same rakhein.',
        'Icon-only buttons par aria-label zaroor dein.',
      ],
      codeHint: `<label for="user">Name</label><input id="user" type="text" />`,
      followUps: [],
    },
  },

  // ==================== CSS ====================
  {
    id: 'css-center-div',
    tier: 'fallback',
    patterns: [
      /\b(center\s+(a\s+)?div|div\s+center|center\s+element|align\s+center|flexbox\s+center|place-items)\b/i,
    ],
    keywords: ['center div', 'center a div', 'flexbox center', 'align center', 'place-items'],
    english: {
      answer:
        'The cleanest modern way to center a div horizontally and vertically is CSS Flexbox or CSS Grid on its parent container.',
      stepsToSolve: [
        'Apply display: flex (or display: grid) to the parent container.',
        'Add justify-content: center and align-items: center (or place-items: center in Grid).',
        'Give the parent a height such as min-height: 100vh so vertical centering has room.',
      ],
      codeHint: `.parent {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
}
/* Grid alternative: display: grid; place-items: center; */`,
      followUps: ['When should I use Flexbox vs Grid?', 'What is the CSS Box Model?'],
    },
    hindi: {
      answer:
        'CSS me kisi div ko horizontally aur vertically center karne ka sabse aasan tarika parent par Flexbox ya Grid lagana hai.',
      stepsToSolve: [
        'Parent par display: flex lagayein.',
        'justify-content: center aur align-items: center set karein (ya Grid me place-items: center).',
      ],
      codeHint: `.parent { display: flex; justify-content: center; align-items: center; min-height: 100vh; }`,
      followUps: ['When should I use Flexbox vs Grid?'],
    },
  },

  {
    id: 'css-flexbox-grid',
    tier: 'fallback',
    patterns: [
      /\b(flexbox|flex\s+vs\s+grid|css\s+grid|box\s+model|box-sizing|border-box)\b/i,
    ],
    keywords: ['flexbox', 'css grid', 'box model', 'box-sizing', 'border-box'],
    english: {
      answer:
        'Flexbox handles one-dimensional layouts (a single row or column), CSS Grid handles two-dimensional layouts (rows and columns together), and box-sizing: border-box prevents padding/borders from overflowing width.',
      stepsToSolve: [
        'Use Flexbox for navbars, button groups, and single-axis alignment with gap.',
        'Use CSS Grid (repeat(auto-fit, minmax(220px, 1fr))) for responsive card grids and dashboards.',
        'Set * { box-sizing: border-box; } so declared width includes content + padding + border.',
      ],
      codeHint: `* { box-sizing: border-box; }
.grid-layout {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}`,
      followUps: ['How do I center a div cleanly in CSS?', 'What is the difference between position absolute, fixed, and sticky?'],
    },
    hindi: {
      answer:
        'Flexbox 1D layout (ek row ya column) ke liye best hai, CSS Grid 2D layout (rows + columns) ke liye, aur box-sizing: border-box padding/border ko width ke andar rakhta hai.',
      stepsToSolve: [
        'Navbar ya button row ke liye Flexbox aur card grid ke liye CSS Grid use karein.',
        'Global reset me box-sizing: border-box lagayein.',
      ],
      codeHint: `.grid-layout { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }`,
      followUps: [],
    },
  },

  {
    id: 'css-positioning-specificity',
    tier: 'fallback',
    patterns: [
      /\b(position\s*(relative|absolute|fixed|sticky)|z-index|stacking\s+context|specificity|rem\s+vs\s+em|display\s+none\s+vs\s+visibility|media\s+quer|responsive\s+css)\b/i,
    ],
    keywords: ['position', 'sticky', 'absolute', 'fixed', 'z-index', 'specificity', 'rem', 'em', 'media query', 'responsive'],
    english: {
      answer:
        'position: absolute anchors to the nearest non-static ancestor (usually position: relative), fixed stays pinned to the viewport, and sticky scrolls until reaching its threshold (like top: 0).',
      stepsToSolve: [
        'Put position: relative on the parent wrapper before positioning a child with position: absolute.',
        'If position: sticky stops working, check ancestors for overflow: hidden (use overflow: clip instead).',
        'Specificity order from lowest to highest: element tags < classes/attributes < #ids < inline styles.',
        'Prefer rem (scales from root <html>) for font sizes and spacing; use media queries or clamp() for responsiveness.',
      ],
      codeHint: `.card { position: relative; }
.badge { position: absolute; top: 12px; right: 12px; }
.sticky-nav { position: sticky; top: 0; z-index: 20; }`,
      followUps: ['How do I center a div cleanly in CSS?', 'What is the difference between == and === in JS?'],
    },
    hindi: {
      answer:
        'position: absolute apne sabse kareebi non-static parent (position: relative) ke hisab se set hota hai, fixed screen par chipka rehta hai, aur sticky scroll limit par rukta hai.',
      stepsToSolve: [
        'Absolute child ke parent par position: relative lagayein.',
        'z-index tabhi kaam karta hai jab element positioned ho (static na ho).',
      ],
      codeHint: `.parent { position: relative; } .child { position: absolute; top: 8px; right: 8px; }`,
      followUps: [],
    },
  },

  // ==================== JAVASCRIPT ====================
  {
    id: 'js-equality',
    tier: 'fallback',
    patterns: [
      /(==\s*(vs|and|or)\s*===|===|strict\s+equality|loose\s+equality|double\s+equals|triple\s+equals)/i,
    ],
    keywords: ['== vs ===', 'strict equality', 'triple equals', 'double equals'],
    english: {
      answer:
        'In JavaScript, == (loose equality) performs type coercion before comparing, while === (strict equality) checks BOTH value and data type without conversion.',
      stepsToSolve: [
        'Always default to === and !== to prevent unexpected coercion bugs.',
        '5 == "5" is true, whereas 5 === "5" is false because number !== string.',
        '0 == false and "" == false are both true with ==, but false with ===.',
      ],
      codeHint: `5 == "5"    // true
5 === "5"   // false
0 === false // false`,
      followUps: ['What is the difference between let, const, and var?', 'How do async and await work in JavaScript?'],
    },
    hindi: {
      answer:
        'JavaScript me == compare karne se pehle type convert karta hai, jabki === value aur data type dono ko bina badle check karta hai.',
      stepsToSolve: [
        'Bugs se bachne ke liye hamesha === aur !== use karein.',
        '5 == "5" true hai, lekin 5 === "5" false hota hai.',
      ],
      codeHint: `5 == "5" // true\n5 === "5" // false`,
      followUps: [],
    },
  },

  {
    id: 'js-variables-async',
    tier: 'fallback',
    patterns: [
      /\b(let\s*(vs|and|,)\s*const|var\s+vs\s+let|async\s*\/?\s*await|promise|closure|hoisting|arrow\s+function|map\s+filter\s+reduce|localstorage|json\.parse)\b/i,
    ],
    keywords: ['let const var', 'async await', 'promise', 'closure', 'hoisting', 'map', 'filter', 'reduce', 'localstorage', 'arrow function'],
    english: {
      answer:
        'Use const by default, let when a binding changes, and avoid var (function-scoped & hoisted). For async code, pair async/await with try/catch so rejected Promises are handled cleanly.',
      stepsToSolve: [
        'Arrays/objects declared with const can still mutate contents—const only locks reassignment.',
        'Use array methods cleanly: .map() transforms each item, .filter() keeps matching items, and .reduce() accumulates a single value.',
        'Remember: arrow functions inherit `this` from their enclosing lexical scope, unlike regular functions.',
      ],
      codeHint: `async function loadData(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(\`HTTP \${res.status}\`);
    return await res.json();
  } catch (err) {
    console.error("Fetch failed:", err);
  }
}`,
      followUps: ['What is the difference between == and === in JS?', 'How do I fix Cannot read properties of null/undefined?'],
    },
    hindi: {
      answer:
        'JS me default roop se const use karein, value change karni ho to let, aur var se bachein. Async calls ke liye async/await ke saath try/catch lagayein.',
      stepsToSolve: [
        '.map() transform karta hai, .filter() chunta hai, aur .reduce() total nikalta hai.',
        'Closures ke zariye inner function outer scope ke variables ko yaad rakhta hai.',
      ],
      codeHint: `const doubled = [1, 2, 3].map(n => n * 2);`,
      followUps: [],
    },
  },

  {
    id: 'js-dom-events',
    tier: 'fallback',
    patterns: [
      /\b(dom\s+manipulation|addeventlistener|queryselector|getelementbyid|event\s+bubbling|event\s+delegation|preventdefault|textcontent\s+vs\s+innerhtml)\b/i,
    ],
    keywords: ['dom', 'addeventlistener', 'queryselector', 'getelementbyid', 'preventdefault', 'innerhtml', 'textcontent'],
    english: {
      answer:
        'In DOM JavaScript, use document.querySelector() to select elements, addEventListener() to handle clicks/submits cleanly, and textContent instead of innerHTML for user text to prevent XSS.',
      stepsToSolve: [
        'Call e.preventDefault() inside a form submit listener to stop the page from reloading.',
        'Run DOM scripts after HTML loads (place <script defer> in <head> or put <script> before </body>).',
        'Use Event Delegation by attaching one listener to a parent list and checking e.target.closest(...).',
      ],
      codeHint: `document.querySelector("#myForm").addEventListener("submit", (e) => {
  e.preventDefault();
  document.querySelector("#msg").textContent = "Submitted!";
});`,
      followUps: ['What is the difference between == and === in JS?'],
    },
    hindi: {
      answer:
        'DOM me elements select karne ke liye querySelector(), events ke liye addEventListener(), aur safe text update ke liye textContent use karein.',
      stepsToSolve: [
        'Form submit par reload rokne ke liye e.preventDefault() lagayein.',
        'Script tag ko </body> se pehle rakhein ya defer attribute lagayein.',
      ],
      codeHint: `btn.addEventListener("click", () => { title.textContent = "Done"; });`,
      followUps: [],
    },
  },

  // ==================== PYTHON ====================
  {
    id: 'python-basics',
    tier: 'fallback',
    patterns: [
      /\b(python|list\s+vs\s+tuple|tuple\s+vs\s+list|set\s+vs\s+dict|list\s+comprehension|dictionary|def\s+function|lambda|f-?string|args\s+kwargs)\b/i,
    ],
    keywords: ['python', 'list vs tuple', 'list comprehension', 'dictionary', 'tuple', 'lambda', 'f-string'],
    english: {
      answer:
        'In Python, lists ([1, 2]) are mutable sequences, tuples ((1, 2)) are immutable, sets ({1, 2}) enforce unique O(1) membership, and dicts ({k: v}) map hashable keys to values.',
      stepsToSolve: [
        'Never use mutable defaults like def add(x, arr=[]): use arr=None and create arr = [] inside the function.',
        'Use dict.get(key, 0) instead of dict[key] to avoid KeyError on missing keys.',
        'Use list comprehensions like [x * 2 for x in nums if x > 0] for clean filtering/mapping.',
      ],
      codeHint: `counts = {}
for ch in "codevaible":
    counts[ch] = counts.get(ch, 0) + 1
evens = [n for n in range(10) if n % 2 == 0]`,
      followUps: ['How do I fix IndentationError in Python?', 'What is Binary Search?'],
    },
    hindi: {
      answer:
        'Python me list mutable hoti hai (change kar sakte hain), tuple immutable hota hai, set unique values rakhta hai, aur dict key-value pairs store karti hai.',
      stepsToSolve: [
        'KeyError se bachne ke liye d.get(key, 0) use karein.',
        'Har block me 4 spaces ki consistent indentation rakhein.',
      ],
      codeHint: `squares = [x * x for x in range(5)]`,
      followUps: [],
    },
  },

  // ==================== SQL ====================
  {
    id: 'sql-queries-joins',
    tier: 'fallback',
    patterns: [
      /\b(where\s+(vs|and|or)\s+having|having\s+clause|sql\s+join|inner\s+join|left\s+join|right\s+join|group\s+by|sql\s+select|primary\s+key|foreign\s+key|normalization|acid)\b/i,
    ],
    keywords: ['where vs having', 'having', 'sql join', 'inner join', 'left join', 'group by', 'primary key', 'foreign key', 'sql'],
    english: {
      answer:
        'In SQL, WHERE filters individual rows BEFORE grouping, whereas HAVING filters grouped results AFTER GROUP BY and aggregate functions (COUNT, SUM, AVG). INNER JOIN keeps matching rows from both tables; LEFT JOIN keeps all left rows.',
      stepsToSolve: [
        'Clause execution order: FROM/JOIN -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY -> LIMIT.',
        'Never put aggregates like COUNT(*) > 2 inside WHERE—put them in HAVING.',
        'Always include a WHERE clause on UPDATE or DELETE so you do not overwrite the entire table.',
      ],
      codeHint: `SELECT track, COUNT(*) AS students, AVG(xp) AS avg_xp
FROM students
WHERE xp > 0
GROUP BY track
HAVING COUNT(*) >= 1
ORDER BY avg_xp DESC;`,
      followUps: ['What is the difference between INNER JOIN and LEFT JOIN?', 'What can I do in Code Lab?'],
    },
    hindi: {
      answer:
        'SQL me WHERE grouping se pehle rows filter karta hai aur HAVING GROUP BY ke baad aggregates (COUNT, AVG, SUM) par condition lagata hai. INNER JOIN matching rows laata hai, LEFT JOIN left table ki saari rows rakhta hai.',
      stepsToSolve: [
        'Row condition WHERE me aur COUNT/AVG condition HAVING me likhein.',
        'UPDATE ya DELETE chalate waqt WHERE lagana na bhoolein.',
      ],
      codeHint: `SELECT track, COUNT(*) FROM students GROUP BY track HAVING COUNT(*) > 1;`,
      followUps: [],
    },
  },

  // ==================== C / C++ ====================
  {
    id: 'cpp-pointers-segfault',
    tier: 'fallback',
    patterns: [
      /\b(segfault|segmentation\s+fault|sigsegv|dangling\s+pointer|null\s+pointer|buffer\s+overflow|pointer|malloc\s+vs\s+new|struct\s+vs\s+union|stack\s+vs\s+heap|c\+\+\s+class|vector\s+vs\s+array)\b/i,
    ],
    keywords: ['segmentation fault', 'sigsegv', 'dangling pointer', 'pointer', 'malloc', 'struct', 'stack vs heap', 'c++', 'vector'],
    english: {
      answer:
        'A Segmentation Fault (SIGSEGV) in C/C++ happens when code accesses invalid, out-of-bounds, or already-freed memory. In C++, prefer std::vector, std::string, and smart pointers over raw pointers.',
      stepsToSolve: [
        'Check that pointers are non-NULL (ptr != nullptr) before dereferencing (*ptr).',
        'Keep array loops strictly within 0 <= i < n (never i <= n).',
        'Pair every malloc/calloc with one free(ptr) and immediately set ptr = NULL; always terminate C strings with \'\\0\'.',
        'Ensure recursive functions have a clear base case to prevent Stack Overflow.',
      ],
      codeHint: `int arr[5] = {10, 20, 30, 40, 50};
for (int i = 0; i < 5; i++) { // strictly < 5
  printf("%d\\n", arr[i]);
}`,
      followUps: ['What is Binary Search?', 'What is the difference between stack and heap memory?'],
    },
    hindi: {
      answer:
        'C/C++ me Segmentation Fault (SIGSEGV) tab aata hai jab program invalid ya free ki gayi memory access karta hai.',
      stepsToSolve: [
        'Pointer use karne se pehle NULL/nullptr check karein.',
        'Array loop me i < n rakhein (i <= n nahi).',
        'Recursion me sahi base case zaroor daalein.',
      ],
      codeHint: `if (ptr != nullptr) { std::cout << *ptr; }`,
      followUps: [],
    },
  },

  // ==================== JAVA ====================
  {
    id: 'java-basics',
    tier: 'fallback',
    patterns: [
      /\b(nullpointerexception|public\s+static\s+void\s+main|arraylist\s+vs\s+array|equals\s+vs\s+==|interface\s+vs\s+abstract|java\s+error|java\s+class|java\s+oop)\b/i,
    ],
    keywords: ['nullpointerexception', 'java main', 'arraylist', 'interface vs abstract', 'java'],
    english: {
      answer:
        'In Java, NullPointerException happens when calling a method on a null reference. Also always compare Strings with .equals() rather than == (which checks reference identity).',
      stepsToSolve: [
        'Check if (str != null) or use Objects.equals(a, b) before calling string/object methods.',
        'Put executable entry code inside public static void main(String[] args) inside a class matching your filename.',
        'Use ArrayList<T> when size changes dynamically, and interfaces for multiple capability contracts.',
      ],
      codeHint: `public class Main {
  public static void main(String[] args) {
    String a = "Codevaible";
    if ("Codevaible".equals(a)) {
      System.out.println("Matched safely!");
    }
  }
}`,
      followUps: ['What can I do in Code Lab?', 'What is Binary Search?'],
    },
    hindi: {
      answer:
        'Java me NullPointerException null reference par method call karne se aata hai, aur String compare karne ke liye == ke bajaye .equals() use karna chahiye.',
      stepsToSolve: [
        'Null check (if (obj != null)) ya "literal".equals(var) pattern use karein.',
        'Public class ka naam aur .java file ka naam same rakhein.',
      ],
      codeHint: `if (str != null && str.equals("ok")) { System.out.println(str); }`,
      followUps: [],
    },
  },

  // ==================== DSA ====================
  {
    id: 'dsa-algorithms',
    tier: 'fallback',
    patterns: [
      /\b(binary\s+search|time\s+complexity|big\s*o|linked\s+list|stack\s+vs\s+queue|bfs\s+vs\s+dfs|bfs|dfs|dijkstra|dynamic\s+programming|sorting|quicksort|mergesort|recursion|two\s+pointers|sliding\s+window)\b/i,
    ],
    keywords: [
      'binary search',
      'time complexity',
      'big o',
      'linked list',
      'stack',
      'queue',
      'bfs',
      'dfs',
      'dijkstra',
      'dynamic programming',
      'quicksort',
      'mergesort',
      'sliding window',
      'two pointers',
    ],
    english: {
      answer:
        'Common DSA complexity guide: HashMap lookup O(1), Binary Search O(log n) on sorted arrays, MergeSort O(n log n) guaranteed & stable, BFS uses a Queue for shortest unweighted paths, and DFS/backtracking uses a Stack/recursion.',
      stepsToSolve: [
        'Use Two Pointers or Sliding Window to reduce O(n^2) subarray/pair checks down to O(n).',
        'In Binary Search, use mid = low + Math.floor((high - low) / 2) to prevent overflow.',
        'In BFS, mark nodes visited immediately when pushing into the Queue to avoid duplicate work.',
        'Apply Dynamic Programming when a problem has Overlapping Subproblems + Optimal Substructure.',
      ],
      codeHint: `function binarySearch(arr, target) {
  let low = 0, high = arr.length - 1;
  while (low <= high) {
    const mid = low + Math.floor((high - low) / 2);
    if (arr[mid] === target) return mid;
    if (arr[mid] < target) low = mid + 1;
    else high = mid - 1;
  }
  return -1;
}`,
      followUps: ['Why does a segmentation fault happen in C++?', 'How do Quizzes work?'],
    },
    hindi: {
      answer:
        'DSA quick guide: HashMap O(1), Binary Search sorted array par O(log n), MergeSort stable O(n log n), BFS shortest path ke liye Queue use karta hai aur DFS Stack/recursion.',
      stepsToSolve: [
        'Subarray problems me O(n^2) se O(n) par aane ke liye Sliding Window / Two Pointers use karein.',
        'BFS me node ko Queue me daalte hi visited mark karein.',
      ],
      codeHint: `while (low <= high) { int mid = low + (high - low) / 2; }`,
      followUps: [],
    },
  },

  // ==================== ERROR MESSAGES / DEBUGGING ====================
  {
    id: 'error-diagnostics',
    tier: 'fallback',
    patterns: [
      /\b(syntaxerror|referenceerror|typeerror|indentationerror|keyerror|indexerror|nameerror|zerodivisionerror|unexpected\s+token|is\s+not\s+defined|cannot\s+read\s+propert|is\s+not\s+a\s+function|expected\s+['"]?;['"]?|missing\s+file|cors\s+error|404\s+not\s+found)\b/i,
    ],
    keywords: [
      'syntaxerror',
      'referenceerror',
      'typeerror',
      'indentationerror',
      'keyerror',
      'indexerror',
      'nameerror',
      'is not defined',
      'is not a function',
      'unexpected token',
      'cannot read properties',
      'error',
    ],
    english: {
      answer:
        'Most coding errors point directly to the missing syntax, undefined variable, or wrong data type on the reported line (or the line right above it).',
      stepsToSolve: [
        'SyntaxError / expected ";": Check the line above the error for a missing closing ), }, ], quote, or semicolon.',
        'ReferenceError / NameError (is not defined): Check variable spelling/capitalization and make sure it is declared before use.',
        'TypeError (Cannot read properties of null/undefined): Verify your variable or querySelector actually found a value before reading properties.',
        'IndentationError (Python): Replace any tabs with consistent 4 spaces and check colons (:) after if/for/def.',
        'KeyError / IndexError: Use dict.get(key) and confirm index < len(arr) before accessing.',
      ],
      codeHint: `// Safe JS guard against null/undefined TypeError:
const el = document.querySelector("#title");
if (el) el.textContent = "Ready";`,
      followUps: ['What can I do in Code Lab?', 'Why does a segmentation fault happen in C++?'],
    },
    hindi: {
      answer:
        'Zyadatar coding errors us line ya uske theek upar wali line par missing bracket, typo, ya null/undefined value ki wajah se aate hain.',
      stepsToSolve: [
        'SyntaxError: Reported line ke upar missing ), }, quote, ya semicolon check karein.',
        'ReferenceError / NameError: Variable ki spelling aur declaration check karein.',
        'TypeError (null/undefined): Value use karne se pehle if (val) check lagayein.',
        'IndentationError: Python me tabs ki jagah consistent 4 spaces use karein.',
      ],
      codeHint: `const el = document.querySelector("#title");\nif (el) el.textContent = "Safe";`,
      followUps: [],
    },
  },
];

function matchTopic(question: string, allowedTiers: Array<'instant' | 'fallback'>): LocalAiResponse | null {
  const raw = (question || '').trim();
  if (!raw) return null;
  const norm = normalizeQuery(raw);
  const hindi = detectExplicitHindi(raw);

  // 1. Exact pattern match
  for (const entry of STORED_TOPICS) {
    if (!allowedTiers.includes(entry.tier)) continue;
    if (entry.patterns.some((re) => re.test(raw) || re.test(norm))) {
      return hindi ? entry.hindi : entry.english;
    }
  }

  // 2. Keyword substring match
  for (const entry of STORED_TOPICS) {
    if (!allowedTiers.includes(entry.tier)) continue;
    if (entry.keywords.some((kw) => norm.includes(kw))) {
      return hindi ? entry.hindi : entry.english;
    }
  }

  // 3. Token overlap scoring across all allowed topics
  const words = new Set(norm.split(' ').filter((w) => w.length >= 2));
  let bestEntry: StoredTopicEntry | null = null;
  let bestScore = 0;
  for (const entry of STORED_TOPICS) {
    if (!allowedTiers.includes(entry.tier)) continue;
    let score = 0;
    for (const kw of entry.keywords) {
      const kwParts = kw.split(' ');
      for (const part of kwParts) {
        if (words.has(part)) score += part.length >= 4 ? 2 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestEntry = entry;
    }
  }

  if (bestEntry && bestScore >= 2) {
    return hindi ? bestEntry.hindi : bestEntry.english;
  }

  return null;
}

/**
 * Matches conversational greetings, identity questions, and Codevaible platform questions
 * so they respond immediately without requiring an external API call.
 */
export function matchInstantLocalAnswer(question: string): LocalAiResponse | null {
  return matchTopic(question, ['instant']);
}

/**
 * Matches stored coding Q&As and error diagnostics cleanly without external API dependencies.
 */
export function matchFallbackLocalAnswer(question: string, _currentRoute = '/'): LocalAiResponse {
  const matched = matchTopic(question, ['instant', 'fallback']);
  if (matched) return matched;

  const hindi = detectExplicitHindi(question);
  if (hindi) {
    return {
      answer:
        'Aapka sawaal thoda aur specific likhein (jaise language ka naam ya exact error line), main turant solution steps de dunga!',
      stepsToSolve: [
        'HTML, CSS, JS, Python, SQL, C, C++, Java ya DSA me se apna topic likhein.',
        'Agar code me error hai to poora error message (jaise TypeError, SyntaxError, Segfault) paste karein.',
        'Codevaible tools ke baare me pooch sakte hain: Code Lab, Quizzes, Game Zone, ya HTML Reference.',
      ],
      codeHint: '',
      followUps: [
        'What can I do in Code Lab?',
        'How do I center a div cleanly in CSS?',
        'What is the difference between == and === in JS?',
      ],
    };
  }

  return {
    answer:
      'I can answer that best if you include the language name (HTML, CSS, JS, Python, SQL, C, C++, Java, DSA) or paste the exact error message or line of code.',
    stepsToSolve: [
      'Platform help: Ask "What can I do in Code Lab?", "How do Quizzes work?", "What games are in Game Zone?", or "Can I use it without login?"',
      'Coding topics: Ask about Semantic HTML, Flexbox/Grid, Box Model, JS == vs ===, async/await, Python lists/tuples, SQL JOIN/WHERE vs HAVING, C++ segfaults, Java NullPointerException, or Binary Search.',
      'Debugging errors: Paste SyntaxError, ReferenceError, TypeError, IndentationError, or NullPointerException to get exact fix steps.',
    ],
    codeHint: '',
    followUps: [
      'What can I do in Code Lab?',
      'How do I center a div cleanly in CSS?',
      'Why does a segmentation fault happen in C++?',
    ],
  };
}
