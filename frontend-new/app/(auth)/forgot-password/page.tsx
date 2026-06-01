"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authService } from "@/lib/services/auth.service";
import { toast } from "sonner";
import { useI18n } from "@/contexts/I18nContext";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function ForgotPasswordPage() {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setErrorMessage(null);
      const resp = await authService.forgotPassword(email);
      setResetToken(resp.resetToken ?? null);
      toast.success(t("auth.forgot.success"));
    } catch (error: any) {
      console.error("Forgot password failed:", error);
      const msg = error.response?.data?.message || t("auth.forgot.error");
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
          <h1 className="text-3xl font-bold">{t("auth.forgot.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("auth.forgot.subtitle")}</p>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <Label htmlFor="email">{t("auth.email")}</Label>
            <Input
              id="email"
              type="email"
              className="mt-1"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              autoComplete="email"
              aria-invalid={errorMessage ? true : undefined}
              required
            />
          </div>

          {errorMessage && (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          )}

          <Button type="submit" className="w-full gradient-primary text-white" disabled={loading}>
            {loading ? t("auth.forgot.loading") : t("auth.forgot.cta")}
          </Button>
        </form>

        {resetToken ? (
          <div className="rounded-xl border border-border p-4 bg-muted/20">
            <div className="text-sm font-medium">{t("auth.forgot.dev_token")}</div>
            <div className="mt-1 text-xs text-muted-foreground break-all">{resetToken}</div>
            <Link
              className="mt-3 inline-block text-sm text-primary hover:underline"
              href={`/reset-password?token=${encodeURIComponent(resetToken)}`}
            >
              {t("auth.forgot.open_reset")}
            </Link>
          </div>
        ) : null}

        <div className="text-sm text-muted-foreground">
          {t("auth.back_to")} <Link className="text-primary hover:underline" href="/login">{t("auth.login.link")}</Link>
        </div>
      </div>
    </div>
  );
}
