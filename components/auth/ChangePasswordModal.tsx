"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { KeyRound } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { apiFetch } from "@/lib/client-api";

export function ChangePasswordModal({
  open,
  initialCurrentPassword = "",
  onSuccess,
}: {
  open: boolean;
  initialCurrentPassword?: string;
  onSuccess: () => void;
}) {
  const [currentPassword, setCurrentPassword] = useState(initialCurrentPassword);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setCurrentPassword(initialCurrentPassword);
      setNewPassword("");
      setConfirmPassword("");
      setError("");
    }
  }, [open, initialCurrentPassword]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (newPassword !== confirmPassword) {
      const msg = "New passwords do not match.";
      setError(msg);
      toast.error(msg);
      return;
    }
    setBusy(true);
    try {
      await apiFetch("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      toast.success("Password changed successfully.");
      setNewPassword("");
      setConfirmPassword("");
      onSuccess();
    } catch (err) {
      const msg = (err as Error).message;
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      title="Change your password"
      description="For security, you must set a new password before continuing."
      size="sm"
      footer={
        <button type="submit" form="change-password-form" className="btn-primary w-full" disabled={busy}>
          {busy ? "Saving..." : "Update password"}
        </button>
      }
    >
      <div className="mb-5 flex items-start gap-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
        <KeyRound className="mt-0.5 h-5 w-5 shrink-0" />
        <p>You are using a temporary password. Choose a new one with at least 8 characters.</p>
      </div>
      {error && (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}
      <form id="change-password-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Current password</label>
          <input
            className="input"
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="label">New password</label>
          <input
            className="input"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            minLength={8}
            required
          />
        </div>
        <div>
          <label className="label">Confirm new password</label>
          <input
            className="input"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            minLength={8}
            required
          />
        </div>
      </form>
    </Modal>
  );
}
