"use client";

import { AICamera } from "@/components/pages/AICamera";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function AICameraPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const roles = (user?.roles ?? []).map((r) => String(r).toUpperCase());
    const isStaff = roles.includes("COACH") || roles.includes("SUPPORT") || roles.includes("ADMIN");
    if (isStaff) {
      router.replace("/dashboard");
    }
  }, [loading, router, user?.roles]);

  if (loading) return null;

  const roles = (user?.roles ?? []).map((r) => String(r).toUpperCase());
  const isStaff = roles.includes("COACH") || roles.includes("SUPPORT") || roles.includes("ADMIN");
  if (isStaff) return null;

  return <AICamera />;
}
