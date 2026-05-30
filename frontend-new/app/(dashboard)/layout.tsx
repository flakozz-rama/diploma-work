"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { SidebarProvider, useSidebar } from "@/contexts/SidebarContext";
import { CallProvider } from "@/contexts/CallContext";
import { Header } from "@/components/Header";
import { Sidebar } from "@/components/Sidebar";
import { MobileNav } from "@/components/MobileNav";
import { FloatingCallWidget } from "@/components/calls/FloatingCallWidget";
import { cn } from "@/lib/utils";
import { usePathname } from "next/navigation";

function DashboardContent({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isAuthenticated, loading } = useAuth();
  const { collapsed } = useSidebar();
  const [isMobile, setIsMobile] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 1024);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);

    return () => window.removeEventListener('resize', checkMobile);
  }, []);


  useEffect(() => {
    if (
      !loading &&
      !isAuthenticated &&
      pathname !== "/login"
    ) {
      router.replace("/login");
    }
  }, [isAuthenticated, loading, pathname, router]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent mx-auto mb-4" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex h-screen items-center justify-center">
        Redirecting...
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Desktop Sidebar */}
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      {/* Desktop Header - full width, fixed */}
      <div className={cn(
        "hidden lg:block fixed top-0 right-0 z-30 transition-all duration-300",
        collapsed ? "left-16" : "left-64"
      )}>
        <Header />
      </div>

      <div className={cn(
        "flex flex-1 flex-col overflow-hidden transition-all duration-300",
        !isMobile && (collapsed ? "lg:ml-16" : "lg:ml-64"),
        !isMobile && "lg:mt-16" // Add margin-top for fixed header
      )}>

        {/* Mobile Header */}
        <div className="lg:hidden sticky top-0 z-40 bg-white border-b border-gray-200 px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#3B82F6] to-[#22D3EE] flex items-center justify-center">
                <span className="text-white font-bold text-sm">AI</span>
              </div>
              <span className="font-semibold text-lg">AI Gym Pro</span>
            </div>
          </div>
        </div>

        <main className={cn(
          "flex-1 overflow-y-auto bg-gray-50/50",
          isMobile && "pb-20" // Add padding for mobile nav
        )}>
          <div className="container mx-auto px-4 py-4 md:py-6 lg:px-8 max-w-7xl">
            {children}
          </div>
        </main>

        {/* Mobile Bottom Navigation */}
        {isMobile && <MobileNav />}
      </div>

      <FloatingCallWidget />
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider>
      <CallProvider>
        <DashboardContent>{children}</DashboardContent>
      </CallProvider>
    </SidebarProvider>
  );
}
