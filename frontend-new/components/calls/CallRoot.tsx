"use client";

import type { ReactNode } from "react";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { CallProvider } from "@/contexts/CallContext";
import { FloatingCallWidget } from "@/components/calls/FloatingCallWidget";
import { addNavigationListener } from "@/lib/navigation";

export function CallRoot({ children }: { children: ReactNode }) {
  const router = useRouter();

  useEffect(() => {
    return addNavigationListener(({ url, replace }) => {
      if (replace) router.replace(url);
      else router.push(url);
    });
  }, [router]);

  return (
    <CallProvider>
      {children}
      <FloatingCallWidget />
    </CallProvider>
  );
}
