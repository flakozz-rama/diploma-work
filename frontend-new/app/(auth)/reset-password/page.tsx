"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authService } from "@/lib/services/auth.service";
import { toast } from "sonner";

function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const tokenFromQuery = params.get("token") || "";

  const [resetToken, setResetToken] = useState(tokenFromQuery);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const tokenPresent = useMemo(() => resetToken.trim().length > 0, [resetToken]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("Passwords don't match");
      return;
    }
    try {
      setLoading(true);
      await authService.resetPassword(resetToken.trim(), newPassword);
      toast.success("Password updated. Please login.");
      router.push("/login");
    } catch (error: any) {
      console.error("Reset password failed:", error);
      toast.error(error.response?.data?.message || "Failed to reset password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-8">
      <div className="w-full max-w-md space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Set a new password</h1>
          <p className="mt-1 text-sm text-[#64748B]">Use the token from your email (or dev token) to reset.</p>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <Label htmlFor="token">Reset token</Label>
            <Input id="token" className="mt-1" value={resetToken} onChange={(e) => setResetToken(e.target.value)} required />
          </div>

          <div>
            <Label htmlFor="password">New password</Label>
            <Input id="password" type="password" className="mt-1" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={6} />
          </div>

          <div>
            <Label htmlFor="confirm">Confirm password</Label>
            <Input id="confirm" type="password" className="mt-1" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={6} />
          </div>

          <Button type="submit" className="w-full gradient-primary text-white" disabled={loading || !tokenPresent}>
            {loading ? "Updating..." : "Update password"}
          </Button>
        </form>

        <div className="text-sm text-[#64748B]">
          Back to <Link className="text-[#3B82F6] hover:underline" href="/login">login</Link>
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
