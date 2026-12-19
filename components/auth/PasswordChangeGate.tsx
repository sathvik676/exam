"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChangePasswordModal } from "./ChangePasswordModal";

export function PasswordChangeGate({ forced }: { forced: boolean }) {
  const router = useRouter();
  return (
    <ChangePasswordModal
      open={forced}
      onSuccess={() => {
        toast.success("Password updated.");
        router.refresh();
      }}
    />
  );
}
