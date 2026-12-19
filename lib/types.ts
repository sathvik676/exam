export type Role = "STUDENT" | "FACULTY";
export type QuestionType = "MCQ" | "FILL_IN_THE_BLANK" | "SHORT_ANSWER";
export type SubmissionStatus = "GRADED" | "PENDING_REVIEW";

export interface SessionPayload {
  sub: string;
  role: Role;
  username: string;
  name: string;
  mustChangePassword: boolean;
}

export interface PublicQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  options: string[] | null;
  marks: number;
  orderIndex: number;
}

export interface ExamListItem {
  id: string;
  title: string;
  description: string | null;
  semester: string;
  department: string;
  section: string;
  durationMinutes: number;
  isActive: boolean;
  questionCount: number;
  createdAt: string;
  submission: {
    id: string;
    totalMarks: number;
    maxMarks: number;
    status: SubmissionStatus;
    submittedAt: string;
  } | null;
}

export interface ExamQuestionsResponse {
  exam: {
    id: string;
    title: string;
    description: string | null;
    durationMinutes: number;
  };
  questions: PublicQuestion[];
}

export interface SubmissionSummary {
  id: string;
  examId: string;
  examTitle: string;
  studentId: string;
  studentName: string;
  rollNumber: string | null;
  department: string;
  section: string;
  correctCount: number;
  wrongCount: number;
  notAttemptedCount: number;
  totalMarks: number;
  maxMarks: number;
  tabSwitchCount: number;
  status: SubmissionStatus;
  submittedAt: string;
}

export interface AnswerDetail {
  id: string;
  questionId: string;
  prompt: string;
  type: QuestionType;
  givenAnswer: string | null;
  isCorrect: boolean | null;
  marksAwarded: number;
  maxMarks: number;
  correctAnswer?: string; // faculty only
}

export interface SubmissionDetail extends SubmissionSummary {
  answers: AnswerDetail[];
}
