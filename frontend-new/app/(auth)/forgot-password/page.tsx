"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authService } from "@/lib/services/auth.service";
import { toast } from "sonner";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetToken, setResetToken] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      const resp = await authService.forgotPassword(email);
      setResetToken(resp.resetToken ?? null);
      toast.success("If the email exists, a reset link will be sent.");
    } catch (error: any) {
      console.error("Forgot password failed:", error);
      toast.error(error.response?.data?.message || "Failed to request reset");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-8">
      <div className="w-full max-w-md space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Reset your password</h1>
          <p className="mt-1 text-sm text-[#64748B]">Enter your email and we’ll send a reset link.</p>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" className="mt-1" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>

          <Button type="submit" className="w-full gradient-primary text-white" disabled={loading}>
            {loading ? "Requesting..." : "Send reset link"}
          </Button>
        </form>

        {resetToken ? (
          <div className="rounded-xl border p-4 bg-[#F8FAFC]">
            <div className="text-sm font-medium">Dev token</div>
            <div className="mt-1 text-xs text-[#64748B] break-all">{resetToken}</div>
            <Link
              className="mt-3 inline-block text-sm text-[#3B82F6] hover:underline"
              href={`/reset-password?token=${encodeURIComponent(resetToken)}`}
            >
              Open reset page
            </Link>
          </div>
        ) : null}

        <div className="text-sm text-[#64748B]">
          Back to <Link className="text-[#3B82F6] hover:underline" href="/login">login</Link>
        </div>
      </div>
    </div>
  );
}

