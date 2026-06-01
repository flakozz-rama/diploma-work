"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authService } from "@/lib/services/auth.service";
import { toast } from "sonner";
import { useI18n } from "@/contexts/I18nContext";
import { Eye, EyeOff } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const tokenFromQuery = params.get("token") || "";
  const { t } = useI18n();

  const [resetToken, setResetToken] = useState(tokenFromQuery);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const tokenPresent = useMemo(() => resetToken.trim().length > 0, [resetToken]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (newPassword !== confirmPassword) {
      const msg = t("auth.passwords_no_match");
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }
    try {
      setLoading(true);
      await authService.resetPassword(resetToken.trim(), newPassword);
      toast.success(t("auth.reset.success"));
      router.push("/login");
    } catch (error: any) {
      console.error("Reset password failed:", error);
      const msg = error.response?.data?.message || t("auth.reset.error");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-8">
      <div className="w-full max-w-md space-y-6">
        <div>
          <h1 className="text-3xl font-bold">{t("auth.reset.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("auth.reset.subtitle")}</p>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <Label htmlFor="token">{t("auth.reset.token")}</Label>
            <Input id="token" className="mt-1" value={resetToken} onChange={(e) => setResetToken(e.target.value)} required />
          </div>

          <div>
            <Label htmlFor="password">{t("auth.reset.new_password")}</Label>
            <div className="relative mt-1">
              <Input
                id="password"
                type={showNewPassword ? "text" : "password"}
                className="pr-10"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                onKeyDown={(e) => setCapsLockOn(e.getModifierState?.("CapsLock") ?? false)}
                onKeyUp={(e) => setCapsLockOn(e.getModifierState?.("CapsLock") ?? false)}
                onBlur={() => setCapsLockOn(false)}
                autoComplete="new-password"
                aria-invalid={errorMessage ? true : undefined}
                required
                minLength={6}
              />
              <button
                type="button"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                onClick={() => setShowNewPassword((v) => !v)}
                aria-label={showNewPassword ? t("auth.password.hide") : t("auth.password.show")}
              >
                {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {capsLockOn && (
              <p className="mt-1 text-xs text-muted-foreground">{t("auth.password.caps_lock")}</p>
            )}
          </div>

          <div>
            <Label htmlFor="confirm">{t("auth.reset.confirm_password")}</Label>
            <div className="relative mt-1">
              <Input
                id="confirm"
                type={showConfirmPassword ? "text" : "password"}
                className="pr-10"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                onKeyDown={(e) => setCapsLockOn(e.getModifierState?.("CapsLock") ?? false)}
                onKeyUp={(e) => setCapsLockOn(e.getModifierState?.("CapsLock") ?? false)}
                onBlur={() => setCapsLockOn(false)}
                autoComplete="new-password"
                aria-invalid={errorMessage ? true : undefined}
                required
                minLength={6}
              />
              <button
                type="button"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                onClick={() => setShowConfirmPassword((v) => !v)}
                aria-label={showConfirmPassword ? t("auth.password.hide") : t("auth.password.show")}
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <Button type="submit" className="w-full gradient-primary text-white" disabled={loading || !tokenPresent}>
            {loading ? t("auth.reset.loading") : t("auth.reset.cta")}
          </Button>
        </form>

        {errorMessage && (
          <Alert variant="destructive">
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        <div className="text-sm text-muted-foreground">
          {t("auth.back_to")} <Link className="text-primary hover:underline" href="/login">{t("auth.login.link")}</Link>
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
