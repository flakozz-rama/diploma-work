"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import Link from "next/link";
import { loadGoogleIdentityScript, type GoogleCredentialResponse } from "@/lib/googleIdentity";
import { loadAppleIdScript } from "@/lib/appleId";
import { useI18n } from "@/contexts/I18nContext";
import { Eye, EyeOff } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function RegisterPage() {
  const router = useRouter();
  const { register, loginWithGoogle, loginWithApple } = useAuth();
  const { t } = useI18n();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [appleLoading, setAppleLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (password !== confirmPassword) {
      setErrorMessage(t("auth.passwords_no_match"));
      return;
    }
    setLoading(true);
    try {
      await register(email, password, firstName, lastName);
      router.push("/dashboard");
    } catch (error: any) {
      console.error("Registration failed:", error);
      setErrorMessage(error?.response?.data?.message || t("auth.register.error"));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleRegister = async () => {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId) {
      console.error("NEXT_PUBLIC_GOOGLE_CLIENT_ID is not set");
      return;
    }
    try {
      setGoogleLoading(true);
      await loadGoogleIdentityScript();

      await new Promise<void>((resolve, reject) => {
        const google = (window as any).google;
        if (!google?.accounts?.id) {
          reject(new Error("Google Identity not available"));
          return;
        }

        google.accounts.id.initialize({
          client_id: clientId,
          callback: async (resp: GoogleCredentialResponse) => {
            try {
              await loginWithGoogle(resp.credential);
              router.push("/dashboard");
              resolve();
            } catch (e) {
              reject(e);
            }
          },
        });

        google.accounts.id.prompt((notification: any) => {
          if (notification.isNotDisplayed?.() || notification.isSkippedMoment?.()) {
            reject(new Error("Google prompt not displayed"));
          }
        });
      });
    } catch (error) {
      console.error("Google register failed:", error);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleAppleRegister = async () => {
    const clientId = process.env.NEXT_PUBLIC_APPLE_CLIENT_ID;
    if (!clientId) {
      console.error("NEXT_PUBLIC_APPLE_CLIENT_ID is not set");
      return;
    }
    try {
      setAppleLoading(true);
      await loadAppleIdScript();
      const AppleID = (window as any).AppleID;
      if (!AppleID?.auth) {
        throw new Error("AppleID not available");
      }

      AppleID.auth.init({
        clientId,
        scope: "name email",
        redirectURI: window.location.origin + "/register",
        usePopup: true,
      });

      const response = await AppleID.auth.signIn();
      const identityToken = response?.authorization?.id_token;
      if (!identityToken) {
        throw new Error("Missing Apple identity token");
      }
      await loginWithApple(identityToken);
      router.push("/dashboard");
    } catch (error) {
      console.error("Apple register failed:", error);
    } finally {
      setAppleLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left side - Form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md space-y-8">
          <div className="text-center">
            <div className="inline-flex items-center gap-2 mb-4">
              <div className="w-12 h-12 rounded-xl gradient-primary flex items-center justify-center">
                <span className="text-white text-2xl font-bold">AI</span>
              </div>
            </div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-[#3B82F6] to-[#22D3EE] bg-clip-text text-transparent">
              {t("app.name")}
            </h1>
            <p className="mt-2 text-[#64748B]">
              {t("auth.register.subtitle")}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="firstName">{t("auth.first_name")}</Label>
                  <Input
                    id="firstName"
                    type="text"
                    placeholder={t("auth.first_name_placeholder")}
                    value={firstName}
                    onChange={(e) => {
                      setFirstName(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    className="mt-1"
                    autoComplete="given-name"
                  />
                </div>
                <div>
                  <Label htmlFor="lastName">{t("auth.last_name")}</Label>
                  <Input
                    id="lastName"
                    type="text"
                    placeholder={t("auth.last_name_placeholder")}
                    value={lastName}
                    onChange={(e) => {
                      setLastName(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    className="mt-1"
                    autoComplete="family-name"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="email">{t("auth.email")}</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder={t("auth.email_placeholder")}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  className="mt-1"
                  autoComplete="email"
                  required
                />
              </div>

              <div>
                <Label htmlFor="password">{t("auth.password")}</Label>
                <div className="relative mt-1">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    onKeyDown={(e) => setCapsLockOn(e.getModifierState?.("CapsLock") ?? false)}
                    onKeyUp={(e) => setCapsLockOn(e.getModifierState?.("CapsLock") ?? false)}
                    onBlur={() => setCapsLockOn(false)}
                    className="pr-10"
                    autoComplete="new-password"
                    aria-invalid={errorMessage ? true : undefined}
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? t("auth.password.hide") : t("auth.password.show")}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {capsLockOn && (
                  <p className="mt-1 text-xs text-muted-foreground">{t("auth.password.caps_lock")}</p>
                )}
              </div>

              <div>
                <Label htmlFor="confirmPassword">{t("auth.confirm_password")}</Label>
                <div className="relative mt-1">
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    onKeyDown={(e) => setCapsLockOn(e.getModifierState?.("CapsLock") ?? false)}
                    onKeyUp={(e) => setCapsLockOn(e.getModifierState?.("CapsLock") ?? false)}
                    onBlur={() => setCapsLockOn(false)}
                    className="pr-10"
                    autoComplete="new-password"
                    aria-invalid={errorMessage ? true : undefined}
                    required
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
            </div>

            {errorMessage && (
              <Alert variant="destructive">
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
            )}

            <Button type="submit" className="w-full gradient-primary text-white" disabled={loading}>
              {loading ? t("auth.register.loading") : t("auth.register.cta")}
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-background text-muted-foreground">{t("auth.or_continue_with")}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Button type="button" variant="outline" className="w-full" onClick={() => void handleGoogleRegister()} disabled={googleLoading}>
                <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                {googleLoading ? t("common.loading") : t("auth.provider.google")}
              </Button>
              <Button type="button" variant="outline" className="w-full" onClick={() => void handleAppleRegister()} disabled={appleLoading}>
                <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
                </svg>
                {appleLoading ? t("common.loading") : t("auth.provider.apple")}
              </Button>
            </div>

            <div className="text-center">
              <Link href="/login" className="text-sm text-[#64748B]">
                {t("auth.have_account")}{" "}
                <span className="text-primary font-medium">{t("auth.login.link")}</span>
              </Link>
            </div>
          </form>
        </div>
      </div>

      {/* Right side - Image */}
      <div className="hidden lg:flex flex-1 relative">
        <ImageWithFallback
          src="https://images.unsplash.com/photo-1744551472726-24a3eb12e82a?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxneW0lMjBmaXRuZXNzJTIwbW9kZXJufGVufDF8fHx8MTc1OTgxOTAyNnww&ixlib=rb-4.1.0&q=80&w=1080"
          alt="Gym background"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 gradient-overlay flex items-center justify-center">
          <div className="text-center text-white p-8 max-w-lg">
            <h2 className="text-4xl font-bold mb-4">{t("auth.register.hero_title")}</h2>
            <p className="text-lg opacity-90">
              {t("auth.register.hero_subtitle")}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
