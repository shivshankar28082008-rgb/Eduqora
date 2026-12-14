import { Lesson } from '../types';
import { HTML_CURRICULUM_LESSONS } from './curriculum/htmlLessons';
import { CSS_CURRICULUM_LESSONS } from './curriculum/cssLessons';
import { JS_CURRICULUM_LESSONS } from './curriculum/jsLessons';

export const LESSONS_DATA: Lesson[] = [
  // ===================== HTML (50 Modules) =====================
  ...HTML_CURRICULUM_LESSONS,

  // ===================== CSS (50 Modules) =====================
  ...CSS_CURRICULUM_LESSONS,

  // ===================== JAVASCRIPT (50 Modules) =====================
  ...JS_CURRICULUM_LESSONS,

  // ===================== PYTHON =====================
  {
    id: 'py-intro',
    languageId: 'python',
    order: 1,
    title: 'Python Introduction',
    slug: 'introduction',
    description: 'Learn the Python philosophy, syntax simplicity, variables, and indentation rules.',
    difficulty: 'Beginner',
    estimatedMinutes: 8,
    whatIsIt: 'Python is an interpreted, high-level, general-purpose programming language famed for clear readability and productivity.',
    whyUseIt: 'Python dominates artificial intelligence, backend engineering, data science, automation scripting, and rapid prototyping.',
    syntax: `# Python syntax uses indentation instead of curly braces
name = "Codevaible"
modules = 9
print(f"Welcome to {name} with {modules} language tracks!")`,
    exampleCode: `student_name = "Alex"
course_xp = 1250
level = course_xp // 100

print("Student Record:")
print("Name:", student_name)
print("Total XP:", course_xp)
print("Current Level:", level)`,
    expectedOutput: `Student Record:
Name: Alex
Total XP: 1250
Current Level: 12`,
    explanation: 'Python uses newlines to finish a statement and whitespace indentation (usually 4 spaces) to define code blocks instead of semicolons and brackets.',
    importantNotes: [
      'Consistent indentation is mandatory; mixing tabs and spaces will produce an IndentationError.',
      'Variables are dynamically typed: you do not declare types beforehand.'
    ],
    commonMistakes: [
      'Mixing tabs and spaces.',
      'Forgetting the colon (:) at the end of if, for, while, or def statements.'
    ],
    practice: {
      title: 'Assign Variables and Print Output',
      instruction: 'Type Python code creating a variable and printing a message using print().',
      starterCode: '',
      expectedKeyword: 'print',
      testType: 'keyword',
      requiredPatterns: [
        { pattern: '[a-zA-Z_][a-zA-Z0-9_]*\\s*=', label: 'variable assignment', isRegex: true },
        { pattern: 'print\\s*\\(', label: 'print(...) statement', isRegex: true },
      ],
    }
  },
  {
    id: 'py-control-flow',
    languageId: 'python',
    order: 2,
    title: 'Conditionals & Loops',
    slug: 'control-flow',
    description: 'Direct code execution flow using if-elif-else statements and for/while loops.',
    difficulty: 'Beginner',
    estimatedMinutes: 10,
    whatIsIt: 'Control flow constructs determine which blocks of instructions execute based on conditions and repetitions.',
    whyUseIt: 'Algorithms require making decisions based on varying input data and processing collections systematically.',
    syntax: `scores = [85, 92, 78, 95]
for score in scores:
    if score >= 90:
        print("Honor Roll:", score)
    else:
        print("Standard Pass:", score)`,
    exampleCode: `languages = ["HTML", "CSS", "JavaScript", "Python", "SQL"]

print("--- Codevaible Roadmap ---")
for index, lang in enumerate(languages, start=1):
    print(f"{index}. {lang}")`,
    expectedOutput: `--- Codevaible Roadmap ---
1. HTML
2. CSS
3. JavaScript
4. Python
5. SQL`,
    explanation: 'The for ... in loop iterates smoothly over sequences like lists or strings. The built-in enumerate() function provides an automated loop counter.',
    importantNotes: [
      'Python uses elif rather than else if.',
      'The range(start, stop, step) generator generates numerical sequences efficiently.'
    ],
    commonMistakes: [
      'Off-by-one errors when using range(n), which stops at n - 1.'
    ],
    practice: {
      title: 'Write a Python Loop with Conditionals',
      instruction: 'Type Python code using a for loop, an if condition, and print().',
      starterCode: '',
      expectedKeyword: 'for',
      testType: 'keyword',
      requiredPatterns: [
        { pattern: 'for\\s+\\w+\\s+in\\s+', label: 'for ... in ... loop', isRegex: true },
        { pattern: 'if\\s+.*:', label: 'if condition:', isRegex: true },
        { pattern: 'print\\s*\\(', label: 'print(...) call', isRegex: true },
      ],
    }
  },

  // ===================== SQL =====================
  {
    id: 'sql-intro',
    languageId: 'sql',
    order: 1,
    title: 'SQL SELECT & Foundations',
    slug: 'select-foundations',
    description: 'Query rows and columns from relational tables using standard SELECT statements.',
    difficulty: 'Beginner',
    estimatedMinutes: 10,
    whatIsIt: 'SQL (Structured Query Language) is the domain-specific standard for storing, retrieving, and manipulating data stored in relational databases.',
    whyUseIt: 'Almost all enterprise systems, mobile applications, and web backends persist core information in relational databases.',
    syntax: `SELECT column1, column2 FROM table_name WHERE condition;`,
    exampleCode: `-- Try real SQL execution right now in Codevaible!
SELECT student_id, name, course, xp 
FROM students 
WHERE xp > 500 
ORDER BY xp DESC;`,
    expectedOutput: `Table result with students sorted by XP descending.`,
    explanation: 'The SELECT keyword specifies which columns to retrieve, FROM designates the source table, and WHERE filters records matching a boolean condition.',
    importantNotes: [
      'SQL keywords are customarily capitalized for readability, though syntax is case-insensitive.',
      'SELECT * fetches every column, but in production, explicitly naming required columns saves bandwidth.'
    ],
    commonMistakes: [
      'Using double quotes instead of single quotes for string literals in standard SQL.',
      'Forgetting the WHERE clause when writing UPDATE or DELETE statements.'
    ],
    practice: {
      title: 'Query Students with SELECT & WHERE',
      instruction: 'Type a SQL query selecting columns FROM students WHERE xp > 500;',
      starterCode: '',
      expectedKeyword: 'SELECT',
      testType: 'keyword',
      requiredPatterns: [
        { pattern: 'SELECT\\s+', label: 'SELECT clause', isRegex: true },
        { pattern: 'FROM\\s+students', label: 'FROM students', isRegex: true },
        { pattern: 'WHERE\\s+', label: 'WHERE filter', isRegex: true },
      ],
    }
  },
  {
    id: 'sql-joins',
    languageId: 'sql',
    order: 2,
    title: 'SQL Table JOINs',
    slug: 'joins',
    description: 'Combine related data across multiple tables using INNER JOIN and foreign keys.',
    difficulty: 'Intermediate',
    estimatedMinutes: 14,
    whatIsIt: 'A JOIN clause matches records from two or more tables based on a related column between them (foreign keys).',
    whyUseIt: 'Normalized relational schemas store data in modular tables (e.g. students and courses) to eliminate data redundancy.',
    syntax: `SELECT orders.id, customers.name
FROM orders
INNER JOIN customers ON orders.customer_id = customers.id;`,
    exampleCode: `SELECT s.name AS student, c.course_title, e.grade
FROM enrollments e
INNER JOIN students s ON e.student_id = s.student_id
INNER JOIN courses c ON e.course_id = c.course_id;`,
    expectedOutput: 'A unified table combining student names with the exact courses and grades they earned.',
    explanation: 'INNER JOIN returns records that have matching values in both tables. Table aliases (e.g. s, c, e) make queries concise and disambiguate identically named columns.',
    importantNotes: [
      'An INNER JOIN discards rows from either table that lack a corresponding match.',
      'Use LEFT JOIN if you wish to retain all rows from the primary table even without child matches.'
    ],
    commonMistakes: [
      'Omitting the ON condition, which results in a massive and slow Cartesian product (CROSS JOIN).'
    ],
    practice: {
      title: 'Combine Tables with INNER JOIN',
      instruction: 'Type a SQL query using SELECT, FROM enrollments, and INNER JOIN students ON ...;',
      starterCode: '',
      expectedKeyword: 'JOIN',
      testType: 'keyword',
      requiredPatterns: [
        { pattern: 'SELECT\\s+', label: 'SELECT clause', isRegex: true },
        { pattern: 'FROM\\s+', label: 'FROM clause', isRegex: true },
        { pattern: 'JOIN\\s+', label: 'JOIN clause', isRegex: true },
        { pattern: 'ON\\s+', label: 'ON condition', isRegex: true },
      ],
    }
  },

  // ===================== C / C++ / JAVA / PHP =====================
  {
    id: 'c-basics',
    languageId: 'c',
    order: 1,
    title: 'C Fundamentals & Main',
    slug: 'fundamentals',
    description: 'Learn C data types, memory layout, header inclusion, and entry function main().',
    difficulty: 'Intermediate',
    estimatedMinutes: 12,
    whatIsIt: 'C is a compiled, procedural language that provides direct access to system memory and machine-level instructions.',
    whyUseIt: 'Operating systems (Linux kernel, Windows core), embedded devices, and language runtimes are predominantly authored in C.',
    syntax: `#include <stdio.h>

int main() {
    printf("Hello from Codevaible C Lab!\\n");
    return 0;
}`,
    exampleCode: `#include <stdio.h>

int main() {
    int lessons_completed = 15;
    float completion_rate = 75.5;
    
    printf("Codevaible C Statistics:\\n");
    printf("Completed: %d lessons\\n", lessons_completed);
    printf("Progress: %.1f%%\\n", completion_rate);
    return 0;
}`,
    expectedOutput: `Codevaible C Statistics:
Completed: 15 lessons
Progress: 75.5%`,
    explanation: 'Execution begins at main(). Format specifiers like %d (integers) and %f (floats) tell printf how to format memory into human-readable characters.',
    importantNotes: [
      'C is statically typed; all variable types must be declared at compile time.',
      'Arrays in C do not retain their own length; you must pass sizes alongside pointers.'
    ],
    commonMistakes: [
      'Buffer overflows by copying more data than allocated.',
      'Forgetting the newline character \\n in printf statements.'
    ],
    practice: {
      title: 'Write a Complete C Program',
      instruction: 'Type C code including <stdio.h>, int main(), printf(...), and return 0;',
      starterCode: '',
      expectedKeyword: 'printf',
      testType: 'keyword',
      requiredPatterns: [
        { pattern: '#include\\s*<stdio\\.h>', label: '#include <stdio.h>', isRegex: true },
        { pattern: 'int\\s+main\\s*\\(', label: 'int main()', isRegex: true },
        { pattern: 'printf\\s*\\(', label: 'printf(...)', isRegex: true },
        { pattern: 'return\\s+0\\s*;', label: 'return 0;', isRegex: true },
      ],
    }
  },
  {
    id: 'cpp-classes',
    languageId: 'cpp',
    order: 1,
    title: 'C++ Classes & Objects',
    slug: 'classes-and-objects',
    description: 'Harness modern C++ object-oriented design with classes, access specifiers, and methods.',
    difficulty: 'Advanced',
    estimatedMinutes: 14,
    whatIsIt: 'C++ expands C by introducing object-oriented features, strong type abstraction, and template metaprogramming.',
    whyUseIt: 'High-performance applications requiring deterministic resource management (games, browsers, trading engines) rely on C++.',
    syntax: `class Student {
public:
    std::string name;
    int xp;
    void addXp(int points) { xp += points; }
};`,
    exampleCode: `#include <iostream>
#include <string>

class Course {
public:
    std::string title;
    int lessons;
    
    Course(std::string t, int l) : title(t), lessons(l) {}
    
    void display() {
        std::cout << "Course: " << title << " [" << lessons << " modules]" << std::endl;
    }
};

int main() {
    Course c1("C++ High Performance", 14);
    c1.display();
    return 0;
}`,
    expectedOutput: `Course: C++ High Performance [14 modules]`,
    explanation: 'Constructors initialize member variables directly through member initializer lists, guaranteeing optimal initialization performance.',
    importantNotes: [
      'Remember the semicolon after class definition closing braces (};).',
      'Prefer RAII (Resource Acquisition Is Initialization) and smart pointers over raw new/delete.'
    ],
    commonMistakes: [
      'Forgetting the semicolon at the end of class declarations.',
      'Memory leaks from unmanaged raw pointers.'
    ],
    practice: {
      title: 'Define a C++ Class & Entry Point',
      instruction: 'Type C++ code defining a class with a public: member and an int main() function.',
      starterCode: '',
      expectedKeyword: 'class',
      testType: 'keyword',
      requiredPatterns: [
        { pattern: 'class\\s+\\w+', label: 'class definition', isRegex: true },
        { pattern: 'public\\s*:', label: 'public: specifier', isRegex: true },
        { pattern: 'int\\s+main\\s*\\(', label: 'int main()', isRegex: true },
      ],
    }
  },
  {
    id: 'java-oop',
    languageId: 'java',
    order: 1,
    title: 'Java Classes & Methods',
    slug: 'classes-methods',
    description: 'Understand the JVM paradigm, class architecture, encapsulation, and methods.',
    difficulty: 'Intermediate',
    estimatedMinutes: 12,
    whatIsIt: 'Java is an object-oriented, class-based, secure programming language that executes inside the Java Virtual Machine (JVM).',
    whyUseIt: 'Java powers high-scale backend services, Android apps, and resilient corporate infrastructure worldwide.',
    syntax: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello, Codevaible!");
    }
}`,
    exampleCode: `public class LabStudent {
    private String name;
    private int xp;

    public LabStudent(String name, int initialXp) {
        this.name = name;
        this.xp = initialXp;
    }

    public void earnPoints(int points) {
        this.xp += points;
    }

    public void printStatus() {
        System.out.println("Student " + name + " has " + xp + " XP.");
    }

    public static void main(String[] args) {
        LabStudent s = new LabStudent("Maya", 450);
        s.earnPoints(50);
        s.printStatus();
    }
}`,
    expectedOutput: `Student Maya has 500 XP.`,
    explanation: 'Java enforces strict object orientation: all executable code must reside inside a class. Encapsulation protects internal state via private fields and public accessors.',
    importantNotes: [
      'The file name must match the public class name exactly (LabStudent.java).',
      'Primitive types (int, boolean) differ from their object wrappers (Integer, Boolean).'
    ],
    commonMistakes: [
      'Trying to use == for String comparison instead of .equals().',
      'Calling non-static methods directly from static main without instantiating an object.'
    ],
    practice: {
      title: 'Create a Java Class and Main Method',
      instruction: 'Type Java code with a class, public static void main(String[] args), and System.out.println(...).',
      starterCode: '',
      expectedKeyword: 'System.out.println',
      testType: 'keyword',
      requiredPatterns: [
        { pattern: 'class\\s+\\w+', label: 'class declaration', isRegex: true },
        { pattern: 'public\\s+static\\s+void\\s+main', label: 'public static void main', isRegex: true },
        { pattern: 'System\\.out\\.println\\s*\\(', label: 'System.out.println(...)', isRegex: true },
      ],
    }
  },
  {
    id: 'php-basics',
    languageId: 'php',
    order: 1,
    title: 'PHP Basics & Server Output',
    slug: 'basics-output',
    description: 'Learn PHP syntax, variables starting with $, array structures, and HTML embedding.',
    difficulty: 'Beginner',
    estimatedMinutes: 10,
    whatIsIt: 'PHP is a widely used open source general-purpose scripting language especially suited for web development.',
    whyUseIt: 'Powers major CMS platforms like WordPress and enterprise frameworks like Laravel, running on over 75% of server-side websites.',
    syntax: `<?php
