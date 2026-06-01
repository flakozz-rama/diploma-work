"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { getMobilePrimaryItems } from "@/lib/navigation";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useI18n } from "@/contexts/I18nContext";

export function MobileNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { t } = useI18n();

  const { primary, secondary } = getMobilePrimaryItems(user, pathname);

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background/85 backdrop-blur lg:hidden safe-area-bottom shadow-[0_-2px_10px_rgba(0,0,0,0.06)]">
      <div className="grid grid-cols-5 h-16">
        {primary.map((item) => {
          const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href + "/"));
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 transition-all duration-200 relative",
                isActive ? "text-primary" : "text-muted-foreground active:bg-muted/40"
              )}
            >
              {isActive && (
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-12 h-1 bg-gradient-to-r from-[#3B82F6] to-[#22D3EE] rounded-b-full" />
              )}
              <Icon className={cn("h-5 w-5 transition-transform", isActive && "scale-110")} />
              <span className={cn("text-xs transition-all", isActive ? "font-semibold" : "font-medium")}>
                {t(item.labelKey)}
              </span>
            </Link>
          );
        })}

        <Sheet>
          <SheetTrigger asChild>
            <button
              type="button"
              className={cn(
                "flex flex-col items-center justify-center gap-1 transition-all duration-200 relative",
                secondary.some((i) => pathname === i.href || (i.href !== "/" && pathname.startsWith(i.href + "/")))
                  ? "text-primary"
                  : "text-muted-foreground active:bg-muted/40"
              )}
            >
              <Menu className="h-5 w-5" />
              <span className="text-xs font-medium">{t("nav.more")}</span>
            </button>
          </SheetTrigger>
          <SheetContent side="bottom" className="p-0">
            <SheetHeader className="border-b">
              <SheetTitle>{t("nav.menu")}</SheetTitle>
            </SheetHeader>
            <div className="p-2">
              <div className="grid grid-cols-2 gap-2">
                {secondary.map((item) => {
                  const isActive = pathname === item.href;
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "flex items-center gap-3 rounded-lg border px-3 py-3 text-sm transition-colors",
                        isActive
                          ? "border-primary/40 bg-primary/10 text-primary"
                          : "border-border bg-card text-card-foreground hover:bg-muted/40 active:bg-muted/50"
                      )}
                    >
                      <Icon className="h-5 w-5" />
                      <span className="font-medium">{t(item.labelKey)}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </nav>
  );
}
