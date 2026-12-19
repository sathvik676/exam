import type { QuestionType } from "./types";

export interface GradeResult {
  isCorrect: boolean | null;
  marksAwarded: number;
  pending: boolean;
}

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Server-side grading. The client never supplies correctness or marks.
 */
export function gradeAnswer(
  type: QuestionType,
  correctAnswer: string,
  givenAnswer: string | null | undefined,
  marks: number,
): GradeResult {
  const answer = (givenAnswer ?? "").trim();
  if (!answer) return { isCorrect: false, marksAwarded: 0, pending: false };

  if (type === "MCQ") {
    const isCorrect = answer === correctAnswer.trim();
    return { isCorrect, marksAwarded: isCorrect ? marks : 0, pending: false };
  }

  if (type === "FILL_IN_THE_BLANK") {
    const isCorrect = normalize(answer) === normalize(correctAnswer);
    return { isCorrect, marksAwarded: isCorrect ? marks : 0, pending: false };
  }

  // SHORT_ANSWER — comma-separated values mean auto-checkable keywords.
  if (correctAnswer.includes(",")) {
    const keywords = correctAnswer
      .split(",")
      .map((k) => normalize(k))
      .filter(Boolean);
    const isCorrect = keywords.some((keyword) => normalize(answer).includes(keyword));
    return { isCorrect, marksAwarded: isCorrect ? marks : 0, pending: false };
  }

  // Otherwise a reference answer exists but needs human judgement.
  return { isCorrect: null, marksAwarded: 0, pending: true };
}
