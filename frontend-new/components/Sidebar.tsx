"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "./ui/utils";
import { Button } from "./ui/button";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useSidebar } from "@/contexts/SidebarContext";
import { getNavItems } from "@/lib/navigation";
import { useI18n } from "@/contexts/I18nContext";

export function Sidebar() {
  const { collapsed, setCollapsed } = useSidebar();
  const pathname = usePathname();
  const { user } = useAuth();
  const { t } = useI18n();
  const menuItems = getNavItems(user);

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 h-screen bg-background border-r border-border transition-all duration-300 z-40 shadow-sm",
        collapsed ? "w-16" : "w-64"
      )}
    >
      <div className="flex flex-col h-full">
        {/* Logo Section */}
        <div className={cn(
          "h-16 border-b border-border flex items-center transition-all duration-300",
          collapsed ? "justify-center px-2" : "px-4"
        )}>
          <Link href="/dashboard" className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity">
            <div className="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center shadow-sm flex-shrink-0">
              <span className="text-white text-xl font-bold">AI</span>
            </div>
            {!collapsed && (
              <span className="text-xl font-bold bg-gradient-to-r from-[#3B82F6] to-[#22D3EE] bg-clip-text text-transparent whitespace-nowrap">
                {t("app.name")}
              </span>
            )}
          </Link>
        </div>

        <div className="flex-1 py-4 overflow-y-auto">
          <nav className="space-y-1 px-2">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href + "/"));

              return (
                <Link key={item.id} href={item.href}>
                  <Button
                    variant={isActive ? "default" : "ghost"}
                    className={cn(
                      "w-full justify-start gap-3 transition-all h-11",
                      isActive && "gradient-primary text-white hover:opacity-90 shadow-md",
                      !isActive && "hover:bg-muted text-foreground/80",
                      collapsed && "justify-center px-0"
                    )}
                  >
                    <Icon className={cn("h-5 w-5 flex-shrink-0", isActive && "drop-shadow")} />
                    {!collapsed && <span className="font-medium">{t(item.labelKey)}</span>}
                  </Button>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-border bg-muted/30">
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-center hover:bg-background text-muted-foreground transition-colors"
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4 mr-2" />
                <span className="text-sm">{t("nav.collapse")}</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </aside>
  );
}
