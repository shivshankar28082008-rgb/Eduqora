/**
 * Authoritative server-side curriculum & 120-MCQ randomized examination bank
 * for the Codevaible "The Complete Java Developer" course.
 *
 * SECURITY: Never import this module from frontend code — it contains
 * exam answer keys (`correctIndex`) and explanations used strictly for
 * server-side grading.
 */

export const JAVA_COURSE_ID = 'java-developer-course';

export const JAVA_EXAM_CONFIG = {
  totalQuestions: 100,
  coreCount: 35,
  oopCount: 35,
  advancedCount: 30,
  durationMinutes: 90,
  passingScore: 70,
  examFeeInr: 9,
  examFeePaise: 900,
  currency: 'INR',
} as const;

export interface JavaCourseSeed {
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

export interface JavaModuleSeed {
  id: string;
  slug: 'java-core' | 'java-oop' | 'java-advanced';
  title: string;
  description: string;
  sortOrder: number;
}

export interface JavaNoteSeed {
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

export interface JavaQuestionSeed {
  id: string;
  moduleId: string;
  questionNumber: number;
  questionText: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export const JAVA_COURSE: JavaCourseSeed = {
  id: JAVA_COURSE_ID,
  slug: 'java-developer-course',
  title: 'The Complete Java Developer',
  description:
    'Master Core Java, Object-Oriented Programming, Collections, Streams, Exception Handling, and Multithreading from scratch to production-ready development.',
  objectives: [
    'Understand JVM architecture, data types, operators, loops, arrays, and methods in Core Java.',
    'Design clean, maintainable systems using OOP pillars: encapsulation, inheritance, polymorphism, and abstraction.',
    'Work confidently with Java Collections Framework, Generics, Comparators, and Map implementations.',
    'Write robust software with exception handling, file I/O, lambda expressions, Streams API, and multithreading.',
    'Earn an official verifiable Codevaible Java certificate by passing the 100-question final exam.',
  ],
  requirements: [
    'Enroll once for FREE with your accurate full name (printed on your official certificate).',
    'Study all 3 FREE modules: Core Java Foundations (8 notes), OOP & Collections (8 notes), and Advanced Java (8 notes).',
    'Pay the ₹9 examination fee per attempt (including retakes) to take the 90-minute randomized 100-question final exam (Core Java: 35, OOP & Collections: 35, Advanced Java: 30) drawn from a 120-question bank.',
    'Score at least 70% (70/100) to pass and automatically receive your FREE official A4 PDF certificate with QR verification.',
  ],
  passingScore: JAVA_EXAM_CONFIG.passingScore,
  totalQuestions: JAVA_EXAM_CONFIG.totalQuestions,
  durationMinutes: JAVA_EXAM_CONFIG.durationMinutes,
};

export const JAVA_MODULES: JavaModuleSeed[] = [
  {
    id: 'mod-java-core',
    slug: 'java-core',
    title: 'Module 1: Core Java',
    description: 'Build strong fundamentals with JVM, syntax, variables, operators, control flow, arrays, strings, and methods.',
    sortOrder: 1,
  },
  {
    id: 'mod-java-oop',
    slug: 'java-oop',
    title: 'Module 2: OOP & Collections',
    description: 'Master classes, constructors, inheritance, interfaces, polymorphism, generics, and the Java Collections Framework.',
    sortOrder: 2,
  },
  {
    id: 'mod-java-advanced',
    slug: 'java-advanced',
    title: 'Module 3: Advanced Java',
    description: 'Explore exceptions, file I/O, lambdas, Streams API, Optional, concurrency, and modern Java best practices.',
    sortOrder: 3,
  },
];

export const JAVA_NOTES: JavaNoteSeed[] = [
  // ---- Module 1: Core Java (8 notes) ----
  {
    id: 'note-java-core-1',
    moduleId: 'mod-java-core',
    slug: 'jvm-jdk-jre',
    title: '1. JVM, JRE, JDK & Program Structure',
    explanation:
      'Java follows the "Write Once, Run Anywhere" philosophy. You write source code in .java files, compile it with javac into platform-independent bytecode (.class), and execute it on any operating system using the Java Virtual Machine (JVM). The JRE packages the JVM with core libraries to run Java apps, while the JDK adds developer tools such as javac, javadoc, and jar.',
    syntax: 'public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello, Java!");\n  }\n}',
    codeExample:
      'public class HelloCodevaible {\n  public static void main(String[] args) {\n    System.out.println("Welcome to The Complete Java Developer!");\n    System.out.println("Java Version: " + System.getProperty("java.version"));\n  }\n}',
    expectedOutput: 'Welcome to The Complete Java Developer!\nJava Version: 21.0.x',
    importantPoints: [
      'A public top-level class name must exactly match its filename (HelloCodevaible.java).',
      'JVM executes bytecode, not raw .java source code.',
      'JDK = JRE + compiler and development tools; JRE = JVM + standard libraries.',
      'The entry point of a standalone Java program is public static void main(String[] args).',
    ],
    sortOrder: 1,
  },
  {
    id: 'note-java-core-2',
    moduleId: 'mod-java-core',
    slug: 'data-types-variables',
    title: '2. Primitive Data Types & Type Casting',
    explanation:
      'Java is statically typed with eight primitive types: byte (8-bit), short (16-bit), int (32-bit), long (64-bit), float (32-bit), double (64-bit), char (16-bit Unicode), and boolean. Widening conversions happen automatically (int to double), whereas narrowing conversions require explicit casting and may lose precision.',
    syntax: 'int count = 42;\nlong big = 100_000_000_000L;\ndouble price = 9.0;\nint rounded = (int) price;',
    codeExample:
      'public class TypesDemo {\n  public static void main(String[] args) {\n    int learners = 250;\n    double average = learners; // widening\n    double score = 89.75;\n    int truncated = (int) score; // narrowing\n    char grade = \'A\';\n    boolean passed = true;\n    System.out.println(average + " | " + truncated + " | " + grade + " | " + passed);\n  }\n}',
    expectedOutput: '250.0 | 89 | A | true',
    importantPoints: [
      'Default integer literal type is int; append L for long and f for float literals.',
      'boolean cannot be cast to or from numeric types in Java.',
      'String is a reference (object) type, not a primitive.',
      'Local variables must be initialized before reading; instance fields get default values.',
    ],
    sortOrder: 2,
  },
  {
    id: 'note-java-core-3',
    moduleId: 'mod-java-core',
    slug: 'operators-expressions',
    title: '3. Operators & Short-Circuit Logic',
    explanation:
      'Java supports arithmetic (+, -, *, /, %), relational (==, !=, <, >), logical (&&, ||, !), bitwise (&, |, ^, ~, <<, >>), assignment (+=, -=), and ternary (? :) operators. Logical && and || are short-circuiting: the right operand is skipped if the result is already known from the left operand.',
    syntax: 'int result = (a > b) ? a : b;\nboolean ok = user != null && user.isActive();',
    codeExample:
      'public class OperatorsDemo {\n  public static void main(String[] args) {\n    int a = 10, b = 3;\n    System.out.println("Int div: " + (a / b) + ", Mod: " + (a % b));\n    System.out.println("Float div: " + ((double) a / b));\n    String text = null;\n    boolean safe = text != null && text.length() > 0;\n    System.out.println("Safe check: " + safe);\n  }\n}',
    expectedOutput: 'Int div: 3, Mod: 1\nFloat div: 3.3333333333333335\nSafe check: false',
    importantPoints: [
      'Integer division discards the fractional part (10 / 3 == 3).',
      'Always use .equals() for String/object content comparison instead of ==.',
      'Pre-increment (++i) increments before returning; post-increment (i++) returns first.',
      'Short-circuit && prevents NullPointerException in null-guard checks.',
    ],
    sortOrder: 3,
  },
  {
    id: 'note-java-core-4',
    moduleId: 'mod-java-core',
    slug: 'control-flow',
    title: '4. Conditionals & Modern Switch Expressions',
    explanation:
      'Control flow directs program execution using if / else if / else statements and switch statements. Since Java 14, switch expressions support arrow syntax (->), eliminate accidental fall-through, and directly return a value.',
    syntax: 'String label = switch (day) {\n  case 1, 7 -> "Weekend";\n  default -> "Weekday";\n};',
    codeExample:
      'public class ControlFlowDemo {\n  public static void main(String[] args) {\n    int score = 84;\n    String grade = score >= 90 ? "A+" : score >= 75 ? "A" : score >= 70 ? "B" : "C";\n    String tier = switch (grade) {\n      case "A+", "A" -> "Distinction";\n      case "B" -> "Pass";\n      default -> "Retake";\n    };\n    System.out.println(grade + " -> " + tier);\n  }\n}',
    expectedOutput: 'A -> Distinction',
    importantPoints: [
      'Traditional switch requires break to prevent fall-through between cases.',
      'Arrow switch expressions (->) never fall through.',
      'Conditions in if/while must strictly evaluate to a boolean.',
      'Use yield to return a value from a multi-line block inside a switch expression.',
    ],
    sortOrder: 4,
  },
  {
    id: 'note-java-core-5',
    moduleId: 'mod-java-core',
    slug: 'loops-iteration',
    title: '5. Loops: for, while, do-while & Enhanced for',
    explanation:
      'Java provides four loop constructs. Use for when the iteration count is known, while when looping until a condition becomes false, do-while when the body must execute at least once, and the enhanced for-each loop for clean traversal of arrays and Iterable collections.',
    syntax: 'for (int x : numbers) {\n  if (x < 0) continue;\n  if (x == 0) break;\n  System.out.println(x);\n}',
    codeExample:
      'public class LoopsDemo {\n  public static void main(String[] args) {\n    int sum = 0;\n    for (int i = 1; i <= 5; i++) {\n      if (i == 3) continue;\n      sum += i;\n    }\n    System.out.println("Sum skipping 3: " + sum);\n  }\n}',
    expectedOutput: 'Sum skipping 3: 12',
    importantPoints: [
      'break exits the innermost loop immediately; continue skips to the next iteration.',
      'do-while checks its condition after the first execution.',
      'Enhanced for-each loops cannot modify the array slot reference directly.',
      'Labeled break/continue can target an outer loop when strictly needed.',
    ],
    sortOrder: 5,
  },
  {
    id: 'note-java-core-6',
    moduleId: 'mod-java-core',
    slug: 'arrays',
    title: '6. Arrays & java.util.Arrays Utility',
    explanation:
      'Arrays store a fixed-size sequence of elements of the same type in contiguous memory. Indexing starts at 0 and the fixed length is accessed via the .length field. The java.util.Arrays utility class provides sorting, binary search, copying, equality checking, and string formatting.',
    syntax: 'int[] nums = {30, 10, 20};\nArrays.sort(nums);\nSystem.out.println(Arrays.toString(nums));',
    codeExample:
      'import java.util.Arrays;\npublic class ArraysDemo {\n  public static void main(String[] args) {\n    int[] scores = {88, 72, 95, 64};\n    Arrays.sort(scores);\n    System.out.println("Sorted: " + Arrays.toString(scores));\n    System.out.println("Top: " + scores[scores.length - 1]);\n  }\n}',
    expectedOutput: 'Sorted: [64, 72, 88, 95]\nTop: 95',
    importantPoints: [
      'Arrays have fixed length after creation; use ArrayList for dynamic resizing.',
      'Accessing index < 0 or >= length throws ArrayIndexOutOfBoundsException.',
      'Printing an array directly prints its memory identity; use Arrays.toString().',
      'Arrays.binarySearch() requires the array to be sorted first.',
    ],
    sortOrder: 6,
  },
  {
    id: 'note-java-core-7',
    moduleId: 'mod-java-core',
    slug: 'strings-stringbuilder',
    title: '7. Strings, String Pool & StringBuilder',
    explanation:
      'In Java, String objects are immutable — every concatenation creates a new object. String literals are interned in the String Pool for memory reuse. For repeated modifications inside loops, use mutable StringBuilder (non-synchronized, fast) or StringBuffer (synchronized, thread-safe).',
    syntax: 'StringBuilder sb = new StringBuilder();\nsb.append("Java").append(" ").append(21);\nString out = sb.toString();',
    codeExample:
      'public class StringDemo {\n  public static void main(String[] args) {\n    String a = "Codevaible";\n    String b = new String("Codevaible");\n    System.out.println("== : " + (a == b));\n    System.out.println("equals: " + a.equals(b));\n    StringBuilder sb = new StringBuilder("avaJ");\n    System.out.println("Reversed: " + sb.reverse());\n  }\n}',
    expectedOutput: '== : false\nequals: true\nReversed: Java',
    importantPoints: [
      'String is immutable and stored safely across threads.',
      '== compares object references; .equals() compares character content.',
      'StringBuilder avoids O(n^2) intermediate object allocations in loops.',
      'Text blocks ("""...""") simplify multi-line JSON/SQL strings in modern Java.',
    ],
    sortOrder: 7,
  },
  {
    id: 'note-java-core-8',
    moduleId: 'mod-java-core',
    slug: 'methods-overloading-varargs',
    title: '8. Methods, Overloading & Pass-by-Value',
    explanation:
      'Methods package reusable behavior with a return type, name, and parameter list. Method overloading allows multiple methods in the same class to share a name if their parameter signatures differ. Java is always strictly pass-by-value — for objects, the value passed is a copy of the reference.',
    syntax: 'public static int add(int a, int b) { return a + b; }\npublic static int sum(int... nums) { ... }',
    codeExample:
      'public class MethodsDemo {\n  static int add(int a, int b) { return a + b; }\n  static double add(double a, double b) { return a + b; }\n  static int sumAll(int... values) {\n    int total = 0;\n    for (int v : values) total += v;\n    return total;\n  }\n  public static void main(String[] args) {\n    System.out.println(add(2, 3) + " | " + add(2.5, 1.5) + " | " + sumAll(1, 2, 3, 4));\n  }\n}',
    expectedOutput: '5 | 4.0 | 10',
    importantPoints: [
      'Overloading depends on parameter count, types, or order — NOT return type alone.',
      'Java is always pass-by-value (even for object references).',
      'A varargs parameter (int...) must be the last parameter in the method signature.',
      'static methods belong to the class and can be called without creating an instance.',
    ],
    sortOrder: 8,
  },

  // ---- Module 2: OOP & Collections (8 notes) ----
  {
    id: 'note-java-oop-1',
    moduleId: 'mod-java-oop',
    slug: 'classes-objects-constructors',
    title: '1. Classes, Objects & Constructors',
    explanation:
      'A class is a blueprint defining state (fields) and behavior (methods); an object is an instance allocated on the heap using the new keyword. Constructors initialize objects, have the exact same name as the class, have no return type, and can chain via this(...).',
    syntax: 'public class Student {\n  private final String name;\n  public Student(String name) { this.name = name; }\n}',
    codeExample:
      'public class Course {\n  private final String title;\n  private final int fee;\n  public Course(String title) { this(title, 9); }\n  public Course(String title, int fee) {\n    this.title = title;\n    this.fee = fee;\n  }\n  public static void main(String[] args) {\n    Course c = new Course("The Complete Java Developer");\n    System.out.println(c.title + " - ₹" + c.fee);\n  }\n}',
    expectedOutput: 'The Complete Java Developer - ₹9',
    importantPoints: [
      'Java provides a default no-arg constructor only if you define no constructors at all.',
      'The keyword this refers to the current object instance.',
      'Instance fields are allocated on the heap; local references live on the stack.',
      'this(...) constructor chaining must be the very first statement in a constructor.',
    ],
    sortOrder: 1,
  },
  {
    id: 'note-java-oop-2',
    moduleId: 'mod-java-oop',
    slug: 'encapsulation-access-modifiers',
    title: '2. Encapsulation & Access Modifiers',
    explanation:
      'Encapsulation hides internal state behind private fields and exposes controlled public getters/setters or domain methods. Java has four access levels: private (same class), package-private (default, same package), protected (same package + subclasses), and public (everywhere).',
    syntax: 'private int balance;\npublic int getBalance() { return balance; }\npublic void deposit(int amt) { if (amt > 0) balance += amt; }',
    codeExample:
      'class Wallet {\n  private int balance;\n  public void addFunds(int amount) {\n    if (amount <= 0) throw new IllegalArgumentException("Positive only");\n    this.balance += amount;\n  }\n  public int getBalance() { return balance; }\n}\npublic class EncapDemo {\n  public static void main(String[] args) {\n    Wallet w = new Wallet();\n    w.addFunds(500);\n    System.out.println("Balance: " + w.getBalance());\n  }\n}',
    expectedOutput: 'Balance: 500',
    importantPoints: [
      'Always validate invariants inside constructors and mutator methods.',
      'Prefer immutability (private final fields with no setters) when objects represent values.',
      'Java records (record Point(int x, int y) {}) automate immutable data classes.',
      'protected grants access to subclasses AND classes in the same package.',
    ],
    sortOrder: 2,
  },
  {
    id: 'note-java-oop-3',
    moduleId: 'mod-java-oop',
    slug: 'inheritance-super',
    title: '3. Inheritance, super & final',
    explanation:
      'Inheritance lets a subclass reuse and extend a superclass using extends. Java supports single class inheritance (one direct parent class) to avoid the diamond ambiguity problem. Use super to call the parent constructor or overridden methods, and final to prevent subclassing or overriding.',
    syntax: 'class Developer extends Employee {\n  Developer(String name) { super(name); }\n}',
    codeExample:
      'class Animal {\n  String speak() { return "..."; }\n}\nclass Dog extends Animal {\n  @Override String speak() { return "Bark"; }\n}\npublic class InheritDemo {\n  public static void main(String[] args) {\n    Animal a = new Dog();\n    System.out.println(a.speak());\n  }\n}',
    expectedOutput: 'Bark',
    importantPoints: [
      'Every class in Java implicitly inherits from java.lang.Object.',
      'super(...) must be the first statement in a subclass constructor.',
      'A final class (like String) cannot be extended; a final method cannot be overridden.',
      'Prefer composition ("has-a") over deep inheritance ("is-a") hierarchies.',
    ],
    sortOrder: 3,
  },
  {
    id: 'note-java-oop-4',
    moduleId: 'mod-java-oop',
    slug: 'polymorphism-overriding',
    title: '4. Polymorphism & Dynamic Dispatch',
    explanation:
      'Java exhibits compile-time polymorphism (method overloading) and runtime polymorphism (method overriding via dynamic method dispatch). When a parent reference points to a child object, the JVM invokes the child overridden method at runtime based on the actual object type.',
    syntax: 'Shape s = new Circle(5);\ndouble area = s.area(); // calls Circle.area()',
    codeExample:
      'class Payment { String process() { return "Generic"; } }\nclass UpiPayment extends Payment {\n  @Override String process() { return "UPI Instant"; }\n}\npublic class PolyDemo {\n  public static void main(String[] args) {\n    Payment p = new UpiPayment();\n    System.out.println(p.process());\n  }\n}',
    expectedOutput: 'UPI Instant',
    importantPoints: [
      'Always annotate overridden methods with @Override for compile-time safety.',
      'static, private, and final methods cannot be overridden (they use static binding).',
      'Fields are resolved by reference type, not runtime object type.',
      'Overriding method cannot reduce visibility (e.g., public cannot become protected).',
    ],
    sortOrder: 4,
  },
  {
    id: 'note-java-oop-5',
    moduleId: 'mod-java-oop',
    slug: 'abstraction-interfaces',
    title: '5. Abstract Classes & Interfaces',
    explanation:
      'Abstract classes model shared base state and partial implementation (cannot be instantiated directly). Interfaces define contracts that classes implement — a class can implement multiple interfaces. Modern Java interfaces also support default, static, and private helper methods.',
    syntax: 'public interface Notifier {\n  void send(String msg);\n  default void log() { System.out.println("Sent"); }\n}',
    codeExample:
      'interface Payable { int feeInr(); }\nclass JavaExam implements Payable {\n  @Override public int feeInr() { return 9; }\n}\npublic class InterfaceDemo {\n  public static void main(String[] args) {\n    Payable p = new JavaExam();\n    System.out.println("Fee: ₹" + p.feeInr());\n  }\n}',
    expectedOutput: 'Fee: ₹9',
    importantPoints: [
      'Interface fields are implicitly public static final constants.',
      'A class can extend only one abstract class but implement multiple interfaces.',
      'Functional interfaces have exactly one abstract method (e.g., Runnable, Predicate).',
      'Sealed classes/interfaces (Java 17) restrict which types can extend/implement them.',
    ],
    sortOrder: 5,
  },
  {
    id: 'note-java-oop-6',
    moduleId: 'mod-java-oop',
    slug: 'list-set-collections',
    title: '6. Collections: List & Set Implementations',
    explanation:
      'The Java Collections Framework provides reusable data structures. List preserves insertion order and allows duplicates (ArrayList for fast random access, LinkedList for frequent end insertions). Set rejects duplicates (HashSet for O(1) average lookup, LinkedHashSet preserves order, TreeSet keeps elements sorted).',
    syntax: 'List<String> langs = new ArrayList<>(List.of("Java", "SQL"));\nSet<Integer> unique = new HashSet<>(List.of(1, 2, 2, 3));',
    codeExample:
      'import java.util.*;\npublic class CollectionsDemo {\n  public static void main(String[] args) {\n    Set<String> sorted = new TreeSet<>(List.of("Spring", "Core", "Streams"));\n    System.out.println(sorted);\n  }\n}',
    expectedOutput: '[Core, Spring, Streams]',
    importantPoints: [
      'ArrayList resizing grows capacity by 1.5x automatically.',
      'HashSet relies on consistent hashCode() and equals() implementations.',
      'List.of(...) creates an unmodifiable list that rejects null elements.',
      'TreeSet uses natural ordering (Comparable) or a provided Comparator.',
    ],
    sortOrder: 6,
  },
  {
    id: 'note-java-oop-7',
    moduleId: 'mod-java-oop',
    slug: 'map-hashmap-concurrenthashmap',
    title: '7. Map, HashMap & Equals/HashCode Contract',
    explanation:
      'Map stores key-value pairs with unique keys. HashMap delivers O(1) average get/put and handles hash collisions with linked buckets (converting to red-black trees when heavily loaded in Java 8+). LinkedHashMap preserves insertion order; TreeMap keeps keys sorted; ConcurrentHashMap is thread-safe.',
    syntax: 'Map<String, Integer> scores = new HashMap<>();\nscores.put("Java", 95);\nint val = scores.getOrDefault("Python", 0);',
    codeExample:
      'import java.util.*;\npublic class MapDemo {\n  public static void main(String[] args) {\n    Map<String, Integer> fees = new LinkedHashMap<>();\n    fees.put("WebDev", 49);\n    fees.put("Java", 9);\n    fees.forEach((k, v) -> System.out.println(k + ": ₹" + v));\n  }\n}',
    expectedOutput: 'WebDev: ₹49\nJava: ₹9',
    importantPoints: [
      'If a.equals(b) is true, a.hashCode() MUST equal b.hashCode().',
      'HashMap allows one null key; ConcurrentHashMap forbids null keys and null values.',
      'computeIfAbsent() and merge() simplify grouping and counting patterns.',
      'Use immutable keys (like String or Integer) to prevent lost map entries.',
    ],
    sortOrder: 7,
  },
  {
    id: 'note-java-oop-8',
    moduleId: 'mod-java-oop',
    slug: 'generics-comparable',
    title: '8. Generics, Comparable & Comparator',
    explanation:
      'Generics provide compile-time type safety and eliminate unsafe casts. Java implements generics via type erasure at runtime. Use Comparable<T> (compareTo) for a class natural ordering, and Comparator<T> (compare) for custom or multiple sort orders.',
    syntax: 'public class Box<T> {\n  private T value;\n  public T get() { return value; }\n}',
    codeExample:
      'import java.util.*;\npublic class GenericsDemo {\n  public static void main(String[] args) {\n    List<String> items = new ArrayList<>(List.of("Java", "API", "Spring"));\n    items.sort(Comparator.comparingInt(String::length).thenComparing(Comparator.naturalOrder()));\n    System.out.println(items);\n  }\n}',
    expectedOutput: '[API, Java, Spring]',
    importantPoints: [
      'Wildcards: ? extends T for reading (producer), ? super T for writing (consumer) — PECS.',
      'Generics work only with reference types, not primitives (use List<Integer>, not List<int>).',
      'Type erasure means List<String> and List<Integer> share the same raw class at runtime.',
      'Comparator.comparing() builds readable, null-safe sort pipelines.',
    ],
    sortOrder: 8,
  },

  // ---- Module 3: Advanced Java (8 notes) ----
  {
    id: 'note-java-adv-1',
    moduleId: 'mod-java-advanced',
    slug: 'exception-handling',
    title: '1. Exception Handling & try-with-resources',
    explanation:
      'Java splits Throwable into Error (serious JVM failures) and Exception. Checked exceptions (e.g., IOException, SQLException) must be caught or declared with throws. Unchecked exceptions extend RuntimeException (e.g., NullPointerException, IllegalArgumentException). try-with-resources automatically closes AutoCloseable resources.',
    syntax: 'try (var reader = new BufferedReader(new FileReader("a.txt"))) {\n  System.out.println(reader.readLine());\n} catch (IOException e) {\n  throw new UncheckedIOException(e);\n}',
    codeExample:
      'public class ExceptionDemo {\n  static int divide(int a, int b) {\n    if (b == 0) throw new IllegalArgumentException("Divisor cannot be zero");\n    return a / b;\n  }\n  public static void main(String[] args) {\n    try {\n      System.out.println(divide(10, 0));\n    } catch (IllegalArgumentException e) {\n      System.out.println("Handled: " + e.getMessage());\n    }\n  }\n}',
    expectedOutput: 'Handled: Divisor cannot be zero',
    importantPoints: [
      'Always catch more specific exceptions before broader ones (Exception last).',
      'finally runs whether or not an exception occurs (unless JVM exits).',
      'Never swallow exceptions silently with empty catch blocks.',
      'Custom exceptions extend Exception (checked) or RuntimeException (unchecked).',
    ],
    sortOrder: 1,
  },
  {
    id: 'note-java-adv-2',
    moduleId: 'mod-java-advanced',
    slug: 'file-io-nio',
    title: '2. File I/O & Modern java.nio.file (NIO.2)',
    explanation:
      'Modern Java prefers the java.nio.file API (Path, Paths, Files) over legacy File methods for reading, writing, copying, and walking directories safely with UTF-8 encoding and proper resource management.',
    syntax: 'Path p = Path.of("notes.txt");\nFiles.writeString(p, "Hello NIO");\nString content = Files.readString(p);',
    codeExample:
      'import java.nio.file.*;\npublic class NioConcept {\n  public static void main(String[] args) {\n    Path p = Path.of("courses", "java", "syllabus.txt");\n    System.out.println("File: " + p.getFileName());\n    System.out.println("Parent: " + p.getParent());\n  }\n}',
    expectedOutput: 'File: syllabus.txt\nParent: courses/java',
    importantPoints: [
      'Use Files.readString / writeString (Java 11+) for compact UTF-8 text files.',
      'For large files, stream lines lazily via Files.lines(path) inside try-with-resources.',
      'Always specify StandardCharsets.UTF_8 for cross-platform consistency.',
      'Avoid trusting raw user filenames to prevent path traversal vulnerabilities.',
    ],
    sortOrder: 2,
  },
  {
    id: 'note-java-adv-3',
    moduleId: 'mod-java-advanced',
    slug: 'lambdas-functional-interfaces',
    title: '3. Lambda Expressions & Functional Interfaces',
    explanation:
      'Introduced in Java 8, lambdas provide concise anonymous implementations of functional interfaces (interfaces with one abstract method). Built-in core interfaces in java.util.function include Predicate<T>, Function<T, R>, Consumer<T>, and Supplier<T>.',
    syntax: 'Predicate<Integer> isPass = score -> score >= 70;\nFunction<String, Integer> len = String::length;',
    codeExample:
      'import java.util.function.*;\npublic class LambdaDemo {\n  public static void main(String[] args) {\n    Predicate<Integer> passed = s -> s >= 70;\n    Function<Integer, String> label = s -> passed.test(s) ? "PASS" : "RETRY";\n    System.out.println("82 -> " + label.apply(82));\n    System.out.println("55 -> " + label.apply(55));\n  }\n}',
    expectedOutput: '82 -> PASS\n55 -> RETRY',
    importantPoints: [
      'Local variables captured by a lambda must be final or effectively final.',
      'Method references (Class::method) shorten lambdas that just delegate.',
      'Predicate returns boolean, Consumer returns void, Supplier takes no args, Function transforms T -> R.',
      '@FunctionalInterface instructs the compiler to enforce a single abstract method.',
    ],
    sortOrder: 3,
  },
  {
    id: 'note-java-adv-4',
    moduleId: 'mod-java-advanced',
    slug: 'streams-api',
    title: '4. Streams API: filter, map, reduce & collect',
    explanation:
      'Streams process sequences of elements declaratively using lazy intermediate operations (filter, map, flatMap, sorted, distinct) followed by a terminal operation (collect, toList, reduce, count, findFirst). Streams do not mutate the underlying collection and can be consumed only once.',
    syntax: 'List<String> top = scores.stream()\n  .filter(s -> s >= 70)\n  .map(Object::toString)\n  .toList();',
    codeExample:
      'import java.util.*;\npublic class StreamDemo {\n  public static void main(String[] args) {\n    List<Integer> nums = List.of(10, 25, 30, 45, 50);\n    int sum = nums.stream().filter(n -> n >= 30).mapToInt(Integer::intValue).sum();\n    System.out.println("Sum >= 30: " + sum);\n  }\n}',
    expectedOutput: 'Sum >= 30: 125',
    importantPoints: [
      'Intermediate operations are lazy — nothing runs until a terminal operation is invoked.',
      'Reusing a closed Stream throws IllegalStateException.',
      'map transforms 1-to-1; flatMap flattens nested streams (1-to-many).',
      'Use Collectors.groupingBy() for SQL-like grouping in memory.',
    ],
    sortOrder: 4,
  },
  {
    id: 'note-java-adv-5',
    moduleId: 'mod-java-advanced',
    slug: 'optional-null-safety',
    title: '5. Optional & Null-Safe Design',
    explanation:
      'Optional<T> is a container explicitly signaling that a return value may be absent, reducing unexpected NullPointerException bugs. Prefer orElse, orElseGet, orElseThrow, map, and ifPresent over calling .get() blindly.',
    syntax: 'String city = Optional.ofNullable(rawCity)\n  .map(String::trim)\n  .filter(s -> !s.isEmpty())\n  .orElse("Unknown");',
    codeExample:
      'import java.util.Optional;\npublic class OptionalDemo {\n  public static void main(String[] args) {\n    Optional<String> email = Optional.ofNullable("student@codevaible.in");\n    System.out.println(email.map(String::toUpperCase).orElse("N/A"));\n  }\n}',
    expectedOutput: 'STUDENT@CODEVAIBLE.IN',
    importantPoints: [
      'orElseGet(supplier) is lazy; orElse(value) always evaluates its argument eagerly.',
      'Avoid using Optional as method parameters or class fields.',
      'Optional.of(null) throws NullPointerException; use Optional.ofNullable(x).',
      'Use orElseThrow() with a descriptive exception when presence is mandatory.',
    ],
    sortOrder: 5,
  },
  {
    id: 'note-java-adv-6',
    moduleId: 'mod-java-advanced',
    slug: 'multithreading-executors',
    title: '6. Multithreading, Executors & Synchronization',
    explanation:
      'Java supports concurrent execution via Thread, Runnable, Callable, and ExecutorService thread pools. Shared mutable state must be protected using synchronized blocks, Lock, volatile (visibility only), or atomic classes (AtomicInteger) to avoid race conditions.',
    syntax: 'try (ExecutorService pool = Executors.newFixedThreadPool(4)) {\n  Future<Integer> res = pool.submit(() -> 42);\n  System.out.println(res.get());\n}',
    codeExample:
      'import java.util.concurrent.atomic.AtomicInteger;\npublic class ConcurrencyDemo {\n  public static void main(String[] args) {\n    AtomicInteger counter = new AtomicInteger(0);\n    counter.incrementAndGet();\n    counter.addAndGet(4);\n    System.out.println("Safe count: " + counter.get());\n  }\n}',
    expectedOutput: 'Safe count: 5',
    importantPoints: [
      'Always call thread.start() (creates a new call stack), never thread.run() directly.',
      'volatile guarantees visibility across threads, NOT atomicity of i++.',
      'ExecutorService reuses pooled threads and prevents unbounded thread creation.',
      'Virtual threads (Java 21) scale I/O-bound concurrency with lightweight threads.',
    ],
    sortOrder: 6,
  },
  {
    id: 'note-java-adv-7',
    moduleId: 'mod-java-advanced',
    slug: 'memory-gc-jvm',
    title: '7. JVM Memory Model & Garbage Collection',
    explanation:
      'The JVM divides memory into Heap (objects and arrays, shared across threads), Stack (per-thread method frames and local variables), and Metaspace (class metadata). Automatic Garbage Collection reclaims unreachable objects from the Heap using generational algorithms (Young/Eden, Survivor, Old/Tenured).',
    syntax: 'Object obj = new Object();\nobj = null; // eligible for GC once unreachable',
    codeExample:
      'public class MemoryDemo {\n  public static void main(String[] args) {\n    long totalMb = Runtime.getRuntime().totalMemory() / (1024 * 1024);\n    long freeMb = Runtime.getRuntime().freeMemory() / (1024 * 1024);\n    System.out.println("Heap Total: " + totalMb + "MB | Free: " + freeMb + "MB");\n  }\n}',
    expectedOutput: 'Heap Total: 128MB | Free: 124MB',
    importantPoints: [
      'System.gc() is only a hint — it does not force immediate garbage collection.',
      'Memory leaks in Java happen when unused objects remain reachable (e.g., unbounded static caches).',
      'StackOverflowError indicates deep/infinite recursion; OutOfMemoryError indicates exhausted heap.',
      'G1GC is the default garbage collector in modern JDK LTS releases.',
    ],
    sortOrder: 7,
  },
  {
    id: 'note-java-adv-8',
    moduleId: 'mod-java-advanced',
    slug: 'modern-java-datetime-records',
    title: '8. Date/Time API, Records & Best Practices',
    explanation:
      'The java.time API (LocalDate, LocalDateTime, Instant, ZonedDateTime, Duration) replaces legacy mutable Date/Calendar classes with immutable, thread-safe types. Combine them with Java records, pattern matching, and clean modular design for maintainable enterprise applications.',
    syntax: 'public record Certificate(String id, String student, LocalDate date) {}\nLocalDate today = LocalDate.now(ZoneOffset.UTC);',
    codeExample:
      'import java.time.*;\npublic class ModernJavaDemo {\n  record ExamSummary(String course, int feeInr, LocalDate date) {}\n  public static void main(String[] args) {\n    var summary = new ExamSummary("Java Developer", 9, LocalDate.of(2026, 12, 24));\n    System.out.println(summary.course() + " | ₹" + summary.feeInr() + " | " + summary.date());\n  }\n}',
    expectedOutput: 'Java Developer | ₹9 | 2026-12-24',
    importantPoints: [
      'java.time classes are immutable and thread-safe.',
      'Always store timestamps in UTC (Instant) and convert to user timezone only for display.',
      'records automatically generate constructor, accessors, equals, hashCode, and toString.',
      'var infers local variable types at compile time — Java remains strictly statically typed.',
    ],
    sortOrder: 8,
  },
];

// 120 Authentic Java MCQs: 42 Core Java + 42 OOP & Collections + 36 Advanced Java
const CORE_QUESTIONS: Omit<JavaQuestionSeed, 'id' | 'moduleId' | 'questionNumber'>[] = [
  { questionText: 'Which component executes compiled Java bytecode (.class files)?', options: ['JVM', 'javac', 'JAR', 'Javadoc'], correctIndex: 0, explanation: 'The Java Virtual Machine (JVM) loads and executes bytecode.', difficulty: 'easy' },
  { questionText: 'Which tool compiles .java source files into .class bytecode?', options: ['java', 'javac', 'jdb', 'javap'], correctIndex: 1, explanation: 'javac is the Java compiler included in the JDK.', difficulty: 'easy' },
  { questionText: 'What is the exact signature of the standard Java entry point?', options: ['public void main(String[] args)', 'static void main()', 'public static void main(String[] args)', 'private static int main(String[] args)'], correctIndex: 2, explanation: 'JVM launches public static void main(String[] args).', difficulty: 'easy' },
  { questionText: 'Which package is automatically imported into every Java source file?', options: ['java.util', 'java.io', 'java.lang', 'java.net'], correctIndex: 2, explanation: 'java.lang (String, Object, Math, System) is implicitly imported.', difficulty: 'easy' },
  { questionText: 'Which of the following is NOT a Java primitive data type?', options: ['byte', 'String', 'boolean', 'char'], correctIndex: 1, explanation: 'String is a reference class, not a primitive type.', difficulty: 'easy' },
  { questionText: 'How many bits does a Java int occupy?', options: ['16 bits', '32 bits', '64 bits', 'Platform dependent'], correctIndex: 1, explanation: 'Java guarantees int is always 32 bits signed across all platforms.', difficulty: 'easy' },
  { questionText: 'What is the size of a Java char primitive?', options: ['8 bits ASCII', '16 bits UTF-16 code unit', '32 bits', '64 bits'], correctIndex: 1, explanation: 'char is an unsigned 16-bit UTF-16 code unit.', difficulty: 'easy' },
  { questionText: 'What is the default value of an uninitialized instance boolean field?', options: ['true', 'false', 'null', '0'], correctIndex: 1, explanation: 'Instance boolean fields default to false.', difficulty: 'easy' },
  { questionText: 'What happens if you read an uninitialized local variable inside a method?', options: ['Defaults to 0', 'Defaults to null', 'Compile-time error', 'Runtime NullPointerException'], correctIndex: 2, explanation: 'Java requires local variables to be definitely assigned before use.', difficulty: 'easy' },
  { questionText: 'What is the output of System.out.println(10 / 4);?', options: ['2.5', '2', '3', '2.0'], correctIndex: 1, explanation: 'Dividing two ints performs integer division and truncates to 2.', difficulty: 'easy' },
  { questionText: 'Which suffix specifies a long integer literal in Java?', options: ['l only', 'L (or l, prefer L)', 'long', 'I'], correctIndex: 1, explanation: 'Appending L creates a 64-bit long literal.', difficulty: 'easy' },
  { questionText: 'Which conversion requires an explicit cast in Java?', options: ['int to long', 'float to double', 'double to int', 'byte to int'], correctIndex: 2, explanation: 'Narrowing double to int can lose precision so it requires (int).', difficulty: 'easy' },
  { questionText: 'What does "10" + 20 + 30 evaluate to in Java?', options: ['60', '1050', '102030', 'Compile error'], correctIndex: 2, explanation: 'Left-to-right evaluation turns 20 and 30 into strings after "10".', difficulty: 'medium' },
  { questionText: 'What does 10 + 20 + "30" evaluate to in Java?', options: ['102030', '3030', '60', 'Compile error'], correctIndex: 1, explanation: '10 + 20 is evaluated first as 30, then concatenated with "30".', difficulty: 'medium' },
  { questionText: 'Why does && prevent a NullPointerException in (s != null && s.length() > 0)?', options: ['It catches exceptions', 'It short-circuits when the left side is false', 'It runs in reverse order', 'It converts null to ""'], correctIndex: 1, explanation: 'Short-circuit && skips evaluating s.length() if s != null is false.', difficulty: 'easy' },
  { questionText: 'Which keyword skips the remaining body of the current loop iteration?', options: ['break', 'skip', 'continue', 'return'], correctIndex: 2, explanation: 'continue jumps straight to the next iteration of the loop.', difficulty: 'easy' },
  { questionText: 'Which loop is guaranteed to execute its body at least once?', options: ['for', 'while', 'do-while', 'enhanced for'], correctIndex: 2, explanation: 'do-while checks its condition at the end of the iteration.', difficulty: 'easy' },
  { questionText: 'What is the index of the last element in an array arr of length 5?', options: ['5', '4', '3', '-1'], correctIndex: 1, explanation: 'Arrays are 0-indexed, so valid indices are 0 through 4.', difficulty: 'easy' },
  { questionText: 'Which property or method gives the length of a Java array?', options: ['arr.length()', 'arr.size()', 'arr.length', 'arr.count'], correctIndex: 2, explanation: 'Arrays expose a final field named length (no parentheses).', difficulty: 'easy' },
  { questionText: 'Which exception is thrown when accessing arr[arr.length]?', options: ['IndexError', 'ArrayIndexOutOfBoundsException', 'NullPointerException', 'IllegalArgumentException'], correctIndex: 1, explanation: 'Accessing outside [0, length - 1] throws ArrayIndexOutOfBoundsException.', difficulty: 'easy' },
  { questionText: 'Which class helps sort and search arrays in the JDK?', options: ['java.util.Arrays', 'java.util.Collections', 'java.lang.Array', 'java.util.ArrayHelper'], correctIndex: 0, explanation: 'java.util.Arrays provides sort(), binarySearch(), copyOf(), and toString().', difficulty: 'easy' },
  { questionText: 'In Java, what does the == operator compare when applied to two String objects?', options: ['Character content', 'Alphabetical order', 'Object references (memory identity)', 'String lengths'], correctIndex: 2, explanation: '== compares references; use .equals() for value equality.', difficulty: 'easy' },
  { questionText: 'Why are String objects immutable in Java?', options: ['To prevent loops', 'For security, caching, String Pool reuse, and thread safety', 'To slow down concatenation', 'Because char arrays cannot change'], correctIndex: 1, explanation: 'Immutability makes Strings safe as HashMap keys, pool entries, and shared across threads.', difficulty: 'medium' },
  { questionText: 'Which class is preferred for building strings repeatedly in a single thread?', options: ['String', 'StringBuilder', 'StringBuffer', 'CharReader'], correctIndex: 1, explanation: 'StringBuilder is mutable and faster than synchronized StringBuffer.', difficulty: 'easy' },
  { questionText: 'How does StringBuffer differ from StringBuilder?', options: ['StringBuffer is immutable', 'StringBuffer methods are synchronized (thread-safe)', 'StringBuilder cannot reverse text', 'No difference'], correctIndex: 1, explanation: 'StringBuffer synchronizes its mutating methods for thread safety.', difficulty: 'medium' },
  { questionText: 'Where are string literals stored in modern Java?', options: ['Call stack', 'String Pool inside the Heap', 'CPU registers', 'PermGen only'], correctIndex: 1, explanation: 'Since Java 7, the String Pool resides inside the Heap.', difficulty: 'medium' },
  { questionText: 'Which statement accurately describes Java parameter passing?', options: ['Primitives by value, objects by reference', 'Always pass-by-value', 'Always pass-by-reference', 'Strings by reference only'], correctIndex: 1, explanation: 'Java is strictly pass-by-value; object references are copied by value.', difficulty: 'medium' },
  { questionText: 'What makes two methods valid overloads in the same class?', options: ['Different return types only', 'Different access modifiers only', 'Different parameter lists (number, types, or order)', 'Different parameter names only'], correctIndex: 2, explanation: 'Method signature for overloading is name + parameter types.', difficulty: 'easy' },
  { questionText: 'Where must a varargs parameter (e.g., int... nums) appear?', options: ['First parameter', 'Anywhere', 'Last parameter only', 'Only in constructors'], correctIndex: 2, explanation: 'Java requires varargs to be the final parameter in a method.', difficulty: 'easy' },
  { questionText: 'What happens in a Java 14+ arrow switch expression (case 1 -> "One")?', options: ['It falls through to case 2', 'It does not fall through automatically', 'It requires break', 'It only accepts ints'], correctIndex: 1, explanation: 'Arrow cases never fall through in switch expressions.', difficulty: 'medium' },
  { questionText: 'Which keyword makes a variable a constant whose value cannot be reassigned?', options: ['const', 'static', 'final', 'immutable'], correctIndex: 2, explanation: 'final prevents reassignment of a variable.', difficulty: 'easy' },
  { questionText: 'What is the output of int x = 5; System.out.println(x++ + ++x);?', options: ['11', '12', '10', '13'], correctIndex: 1, explanation: 'x++ evaluates to 5 (x becomes 6), then ++x increments x to 7 and evaluates to 7; 5 + 7 = 12.', difficulty: 'hard' },
  { questionText: 'Which statement is true about JDK, JRE, and JVM?', options: ['JVM contains JDK', 'JDK contains JRE and development tools', 'JRE contains javac', 'JDK cannot run programs'], correctIndex: 1, explanation: 'JDK includes JRE plus tools like javac.', difficulty: 'easy' },
  { questionText: 'Which keyword checks if a reference variable is compatible with a given type?', options: ['typeof', 'is', 'instanceof', 'classof'], correctIndex: 2, explanation: 'instanceof tests runtime type compatibility.', difficulty: 'easy' },
  { questionText: 'Which wrapper class corresponds to the primitive int?', options: ['Int', 'Integer', 'NumberInt', 'Whole'], correctIndex: 1, explanation: 'java.lang.Integer wraps int.', difficulty: 'easy' },
  { questionText: 'What is autoboxing in Java?', options: ['Converting String to int', 'Automatic conversion from primitive to wrapper class', 'Compressing .class files', 'Automatic array resizing'], correctIndex: 1, explanation: 'Autoboxing wraps primitives like int into Integer automatically.', difficulty: 'medium' },
  { questionText: 'What can cause a NullPointerException during unboxing?', options: ['Unboxing 0', 'Unboxing a null Integer reference', 'Unboxing Integer.MAX_VALUE', 'Unboxing negative numbers'], correctIndex: 1, explanation: 'Calling intValue() on a null wrapper throws NullPointerException.', difficulty: 'medium' },
  { questionText: 'Which statement about the var keyword (Java 10+) is true?', options: ['Java becomes dynamically typed', 'Type is inferred at compile time for local variables', 'var can be used for method return types', 'var can be uninitialized'], correctIndex: 1, explanation: 'var provides local variable type inference while keeping static typing.', difficulty: 'medium' },
  { questionText: 'What does 5 & 3 evaluate to in Java bitwise arithmetic?', options: ['1', '7', '6', '2'], correctIndex: 0, explanation: 'Binary 101 & 011 = 001 (1).', difficulty: 'medium' },
  { questionText: 'Which method converts a numeric String "49" into a primitive int?', options: ['Integer.valueOf("49").toString()', 'Integer.parseInt("49")', 'String.toInt("49")', '(int) "49"'], correctIndex: 1, explanation: 'Integer.parseInt() parses a String into primitive int.', difficulty: 'easy' },
  { questionText: 'How are multi-line string literals written concisely in Java 15+?', options: ['Single quotes', 'Backticks `...`', 'Text blocks """..."""', 'Double parentheses'], correctIndex: 2, explanation: 'Text blocks use triple double quotes """.', difficulty: 'easy' },
  { questionText: 'What is the maximum value of a signed 8-bit byte in Java?', options: ['127', '128', '255', '256'], correctIndex: 0, explanation: 'Java byte ranges from -128 to 127.', difficulty: 'easy' },
];

const OOP_QUESTIONS: Omit<JavaQuestionSeed, 'id' | 'moduleId' | 'questionNumber'>[] = [
  { questionText: 'Which OOP principle hides internal data and exposes controlled methods?', options: ['Inheritance', 'Encapsulation', 'Overloading', 'Serialization'], correctIndex: 1, explanation: 'Encapsulation protects object state behind private fields and public methods.', difficulty: 'easy' },
  { questionText: 'Which keyword is used by a class to inherit from another class?', options: ['implements', 'inherits', 'extends', 'super'], correctIndex: 2, explanation: 'Classes inherit from a superclass using extends.', difficulty: 'easy' },
  { questionText: 'Which keyword is used by a class to conform to an interface?', options: ['extends', 'implements', 'uses', 'import'], correctIndex: 1, explanation: 'Classes implement interfaces with the implements keyword.', difficulty: 'easy' },
  { questionText: 'Can a Java class extend multiple classes directly?', options: ['Yes, up to 3', 'Yes, unlimited', 'No, single class inheritance only', 'Only abstract classes'], correctIndex: 2, explanation: 'Java disallows multiple class inheritance to avoid ambiguity.', difficulty: 'easy' },
  { questionText: 'What is the root superclass of every class in Java?', options: ['java.lang.Class', 'java.lang.Object', 'java.lang.System', 'java.lang.Base'], correctIndex: 1, explanation: 'All classes implicitly descend from java.lang.Object.', difficulty: 'easy' },
  { questionText: 'When does Java automatically generate a default no-arg constructor?', options: ['Always', 'Only when no constructor is explicitly defined', 'Only for abstract classes', 'Never'], correctIndex: 1, explanation: 'Defining any constructor suppresses the automatic default constructor.', difficulty: 'easy' },
  { questionText: 'Which statement calls another constructor in the same class?', options: ['super()', 'this()', 'self()', 'new()'], correctIndex: 1, explanation: 'this(...) chains to another constructor in the same class.', difficulty: 'easy' },
  { questionText: 'Where must super(...) appear inside a subclass constructor?', options: ['Anywhere', 'As the first statement', 'As the last statement', 'Inside a try block'], correctIndex: 1, explanation: 'Constructor chaining calls must be the very first statement.', difficulty: 'easy' },
  { questionText: 'Which access modifier allows access within the same package and subclasses anywhere?', options: ['private', 'default (package-private)', 'protected', 'public'], correctIndex: 2, explanation: 'protected grants package access plus subclass access.', difficulty: 'medium' },
  { questionText: 'What happens if you try to instantiate an abstract class with new?', options: ['Creates an empty instance', 'Compile-time error', 'Runtime exception', 'Returns null'], correctIndex: 1, explanation: 'Abstract classes cannot be instantiated directly.', difficulty: 'easy' },
  { questionText: 'Which modifier prevents a class from being subclassed?', options: ['static', 'private', 'final', 'abstract'], correctIndex: 2, explanation: 'A final class (like String) cannot be extended.', difficulty: 'easy' },
  { questionText: 'Which methods CANNOT be overridden in a subclass?', options: ['public instance methods', 'protected instance methods', 'static, private, and final methods', 'abstract methods'], correctIndex: 2, explanation: 'static/private/final methods do not participate in dynamic overriding.', difficulty: 'medium' },
  { questionText: 'What does runtime polymorphism depend on?', options: ['Method overloading', 'Dynamic method dispatch of overridden methods', 'Static imports', 'Constructor chaining'], correctIndex: 1, explanation: 'The JVM invokes the overridden method of the actual runtime object.', difficulty: 'medium' },
  { questionText: 'Which annotation asks the compiler to verify a method actually overrides a parent method?', options: ['@Overload', '@Override', '@Super', '@Virtual'], correctIndex: 1, explanation: '@Override catches signature typos at compile time.', difficulty: 'easy' },
  { questionText: 'What are fields declared inside a Java interface implicitly?', options: ['private final', 'protected static', 'public static final', 'package-private'], correctIndex: 2, explanation: 'All interface variables are constants: public static final.', difficulty: 'medium' },
  { questionText: 'Since Java 8, what can an interface contain in addition to abstract methods?', options: ['Constructors', 'Instance fields', 'default and static methods', 'Protected methods'], correctIndex: 2, explanation: 'Interfaces can include default, static, and (Java 9+) private methods.', difficulty: 'medium' },
  { questionText: 'Which collection preserves insertion order and allows duplicate elements?', options: ['HashSet', 'TreeSet', 'ArrayList', 'HashMap'], correctIndex: 2, explanation: 'ArrayList is an ordered List allowing duplicates.', difficulty: 'easy' },
  { questionText: 'Which Set implementation stores unique elements in sorted ascending order?', options: ['HashSet', 'LinkedHashSet', 'TreeSet', 'ArrayDeque'], correctIndex: 2, explanation: 'TreeSet maintains sorted order using a Red-Black tree.', difficulty: 'easy' },
  { questionText: 'Which List offers O(1) average random index access via get(i)?', options: ['LinkedList', 'ArrayList', 'HashSet', 'TreeSet'], correctIndex: 1, explanation: 'ArrayList is backed by a contiguous array.', difficulty: 'easy' },
  { questionText: 'What is the average time complexity of HashMap.get(key)?', options: ['O(1)', 'O(log n)', 'O(n)', 'O(n^2)'], correctIndex: 0, explanation: 'HashMap offers O(1) average-case lookup via hashing.', difficulty: 'easy' },
  { questionText: 'How many null keys can a standard HashMap store?', options: ['Zero', 'One', 'Unlimited', 'Two'], correctIndex: 1, explanation: 'HashMap permits at most one null key.', difficulty: 'medium' },
  { questionText: 'What does ConcurrentHashMap forbid compared to HashMap?', options: ['String keys', 'null keys and null values', 'Integer values', 'Multiple readers'], correctIndex: 1, explanation: 'ConcurrentHashMap disallows null keys and null values to avoid ambiguity.', difficulty: 'medium' },
  { questionText: 'Which Map implementation preserves the order in which keys were inserted?', options: ['HashMap', 'TreeMap', 'LinkedHashMap', 'Hashtable'], correctIndex: 2, explanation: 'LinkedHashMap maintains a doubly-linked list of entries.', difficulty: 'easy' },
  { questionText: 'If two objects satisfy a.equals(b) == true, what must be true of hashCode()?', options: ['They must be different', 'a.hashCode() == b.hashCode()', 'hashCode must be 0', 'No requirement'], correctIndex: 1, explanation: 'Equal objects must always produce the same hash code.', difficulty: 'easy' },
  { questionText: 'If two objects have the same hashCode(), must equals() return true?', options: ['Yes always', 'No, hash collisions are allowed', 'Only for Strings', 'Only in TreeMap'], correctIndex: 1, explanation: 'Distinct objects may collide on the same hash code.', difficulty: 'medium' },
  { questionText: 'How does Java implement Generics at runtime?', options: ['Reified runtime types', 'Type erasure', 'Code generation per type', 'Reflection proxies'], correctIndex: 1, explanation: 'Generic type parameters are erased during compilation.', difficulty: 'medium' },
  { questionText: 'Which wildcard syntax allows reading elements of type Number or any subtype?', options: ['List<? super Number>', 'List<? extends Number>', 'List<Number>', 'List<*>'], correctIndex: 1, explanation: '? extends Number represents a producer of Number values.', difficulty: 'hard' },
  { questionText: 'Which interface defines natural ordering inside the class itself?', options: ['Comparator<T>', 'Comparable<T>', 'Sortable<T>', 'Orderable<T>'], correctIndex: 1, explanation: 'Comparable<T> declares compareTo(T o).', difficulty: 'easy' },
  { questionText: 'Which method does java.util.Comparator<T> require?', options: ['compareTo(T a)', 'compare(T a, T b)', 'sort(T a, T b)', 'equals(T a)'], correctIndex: 1, explanation: 'Comparator compares two external arguments with compare(a, b).', difficulty: 'easy' },
  { questionText: 'What exception occurs when modifying an ArrayList inside a for-each loop?', options: ['NullPointerException', 'ConcurrentModificationException', 'IllegalStateException', 'NoSuchElementException'], correctIndex: 1, explanation: 'Fail-fast iterators throw ConcurrentModificationException.', difficulty: 'medium' },
  { questionText: 'What is the safest way to remove matching elements from a List in Java 8+?', options: ['list.remove() inside for-each', 'list.removeIf(predicate)', 'Set element to null', 'Clear the whole list'], correctIndex: 1, explanation: 'removeIf() safely removes matching elements without ConcurrentModificationException.', difficulty: 'easy' },
  { questionText: 'What does List.of("a", "b") return?', options: ['A mutable ArrayList', 'An unmodifiable list rejecting nulls', 'A LinkedList', 'A synchronized Vector'], correctIndex: 1, explanation: 'List.of() produces an immutable list that forbids null elements.', difficulty: 'medium' },
  { questionText: 'What does a Java record automatically generate?', options: ['Only a constructor', 'Constructor, accessors, equals, hashCode, and toString', 'Mutable setters', 'SQL table mappings'], correctIndex: 1, explanation: 'Records concisely model immutable data carriers.', difficulty: 'medium' },
  { questionText: 'Which OOP feature lets a subclass override a method returning a subtype of the parent return type?', options: ['Covariant return type', 'Erasure', 'Static binding', 'Boxing'], correctIndex: 0, explanation: 'Java allows covariant return types on overridden methods.', difficulty: 'hard' },
  { questionText: 'Can an enum in Java contain fields, constructors, and methods?', options: ['No, only names', 'Yes, enums are full specialized classes', 'Only static constants', 'Only inside interfaces'], correctIndex: 1, explanation: 'Java enums extend java.lang.Enum and can have constructors and methods.', difficulty: 'medium' },
  { questionText: 'Which collection implements a LIFO stack or FIFO queue faster than legacy Stack?', options: ['Vector', 'ArrayDeque', 'HashSet', 'Hashtable'], correctIndex: 1, explanation: 'ArrayDeque is the recommended non-synchronized deque/stack/queue.', difficulty: 'medium' },
  { questionText: 'What is the key benefit of "programming to an interface" (e.g., List<String> list = new ArrayList<>())?', options: ['Faster loops', 'Easier swapping of implementations and loose coupling', 'Skips garbage collection', 'Removes type checking'], correctIndex: 1, explanation: 'Coding to interfaces decouples callers from concrete implementations.', difficulty: 'easy' },
  { questionText: 'Which statement about static members in a class is true?', options: ['Each object gets its own copy', 'Shared once at the class level', 'Cannot be accessed without new', 'Can access this directly'], correctIndex: 1, explanation: 'static fields/methods belong to the class itself.', difficulty: 'easy' },
  { questionText: 'When a class overrides equals(), what else must it override?', options: ['toString()', 'hashCode()', 'clone()', 'finalize()'], correctIndex: 1, explanation: 'Overriding equals without hashCode breaks hash-based collections.', difficulty: 'easy' },
  { questionText: 'What is the difference between aggregation and composition?', options: ['No difference', 'In composition, the owned part lifecycle depends on the whole', 'Aggregation requires extends', 'Composition uses static fields'], correctIndex: 1, explanation: 'Composition represents strong ownership of component lifecycles.', difficulty: 'medium' },
  { questionText: 'Which Java 17 feature lets you explicitly restrict which classes can extend a superclass?', options: ['final classes', 'sealed classes with permits', 'private classes', 'abstract records'], correctIndex: 1, explanation: 'sealed class Shape permits Circle, Square limits subclasses.', difficulty: 'medium' },
  { questionText: 'Can a static method be overridden by a subclass?', options: ['Yes, with @Override', 'No, it is method hiding (static binding)', 'Only if private', 'Only in interfaces'], correctIndex: 1, explanation: 'Redeclaring a static method in a subclass hides rather than overrides it.', difficulty: 'medium' },
];

const ADVANCED_QUESTIONS: Omit<JavaQuestionSeed, 'id' | 'moduleId' | 'questionNumber'>[] = [
  { questionText: 'Which class is the root of both Error and Exception in Java?', options: ['java.lang.Exception', 'java.lang.Throwable', 'java.lang.ObjectError', 'java.lang.Fault'], correctIndex: 1, explanation: 'Throwable is the superclass of all errors and exceptions.', difficulty: 'easy' },
  { questionText: 'Which of these is a checked exception?', options: ['NullPointerException', 'ArithmeticException', 'IOException', 'IllegalArgumentException'], correctIndex: 2, explanation: 'IOException must be caught or declared with throws.', difficulty: 'easy' },
  { questionText: 'What interface must a resource implement to be used in try-with-resources?', options: ['Serializable', 'AutoCloseable', 'Runnable', 'Disposable'], correctIndex: 1, explanation: 'try-with-resources automatically invokes close() on AutoCloseable objects.', difficulty: 'easy' },
  { questionText: 'In multiple catch blocks, how should exceptions be ordered?', options: ['Most general first', 'Most specific subclass first', 'Alphabetically', 'Order does not matter'], correctIndex: 1, explanation: 'Putting a superclass before its subclass causes a compile error.', difficulty: 'easy' },
  { questionText: 'When does a finally block execute?', options: ['Only when no exception occurs', 'Only when an exception is caught', 'Always after try/catch (except JVM termination)', 'Only on checked exceptions'], correctIndex: 2, explanation: 'finally runs regardless of exceptions or returns.', difficulty: 'easy' },
  { questionText: 'Which statement declares that a method may propagate a checked exception?', options: ['throw', 'throws', 'catch', 'finally'], correctIndex: 1, explanation: 'throws appears in the method signature; throw raises an instance.', difficulty: 'easy' },
  { questionText: 'Which modern API provides Files.readString() and Path.of()?', options: ['java.io', 'java.nio.file', 'java.net', 'java.stream'], correctIndex: 1, explanation: 'NIO.2 (java.nio.file) is the modern file API.', difficulty: 'easy' },
  { questionText: 'Why should large text files be processed with Files.lines() in try-with-resources?', options: ['Loads entire file into RAM', 'Streams lines lazily and closes the OS file handle', 'Automatically sorts lines', 'Skips blank lines'], correctIndex: 1, explanation: 'Files.lines() is lazy and backed by an open file resource.', difficulty: 'medium' },
  { questionText: 'What defines a Functional Interface in Java?', options: ['No methods', 'Exactly one abstract method', 'Only static methods', 'Extends Function'], correctIndex: 1, explanation: 'A functional interface has a single abstract method (SAM).', difficulty: 'easy' },
  { questionText: 'Which functional interface accepts a value T and returns boolean?', options: ['Supplier<T>', 'Consumer<T>', 'Predicate<T>', 'Function<T, T>'], correctIndex: 2, explanation: 'Predicate<T> defines boolean test(T t).', difficulty: 'easy' },
  { questionText: 'Which functional interface takes no arguments and returns a value T?', options: ['Consumer<T>', 'Supplier<T>', 'Predicate<T>', 'UnaryOperator<T>'], correctIndex: 1, explanation: 'Supplier<T> defines T get().', difficulty: 'easy' },
  { questionText: 'What restriction applies to local variables captured inside a lambda expression?', options: ['Must be volatile', 'Must be static', 'Must be final or effectively final', 'Must be primitive'], correctIndex: 2, explanation: 'Captured local variables cannot be mutated after assignment.', difficulty: 'medium' },
  { questionText: 'Which Stream operation is an intermediate (lazy) operation?', options: ['collect()', 'count()', 'filter()', 'forEach()'], correctIndex: 2, explanation: 'filter() returns a new Stream lazily until a terminal op triggers it.', difficulty: 'easy' },
  { questionText: 'What happens if you invoke a terminal operation twice on the same Stream instance?', options: ['Re-runs cleanly', 'Returns empty result', 'Throws IllegalStateException', 'Blocks forever'], correctIndex: 2, explanation: 'Streams can only be consumed once.', difficulty: 'medium' },
  { questionText: 'How does flatMap() differ from map() in the Streams API?', options: ['flatMap sorts elements', 'flatMap transforms each element to a stream and flattens the results', 'map removes duplicates', 'No difference'], correctIndex: 1, explanation: 'flatMap flattens nested Stream<Stream<T>> into Stream<T>.', difficulty: 'medium' },
  { questionText: 'Which collector groups Stream elements into a Map by a classifier function?', options: ['Collectors.toSet()', 'Collectors.joining()', 'Collectors.groupingBy()', 'Collectors.counting()'], correctIndex: 2, explanation: 'Collectors.groupingBy() creates a Map<K, List<T>>.', difficulty: 'easy' },
  { questionText: 'What does Optional.of(null) do?', options: ['Returns Optional.empty()', 'Throws NullPointerException immediately', 'Stores null safely', 'Returns false'], correctIndex: 1, explanation: 'Use Optional.ofNullable() when a value might be null.', difficulty: 'easy' },
  { questionText: 'How does orElseGet(supplier) differ from orElse(value)?', options: ['orElseGet is evaluated only when Optional is empty (lazy)', 'orElse is faster', 'orElseGet throws if empty', 'No difference'], correctIndex: 0, explanation: 'orElse() always evaluates its fallback argument eagerly.', difficulty: 'medium' },
  { questionText: 'Why must you call thread.start() instead of thread.run()?', options: ['run() is private', 'start() spawns a new OS/JVM thread; run() executes synchronously on the current thread', 'start() ignores exceptions', 'run() runs twice'], correctIndex: 1, explanation: 'Only start() schedules concurrent execution on a new thread.', difficulty: 'easy' },
  { questionText: 'Which interface allows a task submitted to ExecutorService to return a result and throw checked exceptions?', options: ['Runnable', 'Callable<V>', 'Thread', 'Consumer<V>'], correctIndex: 1, explanation: 'Callable.call() returns V and may throw Exception.', difficulty: 'easy' },
  { questionText: 'What does the volatile keyword guarantee for a shared field?', options: ['Atomicity of count++', 'Visibility of writes across threads', 'Mutual exclusion lock', 'Thread safety for ArrayList'], correctIndex: 1, explanation: 'volatile ensures visibility and ordering, not compound atomicity.', difficulty: 'medium' },
  { questionText: 'Which class provides lock-free thread-safe integer increments?', options: ['Integer', 'AtomicInteger', 'VolatileInt', 'SafeNumber'], correctIndex: 1, explanation: 'AtomicInteger uses CAS operations for atomic updates.', difficulty: 'easy' },
  { questionText: 'What is a deadlock in multithreading?', options: ['Thread sleeps forever', 'Two or more threads wait indefinitely for locks held by each other', 'Out of memory error', 'High CPU usage only'], correctIndex: 1, explanation: 'Circular lock wait causes deadlock.', difficulty: 'easy' },
  { questionText: 'Which JVM memory region holds method call frames and local primitive variables?', options: ['Heap', 'Thread Stack', 'Metaspace', 'Code Cache'], correctIndex: 1, explanation: 'Each thread has its own stack holding frames and locals.', difficulty: 'easy' },
  { questionText: 'Where are Java objects allocated at runtime?', options: ['Thread Stack', 'Heap', 'CPU L1 only', 'Source file'], correctIndex: 1, explanation: 'Objects and arrays are allocated on the shared Heap (subject to escape analysis).', difficulty: 'easy' },
  { questionText: 'What does System.gc() guarantee?', options: ['Immediate full collection', 'Nothing; it is only a suggestion to the JVM', 'Frees stack frames', 'Prevents OutOfMemoryError'], correctIndex: 1, explanation: 'The JVM may ignore System.gc() requests.', difficulty: 'easy' },
  { questionText: 'What causes a StackOverflowError?', options: ['Large HashMap', 'Unbounded recursion exhausting thread stack space', 'Missing .class file', 'Unclosed file stream'], correctIndex: 1, explanation: 'Too many nested frames exhaust stack memory.', difficulty: 'easy' },
  { questionText: 'What is a common cause of memory leaks in Java despite Garbage Collection?', options: ['Using int primitives', 'Unintended strong references kept alive in static collections/caches', 'Returning Strings', 'Short-lived local objects'], correctIndex: 1, explanation: 'GC cannot collect objects that remain strongly reachable.', difficulty: 'medium' },
  { questionText: 'Which class in java.time represents a UTC timestamp on the timeline?', options: ['LocalDate', 'LocalTime', 'Instant', 'SimpleDateFormat'], correctIndex: 2, explanation: 'Instant represents an exact machine timestamp in UTC.', difficulty: 'medium' },
  { questionText: 'Why is java.time preferred over legacy java.util.Date and SimpleDateFormat?', options: ['Legacy classes are faster', 'java.time types are immutable and thread-safe', 'Date cannot store years', 'SimpleDateFormat supports only UTC'], correctIndex: 1, explanation: 'SimpleDateFormat and Date are mutable and not thread-safe.', difficulty: 'easy' },
  { questionText: 'What are Java 21 Virtual Threads best suited for?', options: ['GPU matrix math', 'High-throughput I/O-bound concurrent tasks', 'Replacing arrays', 'Memory encryption'], correctIndex: 1, explanation: 'Virtual threads are lightweight and scale blocking I/O massively.', difficulty: 'medium' },
  { questionText: 'What does the transient keyword do on a field?', options: ['Prevents GC', 'Excludes the field from default Java serialization', 'Makes the field thread-safe', 'Turns it into a constant'], correctIndex: 1, explanation: 'transient fields are skipped during default serialization.', difficulty: 'medium' },
  { questionText: 'Which design pattern ensures a class has only one shared instance?', options: ['Observer', 'Singleton', 'Factory', 'Decorator'], correctIndex: 1, explanation: 'Singleton restricts instantiation to a single instance.', difficulty: 'easy' },
  { questionText: 'What is the purpose of CompletableFuture in modern Java?', options: ['Compile source code', 'Compose non-blocking asynchronous pipelines', 'Parse JSON', 'Sort arrays in place'], correctIndex: 1, explanation: 'CompletableFuture enables chaining async computations declaratively.', difficulty: 'medium' },
  { questionText: 'Why should passwords never be stored or compared as plain Strings in production security code?', options: ['Strings are too slow', 'Use strong adaptive hashing (e.g., bcrypt/Argon2) with salts', 'Strings cannot hold symbols', 'JVM encrypts Strings automatically'], correctIndex: 1, explanation: 'Always store salted adaptive password hashes, never plaintext.', difficulty: 'easy' },
  { questionText: 'Which principle states that a class should have only one reason to change?', options: ['Open/Closed', 'Single Responsibility Principle (SRP)', 'Liskov Substitution', 'Interface Segregation'], correctIndex: 1, explanation: 'SRP is the "S" in SOLID design principles.', difficulty: 'easy' },
];

export const JAVA_QUESTIONS: JavaQuestionSeed[] = [
  ...CORE_QUESTIONS.map((q, idx) => ({
    ...q,
    id: `q-java-core-${idx + 1}`,
    moduleId: 'mod-java-core',
    questionNumber: idx + 1,
  })),
  ...OOP_QUESTIONS.map((q, idx) => ({
    ...q,
    id: `q-java-oop-${idx + 1}`,
    moduleId: 'mod-java-oop',
    questionNumber: CORE_QUESTIONS.length + idx + 1,
  })),
  ...ADVANCED_QUESTIONS.map((q, idx) => ({
    ...q,
    id: `q-java-adv-${idx + 1}`,
    moduleId: 'mod-java-advanced',
    questionNumber: CORE_QUESTIONS.length + OOP_QUESTIONS.length + idx + 1,
  })),
];