$welcomeMessage = "Welcome to Codevaible PHP Lab";
echo "<h2>" . $welcomeMessage . "</h2>";
?>`,
    exampleCode: `<?php
$student = "Jordan";
$skills = ["HTML", "CSS", "PHP", "MySQL"];

echo "Student: $student\\n";
echo "Enrolled Skills:\\n";
foreach ($skills as $skill) {
    echo "- $skill\\n";
}
?>`,
    expectedOutput: `Student: Jordan
Enrolled Skills:
- HTML
- CSS
- PHP
- MySQL`,
    explanation: 'PHP code is enclosed in <?php ... ?> tags. Variables always start with a dollar sign ($) and strings concatenate using the dot operator (.).',
    importantNotes: [
      'Variables in double quotes are interpolated automatically ($var inside "hello $var").',
      'Always sanitize and validate incoming superglobals like $_GET and $_POST.'
    ],
    commonMistakes: [
      'Using the plus sign (+) instead of dot (.) for string concatenation.',
      'Forgetting the leading dollar sign on variable names.'
    ],
    practice: {
      title: 'Write a PHP Script with Variables',
      instruction: 'Type PHP code starting with <?php, declaring a $variable, and printing it with echo.',
      starterCode: '',
      expectedKeyword: 'echo',
      testType: 'keyword',
      requiredPatterns: [
        { pattern: '<\\?php', label: '<?php opening tag', isRegex: true },
        { pattern: '\\$[a-zA-Z_]\\w*\\s*=', label: '$variable assignment', isRegex: true },
        { pattern: 'echo\\s+', label: 'echo output statement', isRegex: true },
      ],
    }
  }
];
