import { HTML_QUIZ_100 } from './quizBanks/htmlQuiz';
import { CSS_QUIZ_100 } from './quizBanks/cssQuiz';
import { JS_QUIZ_100 } from './quizBanks/jsQuiz';
import { PYTHON_QUIZ_100 } from './quizBanks/pythonQuiz';
import { SQL_QUIZ_100 } from './quizBanks/sqlQuiz';
import { C_QUIZ_100 } from './quizBanks/cQuiz';
import { CPP_QUIZ_100 } from './quizBanks/cppQuiz';
import { JAVA_QUIZ_100 } from './quizBanks/javaQuiz';
import { DSA_QUIZ_100 } from './quizBanks/dsaQuiz';

export type QuizCourseId =
  | 'html'
  | 'css'
  | 'javascript'
  | 'python'
  | 'sql'
  | 'c'
  | 'cpp'
  | 'java'
  | 'dsa';

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface QuizCourse {
  id: QuizCourseId;
  name: string;
  shortName: string;
  subtitle: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  accentColor: string;
  secondsPerQuestion: number;
  questions: QuizQuestion[];
}

export const QUIZ_COURSES: QuizCourse[] = [
  {
    id: 'html',
    name: 'HTML5',
    shortName: 'HTML',
    subtitle: 'Document structure, semantics, forms, media & accessibility',
    difficulty: 'Beginner',
    accentColor: '#e34f26',
    secondsPerQuestion: 30,
    questions: HTML_QUIZ_100,
  },
  {
    id: 'css',
    name: 'CSS3',
    shortName: 'CSS',
    subtitle: 'Specificity, Box Model, Flexbox, Grid & responsive layouts',
    difficulty: 'Beginner',
    accentColor: '#264de4',
    secondsPerQuestion: 30,
    questions: CSS_QUIZ_100,
  },
  {
    id: 'javascript',
    name: 'JavaScript',
    shortName: 'JavaScript',
    subtitle: 'Closures, Event Loop, Async/Await, Arrays & ES6+ logic',
    difficulty: 'Intermediate',
    accentColor: '#d97706',
    secondsPerQuestion: 30,
    questions: JS_QUIZ_100,
  },
  {
    id: 'python',
    name: 'Python',
    shortName: 'Python',
    subtitle: 'Comprehensions, mutability, dictionaries, functions & logic',
    difficulty: 'Beginner',
    accentColor: '#059669',
    secondsPerQuestion: 30,
    questions: PYTHON_QUIZ_100,
  },
  {
    id: 'sql',
    name: 'SQL / MySQL',
    shortName: 'SQL',
    subtitle: 'Queries, JOINs, GROUP BY, HAVING, NULLs & indexing',
    difficulty: 'Beginner',
    accentColor: '#0891b2',
    secondsPerQuestion: 30,
    questions: SQL_QUIZ_100,
  },
  {
    id: 'c',
    name: 'C',
    shortName: 'C',
    subtitle: 'Pointers, null terminators, memory safety & bitwise logic',
    difficulty: 'Intermediate',
    accentColor: '#2563eb',
    secondsPerQuestion: 30,
    questions: C_QUIZ_100,
  },
  {
    id: 'cpp',
    name: 'C++',
    shortName: 'C++',
    subtitle: 'STL containers, references, RAII, complexity & templates',
    difficulty: 'Advanced',
    accentColor: '#7c3aed',
    secondsPerQuestion: 30,
    questions: CPP_QUIZ_100,
  },
  {
    id: 'java',
    name: 'Java',
    shortName: 'Java',
    subtitle: 'OOP, String pool, Collections, JVM & exception handling',
    difficulty: 'Intermediate',
    accentColor: '#dc2626',
    secondsPerQuestion: 30,
    questions: JAVA_QUIZ_100,
  },
  {
    id: 'dsa',
    name: 'DSA & Algorithms',
    shortName: 'DSA',
    subtitle: 'Big-O, Binary Search, Sorting, Trees, Graphs & Dynamic Programming',
    difficulty: 'Advanced',
    accentColor: '#e11d48',
    secondsPerQuestion: 30,
    questions: DSA_QUIZ_100,
  },
];
