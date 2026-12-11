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
        'Hello! I am the Codevaible AI Helper. You can ask me about Code Lab, Quizzes, Game Zone, HTML/CSS/JS, Python, SQL, C/C++, Java, or DSA concepts.',
      stepsToSolve: [
        'Ask any platform question (e.g., "What can I do in Code Lab?").',
        'Ask a coding doubt or paste an error you want help solving.',
        'Mention "in Hindi" anytime if you prefer Hindi explanations.',
      ],
      codeHint: '',
      followUps: [
        'What can I do in Code Lab?',
        'What is your name?',
        'How do I center a div cleanly in CSS?',
      ],
    },
    hindi: {
      answer:
        'Namaste! Main Codevaible AI Helper hoon. Aap mujhse Code Lab, Quizzes, Game Zone, HTML/CSS/JS, Python, SQL, C/C++, Java, ya DSA se jude sawaal pooch sakte hain.',
      stepsToSolve: [
        'Platform ke baare mein poochein (jaise "Code Lab me kya kar sakte hai?").',
        'Apna koi coding doubt ya error paste karein.',
      ],
      codeHint: '',
      followUps: [
        'What can I do in Code Lab?',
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
        'My name is Codevaible AI Helper! I am the built-in coding tutor and guide for the Codevaible Learning Lab.',
      stepsToSolve: [
        'I help answer programming doubts and explain coding errors step by step.',
        'I can also guide you through Code Lab, Quizzes, Games, DSA, and Projects.',
      ],
      codeHint: '',
      followUps: [
        'What can I do in Code Lab?',
        'What games are in Game Zone?',
        'What is the difference between == and === in JS?',
      ],
    },
    hindi: {
      answer:
        'Mera naam Codevaible AI Helper hai! Main Codevaible Learning Lab ka built-in coding tutor aur guide hoon.',
      stepsToSolve: [
        'Main aapke coding doubts aur errors ko step-by-step solve karne mein madad karta hoon.',
        'Aap mujhse Code Lab, Quizzes, Games, aur DSA ke baare mein bhi pooch sakte hain.',
      ],
      codeHint: '',
      followUps: [
        'Code Lab me kya kar sakte hai in Hindi',
        'Quizzes kaise khele in Hindi',
      ],
    },
  },

  // 3. Thanks / Goodbye
  {
    id: 'thanks',
    tier: 'instant',
    patterns: [
      /^(thanks|thank\s+you|thx|ty|shukriya|dhanyawad|ok|okay|got\s+it|cool|nice|great)(\s+.*)?$/i,
    ],
    keywords: ['thank', 'thanks', 'shukriya'],
    english: {
      answer:
        'You are welcome! Feel free to ask whenever you have another coding question or want to explore Codevaible.',
      stepsToSolve: [],
      codeHint: '',
      followUps: [
        'What can I do in Code Lab?',
        'How do Quizzes work?',
      ],
    },
    hindi: {
      answer:
        'Aapka swagat hai! Jab bhi koi naya coding sawaal ho, aap pooch sakte hain.',
      stepsToSolve: [],
      codeHint: '',
      followUps: [
        'What can I do in Code Lab?',
      ],
    },
  },

  // 4. What can you do / Help
  {
    id: 'capabilities',
    tier: 'instant',
    patterns: [
      /\b(what\s+can\s+you\s+do|how\s+can\s+you\s+help|kya\s+kar\s+sakte\s+ho|tum\s+kya\s+karte\s+ho|help\s+me)\b/i,
    ],
    keywords: ['what can you do', 'kya kar sakte ho'],
    english: {
      answer:
        'I answer coding questions, explain why errors happen, give step-by-step solutions, and guide you across every tool on Codevaible.',
      stepsToSolve: [
        'Ask about Codevaible tools: Code Lab, Quizzes, Game Zone, DSA, HTML Practice, or Projects.',
        'Ask language doubts across HTML, CSS, JavaScript, Python, SQL, C, C++, and Java.',
        'For full multi-file code generation, open the Codevaible AI Agent page from the menu.',
      ],
      codeHint: '',
      followUps: [
        'What can I do in Code Lab?',
        'How do I center a div cleanly in CSS?',
      ],
    },
    hindi: {
      answer:
        'Main coding doubts ke answer deta hoon, errors solve karne ke steps batata hoon, aur Codevaible ke har tool ko use karne mein madad karta hoon.',
      stepsToSolve: [
        'Code Lab, Quizzes, Game Zone, DSA, ya HTML Practice ke baare mein poochein.',
        'HTML, CSS, JS, Python, SQL, C, C++, Java ke concepts poochein.',
      ],
      codeHint: '',
      followUps: [
        'Code Lab me kya kar sakte hai in Hindi',
      ],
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
    keywords: ['code lab', 'codelab', 'compiler', 'run code'],
    english: {
      answer:
        'In Codevaible Code Lab, you can write, edit, and run code directly in your browser with zero setup and no login required.',
      stepsToSolve: [
        'Build live multi-file web projects with HTML, CSS, and JavaScript and see instant output in Live Preview.',
        'Compile and run backend/system languages including Python, C, C++, Java, PHP, Go, Rust, C#, and SQL with custom stdin input.',
        'Use the console output, line error diagnostics, and export/save features (sign in anytime if you want cloud save).',
      ],
      codeHint: `// Example: Try running this in Code Lab (HTML/JS or Python)
console.log("Hello from Codevaible Code Lab!");`,
      followUps: [
        'Can I use Code Lab without login?',
        'What games are in Game Zone?',
        'How do Quizzes work?',
      ],
    },
    hindi: {
      answer:
        'Codevaible Code Lab me aap bina kisi setup ya login ke seedhe browser me code likh aur run kar sakte hain.',
      stepsToSolve: [
        'HTML, CSS, aur JavaScript ke multi-file web projects banakar Live Preview me turant output dekh sakte hain.',
        'Python, C, C++, Java, PHP, Go, Rust, C#, aur SQL code compile aur execute kar sakte hain (stdin input ke saath).',
        'Console output aur errors dekh sakte hain, aur chahein to login karke apna project save bhi kar sakte hain.',
      ],
      codeHint: `// Code Lab me run karne ke liye example:
console.log("Codevaible Code Lab ready!");`,
      followUps: [
        'How do Quizzes work?',
        'What games are in Game Zone?',
      ],
    },
  },

  // 6. Login / Save Data
  {
    id: 'login-optional',
    tier: 'instant',
    patterns: [
      /\b(login|sign\s*in|sign\s*up|account|without\s+login|bina\s+login|save\s+data|save\s+progress|cloud\s+save)\b/i,
    ],
    keywords: ['login', 'signup', 'without login', 'save progress'],
    english: {
      answer:
        'Login is completely optional on Codevaible! You can use the Code Lab compiler, play all coding games, read lessons, and take quizzes without logging in.',
      stepsToSolve: [
        'Use Code Lab, Quizzes, DSA, and Game Zone freely as a guest.',
        'Click Login or Sign Up only when you want to sync and save your projects, XP, and progress to your account.',
      ],
      codeHint: '',
      followUps: [
        'What can I do in Code Lab?',
        'What games are in Game Zone?',
      ],
    },
    hindi: {
      answer:
        'Codevaible par login bilkul optional hai! Aap bina login kiye Code Lab compiler use kar sakte hain, games khel sakte hain, aur quizzes de sakte hain.',
      stepsToSolve: [
        'Guest ke roop me saare tools aur games turant chala sakte hain.',
        'Login sirf tab karein jab aapko apna data, XP, aur projects cloud me save karna ho.',
      ],
      codeHint: '',
      followUps: [
        'Code Lab me kya kar sakte hai in Hindi',
      ],
    },
  },

  // 7. Quiz System
  {
    id: 'quiz-system',
    tier: 'instant',
    patterns: [
      /\b(quiz|quizzes|mcq|timer|30\s*s|30\s*sec|assessment|test\s+questions)\b/i,
    ],
    keywords: ['quiz', 'quizzes', 'mcq', 'timer'],
    english: {
      answer:
        'The Codevaible Quiz system tests your skills across 9 courses (HTML, CSS, JavaScript, Python, SQL, C, C++, Java, and DSA) with 100 unique MCQs per course.',
      stepsToSolve: [
        'Choose any course to start a freshly shuffled quiz session.',
        'Each question has a live 30-second countdown timer — submit before it locks.',
        'Review step-by-step explanations and earn XP after each round.',
      ],
      codeHint: '',
      followUps: [
        'What games are in Game Zone?',
        'What can I do in Code Lab?',
      ],
    },
    hindi: {
      answer:
        'Codevaible Quiz system me 9 courses (HTML, CSS, JS, Python, SQL, C, C++, Java, DSA) hain aur har course me 100 unique MCQs milte hain.',
      stepsToSolve: [
        'Apna pasandida course select karein — har baar naye order me questions aayenge.',
        'Har question ke liye 30 second ka live timer hota hai.',
        'Har answer ke baad explanation aur XP reward milta hai.',
      ],
      codeHint: '',
      followUps: [
        'Code Lab me kya kar sakte hai in Hindi',
      ],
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
        'Game Zone lets you practice real coding skills through playable challenges with levels up to Level 10, XP, coins, and badges.',
      stepsToSolve: [
        'Play Bug Hunter to fix HTML, CSS, and JS bugs in a live sandbox editor.',
        'Try CSS Color Master, JS Logic Battle, Python Puzzle, C/C++ Challenges, DSA Algorithm Race, and Code Maze.',
        'Complete levels and daily challenges to unlock badges and climb levels.',
      ],
      codeHint: '',
      followUps: [
        'How do Quizzes work?',
        'What can I do in Code Lab?',
      ],
    },
    hindi: {
      answer:
        'Game Zone me aap interactive coding games khelkar Level 10 tak XP, coins, aur badges jeet sakte hain.',
      stepsToSolve: [
        'Bug Hunter me live editor ke andar HTML/CSS/JS bugs fix karein.',
        'CSS Color Master, JS Logic Battle, Python, C, C++, DSA Race, aur Code Maze try karein.',
      ],
      codeHint: '',
      followUps: [
        'Code Lab me kya kar sakte hai in Hindi',
      ],
    },
  },

  // 9. DSA & Learning Pages
  {
    id: 'dsa-learn',
    tier: 'instant',
    patterns: [
      /\b(dsa\s*q&a|dsa\s+questions|html\s+reference|html\s+practice|html\s+docs|learn\s+page|projects\s+page|resources)\b/i,
    ],
    keywords: ['html reference', 'html practice', 'dsa questions', 'projects'],
    english: {
      answer:
        'Codevaible includes dedicated sections for structured HTML Reference & Practice, DSA visual guides & interview Q&A, guided Projects, and developer Resources.',
      stepsToSolve: [
        'Use HTML Reference and HTML Practice to master tags, forms, tables, and semantic layout.',
        'Open DSA & DSA Q&A to practice arrays, linked lists, stacks, queues, trees, and sorting.',
        'Browse Projects and Resources for hands-on builds and cheat sheets.',
      ],
      codeHint: '',
      followUps: [
        'What is Binary Search?',
        'What can I do in Code Lab?',
      ],
    },
    hindi: {
      answer:
        'Codevaible me HTML Reference, HTML Practice, DSA guides, DSA interview Q&A, Projects, aur Resources sab ek hi jagah milte hain.',
      stepsToSolve: [
        'HTML Reference aur Practice se tags aur layout seekhein.',
        'DSA aur DSA Q&A section me data structures aur algorithms practice karein.',
      ],
      codeHint: '',
      followUps: [
        'Code Lab me kya kar sakte hai in Hindi',
      ],
    },
  },

  // 10. CSS Centering a Div
  {
    id: 'css-center-div',
    tier: 'fallback',
    patterns: [
      /\b(center\s+(a\s+)?div|div\s+center|center\s+element|align\s+center|flexbox\s+center)\b/i,
    ],
    keywords: ['center div', 'center a div', 'flexbox center'],
    english: {
      answer:
        'The cleanest modern way to center a div both horizontally and vertically is using CSS Flexbox or CSS Grid on its parent container.',
      stepsToSolve: [
        'Apply display: flex (or display: grid) to the parent element.',
        'Set justify-content: center to center horizontally and align-items: center to center vertically (or place-items: center with Grid).',
        'Ensure the parent has a defined height (for example, min-height: 100vh) so vertical centering is visible.',
      ],
      codeHint: `.parent {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
}
/* Or with Grid: display: grid; place-items: center; */`,
      followUps: [
        'When should I use Flexbox vs Grid?',
        'What is the CSS Box Model?',
      ],
    },
    hindi: {
      answer:
        'CSS me kisi div ko horizontally aur vertically center karne ka sabse aasan tarika parent par Flexbox ya Grid lagana hai.',
      stepsToSolve: [
        'Parent container par display: flex lagayein.',
        'justify-content: center aur align-items: center set karein.',
        'Parent ko height ya min-height: 100vh dein.',
      ],
      codeHint: `.parent {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
}`,
      followUps: [
        'When should I use Flexbox vs Grid?',
      ],
    },
  },

  // 11. CSS Flexbox vs Grid & Box Model
  {
    id: 'css-flexbox-grid',
    tier: 'fallback',
    patterns: [
      /\b(flexbox|flex\s+vs\s+grid|css\s+grid|box\s+model)\b/i,
    ],
    keywords: ['flexbox', 'css grid', 'box model'],
    english: {
      answer:
        'Flexbox is designed for one-dimensional layouts (a single row or column), while CSS Grid excels at two-dimensional layouts (rows and columns together).',
      stepsToSolve: [
        'Use Flexbox for navbars, button groups, card rows, and alignment along one axis.',
        'Use CSS Grid for full page layouts, dashboards, and structured multi-column/multi-row grids.',
        'Remember the CSS Box Model order from inside out: Content -> Padding -> Border -> Margin.',
      ],
      codeHint: `.grid-layout {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}`,
      followUps: [
        'How do I center a div cleanly in CSS?',
        'What is the difference between == and === in JS?',
      ],
    },
    hindi: {
      answer:
        'Flexbox 1D layout (row ya column) ke liye best hai, jabki CSS Grid 2D layout (rows aur columns dono ek saath) ke liye best hai.',
      stepsToSolve: [
        'Navbar ya button row ke liye Flexbox use karein.',
        'Full page grid ya dashboard layout ke liye CSS Grid use karein.',
      ],
      codeHint: `.grid-layout {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}`,
      followUps: [],
    },
  },

  // 12. JS == vs ===
  {
    id: 'js-equality',
    tier: 'fallback',
    patterns: [
      /(==\s*(vs|and|or)\s*===|===|strict\s+equality|loose\s+equality|double\s+equals|triple\s+equals)/i,
    ],
    keywords: ['== vs ===', 'strict equality', 'triple equals'],
    english: {
      answer:
        'In JavaScript, == (loose equality) converts values to a common type before comparing, whereas === (strict equality) checks both value and data type without type coercion.',
      stepsToSolve: [
        'Always prefer === and !== in modern JavaScript to avoid surprising type conversion bugs.',
        'For example, 5 == "5" evaluates to true, while 5 === "5" evaluates to false.',
        'Only use == null if you intentionally want to check for both null and undefined at once.',
      ],
      codeHint: `5 == "5"    // true  (string "5" coerced to number 5)
5 === "5"   // false (number !== string)
0 == false  // true
0 === false // false`,
      followUps: [
        'What is the difference between let, const, and var?',
        'How do async and await work in JavaScript?',
      ],
    },
    hindi: {
      answer:
        'JavaScript me == compare karne se pehle type convert karta hai, jabki === value aur data type dono ko bina conversion check karta hai.',
      stepsToSolve: [
        'Bugs se bachne ke liye hamesha === aur !== use karein.',
        '5 == "5" true hota hai, lekin 5 === "5" false hota hai.',
      ],
      codeHint: `5 == "5"   // true
5 === "5"  // false`,
      followUps: [],
    },
  },

  // 13. JS let / const / var & async / closures
  {
    id: 'js-variables-async',
    tier: 'fallback',
    patterns: [
      /\b(let\s*(vs|and|,)\s*const|var\s+vs\s+let|async\s*\/?\s*await|promise|closure|map\s+filter\s+reduce|cannot\s+read\s+propert)\b/i,
    ],
    keywords: ['let const var', 'async await', 'promise', 'closure'],
    english: {
      answer:
        'Use const by default for variables that are not reassigned, let for block-scoped values that change, and avoid var because it is function-scoped and hoisted unexpectedly.',
      stepsToSolve: [
        'Use const for arrays, objects, and functions whose binding stays constant.',
        'For async operations, mark a function async and await Promises inside a try/catch block to handle errors cleanly.',
        'If you get "Cannot read properties of null/undefined", check that your DOM selector exists or guard with optional chaining (obj?.prop).',
      ],
      codeHint: `async function loadData(url) {
  try {
    const res = await fetch(url);
    return await res.json();
  } catch (err) {
    console.error("Fetch failed:", err);
  }
}`,
      followUps: [
        'What is the difference between == and === in JS?',
        'How do I center a div cleanly in CSS?',
      ],
    },
    hindi: {
      answer:
        'Modern JS me default roop se const use karein, value badalne par let use karein, aur var se bachein. Async code ke liye async/await ke saath try/catch use karein.',
      stepsToSolve: [
        'Reassign na hone wale variables ke liye const lagayein.',
        'API calls ke liye async function me await aur try/catch use karein.',
      ],
      codeHint: `const count = 1;
let total = 0;`,
      followUps: [],
    },
  },

  // 14. C / C++ Segmentation Fault
  {
    id: 'cpp-segfault',
    tier: 'fallback',
    patterns: [
      /\b(segfault|segmentation\s+fault|sigsegv|dangling\s+pointer|null\s+pointer|buffer\s+overflow|pointer\s+crash)\b/i,
    ],
    keywords: ['segmentation fault', 'sigsegv', 'dangling pointer'],
    english: {
      answer:
        'A segmentation fault (SIGSEGV) happens in C or C++ when your program tries to read or write memory that it does not own or is invalid.',
      stepsToSolve: [
        'Check for dereferencing a NULL or uninitialized pointer before using *ptr or ptr->field.',
        'Verify all array and vector indices stay strictly within 0 to size - 1 (avoid off-by-one loops like i <= n).',
        'Never use pointers after free()/delete, and ensure recursive functions have a reachable base case so they do not overflow the stack.',
      ],
      codeHint: `int arr[5] = {10, 20, 30, 40, 50};
// Safe loop: i < 5 (NOT i <= 5)
for (int i = 0; i < 5; i++) {
  std::cout << arr[i] << "\\n";
}`,
      followUps: [
        'What is Binary Search and its time complexity?',
        'What is the difference between stack and heap memory?',
      ],
    },
    hindi: {
      answer:
        'C/C++ me Segmentation Fault (SIGSEGV) tab aata hai jab program aisi memory ko access karta hai jo valid nahi hai ya jiski permission nahi hai.',
      stepsToSolve: [
        'NULL ya uninitialized pointer ko dereference karne se pehle check karein.',
        'Array loop me bounds check karein (i < n rakhein, i <= n nahi).',
        'Recursion me sahi base case zaroor daalein.',
      ],
      codeHint: `if (ptr != nullptr) {
  std::cout << *ptr;
}`,
      followUps: [],
    },
  },

  // 15. SQL WHERE vs HAVING & JOINs
  {
    id: 'sql-where-having',
    tier: 'fallback',
    patterns: [
      /\b(where\s+(vs|and|or)\s+having|having\s+clause|sql\s+join|inner\s+join|left\s+join|group\s+by)\b/i,
    ],
    keywords: ['where vs having', 'having', 'sql join', 'group by'],
    english: {
      answer:
        'In SQL, WHERE filters individual rows BEFORE grouping takes place, whereas HAVING filters grouped results AFTER GROUP BY and aggregate functions (COUNT, SUM, AVG) run.',
      stepsToSolve: [
        'Put row-level conditions (like status = "active" or score >= 70) in WHERE.',
        'Put aggregate conditions (like HAVING COUNT(*) > 3 or HAVING AVG(score) >= 80) in HAVING after GROUP BY.',
        'Remember SQL clause order: SELECT -> FROM -> WHERE -> GROUP BY -> HAVING -> ORDER BY.',
      ],
      codeHint: `SELECT track, AVG(score) AS avg_score
FROM enrollments
WHERE status = 'completed'
GROUP BY track
HAVING AVG(score) >= 80;`,
      followUps: [
        'What is the difference between INNER JOIN and LEFT JOIN?',
        'What can I do in Code Lab?',
      ],
    },
    hindi: {
      answer:
        'SQL me WHERE grouping se pehle individual rows filter karta hai, jabki HAVING GROUP BY aur aggregate functions (COUNT, AVG, SUM) ke baad groups ko filter karta hai.',
      stepsToSolve: [
        'Normal column condition WHERE me likhein.',
        'Aggregate condition (jaise AVG(score) >= 80) HAVING me likhein.',
      ],
      codeHint: `SELECT track, COUNT(*) FROM students GROUP BY track HAVING COUNT(*) > 2;`,
      followUps: [],
    },
  },

  // 16. Python Basics & Errors
  {
    id: 'python-basics',
    tier: 'fallback',
    patterns: [
      /\b(python|list\s+vs\s+tuple|indentationerror|list\s+comprehension|dictionary|def\s+function)\b/i,
    ],
    keywords: ['python', 'list vs tuple', 'indentationerror', 'list comprehension'],
    english: {
      answer:
        'In Python, lists ([1, 2, 3]) are mutable so you can add or modify items, whereas tuples ((1, 2, 3)) are immutable and fixed after creation.',
      stepsToSolve: [
        'Use consistent 4-space indentation inside functions, loops, and if-blocks to avoid IndentationError.',
        'Use list comprehensions like [x * 2 for x in nums if x > 0] for clean, concise transformations.',
        'Use dictionaries ({key: value}) when you need fast O(1) key-based lookups.',
      ],
      codeHint: `nums = [1, 2, 3, 4]
evens_doubled = [n * 2 for n in nums if n % 2 == 0]
print(evens_doubled)  # [4, 8]`,
      followUps: [
        'What can I do in Code Lab?',
        'What is Binary Search?',
      ],
    },
    hindi: {
      answer:
        'Python me list mutable hoti hai (badal sakte hain) jabki tuple immutable hota hai. IndentationError se bachne ke liye hamesha 4 spaces use karein.',
      stepsToSolve: [
        'List me append/remove kar sakte hain; tuple fixed rehta hai.',
        'Har block me consistent 4-space indent rakhein.',
      ],
      codeHint: `squares = [x * x for x in range(5)]`,
      followUps: [],
    },
  },

  // 17. HTML Basics
  {
    id: 'html-basics',
    tier: 'fallback',
    patterns: [
      /\b(semantic\s+html|div\s+vs\s+span|id\s+vs\s+class|html\s+tags?|html\s+form)\b/i,
    ],
    keywords: ['semantic html', 'div vs span', 'id vs class'],
    english: {
      answer:
        'Semantic HTML uses meaningful tags (<header>, <nav>, <main>, <article>, <footer>) instead of generic <div> tags so browsers, screen readers, and search engines understand your page.',
      stepsToSolve: [
        'Use id for a unique single element on a page, and class for reusable styles shared across many elements.',
        'Use <div> for block-level layout containers and <span> for styling inline text.',
        'Always include alt attributes on <img> tags and <label> elements for form inputs.',
      ],
      codeHint: `<main>
  <article class="card">
    <h1>Codevaible Lesson</h1>
    <p>Learn <span class="highlight">semantic</span> HTML.</p>
  </article>
</main>`,
      followUps: [
        'How do I center a div cleanly in CSS?',
        'What can I do in Code Lab?',
      ],
    },
    hindi: {
      answer:
        'Semantic HTML (<header>, <main>, <article>, <footer>) page ke structure ka sahi matlab batata hai, jo SEO aur accessibility dono ke liye accha hota hai.',
      stepsToSolve: [
        'id ek unique element ke liye aur class multiple elements ke liye use karein.',
        'div block container ke liye aur span inline text ke liye hota hai.',
      ],
      codeHint: `<main><article><h1>Title</h1></article></main>`,
      followUps: [],
    },
  },

  // 18. Java Basics & NullPointerException
  {
    id: 'java-basics',
    tier: 'fallback',
    patterns: [
      /\b(nullpointerexception|public\s+static\s+void\s+main|arraylist\s+vs\s+array|java\s+error|java\s+class)\b/i,
    ],
    keywords: ['nullpointerexception', 'java main', 'arraylist'],
    english: {
      answer:
        'In Java, a NullPointerException occurs when your code calls a method or accesses a field on an object reference that is currently null.',
      stepsToSolve: [
        'Initialize objects before using them, or check if (obj != null) before calling methods.',
        'In Code Lab, name your entry class Main (with public static void main(String[] args)) so it compiles and runs cleanly.',
        'Use ArrayList<T> when your collection needs to grow dynamically.',
      ],
      codeHint: `public class Main {
  public static void main(String[] args) {
    String name = "Codevaible";
    if (name != null) System.out.println(name.length());
  }
}`,
      followUps: [
        'What can I do in Code Lab?',
        'What is Binary Search?',
      ],
    },
    hindi: {
      answer:
        'Java me NullPointerException tab aata hai jab aap kisi null object reference par method call karte hain.',
      stepsToSolve: [
        'Object use karne se pehle initialize karein ya null check lagayein.',
        'Code Lab me entry class ka naam Main rakhein.',
      ],
      codeHint: `if (str != null) { System.out.println(str.length()); }`,
      followUps: [],
    },
  },

  // 19. DSA / Binary Search / Time Complexity
  {
    id: 'dsa-algorithms',
    tier: 'fallback',
    patterns: [
      /\b(binary\s+search|time\s+complexity|big\s*o|linked\s+list|stack\s+vs\s+queue|bfs|dfs|recursion)\b/i,
    ],
    keywords: ['binary search', 'time complexity', 'big o', 'linked list', 'stack', 'queue'],
    english: {
      answer:
        'Binary Search finds a target in a sorted array in O(log n) time by repeatedly splitting the search range in half.',
      stepsToSolve: [
        'Ensure the input array is sorted before applying Binary Search.',
        'Maintain low = 0 and high = n - 1, and compute mid = low + Math.floor((high - low) / 2) to prevent integer overflow.',
        'Compare arr[mid] with target and discard half of the search space each iteration.',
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
      followUps: [
        'Why does a segmentation fault happen in C++?',
        'How do Quizzes work?',
      ],
    },
    hindi: {
      answer:
        'Binary Search sorted array me har step par search space ko aadha karke O(log n) time me element dhoondhta hai.',
      stepsToSolve: [
        'Array sorted hona zaroori hai.',
        'mid = low + (high - low) / 2 formula use karein.',
      ],
      codeHint: `while (low <= high) { int mid = low + (high - low) / 2; }`,
      followUps: [],
    },
  },
];

function matchTopic(question: string, allowedTiers: Array<'instant' | 'fallback'>): LocalAiResponse | null {
  const raw = (question || '').trim();
  if (!raw) return null;
  const norm = normalizeQuery(raw);
  const hindi = detectExplicitHindi(raw);

  // 1. Pattern match first (precise)
  for (const entry of STORED_TOPICS) {
    if (!allowedTiers.includes(entry.tier)) continue;
    if (entry.patterns.some((re) => re.test(raw) || re.test(norm))) {
      return hindi ? entry.hindi : entry.english;
    }
  }

  // 2. Keyword substring match second
  for (const entry of STORED_TOPICS) {
    if (!allowedTiers.includes(entry.tier)) continue;
    if (entry.keywords.some((kw) => norm.includes(kw))) {
      return hindi ? entry.hindi : entry.english;
    }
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
 * Matches stored coding Q&As as an offline/fallback response when the Gemini API is unavailable.
 */
export function matchFallbackLocalAnswer(question: string, currentRoute = '/'): LocalAiResponse {
  const matched = matchTopic(question, ['instant', 'fallback']);
  if (matched) return matched;

  const hindi = detectExplicitHindi(question);
  if (hindi) {
    return {
      answer:
        'Yeh sawaal built-in offline answers me abhi saved nahi hai, lekin main Codevaible platform aur common coding topics par madad kar sakta hoon.',
      stepsToSolve: [
        'Aap pooch sakte hain: "Code Lab me kya kar sakte hai?", "Quizzes kaise work karte hain?", ya "Game Zone me kya hai?".',
        'Ya coding topics poochein: CSS center div, Flexbox vs Grid, JS == vs ===, C++ segmentation fault, SQL WHERE vs HAVING, ya Binary Search.',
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
    answer: `I do not have a full live AI connection right now (you are currently on "${currentRoute}"), so I answered from built-in offline knowledge. Here are the topics I can answer instantly right now:`,
    stepsToSolve: [
      'Platform help: "What can I do in Code Lab?", "How do Quizzes work?", "What games are in Game Zone?", or "Can I use it without login?"',
      'Coding topics: CSS centering/Flexbox/Grid, JS == vs === & async/await, Python lists/tuples, SQL WHERE vs HAVING, C++ segfaults, Java NullPointerException, and Binary Search.',
      'To unlock answers for any custom code or error, configure GEMINI_API_KEY in Settings > Secrets.',
    ],
    codeHint: '',
    followUps: [
      'What can I do in Code Lab?',
      'How do I center a div cleanly in CSS?',
      'Why does a segmentation fault happen in C++?',
    ],
  };
}
