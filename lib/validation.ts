import { z } from "zod";

export const DEPARTMENTS = ["CSE", "ECE", "EEE", "MECH", "IT"] as const;
export const SECTIONS = ["A", "B", "C", "D", "E", "F", "G", "H"] as const;
export const SEMESTERS = ["1-1", "1-2", "2-1", "2-2", "3-1", "3-2", "4-1", "4-2"] as const;

const department = z.enum(DEPARTMENTS);
const section = z.enum(SECTIONS);

export const loginSchema = z.object({
  role: z.enum(["STUDENT", "FACULTY"]),
  identifier: z.string().trim().min(1, "Enter your roll number or username."),
  password: z.string().min(1, "Enter your password."),
});

export const registerSchema = z.object({
  rollNumber: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters."),
  department,
  section,
  semester: z.string().trim().min(2).max(10),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, "Use at least 8 characters."),
});

export const gateSchema = z.object({
  accessPassword: z.string().trim().min(1, "Enter the exam access password."),
});

export const questionSchema = z.object({
  id: z.string().uuid().optional(),
  type: z.enum(["MCQ", "FILL_IN_THE_BLANK", "SHORT_ANSWER"]),
  prompt: z.string().trim().min(1, "Question prompt is required."),
  options: z.array(z.string().trim().min(1)).min(2).max(6).nullable().optional(),
  correctAnswer: z.string().trim().min(1, "Correct answer is required."),
  marks: z.coerce.number().int().positive().max(100),
  orderIndex: z.number().int().min(0),
});

export const examStatusSchema = z.object({
  isActive: z.boolean(),
});

export const examSchema = z.object({
  title: z.string().trim().min(2, "Enter an exam title."),
  description: z.string().trim().max(1000).nullable().optional(),
  semester: z.string().trim().min(2).max(10),
  department,
  section,
  durationMinutes: z.coerce.number().int().positive().max(600),
  accessPassword: z.string().trim().min(4, "Generate or enter an access password."),
  questions: z.array(questionSchema).min(1, "Add at least one question."),
});

export const submitSchema = z.object({
  answers: z.array(
    z.object({
      questionId: z.string().uuid(),
      givenAnswer: z.string().trim().max(5000).nullable().optional(),
    }),
  ),
  tabSwitchCount: z.number().int().min(0).max(1000),
});

export const studentCreateSchema = z.object({
  rollNumber: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  department,
  section,
  semester: z.string().trim().min(2).max(10),
});

export const studentImportSchema = z.object({
  csv: z.string().trim().min(1, "Paste or upload CSV data."),
});

export const gradeSchema = z.object({
  grades: z
    .array(
      z.object({
        answerId: z.string().uuid(),
        isCorrect: z.boolean(),
        marksAwarded: z.number().min(0).max(100),
      }),
    )
    .min(1),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ExamInput = z.infer<typeof examSchema>;
export type SubmitInput = z.infer<typeof submitSchema>;
