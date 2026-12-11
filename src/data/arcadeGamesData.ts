export type ArcadeCodingGameId =
  | 'javascript-logic-battle'
  | 'python-code-puzzle'
  | 'c-programming-challenge'
  | 'cpp-coding-challenge'
  | 'dsa-algorithm-race';

export interface ArcadeChallengeLevel {
  id: string;
  levelNumber: number;
  title: string;
  topic: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  prompt: string;
  bugSummary: string;
  timeLimitSeconds: number;
  xpReward: number;
  coinReward: number;
  complexityTarget?: string;
  starterCode: string;
  /** Visible sample runner appended on "Run Code" (no main collision) */
  sampleRunnerCode: string;
  /** Hidden test suite runner producing PASS|id|label|detail or __arenaTests in JS sandbox */
  testHarnessCode: string;
  hints: string[];
  explanation: string;
}

export interface ArcadeGameDefinition {
  id: ArcadeCodingGameId;
  title: string;
  languageLabel: string;
  editorLang: 'javascript' | 'python' | 'c' | 'cpp';
  runnerType: 'js-sandbox' | 'backend';
  accentClass: string;
  buttonClass: string;
  badgeTextClass: string;
  description: string;
  levels: ArcadeChallengeLevel[];
}

export const ARCADE_CODING_GAMES: Record<ArcadeCodingGameId, ArcadeGameDefinition> = {
  'javascript-logic-battle': {
    id: 'javascript-logic-battle',
    title: 'JavaScript Logic Battle',
    languageLabel: 'JavaScript ES6+',
    editorLang: 'javascript',
    runnerType: 'js-sandbox',
    accentClass: 'text-amber-600 dark:text-amber-400',
    buttonClass: 'bg-amber-600 hover:bg-amber-700',
    badgeTextClass: 'text-amber-700 dark:text-amber-300',
    description:
      'Repair closures, array transform pipelines, memoizers, async promises, and DOM event logic inside an isolated JavaScript sandbox.',
    levels: [
      {
        id: 'js-closure-counter',
        levelNumber: 1,
        title: 'Closure Counter Trap',
        topic: 'Closures',
        difficulty: 'Beginner',
        prompt:
          'Fix createCounter(start) so each counter instance keeps its own private count, increment() adds step (default 1) and returns the new value, and get() returns the current count.',
        bugSummary: 'Uses a shared global count variable and ignores increment step.',
        timeLimitSeconds: 80,
        xpReward: 45,
        coinReward: 15,
        starterCode: `let sharedCount = 0;

function createCounter(start = 0) {
  sharedCount = start;
  return {
    increment(step = 1) {
      sharedCount += 1;
      return sharedCount;
    },
    get() {
      return sharedCount;
    }
  };
}`,
        sampleRunnerCode: `const c1 = createCounter(10);
const c2 = createCounter(0);
console.log('c1 +2:', c1.increment(2));
console.log('c2 +1:', c2.increment());
console.log('c1.get():', c1.get());`,
        testHarnessCode: `
var a = createCounter(10);
var b = createCounter(5);
__assertEq('t1', 'Independent start values', [a.get(), b.get()], [10, 5]);
__assertEq('t2', 'increment(step) adds step amount', a.increment(4), 14);
__assertEq('t3', 'Second counter remains isolated', b.increment(), 6);
__assertEq('t4', 'get() reflects private state', a.get(), 14);
`,
        hints: [
          'sharedCount is declared outside createCounter, so every counter overwrites the same variable.',
          'Move `let count = start;` inside createCounter so each call gets its own lexical closure.',
          'Inside increment(step = 1), add `step` instead of hardcoding `1`.',
        ],
        explanation:
          'A closure retains access to variables declared in its enclosing function scope. Keeping `count` local inside `createCounter` isolates every instance.',
      },
      {
        id: 'js-array-pipeline',
        levelNumber: 2,
        title: 'ES6 Array Pipeline',
        topic: 'Array Methods',
        difficulty: 'Intermediate',
        prompt:
          'Fix calculateHonorTotal(students) to filter students with score >= 80, add a +5 bonus to each qualifying score (capped at 100), and return the summed total.',
        bugSummary: 'Broken filter condition, un-capped bonus, and missing reduce initial value.',
        timeLimitSeconds: 85,
        xpReward: 50,
        coinReward: 18,
        starterCode: `function calculateHonorTotal(students) {
  return students
    .filter((s) => s.score > 80)
    .map((s) => s.score + 5)
    .reduce((sum, val) => sum + val);
}`,
        sampleRunnerCode: `console.log('Total:', calculateHonorTotal([
  { name: 'A', score: 80 },
  { name: 'B', score: 98 },
  { name: 'C', score: 65 }
]));`,
        testHarnessCode: `
__assertEq('t1', 'Includes boundary score >= 80 and caps at 100', calculateHonorTotal([{score:80},{score:98},{score:65}]), 185);
__assertEq('t2', 'Handles empty qualifying list safely without throwing', calculateHonorTotal([{score:40},{score:79}]), 0);
__assertEq('t3', 'Standard multiple students calculation', calculateHonorTotal([{score:85},{score:90}]), 185);
`,
        hints: [
          'Students scoring exactly 80 should qualify (`>= 80`), and bonuses must not exceed 100 (`Math.min(100, s.score + 5)`).',
          'When no student qualifies, `.reduce()` without an initial value of `0` throws a TypeError.',
          'Pass `0` as the second argument to `.reduce((sum, val) => sum + val, 0)`.',
        ],
        explanation:
          'Always supply an initial accumulator (`0`) to `Array.prototype.reduce` so empty filtered arrays return a safe identity value instead of crashing.',
      },
      {
        id: 'js-memoizer',
        levelNumber: 3,
        title: 'Smart Cache Memoizer',
        topic: 'Higher-Order Functions',
        difficulty: 'Intermediate',
        prompt:
          'Complete memoizeUnary(fn) so repeated calls with the same argument return the cached result without invoking fn again (even if fn returns 0 or false!).',
        bugSummary: 'Truthy cache check fails when cached value is 0 or false.',
        timeLimitSeconds: 90,
        xpReward: 55,
        coinReward: 20,
        starterCode: `function memoizeUnary(fn) {
  const cache = {};
  return function(arg) {
    if (cache[arg]) {
      return cache[arg];
    }
    cache[arg] = fn(arg);
    return cache[arg];
  };
}`,
        sampleRunnerCode: `let calls = 0;
const square = memoizeUnary((x) => { calls++; return x * x; });
console.log(square(0), square(0), 'fn calls:', calls);`,
        testHarnessCode: `
var hits = 0;
var fn = memoizeUnary(function(n) { hits++; return n * n; });
var r1 = fn(0);
var r2 = fn(0);
var r3 = fn(5);
var r4 = fn(5);
__assertEq('t1', 'Caches falsy zero return properly', [r1, r2], [0, 0]);
__assertEq('t2', 'Invokes fn only once for cached 0 and once for 5', hits, 2);
__assertEq('t3', 'Returns correct cached value for 5', [r3, r4], [25, 25]);
`,
        hints: [
          'When `fn(0)` returns `0`, `if (cache[0])` evaluates to false!',
          'Use `new Map()` with `cache.has(arg)` or `Object.prototype.hasOwnProperty.call(cache, arg)` (or `arg in cache`).',
          'Using a `Map` handles both numeric/string keys and falsy return values cleanly.',
        ],
        explanation:
          'Checking `if (cache[key])` creates subtle falsy-value bugs when valid results are `0`, `""`, or `false`. `Map.has(key)` tests key presence reliably.',
      },
      {
        id: 'js-async-promises',
        levelNumber: 4,
        title: 'Async Promise Wave',
        topic: 'Async / Await',
        difficulty: 'Intermediate',
        prompt:
          'Fix sumResolvedScores(tasks) — an async function receiving an array of zero-arg functions returning Promises. Await all of them concurrently, ignore rejected ones (treat as 0), and return the numeric sum.',
        bugSummary: 'Sequential loop crashes on rejected promises via Promise.all.',
        timeLimitSeconds: 95,
        xpReward: 65,
        coinReward: 22,
        starterCode: `async function sumResolvedScores(tasks) {
  const results = await Promise.all(tasks.map((fn) => fn()));
  return results.reduce((acc, n) => acc + n, 0);
}`,
        sampleRunnerCode: `sumResolvedScores([
  () => Promise.resolve(40),
  () => Promise.reject(new Error('timeout')),
  () => Promise.resolve(25)
]).then((total) => console.log('Resolved sum:', total));`,
        testHarnessCode: `
var t1 = await sumResolvedScores([
  function() { return Promise.resolve(40); },
  function() { return Promise.reject(new Error('fail')); },
  function() { return Promise.resolve(25); }
]);
var t2 = await sumResolvedScores([
  function() { return Promise.reject(new Error('err')); }
]);
__assertEq('t1', 'Sums fulfilled promises while ignoring rejections', t1, 65);
__assertEq('t2', 'All rejected tasks safely sum to 0', t2, 0);
`,
        hints: [
          '`Promise.all` rejects immediately if even a single task fails.',
          'Switch to `Promise.allSettled(tasks.map((fn) => fn()))`.',
          'Filter or reduce entries where `item.status === "fulfilled"` and add `item.value`.',
        ],
        explanation:
          '`Promise.allSettled` waits for every promise regardless of rejection, letting resilient pipelines extract all fulfilled values gracefully.',
      },
      {
        id: 'js-dom-delegation',
        levelNumber: 5,
        title: 'DOM Event & State Guard',
        topic: 'DOM Events',
        difficulty: 'Advanced',
        prompt:
          'Fix attachLikeButton(btn, badge) so clicking the button increments the counter cleanly from 0 -> 1 -> 2 -> 3, updates badge.textContent = "Likes: N", and ignores clicks if btn.disabled is true.',
        bugSummary: 'Reads string text concatenation ("0"+1 = "01") and lacks numeric state.',
        timeLimitSeconds: 95,
        xpReward: 70,
        coinReward: 25,
        starterCode: `function attachLikeButton(btn, badge) {
  badge.textContent = '0';
  btn.addEventListener('click', function() {
    badge.textContent = 'Likes: ' + badge.textContent + 1;
  });
}`,
        sampleRunnerCode: `const btn = document.createElement('button');
const badge = document.createElement('span');
attachLikeButton(btn, badge);
btn.click();
btn.click();
console.log('Badge text:', badge.textContent);`,
        testHarnessCode: `
var btn = document.createElement('button');
var badge = document.createElement('span');
attachLikeButton(btn, badge);
btn.click();
__assertEq('t1', 'First click sets Likes: 1', badge.textContent, 'Likes: 1');
btn.click();
__assertEq('t2', 'Second click sets Likes: 2', badge.textContent, 'Likes: 2');
btn.disabled = true;
btn.click();
__assertEq('t3', 'Disabled button does not increment further', badge.textContent, 'Likes: 2');
`,
        hints: [
          'Storing state inside DOM text causes `"Likes: 1" + 1` concatenation bugs.',
          'Maintain a numeric `let count = 0;` variable in closure scope instead of parsing DOM text.',
          'Check `if (btn.disabled) return;` at the top of the click handler and set `badge.textContent = "Likes: " + count`.',
        ],
        explanation:
          'Keep UI state in proper numeric variables rather than reading and concatenating DOM strings, and guard handlers against disabled state.',
      },
      {
        id: 'js-unique-sort',
        levelNumber: 6,
        title: 'Unique Numeric Sorter',
        topic: 'Set & Comparator Sort',
        difficulty: 'Intermediate',
        prompt:
          'Fix uniqueSorted(nums) so it removes duplicate numbers, sorts numerically ascending (e.g. 2 before 10!), and does NOT mutate the original input array.',
        bugSummary: 'Default Array.sort() sorts lexicographically ("10" < "2") and mutates input.',
        timeLimitSeconds: 85,
        xpReward: 75,
        coinReward: 26,
        starterCode: `function uniqueSorted(nums) {
  return nums.sort();
}`,
        sampleRunnerCode: `const src = [10, 2, 10, 30, 5];
console.log('Sorted:', uniqueSorted(src), 'Original:', src);`,
        testHarnessCode: `
var original = [10, 2, 10, 30, 5];
var out = uniqueSorted(original);
__assertEq('t1', 'Deduplicates and sorts numerically ascending', out, [2, 5, 10, 30]);
__assertEq('t2', 'Does not mutate original array', original, [10, 2, 10, 30, 5]);
__assertEq('t3', 'Handles negative numbers cleanly', uniqueSorted([-3, -10, 0, -3]), [-10, -3, 0]);
`,
        hints: [
          'Without a comparator, `[10, 2].sort()` converts numbers to strings and puts `"10"` before `"2"`.',
          'Wrap `new Set(nums)` inside `Array.from(...)` or `[...new Set(nums)]` to deduplicate without mutating `nums`.',
          'Chain `.sort((a, b) => a - b)` for true numeric order.',
        ],
        explanation:
          'JavaScript `.sort()` defaults to UTF-16 string order and mutates in-place. `[...new Set(nums)].sort((a, b) => a - b)` is pure and numerically exact.',
      },
      {
        id: 'js-deep-clone',
        levelNumber: 7,
        title: 'Nested Config Clone Guard',
        topic: 'Deep Cloning & Immutability',
        difficulty: 'Intermediate',
        prompt:
          'Fix withUpdatedPort(config, newPort) so it returns a new config object with `server.port = newPort` without mutating the original `config.server` object.',
        bugSummary: 'Shallow spread `{ ...config }` shares the nested `server` reference.',
        timeLimitSeconds: 90,
        xpReward: 80,
        coinReward: 28,
        starterCode: `function withUpdatedPort(config, newPort) {
  const copy = { ...config };
  copy.server.port = newPort;
  return copy;
}`,
        sampleRunnerCode: `const base = { app: 'lab', server: { host: 'localhost', port: 3000 } };
const next = withUpdatedPort(base, 8080);
console.log('base port:', base.server.port, 'next port:', next.server.port);`,
        testHarnessCode: `
var base = { app: 'lab', server: { host: 'localhost', port: 3000 }, flags: ['a'] };
var next = withUpdatedPort(base, 8080);
__assertEq('t1', 'Updated copy has new port 8080', next.server.port, 8080);
__assertEq('t2', 'Original base.server.port remains 3000', base.server.port, 3000);
__assertEq('t3', 'Preserves sibling properties like host', next.server.host, 'localhost');
`,
        hints: [
          '`{ ...config }` only clones top-level keys; `copy.server === config.server` still points to the same nested object.',
          'Spread the nested `server` object too: `server: { ...config.server, port: newPort }`.',
        ],
        explanation:
          'Shallow object spread only copies one level deep. Cloning nested objects (`{ ...config, server: { ...config.server, port: newPort } }`) prevents accidental shared-state mutations.',
      },
      {
        id: 'js-debounce',
        levelNumber: 8,
        title: 'Debounce Rate Limiter',
        topic: 'Timers & Closures',
        difficulty: 'Advanced',
        prompt:
          'Fix debounce(fn, waitMs) so rapid calls cancel the previous pending timer and only invoke `fn(...args)` once after `waitMs` milliseconds of silence.',
        bugSummary: 'Never calls clearTimeout(timerId), so every queued call still fires.',
        timeLimitSeconds: 95,
        xpReward: 85,
        coinReward: 30,
        starterCode: `function debounce(fn, waitMs) {
  let timerId = null;
  return function(...args) {
    setTimeout(() => {
      fn(...args);
    }, waitMs);
  };
}`,
        sampleRunnerCode: `let count = 0;
const ping = debounce((v) => { count += v; console.log('Fired:', count); }, 30);
ping(1); ping(2); ping(5);`,
        testHarnessCode: `
var calls = 0;
var lastArg = null;
var deb = debounce(function(x) { calls++; lastArg = x; }, 25);
deb('a');
deb('b');
deb('final');
await new Promise(function(r) { setTimeout(r, 60); });
__assertEq('t1', 'Invokes fn only once after burst', calls, 1);
__assertEq('t2', 'Passes latest arguments to fn', lastArg, 'final');
`,
        hints: [
          'Currently `timerId` is never assigned or cleared.',
          'Call `if (timerId !== null) clearTimeout(timerId);` at the start of the returned wrapper.',
          'Assign `timerId = setTimeout(() => { fn.apply(this, args); }, waitMs);`.',
        ],
        explanation:
          'Debouncing clears the previous timeout ID on each trigger before scheduling a fresh timer, collapsing bursts into one final execution.',
      },
      {
        id: 'js-flatten-sum',
        levelNumber: 9,
        title: 'Deep Nested Array Sum',
        topic: 'Recursion',
        difficulty: 'Advanced',
        prompt:
          'Fix deepSum(arr) so it sums all numbers inside arbitrarily nested arrays (e.g. `[1, [2, [3, 4]], [], 5] -> 15`).',
        bugSummary: 'Only checks one nesting level and ignores deeper sub-arrays.',
        timeLimitSeconds: 95,
        xpReward: 95,
        coinReward: 34,
        starterCode: `function deepSum(arr) {
  let total = 0;
  for (const item of arr) {
    if (typeof item === 'number') total += item;
  }
  return total;
}`,
        sampleRunnerCode: `console.log('Sum:', deepSum([1, [2, [3, 4]], [], 5]));`,
        testHarnessCode: `
__assertEq('t1', 'Sums multi-level nested arrays', deepSum([1, [2, [3, 4]], [], 5]), 15);
__assertEq('t2', 'Handles deeply nested single value', deepSum([[[[-7]]]]), -7);
__assertEq('t3', 'Empty nested arrays sum to 0', deepSum([[], [[]]]), 0);
`,
        hints: [
          'Check `Array.isArray(item)` inside the loop.',
          'When `Array.isArray(item)` is true, add `deepSum(item)` recursively to `total`.',
        ],
        explanation:
          'Recursive tree/array traversal delegates sub-arrays back to `deepSum(item)`, resolving any nesting depth cleanly.',
      },
      {
        id: 'js-event-emitter',
        levelNumber: 10,
        title: 'Mini EventEmitter Engine',
        topic: 'Classes & Pub/Sub',
        difficulty: 'Advanced',
        prompt:
          'Level 10 Finale! Fix createEmitter() so `on(evt, fn)` registers listeners, `emit(evt, data)` calls all registered listeners with `data`, and `off(evt, fn)` unsubscribes only that listener.',
        bugSummary: 'Uses single slot instead of array and broken off() removal.',
        timeLimitSeconds: 110,
        xpReward: 120,
        coinReward: 45,
        starterCode: `function createEmitter() {
  const events = {};
  return {
    on(evt, fn) {
      events[evt] = fn;
    },
    off(evt, fn) {
      delete events[evt];
    },
    emit(evt, data) {
      if (events[evt]) events[evt](data);
    }
  };
}`,
        sampleRunnerCode: `const bus = createEmitter();
const logA = (x) => console.log('A:', x);
bus.on('score', logA);
bus.on('score', (x) => console.log('B:', x * 2));
bus.emit('score', 10);`,
        testHarnessCode: `
var bus = createEmitter();
var out = [];
function fn1(v) { out.push('1:' + v); }
function fn2(v) { out.push('2:' + v); }
bus.on('ping', fn1);
bus.on('ping', fn2);
bus.emit('ping', 5);
bus.off('ping', fn1);
bus.emit('ping', 9);
__assertEq('t1', 'Supports multiple listeners and selective off()', out, ['1:5', '2:5', '2:9']);
bus.emit('missing', 1);
__assertEq('t2', 'Emitting event with zero listeners does not crash', out.length, 3);
`,
        hints: [
          'Store a `Set` or array per event name: `if (!events[evt]) events[evt] = [];`.',
          'In `off(evt, fn)`, filter out `fn`: `events[evt] = (events[evt] || []).filter((h) => h !== fn)`.',
          'In `emit(evt, data)`, iterate a shallow copy `[...(events[evt] || [])]` calling `h(data)`.',
        ],
        explanation:
          'Event buses map each event key to a list/Set of subscribers so multiple handlers coexist and `off()` removes a specific callback cleanly.',
      },
    ],
  },

  'python-code-puzzle': {
    id: 'python-code-puzzle',
    title: 'Python Code Puzzle',
    languageLabel: 'Python 3',
    editorLang: 'python',
    runnerType: 'backend',
    accentClass: 'text-emerald-600 dark:text-emerald-400',
    buttonClass: 'bg-emerald-600 hover:bg-emerald-700',
    badgeTextClass: 'text-emerald-700 dark:text-emerald-300',
    description:
      'Solve real Python 3 challenges covering indentation, list comprehensions, dictionaries, string slicing, and nested loops executed by Python 3.',
    levels: [
      {
        id: 'py-indent-filter',
        levelNumber: 1,
        title: 'Indentation & Pass Filter',
        topic: 'Indentation & Conditionals',
        difficulty: 'Beginner',
        prompt:
          'Fix the indentation and condition in passing_names(records) so it returns a list of names for students with score >= 60.',
        bugSummary: 'IndentationError + wrong comparison operator.',
        timeLimitSeconds: 75,
        xpReward: 40,
        coinReward: 12,
        starterCode: `def passing_names(records):
    passed = []
    for item in records:
    if item["score"] > 60:
        passed.append(item["name"])
    return passed`,
        sampleRunnerCode: `
print(passing_names([{"name": "Asha", "score": 60}, {"name": "Dev", "score": 45}]))`,
        testHarnessCode: `
def __assert(tid, label, cond, detail):
    print(f"{'PASS' if cond else 'FAIL'}|{tid}|{label}|{'' if cond else detail}")

r1 = passing_names([{"name": "Asha", "score": 60}, {"name": "Dev", "score": 45}, {"name": "Mira", "score": 88}])
__assert("t1", "Includes boundary score == 60", r1 == ["Asha", "Mira"], f"Got {r1}")
__assert("t2", "Handles empty records list", passing_names([]) == [], "Should return []")`,
        hints: [
          'Lines inside `for item in records:` must be indented by 4 more spaces (8 spaces total for `if`, 12 for `passed.append`).',
          'Students scoring exactly 60 pass too — change `>` to `>=`.',
          'Ensure `return passed` stays aligned with `for`.',
        ],
        explanation:
          'Python uses strict indentation to define code blocks instead of curly braces, and inclusive thresholds require `>=`.',
      },
      {
        id: 'py-list-comp',
        levelNumber: 2,
        title: 'List Comprehension Builder',
        topic: 'List Comprehensions',
        difficulty: 'Beginner',
        prompt:
          'Fix even_squares(nums) so it returns squares (`n * n`) of only the even numbers from `nums`, preserving their original order.',
        bugSummary: 'Wrong modulo check (`n % 2 == 1`) and multiplies by 2 instead of squaring.',
        timeLimitSeconds: 80,
        xpReward: 45,
        coinReward: 15,
        starterCode: `def even_squares(nums):
    return [n * 2 for n in nums if n % 2 == 1]`,
        sampleRunnerCode: `
print(even_squares([1, 2, 3, 4, 6]))`,
        testHarnessCode: `
def __assert(tid, label, cond, detail):
    print(f"{'PASS' if cond else 'FAIL'}|{tid}|{label}|{'' if cond else detail}")

__assert("t1", "Squares even integers", even_squares([1, 2, 3, 4, 6]) == [4, 16, 36], f"Got {even_squares([1,2,3,4,6])}")
__assert("t2", "Handles negatives and zero", even_squares([-2, 0, -3]) == [4, 0], f"Got {even_squares([-2,0,-3])}")`,
        hints: [
          'Even numbers satisfy `n % 2 == 0`, not `== 1`.',
          'Squaring a number is `n * n` (or `n ** 2`), not `n * 2`.',
          'Keep the comprehension structure `[expr for n in nums if cond]`.',
        ],
        explanation:
          'Python list comprehensions combine transformation and filtering concisely: `[n * n for n in nums if n % 2 == 0]`.',
      },
      {
        id: 'py-dict-freq',
        levelNumber: 3,
        title: 'Dictionary Word Counter',
        topic: 'Dictionaries',
        difficulty: 'Intermediate',
        prompt:
          'Fix word_counts(words) so it returns a dict mapping each lowercase word to how many times it appears.',
        bugSummary: 'KeyError on first occurrence and missing .lower() normalization.',
        timeLimitSeconds: 85,
        xpReward: 55,
        coinReward: 18,
        starterCode: `def word_counts(words):
    counts = {}
    for w in words:
        counts[w] = counts[w] + 1
    return counts`,
        sampleRunnerCode: `
print(word_counts(["Code", "code", "Lab"]))`,
        testHarnessCode: `
def __assert(tid, label, cond, detail):
    print(f"{'PASS' if cond else 'FAIL'}|{tid}|{label}|{'' if cond else detail}")

r1 = word_counts(["Code", "code", "Lab"])
__assert("t1", "Case-insensitive counts", r1 == {"code": 2, "lab": 1}, f"Got {r1}")
__assert("t2", "Handles empty list", word_counts([]) == {}, "Expected {}")`,
        hints: [
          'Normalize every word first with `key = w.lower()`.',
          '`counts[key]` raises a KeyError if `key` is not in the dict yet.',
          'Use `counts[key] = counts.get(key, 0) + 1`.',
        ],
        explanation:
          '`dict.get(key, default)` safely returns `0` when a word is seen for the first time, avoiding KeyError.',
      },
      {
        id: 'py-slice-palindrome',
        levelNumber: 4,
        title: 'String Slicing Palindrome',
        topic: 'Slicing & Strings',
        difficulty: 'Intermediate',
        prompt:
          'Fix is_clean_palindrome(text) so it ignores spaces and letter casing and returns True if `text` reads the same forward and backward.',
        bugSummary: 'Wrong slice step and ignores spaces/uppercase.',
        timeLimitSeconds: 85,
        xpReward: 60,
        coinReward: 20,
        starterCode: `def is_clean_palindrome(text):
    cleaned = text.strip()
    return cleaned == cleaned[1:-1]`,
        sampleRunnerCode: `
print(is_clean_palindrome("Race car"), is_clean_palindrome("Python"))`,
        testHarnessCode: `
def __assert(tid, label, cond, detail):
    print(f"{'PASS' if cond else 'FAIL'}|{tid}|{label}|{'' if cond else detail}")

__assert("t1", "Handles spaces and mixed case", is_clean_palindrome("Race car") is True, "Expected True for 'Race car'")
__assert("t2", "Rejects non-palindrome", is_clean_palindrome("Codevaible") is False, "Expected False")
__assert("t3", "Multi-word palindrome", is_clean_palindrome("nurses run") is True, "Expected True")`,
        hints: [
          '`.strip()` only removes outer whitespace — use `.replace(" ", "").lower()` to clean all spaces and casing.',
          'To reverse a Python string with slicing, use `[::-1]`.',
          'Compare `cleaned == cleaned[::-1]`.',
        ],
        explanation:
          'Python slice notation `[start:stop:step]` with `step = -1` (`[::-1]`) reverses any sequence in linear time.',
      },
      {
        id: 'py-matrix-rows',
        levelNumber: 5,
        title: 'Nested Loop Matrix Sums',
        topic: 'Loops & 2D Lists',
        difficulty: 'Intermediate',
        prompt:
          'Fix row_sums(matrix) so it returns a list containing the sum of each inner row separately.',
        bugSummary: 'Accumulator variable is never reset between rows.',
        timeLimitSeconds: 90,
        xpReward: 65,
        coinReward: 22,
        starterCode: `def row_sums(matrix):
    totals = []
    running = 0
    for row in matrix:
        for val in row:
            running += val
        totals.append(running)
    return totals`,
        sampleRunnerCode: `
print(row_sums([[1, 2, 3], [4, 5], [10]]))`,
        testHarnessCode: `
def __assert(tid, label, cond, detail):
    print(f"{'PASS' if cond else 'FAIL'}|{tid}|{label}|{'' if cond else detail}")

__assert("t1", "Separate sum per row", row_sums([[1, 2, 3], [4, 5], [10]]) == [6, 9, 10], f"Got {row_sums([[1,2,3],[4,5],[10]])}")
__assert("t2", "Includes empty row as 0", row_sums([[], [7, -2]]) == [0, 5], "Failed empty row check")`,
        hints: [
          '`running` currently accumulates across ALL previous rows.',
          'Move `running = 0` inside the outer `for row in matrix:` loop.',
          'Or use `return [sum(row) for row in matrix]`.',
        ],
        explanation:
          'Initializing loop accumulators in the wrong scope causes stale totals to bleed from one row iteration to the next.',
      },
      {
        id: 'py-zip-grades',
        levelNumber: 6,
        title: 'Zip & Dictionary Merge',
        topic: 'zip() & Mapping',
        difficulty: 'Intermediate',
        prompt:
          'Fix map_grades(names, scores) so it pairs each student name with their score into a dictionary, converting negative scores to 0.',
        bugSummary: 'Nested loops overwrite every key with the last score.',
        timeLimitSeconds: 85,
        xpReward: 75,
        coinReward: 25,
        starterCode: `def map_grades(names, scores):
    result = {}
    for n in names:
        for s in scores:
            result[n] = s
    return result`,
        sampleRunnerCode: `
print(map_grades(["Riya", "Kabir"], [92, -4]))`,
        testHarnessCode: `
def __assert(tid, label, cond, detail):
    print(f"{'PASS' if cond else 'FAIL'}|{tid}|{label}|{'' if cond else detail}")

r = map_grades(["Riya", "Kabir", "Zara"], [92, -4, 85])
__assert("t1", "Pairs names and clamps negative scores to 0", r == {"Riya": 92, "Kabir": 0, "Zara": 85}, f"Got {r}")
__assert("t2", "Handles empty lists", map_grades([], []) == {}, "Expected {}")`,
        hints: [
          'A nested loop assigns every score to every name instead of pairing by index.',
          'Use `for n, s in zip(names, scores):` to iterate both lists in lockstep.',
          'Clamp negative values using `max(0, s)`.',
        ],
        explanation:
          '`zip(a, b)` pairs corresponding elements from parallel iterables in `O(n)` time cleanly.',
      },
      {
        id: 'py-lambda-sort',
        levelNumber: 7,
        title: 'Lambda Leaderboard Sorter',
        topic: 'Lambda & sorted()',
        difficulty: 'Intermediate',
        prompt:
          'Fix rank_players(players) to return a sorted list of player dicts ordered by highest `xp` first, breaking ties alphabetically by `name`.',
        bugSummary: 'Sorts ascending by xp and breaks ties backwards.',
        timeLimitSeconds: 90,
        xpReward: 80,
        coinReward: 28,
        starterCode: `def rank_players(players):
    return sorted(players, key=lambda p: (p["xp"], p["name"]))`,
        sampleRunnerCode: `
print(rank_players([{"name": "Zed", "xp": 100}, {"name": "Asha", "xp": 100}, {"name": "Dev", "xp": 250}]))`,
        testHarnessCode: `
def __assert(tid, label, cond, detail):
    print(f"{'PASS' if cond else 'FAIL'}|{tid}|{label}|{'' if cond else detail}")

inp = [{"name": "Zed", "xp": 100}, {"name": "Asha", "xp": 100}, {"name": "Dev", "xp": 250}]
res = [p["name"] for p in rank_players(inp)]
__assert("t1", "Ranks highest XP first, tie-breaks A-Z", res == ["Dev", "Asha", "Zed"], f"Got {res}")`,
        hints: [
          'Negating `-p["xp"]` in the tuple key sorts XP descending while leaving `p["name"]` ascending!',
          'Return `sorted(players, key=lambda p: (-p["xp"], p["name"]))`.',
        ],
        explanation:
          'Tuple sort keys `(-p["xp"], p["name"])` express mixed descending/ascending multi-key ordering in a single Python expression.',
      },
      {
        id: 'py-anagram-set',
        levelNumber: 8,
        title: 'Anagram Counter Guard',
        topic: 'Sets & Frequency Maps',
        difficulty: 'Intermediate',
        prompt:
          'Fix are_anagrams(a, b) so it ignores spaces and case and returns True only when both strings have identical letter counts (e.g., `"aab"` vs `"abb"` must be False!).',
        bugSummary: '`set(a) == set(b)` ignores duplicate letter frequencies.',
        timeLimitSeconds: 90,
        xpReward: 85,
        coinReward: 30,
        starterCode: `def are_anagrams(a, b):
    ca = a.replace(" ", "").lower()
    cb = b.replace(" ", "").lower()
    return set(ca) == set(cb)`,
        sampleRunnerCode: `
print(are_anagrams("Listen", "Silent"), are_anagrams("aab", "abb"))`,
        testHarnessCode: `
def __assert(tid, label, cond, detail):
    print(f"{'PASS' if cond else 'FAIL'}|{tid}|{label}|{'' if cond else detail}")

__assert("t1", "Detects valid multi-case anagrams", are_anagrams("Dormitory", "Dirty room") is True, "Expected True")
__assert("t2", "Rejects mismatched character counts ('aab' vs 'abb')", are_anagrams("aab", "abb") is False, "Expected False")`,
        hints: [
          '`set("aab")` and `set("abb")` are both `{"a", "b"}`, hiding frequency differences!',
          'Compare `sorted(ca) == sorted(cb)` or `collections.Counter(ca) == collections.Counter(cb)`.',
        ],
        explanation:
          'Sets discard duplicate multiplicity. Comparing `sorted(chars)` or `Counter` checks both character identity and exact frequency.',
      },
      {
        id: 'py-fib-sequence',
        levelNumber: 9,
        title: 'Fibonacci Tuple Transition',
        topic: 'Generators & Sequences',
        difficulty: 'Advanced',
        prompt:
          'Fix fib_list(n) so it returns the first `n` Fibonacci numbers starting `[0, 1, 1, 2, 3, ...]` cleanly for any `n >= 0`.',
        bugSummary: 'Sequential assignment `a = b; b = a + b` loses the previous `a`.',
        timeLimitSeconds: 95,
        xpReward: 95,
        coinReward: 34,
        starterCode: `def fib_list(n):
    out = []
    a, b = 0, 1
    for _ in range(n):
        out.append(a)
        a = b
        b = a + b
    return out`,
        sampleRunnerCode: `
print(fib_list(7))`,
        testHarnessCode: `
def __assert(tid, label, cond, detail):
    print(f"{'PASS' if cond else 'FAIL'}|{tid}|{label}|{'' if cond else detail}")

__assert("t1", "Produces first 7 Fibonacci numbers", fib_list(7) == [0, 1, 1, 2, 3, 5, 8], f"Got {fib_list(7)}")
__assert("t2", "Handles n=0 and n=1", fib_list(0) == [] and fib_list(1) == [0], "Failed small n")`,
        hints: [
          'After `a = b`, `b = a + b` computes `b + b` (doubling!) instead of `old_a + b`.',
          'Use Python simultaneous tuple unpacking: `a, b = b, a + b`.',
        ],
        explanation:
          'Tuple unpacking `a, b = b, a + b` evaluates the right-hand tuple before rebinding, avoiding temporary variable bugs.',
      },
      {
        id: 'py-group-aggregate',
        levelNumber: 10,
        title: 'Transaction Group Aggregator',
        topic: 'Level 10 Data Pipeline',
        difficulty: 'Advanced',
        prompt:
          'Level 10 Finale! Fix summarize_spend(txns) which takes `(category, amount)` tuples. Skip any invalid non-positive amounts (`<= 0`) and return a dict of total spend per category.',
        bugSummary: 'Overwrites instead of summing and includes negative refunds.',
        timeLimitSeconds: 105,
        xpReward: 120,
        coinReward: 45,
        starterCode: `def summarize_spend(txns):
    totals = {}
    for cat, amt in txns:
        totals[cat] = amt
    return totals`,
        sampleRunnerCode: `
print(summarize_spend([("books", 20), ("food", 15), ("books", 35), ("food", -5)]))`,
        testHarnessCode: `
def __assert(tid, label, cond, detail):
    print(f"{'PASS' if cond else 'FAIL'}|{tid}|{label}|{'' if cond else detail}")

res = summarize_spend([("books", 20), ("food", 15), ("books", 35), ("food", -5), ("tech", 0)])
__assert("t1", "Sums valid amounts per category & ignores <= 0", res == {"books": 55, "food": 15}, f"Got {res}")
__assert("t2", "Empty list returns empty dict", summarize_spend([]) == {}, "Expected {}")`,
        hints: [
          'Skip entries where `amt <= 0` using `if amt <= 0: continue`.',
          'Accumulate into the dictionary with `totals[cat] = totals.get(cat, 0) + amt`.',
        ],
        explanation:
          'Combining guard clauses (`if amt <= 0: continue`) with `.get(key, 0) + amt` produces clean, crash-free aggregation pipelines.',
      },
    ],
  },

  'c-programming-challenge': {
    id: 'c-programming-challenge',
    title: 'C Programming Challenge',
    languageLabel: 'C (GCC)',
    editorLang: 'c',
    runnerType: 'backend',
    accentClass: 'text-blue-600 dark:text-blue-400',
    buttonClass: 'bg-blue-600 hover:bg-blue-700',
    badgeTextClass: 'text-blue-700 dark:text-blue-300',
    description:
      'Fix pointers, array bounds, pointer arithmetic, structs, and integer safety using real GCC compilation and execution.',
    levels: [
      {
        id: 'c-pointer-swap',
        levelNumber: 1,
        title: 'Pointer Swap Fix',
        topic: 'Pointers & Dereferencing',
        difficulty: 'Beginner',
        prompt:
          'Fix swap_ints(int *a, int *b) so it swaps the actual caller variables via pointer dereferencing instead of swapping local pointer copies.',
        bugSummary: 'Swaps local pointer addresses a and b instead of *a and *b.',
        timeLimitSeconds: 85,
        xpReward: 50,
        coinReward: 15,
        starterCode: `#include <stdio.h>

void swap_ints(int *a, int *b) {
    int *tmp = a;
    a = b;
    b = tmp;
}`,
        sampleRunnerCode: `
int main() {
    int x = 10, y = 25;
    swap_ints(&x, &y);
    printf("After swap: x=%d y=%d\\n", x, y);
    return 0;
}`,
        testHarnessCode: `
int main() {
    int x = 10, y = 25;
    swap_ints(&x, &y);
    if (x == 25 && y == 10) printf("PASS|t1|Swaps positive ints|\\n");
    else printf("FAIL|t1|Swaps positive ints|Expected x=25,y=10 got x=%d,y=%d\\n", x, y);

    int m = -7, n = 0;
    swap_ints(&m, &n);
    if (m == 0 && n == -7) printf("PASS|t2|Swaps negative and zero|\\n");
    else printf("FAIL|t2|Swaps negative and zero|Got m=%d,n=%d\\n", m, n);
    return 0;
}`,
        hints: [
          '`a = b` only reassigns the local parameter pointer inside `swap_ints`.',
          'Use `*a` and `*b` to read and write the integer values stored at those memory addresses.',
          'Declare `int tmp = *a; *a = *b; *b = tmp;`.',
        ],
        explanation:
          'C passes arguments by value. To mutate caller variables, pass addresses (`&x`) and dereference pointers (`*a`) inside the function.',
      },
      {
        id: 'c-array-bounds',
        levelNumber: 2,
        title: 'Array Bounds Guard',
        topic: 'Loops & Memory Safety',
        difficulty: 'Intermediate',
        prompt:
          'Fix sum_array(const int *arr, int n) so it never reads out of bounds at arr[n] and returns the exact sum of the first n elements (0 if n <= 0).',
        bugSummary: 'Off-by-one `i <= n` reads garbage past the end of the array.',
        timeLimitSeconds: 85,
        xpReward: 55,
        coinReward: 18,
        starterCode: `#include <stdio.h>

int sum_array(const int *arr, int n) {
    int total = 0;
    for (int i = 0; i <= n; i++) {
        total += arr[i];
    }
    return total;
}`,
        sampleRunnerCode: `
int main() {
    int nums[] = {4, 8, 12};
    printf("Sum: %d\\n", sum_array(nums, 3));
    return 0;
}`,
        testHarnessCode: `
int main() {
    int a[] = {4, 8, 12, 999};
    int s1 = sum_array(a, 3);
    if (s1 == 24) printf("PASS|t1|Stops before out-of-bounds index|\\n");
    else printf("FAIL|t1|Stops before out-of-bounds index|Expected 24, got %d\\n", s1);

    int s2 = sum_array(a, 0);
    if (s2 == 0) printf("PASS|t2|Zero-length array returns 0|\\n");
    else printf("FAIL|t2|Zero-length array returns 0|Expected 0, got %d\\n", s2);
    return 0;
}`,
        hints: [
          'Valid indices for an array of length `n` are `0` through `n - 1`.',
          'Change `i <= n` to `i < n`.',
          'When `n <= 0`, `i < n` terminates immediately and returns `0`.',
        ],
        explanation:
          'Off-by-one loop conditions (`<= n`) cause out-of-bounds memory reads in C. Always use `i < n` for zero-indexed arrays.',
      },
      {
        id: 'c-pointer-reverse',
        levelNumber: 3,
        title: 'In-Place Pointer Reverse',
        topic: 'Pointer Arithmetic',
        difficulty: 'Intermediate',
        prompt:
          'Fix reverse_array(int *arr, int n) so it reverses the array in-place using two pointers (`left` moving forward, `right` moving backward).',
        bugSummary: 'Loop swaps back past midpoint, undoing the reverse!',
        timeLimitSeconds: 95,
        xpReward: 60,
        coinReward: 20,
        starterCode: `#include <stdio.h>

void reverse_array(int *arr, int n) {
    int *left = arr;
    int *right = arr + n - 1;
    for (int i = 0; i < n; i++) {
        int tmp = *left;
        *left = *right;
        *right = tmp;
        left++;
        right--;
    }
}`,
        sampleRunnerCode: `
int main() {
    int vals[] = {1, 2, 3, 4, 5};
    reverse_array(vals, 5);
    for (int i = 0; i < 5; i++) printf("%d ", vals[i]);
    printf("\\n");
    return 0;
}`,
        testHarnessCode: `
int main() {
    int a[] = {1, 2, 3, 4, 5};
    reverse_array(a, 5);
    if (a[0]==5 && a[1]==4 && a[2]==3 && a[3]==2 && a[4]==1) printf("PASS|t1|Reverses odd-length array|\\n");
    else printf("FAIL|t1|Reverses odd-length array|Got %d %d %d %d %d\\n", a[0],a[1],a[2],a[3],a[4]);

    int b[] = {10, 20, 30, 40};
    reverse_array(b, 4);
    if (b[0]==40 && b[1]==30 && b[2]==20 && b[3]==10) printf("PASS|t2|Reverses even-length array|\\n");
    else printf("FAIL|t2|Reverses even-length array|Got %d %d %d %d\\n", b[0],b[1],b[2],b[3]);
    return 0;
}`,
        hints: [
          'Running `n` swaps reverses the array twice — returning it to original order!',
          'Stop swapping as soon as `left` meets or crosses `right`.',
          'Replace the `for` loop with `while (left < right) { ... }`.',
        ],
        explanation:
          'Two-pointer array reversal must terminate when `left < right` becomes false, swapping only `n / 2` pairs.',
      },
      {
        id: 'c-struct-arrow',
        levelNumber: 4,
        title: 'Struct Pointer Member Access',
        topic: 'Structs & ->',
        difficulty: 'Intermediate',
        prompt:
          'Fix award_bonus(Student *s, int bonus) so it updates the struct pointer’s xp field directly and clamps negative bonus values safely.',
        bugSummary: 'Uses dot operator `.` on a struct pointer and allows negative subtraction.',
        timeLimitSeconds: 90,
        xpReward: 60,
        coinReward: 20,
        starterCode: `#include <stdio.h>

typedef struct {
    int id;
    int xp;
} Student;

void award_bonus(Student *s, int bonus) {
    if (!s) return;
    s.xp += bonus;
}`,
        sampleRunnerCode: `
int main() {
    Student st = {1, 100};
    award_bonus(&st, 50);
    printf("XP: %d\\n", st.xp);
    return 0;
}`,
        testHarnessCode: `
int main() {
    Student st = {1, 100};
    award_bonus(&st, 45);
    if (st.xp == 145) printf("PASS|t1|Adds positive bonus via pointer|\\n");
    else printf("FAIL|t1|Adds positive bonus via pointer|Expected 145 got %d\\n", st.xp);

    award_bonus(&st, -30);
    if (st.xp == 145) printf("PASS|t2|Ignores negative bonus safely|\\n");
    else printf("FAIL|t2|Ignores negative bonus safely|Got %d\\n", st.xp);
    return 0;
}`,
        hints: [
          '`s` is a `Student *` pointer, not a struct value — `.xp` causes a compile error.',
          'Access struct fields through pointers with the arrow operator `s->xp`.',
          'Add `if (bonus > 0) s->xp += bonus;` so negative bonuses do not reduce XP.',
        ],
        explanation:
          'In C, `ptr->field` is syntactic sugar for `(*ptr).field` when working with pointers to structs.',
      },
      {
        id: 'c-factorial-type',
        levelNumber: 5,
        title: '64-Bit Factorial Guard',
        topic: 'Integer Safety & Loops',
        difficulty: 'Advanced',
        prompt:
          'Fix factorial(int n) so it returns `long long`, returns `1` for `n <= 1`, and computes up to `15!` accurately without 32-bit overflow.',
        bugSummary: '32-bit int overflows on 13! and initializes product to 0.',
        timeLimitSeconds: 95,
        xpReward: 70,
        coinReward: 25,
        starterCode: `#include <stdio.h>

long long factorial(int n) {
    int result = 0;
    for (int i = 1; i <= n; i++) {
        result *= i;
    }
    return result;
}`,
        sampleRunnerCode: `
int main() {
    printf("0! = %lld, 15! = %lld\\n", factorial(0), factorial(15));
    return 0;
}`,
        testHarnessCode: `
int main() {
    if (factorial(0) == 1 && factorial(1) == 1) printf("PASS|t1|Base case 0! and 1! equal 1|\\n");
    else printf("FAIL|t1|Base case 0! and 1! equal 1|Got %lld\\n", factorial(0));

    if (factorial(5) == 120) printf("PASS|t2|Computes 5! = 120|\\n");
    else printf("FAIL|t2|Computes 5! = 120|Got %lld\\n", factorial(5));

    if (factorial(15) == 1307674368000LL) printf("PASS|t3|Avoids 32-bit overflow on 15!|\\n");
    else printf("FAIL|t3|Avoids 32-bit overflow on 15!|Got %lld\\n", factorial(15));
    return 0;
}`,
        hints: [
          'Multiplying by `result = 0` always yields `0` — start `result = 1`.',
          '`int` holds up to ~2.14 billion and overflows at `13!`. Change `int result` to `long long result = 1;`.',
          'Because `i` starts at `1`, `n == 0` skips the loop and returns `1` cleanly!',
        ],
        explanation:
          '32-bit signed integers overflow above `12!`. Using 64-bit `long long` extends safe factorial computation through `20!`.',
      },
      {
        id: 'c-strlen-null',
        levelNumber: 6,
        title: 'Null-Terminated String Length',
        topic: 'C Strings & \\0',
        difficulty: 'Intermediate',
        prompt:
          'Fix my_strlen(const char *s) so it safely handles `NULL` (returning `0`) and counts characters up to the `\\0` null terminator without exceeding string bounds.',
        bugSummary: 'Missing NULL check and checks `!= 0` on pointer instead of `*p != \'\\0\'`.',
        timeLimitSeconds: 85,
        xpReward: 75,
        coinReward: 26,
        starterCode: `#include <stdio.h>

int my_strlen(const char *s) {
    int len = 0;
    while (s[len] != ' ') {
        len++;
    }
    return len;
}`,
        sampleRunnerCode: `
int main() {
    printf("len: %d\\n", my_strlen("Code Lab"));
    return 0;
}`,
        testHarnessCode: `
int main() {
    if (my_strlen("Code Lab") == 8) printf("PASS|t1|Counts spaces inside C string|\\n");
    else printf("FAIL|t1|Counts spaces inside C string|Got %d\\n", my_strlen("Code Lab"));
    if (my_strlen("") == 0 && my_strlen(NULL) == 0) printf("PASS|t2|Safely returns 0 for empty and NULL|\\n");
    else printf("FAIL|t2|Safely returns 0 for empty and NULL|Failed empty/NULL\\n");
    return 0;
}`,
        hints: [
          'C strings end at the null byte `\'\\0\'`, NOT at a space `\' \'`.',
          'Add `if (!s) return 0;` before the loop to prevent NULL dereference.',
          'Loop `while (s[len] != \'\\0\') len++;`.',
        ],
        explanation:
          'C strings are terminated by the sentinel character `\'\\0\'` (`0`). Always check `s == NULL` before dereferencing a string pointer.',
      },
      {
        id: 'c-max-pointer',
        levelNumber: 7,
        title: 'Array Max Value Guard',
        topic: 'Pointers & Initialization',
        difficulty: 'Intermediate',
        prompt:
          'Fix find_max(const int *arr, int n) so it returns the maximum integer even when ALL numbers in `arr` are negative!',
        bugSummary: 'Initializes `best = 0`, returning 0 instead of the largest negative element.',
        timeLimitSeconds: 85,
        xpReward: 80,
        coinReward: 28,
        starterCode: `#include <stdio.h>

int find_max(const int *arr, int n) {
    if (!arr || n <= 0) return 0;
    int best = 0;
    for (int i = 0; i < n; i++) {
        if (arr[i] > best) best = arr[i];
    }
    return best;
}`,
        sampleRunnerCode: `
int main() {
    int negs[] = {-12, -4, -99};
    printf("Max: %d\\n", find_max(negs, 3));
    return 0;
}`,
        testHarnessCode: `
int main() {
    int a[] = {-12, -4, -99};
    if (find_max(a, 3) == -4) printf("PASS|t1|Handles all-negative arrays accurately|\\n");
    else printf("FAIL|t1|Handles all-negative arrays accurately|Got %d\\n", find_max(a, 3));
    int b[] = {7, 42, 19};
    if (find_max(b, 3) == 42) printf("PASS|t2|Finds max in positive array|\\n");
    else printf("FAIL|t2|Finds max in positive array|Got %d\\n", find_max(b, 3));
    return 0;
}`,
        hints: [
          'When every value is negative, `best = 0` stays greater than every array element!',
          'Initialize `int best = arr[0];` after checking `n <= 0`, and start the loop at `i = 1`.',
        ],
        explanation:
          'Initializing extrema accumulators from `arr[0]` instead of arbitrary constants like `0` ensures correctness across negative inputs.',
      },
      {
        id: 'c-bitwise-pow2',
        levelNumber: 8,
        title: 'Bitwise Power-of-Two Trap',
        topic: 'Bitwise & Precedence',
        difficulty: 'Advanced',
        prompt:
          'Fix is_power_of_two(int n) so it returns `1` for positive powers of 2 (`1, 2, 4, 8, ...`) and `0` for `0`, negatives, and non-powers of 2.',
        bugSummary: '`==` has higher operator precedence than `&`, AND fails to reject n <= 0.',
        timeLimitSeconds: 90,
        xpReward: 90,
        coinReward: 32,
        starterCode: `#include <stdio.h>

int is_power_of_two(int n) {
    return (n & n - 1 == 0);
}`,
        sampleRunnerCode: `
int main() {
    printf("8:%d 6:%d 0:%d\\n", is_power_of_two(8), is_power_of_two(6), is_power_of_two(0));
    return 0;
}`,
        testHarnessCode: `
int main() {
    if (is_power_of_two(1)==1 && is_power_of_two(16)==1 && is_power_of_two(64)==1)
        printf("PASS|t1|Recognizes powers of two (1, 16, 64)|\\n");
    else printf("FAIL|t1|Recognizes powers of two|Failed\\n");
    if (is_power_of_two(0)==0 && is_power_of_two(6)==0 && is_power_of_two(-8)==0)
        printf("PASS|t2|Rejects 0, negatives, and 6|\\n");
    else printf("FAIL|t2|Rejects 0, negatives, and 6|Failed\\n");
    return 0;
}`,
        hints: [
          'In C, `==` binds tighter than `&`, so `n & n - 1 == 0` parses as `n & ((n - 1) == 0)`!',
          'Parenthesize `(n & (n - 1)) == 0` AND require `n > 0`.',
        ],
        explanation:
          'Always parenthesize bitwise `&` / `|` expressions against `==`, because C gives equality operators higher precedence than bitwise operators.',
      },
      {
        id: 'c-binary-search',
        levelNumber: 9,
        title: 'Overflow-Safe Binary Search',
        topic: 'Algorithms in C',
        difficulty: 'Advanced',
        prompt:
          'Fix c_bsearch(const int *arr, int n, int target) so it finds `target` index cleanly without missing index `0` or overflowing `l + r`.',
        bugSummary: 'Checks `l < r` and assigns `r = mid` causing infinite loop / missed endpoints.',
        timeLimitSeconds: 95,
        xpReward: 100,
        coinReward: 35,
        starterCode: `#include <stdio.h>

int c_bsearch(const int *arr, int n, int target) {
    int l = 0, r = n - 1;
    while (l < r) {
        int mid = l + (r - l) / 2;
        if (arr[mid] == target) return mid;
        if (arr[mid] < target) l = mid;
        else r = mid;
    }
    return -1;
}`,
        sampleRunnerCode: `
int main() {
    int a[] = {3, 7, 11, 19, 25};
    printf("idx(25)=%d\\n", c_bsearch(a, 5, 25));
    return 0;
}`,
        testHarnessCode: `
int main() {
    int a[] = {3, 7, 11, 19, 25};
    if (c_bsearch(a, 5, 3)==0 && c_bsearch(a, 5, 25)==4)
        printf("PASS|t1|Finds boundary elements 3 and 25|\\n");
    else printf("FAIL|t1|Finds boundary elements|Failed\\n");
    if (c_bsearch(a, 5, 12)==-1 && c_bsearch(a, 0, 5)==-1)
        printf("PASS|t2|Returns -1 cleanly when missing or empty|\\n");
    else printf("FAIL|t2|Returns -1 cleanly|Failed\\n");
    return 0;
}`,
        hints: [
          'Use `while (l <= r)` so single-element windows are checked.',
          'Exclude `mid`: set `l = mid + 1` and `r = mid - 1`.',
        ],
        explanation:
          '`l + (r - l) / 2` avoids signed integer overflow while `l <= r` and `mid ± 1` guarantee termination.',
      },
      {
        id: 'c-digit-sum-rec',
        levelNumber: 10,
        title: 'Recursive Digit Sum Engine',
        topic: 'Level 10 Recursion',
        difficulty: 'Advanced',
        prompt:
          'Level 10 Finale! Fix digit_sum(long long n) so it recursively returns the positive sum of decimal digits (handles `0` and negative numbers like `-456 -> 15`).',
        bugSummary: 'Infinite recursion on negatives and missing base case.',
        timeLimitSeconds: 100,
        xpReward: 120,
        coinReward: 45,
        starterCode: `#include <stdio.h>

int digit_sum(long long n) {
    return (n % 10) + digit_sum(n / 10);
}`,
        sampleRunnerCode: `
int main() {
    printf("456 -> %d, -709 -> %d\\n", digit_sum(456), digit_sum(-709));
    return 0;
}`,
        testHarnessCode: `
int main() {
    if (digit_sum(0) == 0 && digit_sum(456) == 15)
        printf("PASS|t1|Computes base 0 and multi-digit sum|\\n");
    else printf("FAIL|t1|Computes base 0 and multi-digit sum|Got %d\\n", digit_sum(456));
    if (digit_sum(-709) == 16)
        printf("PASS|t2|Normalizes negative integers cleanly|\\n");
    else printf("FAIL|t2|Normalizes negative integers cleanly|Got %d\\n", digit_sum(-709));
    return 0;
}`,
        hints: [
          'Convert negative `n` at entry: `if (n < 0) n = -n;` (safe here for standard test inputs).',
          'Add base case `if (n == 0) return 0;` before the recursive call!',
        ],
        explanation:
          'Every recursive C function requires a terminating base case (`n == 0`) and input normalization (`n < 0`) so stack frames unwind cleanly.',
      },
    ],
  },

  'cpp-coding-challenge': {
    id: 'cpp-coding-challenge',
    title: 'C++ Coding Challenge',
    languageLabel: 'C++17 (G++)',
    editorLang: 'cpp',
    runnerType: 'backend',
    accentClass: 'text-violet-600 dark:text-violet-400',
    buttonClass: 'bg-violet-600 hover:bg-violet-700',
    badgeTextClass: 'text-violet-700 dark:text-violet-300',
    description:
      'Master STL containers, pass-by-reference, templates, OOP encapsulation, and linear-time optimizations compiled live with G++.',
    levels: [
      {
        id: 'cpp-vector-ref',
        levelNumber: 1,
        title: 'Vector Pass-by-Reference',
        topic: 'References & STL Vector',
        difficulty: 'Beginner',
        prompt:
          'Fix add_bonus(std::vector<int> scores, int bonus) so it mutates the caller’s vector in-place by passing a reference (`&`) instead of a copy.',
        bugSummary: 'Passes std::vector by value and uses copy loop variable `x`.',
        timeLimitSeconds: 80,
        xpReward: 45,
        coinReward: 15,
        starterCode: `#include <iostream>
#include <vector>

void add_bonus(std::vector<int> scores, int bonus) {
    for (int x : scores) {
        x += bonus;
    }
}`,
        sampleRunnerCode: `
int main() {
    std::vector<int> v = {70, 80, 90};
    add_bonus(v, 5);
    for (int n : v) std::cout << n << " ";
    std::cout << "\\n";
    return 0;
}`,
        testHarnessCode: `
int main() {
    std::vector<int> v = {70, 80, 90};
    add_bonus(v, 5);
    if (v[0] == 75 && v[1] == 85 && v[2] == 95) {
        std::cout << "PASS|t1|Mutates vector elements in-place|\\n";
    } else {
        std::cout << "FAIL|t1|Mutates vector elements in-place|Got " << v[0] << "," << v[1] << "," << v[2] << "\\n";
    }
    return 0;
}`,
        hints: [
          'Two copies happen here: `std::vector<int> scores` copies the whole vector, AND `int x` copies each element.',
          'Add `&` to both the parameter (`std::vector<int>& scores`) and the range-for variable (`int& x : scores`).',
        ],
        explanation:
          'Passing large STL containers by reference (`&`) avoids O(n) memory copies and allows mutating caller state cleanly.',
      },
      {
        id: 'cpp-unordered-map',
        levelNumber: 2,
        title: 'STL Two-Sum Lookup',
        topic: 'unordered_map O(n)',
        difficulty: 'Intermediate',
        prompt:
          'Fix two_sum(const std::vector<int>& nums, int target) so it returns `{i, j}` (`i < j`) of two distinct indices adding to `target`, or `{-1, -1}` if none exist.',
        bugSummary: 'Inserts before checking or allows pairing element with itself.',
        timeLimitSeconds: 95,
        xpReward: 60,
        coinReward: 20,
        starterCode: `#include <iostream>
#include <vector>
#include <unordered_map>

std::vector<int> two_sum(const std::vector<int>& nums, int target) {
    std::unordered_map<int, int> seen;
    for (int i = 0; i < (int)nums.size(); i++) {
        seen[nums[i]] = i;
        int need = target - nums[i];
        if (seen.count(need)) {
            return {seen[need], i};
        }
    }
    return {-1, -1};
}`,
        sampleRunnerCode: `
int main() {
    auto res = two_sum({3, 2, 4}, 6);
    std::cout << res[0] << "," << res[1] << "\\n";
    return 0;
}`,
        testHarnessCode: `
int main() {
    auto r1 = two_sum({3, 2, 4}, 6);
    if (r1.size() == 2 && r1[0] == 1 && r1[1] == 2) std::cout << "PASS|t1|Does not pair element with itself (3+3)|\\n";
    else std::cout << "FAIL|t1|Does not pair element with itself (3+3)|Got " << r1[0] << "," << r1[1] << "\\n";

    auto r2 = two_sum({1, 5, 9}, 10);
    if (r2.size() == 2 && r2[0] == 0 && r2[1] == 2) std::cout << "PASS|t2|Finds distinct pair indices|\\n";
    else std::cout << "FAIL|t2|Finds distinct pair indices|Got " << r2[0] << "," << r2[1] << "\\n";

    auto r3 = two_sum({1, 2}, 99);
    if (r3.size() == 2 && r3[0] == -1 && r3[1] == -1) std::cout << "PASS|t3|Returns {-1,-1} when absent|\\n";
    else std::cout << "FAIL|t3|Returns {-1,-1} when absent|Failed\\n";
    return 0;
}`,
        hints: [
          'Because `seen[nums[i]] = i` executes BEFORE checking `need`, `[3, 2, 4]` with target `6` matches index `0` with itself!',
          'Check `if (seen.count(need))` FIRST, and only insert `seen[nums[i]] = i;` AFTER.',
        ],
        explanation:
          'Checking the hash map before inserting guarantees every element only pairs with earlier indices (`i < j`) in `O(n)` time.',
      },
      {
        id: 'cpp-template-max',
        levelNumber: 3,
        title: 'Generic Template Comparator',
        topic: 'Templates',
        difficulty: 'Intermediate',
        prompt:
          'Fix template function max_of_three<T>(T a, T b, T c) so it works for `int`, `double`, and `std::string` without losing the third argument or precision.',
        bugSummary: 'Truncates double to int return type and ignores parameter c.',
        timeLimitSeconds: 85,
        xpReward: 60,
        coinReward: 20,
        starterCode: `#include <iostream>
#include <string>

template <typename T>
int max_of_three(T a, T b, T c) {
    T best = a;
    if (b > best) best = b;
    return best;
}`,
        sampleRunnerCode: `
int main() {
    std::cout << max_of_three(3.5, 9.8, 7.2) << "\\n";
    return 0;
}`,
        testHarnessCode: `
int main() {
    if (max_of_three(1, 5, 9) == 9) std::cout << "PASS|t1|Works for int values|\\n";
    else std::cout << "FAIL|t1|Works for int values|Failed\\n";

    double d = max_of_three(3.5, 9.8, 7.2);
    if (d > 9.7 && d < 9.9) std::cout << "PASS|t2|Preserves double precision|\\n";
    else std::cout << "FAIL|t2|Preserves double precision|Got " << d << "\\n";

    if (max_of_three(std::string("alpha"), std::string("zeta"), std::string("beta")) == "zeta")
        std::cout << "PASS|t3|Works generically for std::string|\\n";
    else std::cout << "FAIL|t3|Works generically for std::string|Failed\\n";
    return 0;
}`,
        hints: [
          'Return type `int` breaks `double` precision and refuses to compile `std::string` — change `int` to `T`.',
          'Also compare `c`: `if (c > best) best = c;`.',
        ],
        explanation:
          'Templates parameterize both arguments and return types (`template <typename T> T ...`) so one implementation handles arbitrary comparable types.',
      },
      {
        id: 'cpp-oop-bank',
        levelNumber: 4,
        title: 'OOP Encapsulation Guard',
        topic: 'OOP & Methods',
        difficulty: 'Intermediate',
        prompt:
          'Fix Wallet class so deposit(amt) ignores non-positive values, withdraw(amt) returns `false` if amt <= 0 or amt > balance, and get_balance() is a `const` method.',
        bugSummary: 'Allows overdraft negative balance and missing const qualifier.',
        timeLimitSeconds: 95,
        xpReward: 65,
        coinReward: 22,
        starterCode: `#include <iostream>

class Wallet {
    int balance;
public:
    Wallet(int initial = 0) : balance(initial > 0 ? initial : 0) {}
    void deposit(int amt) {
        balance += amt;
    }
    bool withdraw(int amt) {
        balance -= amt;
        return true;
    }
    int get_balance() {
        return balance;
    }
};`,
        sampleRunnerCode: `
int main() {
    Wallet w(50);
    w.deposit(25);
    std::cout << "Withdraw 100 ok? " << w.withdraw(100) << " Bal: " << w.get_balance() << "\\n";
    return 0;
}`,
        testHarnessCode: `
int main() {
    Wallet w(50);
    w.deposit(25);
    w.deposit(-10);
    bool failOverdraft = w.withdraw(100);
    bool okSpend = w.withdraw(30);
    const Wallet& cw = w;
    if (!failOverdraft && okSpend && cw.get_balance() == 45)
        std::cout << "PASS|t1|Enforces deposit, overdraft guard, and const getter|\\n";
    else
        std::cout << "FAIL|t1|Enforces deposit, overdraft guard, and const getter|Failed balance checks\\n";
    return 0;
}`,
        hints: [
          'Only add `amt` in `deposit` when `amt > 0`.',
          'In `withdraw(int amt)`, return `false` immediately if `amt <= 0 || amt > balance`.',
          'Mark `int get_balance() const` so `const Wallet&` references can call it.',
        ],
        explanation:
          'Proper encapsulation validates invariants inside mutators and marks read-only getters `const` for const-correctness.',
      },
      {
        id: 'cpp-sliding-window',
        levelNumber: 5,
        title: 'Sliding Window Optimizer',
        topic: 'Time Complexity O(n)',
        difficulty: 'Advanced',
        prompt:
          'Fix max_window_sum(const std::vector<int>& nums, int k) using an O(n) sliding window so it handles large arrays cleanly and returns the max sum of k consecutive elements.',
        bugSummary: 'Wrong loop boundary and subtracts wrong outgoing element index.',
        timeLimitSeconds: 100,
        xpReward: 75,
        coinReward: 25,
        starterCode: `#include <iostream>
#include <vector>
#include <algorithm>

long long max_window_sum(const std::vector<int>& nums, int k) {
    if (k <= 0 || (int)nums.size() < k) return 0;
    long long win = 0;
    for (int i = 0; i < k; i++) win += nums[i];
    long long best = win;
    for (int i = k; i < (int)nums.size(); i++) {
        win += nums[i] - nums[i - k + 1];
        best = std::max(best, win);
    }
    return best;
}`,
        sampleRunnerCode: `
int main() {
    std::cout << max_window_sum({2, 1, 5, 1, 3, 2}, 3) << "\\n";
    return 0;
}`,
        testHarnessCode: `
int main() {
    if (max_window_sum({2, 1, 5, 1, 3, 2}, 3) == 9)
        std::cout << "PASS|t1|Computes exact sliding max sum (5+1+3=9)|\\n";
    else
        std::cout << "FAIL|t1|Computes exact sliding max sum (5+1+3=9)|Got " << max_window_sum({2,1,5,1,3,2}, 3) << "\\n";

    std::vector<int> big(50000, 2);
    big[25000] = 100;
    if (max_window_sum(big, 3) == 104)
        std::cout << "PASS|t2|Runs large 50k vector cleanly in O(n)|\\n";
    else
        std::cout << "FAIL|t2|Runs large 50k vector cleanly in O(n)|Failed 50k test\\n";
    return 0;
}`,
        hints: [
          'When sliding from `[i-k .. i-1]` to `[i-k+1 .. i]`, the element leaving the window is `nums[i - k]`.',
          'Change `nums[i - k + 1]` to `nums[i - k]`.',
        ],
        explanation:
          'Maintaining a running sliding window updates each step in `O(1)`, reducing `O(n*k)` brute force down to linear `O(n)`.',
      },
      {
        id: 'cpp-custom-sort',
        levelNumber: 6,
        title: 'Custom std::sort Comparator',
        topic: 'STL Sort & Pairs',
        difficulty: 'Intermediate',
        prompt:
          'Fix sort_tasks(std::vector<Task>& tasks) so tasks sort by HIGHEST `priority` first, and on equal priority by EARLIEST `id` (smallest id first).',
        bugSummary: 'Uses `<=` (violating strict weak ordering!) and sorts priority ascending.',
        timeLimitSeconds: 90,
        xpReward: 80,
        coinReward: 26,
        starterCode: `#include <iostream>
#include <vector>
#include <algorithm>

struct Task { int id; int priority; };

void sort_tasks(std::vector<Task>& tasks) {
    std::sort(tasks.begin(), tasks.end(), [](const Task& a, const Task& b) {
        if (a.priority != b.priority) return a.priority <= b.priority;
        return a.id <= b.id;
    });
}`,
        sampleRunnerCode: `
int main() {
    std::vector<Task> t = {{3, 1}, {2, 5}, {1, 5}};
    sort_tasks(t);
    for (auto& x : t) std::cout << x.id << ":" << x.priority << " ";
    std::cout << "\\n";
    return 0;
}`,
        testHarnessCode: `
int main() {
    std::vector<Task> t = {{3, 1}, {2, 5}, {1, 5}, {4, 3}};
    sort_tasks(t);
    if (t[0].id==1 && t[1].id==2 && t[2].id==4 && t[3].id==3)
        std::cout << "PASS|t1|Sorts priority DESC then id ASC with strict ordering|\\n";
    else
        std::cout << "FAIL|t1|Sorts priority DESC then id ASC|Wrong order\\n";
    return 0;
}`,
        hints: [
          'C++ `std::sort` requires strict weak ordering (`<` / `>`), NEVER `<=` or `>=` (which can crash or mis-sort equal items!).',
          'For descending priority, return `a.priority > b.priority`; for ascending ID tie-break, return `a.id < b.id`.',
        ],
        explanation:
          'STL comparators must return `false` when comparing two equal keys (`a < b`, not `a <= b`) to satisfy strict weak ordering.',
      },
      {
        id: 'cpp-set-unique',
        levelNumber: 7,
        title: 'STL Set Unique Counter',
        topic: 'std::set & Deduplication',
        difficulty: 'Intermediate',
        prompt:
          'Fix count_distinct_positive(const std::vector<int>& nums) so it returns how many UNIQUE values strictly greater than 0 exist in `nums`.',
        bugSummary: 'Counts negatives/zero and returns raw vector size instead of set size.',
        timeLimitSeconds: 85,
        xpReward: 85,
        coinReward: 28,
        starterCode: `#include <iostream>
#include <vector>
#include <set>

int count_distinct_positive(const std::vector<int>& nums) {
    std::set<int> uniq(nums.begin(), nums.end());
    return (int)nums.size();
}`,
        sampleRunnerCode: `
int main() {
    std::cout << count_distinct_positive({-2, 0, 3, 3, 7, 3}) << "\\n";
    return 0;
}`,
        testHarnessCode: `
int main() {
    if (count_distinct_positive({-2, 0, 3, 3, 7, 3}) == 2)
        std::cout << "PASS|t1|Counts only distinct values > 0|\\n";
    else
        std::cout << "FAIL|t1|Counts only distinct values > 0|Got " << count_distinct_positive({-2,0,3,3,7,3}) << "\\n";
    if (count_distinct_positive({-5, -1, 0}) == 0)
        std::cout << "PASS|t2|Returns 0 when no positive elements exist|\\n";
    else
        std::cout << "FAIL|t2|Returns 0 when no positive elements exist|Failed\\n";
    return 0;
}`,
        hints: [
          'Insert only elements where `x > 0` into `std::set<int> uniq;`.',
          'Return `(int)uniq.size()` instead of `nums.size()`.',
        ],
        explanation:
          'Filtering elements before inserting into `std::set` yields exact distinct counts in `O(n log n)` time.',
      },
      {
        id: 'cpp-rpn-stack',
        levelNumber: 8,
        title: 'STL Stack RPN Evaluator',
        topic: 'std::stack',
        difficulty: 'Advanced',
        prompt:
          'Fix eval_rpn(const std::vector<std::string>& tokens) so Reverse Polish Notation evaluates `+`, `-`, `*` in exact operand order (`a - b`, where `b` was pushed second!).',
        bugSummary: 'Pops in reverse order so `["10", "3", "-"]` computes `3 - 10` instead of `10 - 3`.',
        timeLimitSeconds: 95,
        xpReward: 95,
        coinReward: 32,
        starterCode: `#include <iostream>
#include <vector>
#include <stack>
#include <string>

int eval_rpn(const std::vector<std::string>& tokens) {
    std::stack<int> st;
    for (const auto& tok : tokens) {
        if (tok == "+" || tok == "-" || tok == "*") {
            int a = st.top(); st.pop();
            int b = st.top(); st.pop();
            if (tok == "+") st.push(a + b);
            else if (tok == "-") st.push(a - b);
            else st.push(a * b);
        } else {
            st.push(std::stoi(tok));
        }
    }
    return st.empty() ? 0 : st.top();
}`,
        sampleRunnerCode: `
int main() {
    std::cout << eval_rpn({"10", "3", "-"}) << "\\n";
    return 0;
}`,
        testHarnessCode: `
int main() {
    if (eval_rpn({"10", "3", "-"}) == 7)
        std::cout << "PASS|t1|Subtracts second popped minus first popped (10 - 3 = 7)|\\n";
    else
        std::cout << "FAIL|t1|Subtracts in correct order|Got " << eval_rpn({"10","3","-"}) << "\\n";
    if (eval_rpn({"2", "3", "+", "4", "*"}) == 20)
        std::cout << "PASS|t2|Evaluates chained RPN expressions|\\n";
    else
        std::cout << "FAIL|t2|Evaluates chained RPN expressions|Failed\\n";
    return 0;
}`,
        hints: [
          'The FIRST value popped from a LIFO stack is the RIGHT operand (`b`), and the SECOND popped is the LEFT operand (`a`).',
          'Compute `b - a` (or swap `int b = st.top(); st.pop(); int a = st.top(); st.pop();`).',
        ],
        explanation:
          'In stack-based expression evaluation, the top element is the right-hand operand (`lhs - rhs` requires popping `rhs` first).',
      },
      {
        id: 'cpp-kadane-max',
        levelNumber: 9,
        title: 'Kadane Max Subarray',
        topic: 'Dynamic Programming',
        difficulty: 'Advanced',
        prompt:
          'Fix max_subarray(const std::vector<int>& nums) so Kadane’s algorithm works accurately in O(n) even when ALL array numbers are negative.',
        bugSummary: 'Clamps `best = 0`, returning 0 instead of the largest negative element.',
        timeLimitSeconds: 95,
        xpReward: 100,
        coinReward: 36,
        starterCode: `#include <iostream>
#include <vector>
#include <algorithm>

long long max_subarray(const std::vector<int>& nums) {
    if (nums.empty()) return 0;
    long long cur = 0, best = 0;
    for (int x : nums) {
        cur = std::max(0LL, cur + x);
        best = std::max(best, cur);
    }
    return best;
}`,
        sampleRunnerCode: `
int main() {
    std::cout << max_subarray({-5, -2, -8}) << "\\n";
    return 0;
}`,
        testHarnessCode: `
int main() {
    if (max_subarray({-2, 1, -3, 4, -1, 2, 1, -5, 4}) == 6)
        std::cout << "PASS|t1|Finds max subarray sum 6|\\n";
    else
        std::cout << "FAIL|t1|Finds max subarray sum 6|Failed\\n";
    if (max_subarray({-5, -2, -8}) == -2)
        std::cout << "PASS|t2|Returns -2 on all-negative input|\\n";
    else
        std::cout << "FAIL|t2|Returns -2 on all-negative input|Got " << max_subarray({-5,-2,-8}) << "\\n";
    return 0;
}`,
        hints: [
          'A non-empty subarray must contain at least 1 element!',
          'Initialize `long long cur = nums[0], best = nums[0];` and loop from index `1`: `cur = std::max<long long>(nums[i], cur + nums[i])`.',
        ],
        explanation:
          'Starting Kadane’s DP at `nums[0]` and deciding `max(nums[i], cur + nums[i])` guarantees valid non-empty subarray sums even on negative arrays.',
      },
      {
        id: 'cpp-raii-scope',
        levelNumber: 10,
        title: 'RAII Scope Guard Lifecycle',
        topic: 'Level 10 RAII & Destructors',
        difficulty: 'Advanced',
        prompt:
          'Level 10 Finale! Complete `ScopeLock` so its constructor increments `*activeCount`, its destructor decrements `*activeCount` automatically on scope exit, and copying is disabled (`= delete`) so double-decrement never happens!',
        bugSummary: 'Missing destructor decrement causes permanent resource leak.',
        timeLimitSeconds: 105,
        xpReward: 120,
        coinReward: 45,
        starterCode: `#include <iostream>

class ScopeLock {
    int* counter;
public:
    explicit ScopeLock(int& ref) : counter(&ref) {
        (*counter)++;
    }
    ~ScopeLock() {
        // Bug: forgot to release counter on scope exit!
    }
};`,
        sampleRunnerCode: `
int main() {
    int active = 0;
    { ScopeLock g(active); std::cout << "Inside: " << active << "\\n"; }
    std::cout << "Outside: " << active << "\\n";
    return 0;
}`,
        testHarnessCode: `
int main() {
    int active = 0;
    {
        ScopeLock g1(active);
        {
            ScopeLock g2(active);
            if (active == 2) std::cout << "PASS|t1|Increments count on nested RAII entry|\\n";
            else std::cout << "FAIL|t1|Increments count on entry|Got " << active << "\\n";
        }
        if (active == 1) std::cout << "PASS|t2|Destructor releases inner lock automatically|\\n";
        else std::cout << "FAIL|t2|Destructor releases inner lock|Got " << active << "\\n";
    }
    if (active == 0) std::cout << "PASS|t3|Zero leaks after outer scope closes|\\n";
    else std::cout << "FAIL|t3|Zero leaks after outer scope closes|Got " << active << "\\n";
    return 0;
}`,
        hints: [
          'In `~ScopeLock()`, check `if (counter) (*counter)--;`.',
          'Also mark `ScopeLock(const ScopeLock&) = delete;` and `ScopeLock& operator=(const ScopeLock&) = delete;` to enforce unique ownership.',
        ],
        explanation:
          'RAII (Resource Acquisition Is Initialization) ties resource acquisition to constructor lifetimes and deterministic release to destructors.',
      },
    ],
  },

  'dsa-algorithm-race': {
    id: 'dsa-algorithm-race',
    title: 'DSA Algorithm Race',
    languageLabel: 'DSA · JS Sandbox',
    editorLang: 'javascript',
    runnerType: 'js-sandbox',
    accentClass: 'text-rose-600 dark:text-rose-400',
    buttonClass: 'bg-rose-600 hover:bg-rose-700',
    badgeTextClass: 'text-rose-700 dark:text-rose-300',
    description:
      'Outrun O(n²) brute-force rivals by repairing Binary Search, Balanced Stacks, Two Pointers, BFS Shortest Path, and DP Transitions.',
    levels: [
      {
        id: 'dsa-binary-search',
        levelNumber: 1,
        title: 'Binary Search Sprint',
        topic: 'Binary Search O(log n)',
        difficulty: 'Beginner',
        complexityTarget: 'O(log n)',
        prompt:
          'Fix binarySearch(sorted, target) so it returns the exact index of `target` in O(log n) time (or -1 if missing), including edge elements.',
        bugSummary: 'Infinite loop / misses last element due to `left < right` and wrong `right = mid`.',
        timeLimitSeconds: 85,
        xpReward: 50,
        coinReward: 15,
        starterCode: `function binarySearch(sorted, target) {
  let left = 0;
  let right = sorted.length - 1;
  while (left < right) {
    const mid = Math.floor((left + right) / 2);
    if (sorted[mid] === target) return mid;
    if (sorted[mid] < target) left = mid;
    else right = mid;
  }
  return -1;
}`,
        sampleRunnerCode: `console.log('Find 19:', binarySearch([2, 5, 9, 14, 19], 19));`,
        testHarnessCode: `
__assertEq('t1', 'Finds last element cleanly', binarySearch([2, 5, 9, 14, 19], 19), 4);
__assertEq('t2', 'Finds first element', binarySearch([2, 5, 9, 14, 19], 2), 0);
__assertEq('t3', 'Returns -1 if absent without infinite loop', binarySearch([2, 5, 9, 14, 19], 7), -1);
var large = [];
for (var i = 0; i < 100000; i++) large.push(i * 2);
__assertEq('t4', '100k sorted array O(log n) lookup', binarySearch(large, 199998), 99999);
`,
        hints: [
          '`while (left < right)` skips checking when `left === right`, missing single-element slices like the last item.',
          'When `sorted[mid]` is not the target, exclude `mid`: `left = mid + 1` and `right = mid - 1`.',
          'Use `while (left <= right)` with `left = mid + 1` and `right = mid - 1`.',
        ],
        explanation:
          'Binary search halves the search space each iteration (`O(log n)`). Both inclusive bounds (`<=`) and strict `mid ± 1` exclusion prevent infinite loops.',
      },
      {
        id: 'dsa-stack-brackets',
        levelNumber: 2,
        title: 'Stack Bracket Matcher',
        topic: 'Stacks O(n)',
        difficulty: 'Intermediate',
        complexityTarget: 'O(n)',
        prompt:
          'Fix isValidBrackets(s) using a stack so `()[]{}` nesting order is strictly validated in O(n) time.',
        bugSummary: 'Accepts mismatched bracket types and unclosed trailing brackets.',
        timeLimitSeconds: 90,
        xpReward: 55,
        coinReward: 18,
        starterCode: `function isValidBrackets(s) {
  const stack = [];
  const pairs = { ')': '(', ']': '[', '}': '{' };
  for (const ch of s) {
    if (ch === '(' || ch === '[' || ch === '{') {
      stack.push(ch);
    } else if (pairs[ch]) {
      stack.pop();
    }
  }
  return true;
}`,
        sampleRunnerCode: `console.log('{[()]}:', isValidBrackets('{[()]}'), '([)]:', isValidBrackets('([)]'));`,
        testHarnessCode: `
__assertEq('t1', 'Valid nested brackets', isValidBrackets('{[()]}'), true);
__assertEq('t2', 'Rejects crossed nesting ([)]', isValidBrackets('([)]'), false);
__assertEq('t3', 'Rejects unclosed opener (((', isValidBrackets('((('), false);
__assertEq('t4', 'Rejects lonely closer ]', isValidBrackets(']'), false);
`,
        hints: [
          '`stack.pop()` discards the popped opening bracket without verifying `stack.pop() === pairs[ch]`.',
          'If `stack.pop() !== pairs[ch]`, immediately `return false`.',
          'At the end, return `stack.length === 0` instead of `true`.',
        ],
        explanation:
          'A LIFO stack ensures the most recently opened bracket matches the next closing bracket, and `stack.length === 0` confirms no unclosed openers remain.',
      },
      {
        id: 'dsa-two-pointers',
        levelNumber: 3,
        title: 'Two-Pointer Sorted Pair',
        topic: 'Two Pointers O(n)',
        difficulty: 'Intermediate',
        complexityTarget: 'O(n)',
        prompt:
          'Fix hasPairSum(sorted, target) using left/right pointers to detect if two distinct indices add up to `target` in linear O(n) time.',
        bugSummary: 'Starts both pointers at 0 or moves wrong pointer when sum > target.',
        timeLimitSeconds: 90,
        xpReward: 60,
        coinReward: 20,
        starterCode: `function hasPairSum(sorted, target) {
  let l = 0;
  let r = sorted.length - 1;
  while (l < r) {
    const sum = sorted[l] + sorted[r];
    if (sum === target) return true;
    if (sum < target) r--;
    else l++;
  }
  return false;
}`,
        sampleRunnerCode: `console.log('Has 16:', hasPairSum([1, 4, 7, 12, 20], 16));`,
        testHarnessCode: `
__assertEq('t1', 'Finds pair 4 + 12 = 16', hasPairSum([1, 4, 7, 12, 20], 16), true);
__assertEq('t2', 'Does not reuse single element for sum', hasPairSum([5, 10], 10), false);
__assertEq('t3', 'Negative numbers work cleanly', hasPairSum([-8, -3, 0, 4, 9], 1), true);
`,
        hints: [
          'When `sum < target`, you need a LARGER sum, so move the LEFT pointer rightward (`l++`), not `r--`!',
          'When `sum > target`, move the RIGHT pointer leftward (`r--`).',
        ],
        explanation:
          'Because the input is sorted, shrinking from the left increases the pair sum and shrinking from the right decreases it, guaranteeing O(n) convergence.',
      },
      {
        id: 'dsa-bfs-shortest',
        levelNumber: 4,
        title: 'BFS Shortest Graph Path',
        topic: 'Trees & Graphs BFS',
        difficulty: 'Advanced',
        complexityTarget: 'O(V + E)',
        prompt:
          'Fix shortestSteps(graph, start, goal) so Breadth-First Search finds the minimum edge distance from `start` to `goal` (return -1 if unreachable) without looping on graph cycles.',
        bugSummary: 'Missing visited set and uses stack pop() (DFS) instead of BFS shift().',
        timeLimitSeconds: 100,
        xpReward: 70,
        coinReward: 22,
        starterCode: `function shortestSteps(graph, start, goal) {
  if (start === goal) return 0;
  const queue = [[start, 0]];
  while (queue.length > 0) {
    const [node, dist] = queue.pop();
    if (node === goal) return dist;
    for (const nxt of graph[node] || []) {
      queue.push([nxt, dist + 1]);
    }
  }
  return -1;
}`,
        sampleRunnerCode: `const g = { A: ['B', 'C'], B: ['D'], C: ['B', 'D'], D: [] };
console.log('A->D:', shortestSteps(g, 'A', 'D'));`,
        testHarnessCode: `
var g1 = { A: ['B', 'C'], B: ['D'], C: ['B', 'D'], D: [] };
__assertEq('t1', 'Finds shortest 2-edge path A->D', shortestSteps(g1, 'A', 'D'), 2);
var cyclic = { 1: [2], 2: [1, 3], 3: [4], 4: [] };
__assertEq('t2', 'Handles cycles safely without infinite loop', shortestSteps(cyclic, 1, 4), 3);
__assertEq('t3', 'Returns -1 when unreachable', shortestSteps(cyclic, 1, 99), -1);
__assertEq('t4', 'Same start and goal returns 0', shortestSteps(cyclic, 1, 1), 0);
`,
        hints: [
          '`queue.pop()` turns BFS into DFS — use `queue.shift()` (FIFO) to explore level-by-level.',
          'Track `const visited = new Set([start]);` so cyclic graphs do not loop endlessly.',
          'Mark `visited.add(nxt)` right when pushing `[nxt, dist + 1]` onto the queue.',
        ],
        explanation:
          'FIFO queues explore neighbors by increasing distance, guaranteeing the first time `goal` is reached is the shortest unweighted path.',
      },
      {
        id: 'dsa-dp-climb',
        levelNumber: 5,
        title: 'Dynamic Programming Steps',
        topic: 'Dynamic Programming O(n)',
        difficulty: 'Advanced',
        complexityTarget: 'O(n)',
        prompt:
          'Fix climbWays(n) (ways to climb `n` stairs taking 1 or 2 steps at a time) so it runs in O(n) time without timing out at `n = 45`.',
        bugSummary: 'Naive O(2^n) exponential recursion freezes on n = 45.',
        timeLimitSeconds: 100,
        xpReward: 75,
        coinReward: 25,
        starterCode: `function climbWays(n) {
  if (n <= 1) return 1;
  return climbWays(n - 1) + climbWays(n - 2);
}`,
        sampleRunnerCode: `console.log('Ways(5):', climbWays(5), 'Ways(40):', climbWays(40));`,
        testHarnessCode: `
__assertEq('t1', 'Base & small n=5', climbWays(5), 8);
__assertEq('t2', 'Base n=1', climbWays(1), 1);
__assertEq('t3', 'Beats O(2^n) rival at n=45 in <1ms', climbWays(45), 1836311903);
`,
        hints: [
          'Naive recursion recomputes overlapping subproblems exponentially (`O(2^n)`).',
          'Use bottom-up Dynamic Programming with two variables `a = 1, b = 1` in a `for (let i = 2; i <= n; i++)` loop.',
          'Each iteration sets `[a, b] = [b, a + b]` and returns `b`.',
        ],
        explanation:
          'Bottom-up Dynamic Programming replaces `O(2^n)` overlapping recursion with an `O(n)` iterative transition and `O(1)` memory.',
      },
      {
        id: 'dsa-merge-sorted',
        levelNumber: 6,
        title: 'Merge Two Sorted Streams',
        topic: 'Two-Way Merge O(n+m)',
        difficulty: 'Intermediate',
        complexityTarget: 'O(n + m)',
        prompt:
          'Fix mergeSorted(a, b) so it merges two sorted arrays into one sorted array in O(n + m) time without dropping remaining tail elements.',
        bugSummary: 'Stops when the shorter array finishes, discarding leftover elements.',
        timeLimitSeconds: 85,
        xpReward: 80,
        coinReward: 26,
        starterCode: `function mergeSorted(a, b) {
  const res = [];
  let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] <= b[j]) res.push(a[i++]);
    else res.push(b[j++]);
  }
  return res;
}`,
        sampleRunnerCode: `console.log(mergeSorted([1, 4, 9], [2, 3, 10, 12]));`,
        testHarnessCode: `
__assertEq('t1', 'Preserves leftover tail from longer array', mergeSorted([1, 4, 9], [2, 3, 10, 12]), [1, 2, 3, 4, 9, 10, 12]);
__assertEq('t2', 'Handles empty left array', mergeSorted([], [5, 8]), [5, 8]);
__assertEq('t3', 'Handles duplicates cleanly', mergeSorted([2, 2], [1, 2]), [1, 2, 2, 2]);
`,
        hints: [
          'When `while (i < a.length && j < b.length)` ends, one of the two arrays still has unpushed elements!',
          'Add `while (i < a.length) res.push(a[i++]);` and `while (j < b.length) res.push(b[j++]);`.',
        ],
        explanation:
          'Two-way merging forms the backbone of Merge Sort and always drains remaining tail elements from both sorted streams in linear time.',
      },
      {
        id: 'dsa-longest-unique',
        levelNumber: 7,
        title: 'Unique Substring Window',
        topic: 'Sliding Window + Set O(n)',
        difficulty: 'Intermediate',
        complexityTarget: 'O(n)',
        prompt:
          'Fix lengthOfLongestUnique(s) to return the maximum length of a substring without repeating characters in linear O(n) time.',
        bugSummary: 'Clears the whole Set on duplicate instead of shrinking from `left`.',
        timeLimitSeconds: 95,
        xpReward: 85,
        coinReward: 30,
        starterCode: `function lengthOfLongestUnique(s) {
  const seen = new Set();
  let best = 0;
  for (let r = 0; r < s.length; r++) {
    if (seen.has(s[r])) {
      seen.clear();
    }
    seen.add(s[r]);
    best = Math.max(best, seen.size);
  }
  return best;
}`,
        sampleRunnerCode: `console.log('dvdf ->', lengthOfLongestUnique('dvdf'));`,
        testHarnessCode: `
__assertEq('t1', 'Handles overlapping repeat dvdf -> 3 (vdf)', lengthOfLongestUnique('dvdf'), 3);
__assertEq('t2', 'Handles abcabcbb -> 3', lengthOfLongestUnique('abcabcbb'), 3);
__assertEq('t3', 'Handles empty string -> 0', lengthOfLongestUnique(''), 0);
`,
        hints: [
          'Clearing the entire set on `"dvdf"` when seeing the second `"d"` erases `"v"` too!',
          'Keep a `let left = 0;` pointer and run `while (seen.has(s[r])) { seen.delete(s[left++]); }`.',
        ],
        explanation:
          'Sliding window sets maintain a valid contiguous invariant `[left..r]` by evicting elements from `left` one-by-one until uniqueness is restored.',
      },
      {
        id: 'dsa-top-k-freq',
        levelNumber: 8,
        title: 'Top K Frequent Elements',
        topic: 'Hash Map + Bucket/Sort O(n)',
        difficulty: 'Advanced',
        complexityTarget: 'O(n log n)',
        prompt:
          'Fix topKFrequent(nums, k) to return the `k` most frequent numbers sorted from most frequent to least frequent (break frequency ties by smaller number).',
        bugSummary: 'Returns raw Map keys without counting frequency or sorting.',
        timeLimitSeconds: 95,
        xpReward: 95,
        coinReward: 32,
        starterCode: `function topKFrequent(nums, k) {
  const unique = [...new Set(nums)];
  return unique.slice(0, k);
}`,
        sampleRunnerCode: `console.log(topKFrequent([4, 1, 4, 2, 2, 4], 2));`,
        testHarnessCode: `
__assertEq('t1', 'Ranks most frequent values first', topKFrequent([4, 1, 4, 2, 2, 4], 2), [4, 2]);
__assertEq('t2', 'Breaks frequency ties by smaller number', topKFrequent([5, 3, 5, 3, 9], 2), [3, 5]);
`,
        hints: [
          'Count frequencies first in a `Map<number, number>`.',
          'Sort `[...freq.entries()]` by `(b[1] - a[1]) || (a[0] - b[0])` and take `.slice(0, k).map(([num]) => num)`.',
        ],
        explanation:
          'Counting frequencies in a hash map followed by ordering `(freq DESC, value ASC)` cleanly solves frequency selection problems.',
      },
      {
        id: 'dsa-coin-change',
        levelNumber: 9,
        title: 'Coin Change Minimum DP',
        topic: 'Bottom-Up DP O(amount * coins)',
        difficulty: 'Advanced',
        complexityTarget: 'O(A * C)',
        prompt:
          'Fix minCoins(coins, amount) to return the fewest coins needed to make `amount` (or `-1` if impossible). Greedy selection fails on cases like coins `[1, 3, 4]` and amount `6` (optimal is `3 + 3 = 2` coins, not `4 + 1 + 1`)!',
        bugSummary: 'Greedy largest-coin selection misses optimal sub-combinations.',
        timeLimitSeconds: 105,
        xpReward: 105,
        coinReward: 38,
        starterCode: `function minCoins(coins, amount) {
  const sorted = [...coins].sort((a, b) => b - a);
  let count = 0;
  let rem = amount;
  for (const c of sorted) {
    while (rem >= c) { rem -= c; count++; }
  }
  return rem === 0 ? count : -1;
}`,
        sampleRunnerCode: `console.log('[1,3,4] -> 6 takes:', minCoins([1, 3, 4], 6), 'coins');`,
        testHarnessCode: `
__assertEq('t1', 'Beats greedy trap: [1,3,4] amount 6 => 2 coins', minCoins([1, 3, 4], 6), 2);
__assertEq('t2', 'Returns -1 when impossible ([2], 3)', minCoins([2], 3), -1);
__assertEq('t3', 'Amount 0 needs 0 coins', minCoins([1, 5], 0), 0);
`,
        hints: [
          'Create `const dp = Array(amount + 1).fill(Infinity); dp[0] = 0;`.',
          'For `x = 1..amount` and each `c of coins`, if `x >= c`, set `dp[x] = Math.min(dp[x], dp[x - c] + 1)`.',
          'Return `dp[amount] === Infinity ? -1 : dp[amount]`.',
        ],
        explanation:
          'Canonical coin sets work greedily, but arbitrary coin denominations require 1D Dynamic Programming (`dp[x] = min(dp[x], dp[x - c] + 1)`).',
      },
      {
        id: 'dsa-cycle-topo',
        levelNumber: 10,
        title: 'Cycle & Reachability Guard',
        topic: 'Level 10 Graph Cycles',
        difficulty: 'Advanced',
        complexityTarget: 'O(V + E)',
        prompt:
          'Level 10 Finale! Fix canFinishCourses(numCourses, prerequisites) where `[a, b]` means course `b` must be taken before `a`. Return `true` if ALL courses can be finished (no dependency cycle!), else `false`.',
        bugSummary: 'Only checks self-loops `[a, a]` and misses multi-node dependency cycles.',
        timeLimitSeconds: 115,
        xpReward: 130,
        coinReward: 50,
        starterCode: `function canFinishCourses(numCourses, prerequisites) {
  for (const [a, b] of prerequisites) {
    if (a === b) return false;
  }
  return true;
}`,
        sampleRunnerCode: `console.log('Cycle 0<->1:', canFinishCourses(2, [[1, 0], [0, 1]]));`,
        testHarnessCode: `
__assertEq('t1', 'Allows valid acyclic DAG schedule', canFinishCourses(4, [[1,0],[2,1],[3,2]]), true);
__assertEq('t2', 'Detects 2-node cycle [[1,0],[0,1]]', canFinishCourses(2, [[1,0],[0,1]]), false);
__assertEq('t3', 'Detects 3-node cycle in larger graph', canFinishCourses(4, [[1,0],[2,1],[0,2],[3,0]]), false);
`,
        hints: [
          'Use Kahn’s Algorithm (BFS Topological Sort) with `indegree` counts.',
          'Build adjacency list `adj[b].push(a)` and increment `indegree[a]++`.',
          'Push all `indegree[i] === 0` nodes into a queue, pop & decrement neighbors, and return `visited === numCourses`.',
        ],
        explanation:
          'Kahn’s Topological Sort detects cycles in directed graphs in `O(V + E)` time: if fewer than `V` vertices reach zero in-degree, a cycle exists.',
      },
    ],
  },
};
