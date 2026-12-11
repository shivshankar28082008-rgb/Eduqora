import { QuizQuestion } from '../quizData';

export type RawQuizTuple = [
  question: string,
  options: [string, string, string, string],
  correctIndex: 0 | 1 | 2 | 3,
  explanation: string
];

export function buildQuizBank(prefix: string, tuples: RawQuizTuple[]): QuizQuestion[] {
  return tuples.map(([question, options, correctIndex, explanation], idx) => ({
    id: `${prefix}-${idx + 1}`,
    question,
    options: [...options],
    correctIndex,
    explanation,
  }));
}
