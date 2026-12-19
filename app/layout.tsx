import type { Metadata } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "ExamPort — College Exam Management System",
  description: "Semester assessments, assignments and results for students and faculty.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Toaster position="top-right" richColors closeButton expand />
        {children}
      </body>
    </html>
  );
}
