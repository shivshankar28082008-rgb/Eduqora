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
    ],
  },
};
