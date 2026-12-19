import { Suspense } from "react";
import { LoginPanel } from "@/components/auth/LoginPanel";
import { Skeleton } from "@/components/ui/Skeleton";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen">
          <div className="hidden w-[46%] bg-brand-600 lg:block" />
          <div className="flex flex-1 items-center justify-center p-8">
            <Skeleton className="h-96 w-full max-w-md" />
          </div>
        </div>
      }
    >
      <LoginPanel />
    </Suspense>
  );
}
