import { Prisma, PrismaClient, Role, QuestionType } from "@prisma/client";
import bcrypt from "bcryptjs";

// Seeding uses the DIRECT (non-pooled) connection, like migrations.
const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DIRECT_URL || process.env.DATABASE_URL } },
});

// ---------------------------------------------------------------------------
// PLACEHOLDER CREDENTIALS — replace these before going live.
// Faculty accounts are NEVER created through public signup; they are seeded
// here (or added by an administrator directly in the database).
// ---------------------------------------------------------------------------
const FACULTY_PASSWORD = "Faculty@123";
const STUDENT_PASSWORD = "Student@123";

const faculty = [
  { username: "faculty_cse", name: "Dr. A. Sharma", email: "faculty.cse@college.edu", department: "CSE" },
  { username: "faculty_ece", name: "Dr. R. Verma", email: "faculty.ece@college.edu", department: "ECE" },
  { username: "faculty_eee", name: "Dr. S. Iyer", email: "faculty.eee@college.edu", department: "EEE" },
  { username: "faculty_mech", name: "Dr. K. Rao", email: "faculty.mech@college.edu", department: "MECH" },
  { username: "faculty_it", name: "Dr. N. Menon", email: "faculty.it@college.edu", department: "IT" },
];

const students = [
  { rollNumber: "CSE001", name: "Aarav Gupta", email: "aarav.cse001@college.edu", department: "CSE", section: "A", semester: "3-2" },
  { rollNumber: "CSE002", name: "Diya Patel", email: "diya.cse002@college.edu", department: "CSE", section: "A", semester: "3-2" },
  { rollNumber: "CSE003", name: "Rohan Mehta", email: "rohan.cse003@college.edu", department: "CSE", section: "A", semester: "3-2" },
  { rollNumber: "ECE001", name: "Ananya Singh", email: "ananya.ece001@college.edu", department: "ECE", section: "B", semester: "3-2" },
  { rollNumber: "ECE002", name: "Vikram Joshi", email: "vikram.ece002@college.edu", department: "ECE", section: "B", semester: "3-2" },
];

const SAMPLE_EXAM_ID = "11111111-1111-4111-8111-111111111111";

const sampleQuestions = [
  {
    id: "22222222-2222-4222-8222-222222222221",
    type: QuestionType.MCQ,
    prompt: "Which data structure follows LIFO order?",
    options: ["Queue", "Stack", "Linked List", "Tree"],
    correctAnswer: "Stack",
    marks: 2,
    orderIndex: 0,
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    type: QuestionType.MCQ,
    prompt: "What is the time complexity of binary search on a sorted array?",
    options: ["O(n)", "O(log n)", "O(n log n)", "O(1)"],
    correctAnswer: "O(log n)",
    marks: 2,
    orderIndex: 1,
  },
  {
    id: "22222222-2222-4222-8222-222222222223",
    type: QuestionType.FILL_IN_THE_BLANK,
    prompt: "The process of wrapping data and methods together is called ________.",
    options: null,
    correctAnswer: "Encapsulation",
    marks: 2,
    orderIndex: 2,
  },
  {
    id: "22222222-2222-4222-8222-222222222224",
    type: QuestionType.SHORT_ANSWER,
    prompt: "State any two differences between a process and a thread.",
    options: null,
    // Keyword-based auto grading: any of these keywords present earns full marks.
    correctAnswer: "address space, shared memory, lightweight, context switch",
    marks: 4,
    orderIndex: 3,
  },
];

async function main() {
  console.log("Seeding database...");

  const facultyHash = await bcrypt.hash(FACULTY_PASSWORD, 10);
  const studentHash = await bcrypt.hash(STUDENT_PASSWORD, 10);

  const facultyRecords = [];
  for (const f of faculty) {
    const record = await prisma.user.upsert({
      where: { username: f.username },
      update: {
        role: Role.FACULTY,
        name: f.name,
        email: f.email,
        department: f.department,
        section: "ALL",
        semester: "ALL",
        passwordHash: facultyHash,
        mustChangePassword: false,
      },
      create: {
        role: Role.FACULTY,
        username: f.username,
        name: f.name,
        email: f.email,
        department: f.department,
        section: "ALL",
        semester: "ALL",
        passwordHash: facultyHash,
        mustChangePassword: false,
      },
    });
    facultyRecords.push(record);
  }

  for (const s of students) {
    await prisma.user.upsert({
      where: { rollNumber: s.rollNumber },
      update: {
        username: s.rollNumber,
        name: s.name,
        email: s.email,
        department: s.department,
        section: s.section,
        semester: s.semester,
        passwordHash: studentHash,
        mustChangePassword: false, // test accounts: no forced password modal
      },
      create: {
        role: Role.STUDENT,
        rollNumber: s.rollNumber,
        username: s.rollNumber,
        name: s.name,
        email: s.email,
        passwordHash: studentHash,
        department: s.department,
        section: s.section,
        semester: s.semester,
        mustChangePassword: false,
      },
    });
  }

  const creator = facultyRecords[0];
  await prisma.exam.upsert({
    where: { id: SAMPLE_EXAM_ID },
    update: {
      title: "Sample Midterm — Data Structures",
      description: "Demonstration exam covering basic data structures and complexity.",
      semester: "3-2",
      department: "CSE",
      section: "A",
      accessPassword: "SAMPLE123",
      durationMinutes: 30,
      isActive: true,
      createdById: creator.id,
    },
    create: {
      id: SAMPLE_EXAM_ID,
      title: "Sample Midterm — Data Structures",
      description: "Demonstration exam covering basic data structures and complexity.",
      semester: "3-2",
      department: "CSE",
      section: "A",
      accessPassword: "SAMPLE123",
      durationMinutes: 30,
      isActive: true,
      createdById: creator.id,
    },
  });

  await prisma.question.deleteMany({ where: { examId: SAMPLE_EXAM_ID } });
  for (const q of sampleQuestions) {
    await prisma.question.create({
      data: {
        id: q.id,
        examId: SAMPLE_EXAM_ID,
        type: q.type,
        prompt: q.prompt,
        options: q.options === null ? Prisma.JsonNull : (q.options as Prisma.InputJsonValue),
        correctAnswer: q.correctAnswer,
        marks: q.marks,
        orderIndex: q.orderIndex,
      },
    });
  }

  console.log("Seed complete.");
  console.log("Faculty login: faculty_cse /", FACULTY_PASSWORD, "(and faculty_ece, faculty_eee, faculty_mech, faculty_it)");
  console.log("Student login: CSE001 /", STUDENT_PASSWORD);
  console.log("Sample exam access password: SAMPLE123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
