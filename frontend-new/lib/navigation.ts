import type { UserInfo } from "@/lib/services/auth.service";
import {
  BarChart3,
  ClipboardList,
  LayoutDashboard,
  MessageCircle,
  Shield,
  User as UserIcon,
  Users,
  Utensils,
  Video,
  Camera,
} from "lucide-react";

export type NavigateEventDetail = {
  url: string;
  replace?: boolean;
};

const NAVIGATE_EVENT = "app:navigate";

export function requestNavigation(url: string, opts?: { replace?: boolean }) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<NavigateEventDetail>(NAVIGATE_EVENT, {
      detail: { url, replace: opts?.replace },
    }),
  );
}

export function addNavigationListener(handler: (detail: NavigateEventDetail) => void) {
  if (typeof window === "undefined") return () => undefined;
  const listener = (ev: Event) => {
    const custom = ev as CustomEvent<NavigateEventDetail>;
    if (!custom.detail?.url) return;
    handler(custom.detail);
  };
  window.addEventListener(NAVIGATE_EVENT, listener);
  return () => window.removeEventListener(NAVIGATE_EVENT, listener);
}

export type NavItem = {
  id: string;
  label: string;
  href: string;
  icon: any;
};

function hasRole(user: UserInfo | null, role: string) {
  const roles = user?.roles ?? [];
  return roles.includes(role) || roles.includes(role.toUpperCase()) || roles.includes(`ROLE_${role.toUpperCase()}`);
}

export function getNavItems(user: UserInfo | null): NavItem[] {
  const items: NavItem[] = [
    { id: "dashboard", label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { id: "workouts", label: "Workouts", href: "/workouts", icon: ClipboardList },
    { id: "ai-camera", label: "AI Camera", href: "/ai-camera", icon: Camera },
    { id: "progress", label: "Progress", href: "/progress", icon: BarChart3 },
    { id: "nutrition", label: "Nutrition", href: "/nutrition", icon: Utensils },
    { id: "consultations", label: "Consultations", href: "/consultations", icon: Video },
    { id: "profile", label: "Profile", href: "/profile", icon: UserIcon },
  ];

  if (hasRole(user, "COACH")) items.push({ id: "coach", label: "Coach", href: "/coach-dashboard", icon: MessageCircle });
  if (hasRole(user, "SUPPORT")) items.push({ id: "support", label: "Support", href: "/support-dashboard", icon: Shield });
  if (hasRole(user, "ADMIN")) {
    items.push({ id: "admin-users", label: "Admin users", href: "/admin-users", icon: Users });
    items.push({ id: "admin-content", label: "Admin content", href: "/admin-content", icon: Shield });
  }

  return items;
}

export function getMobilePrimaryItems(user: UserInfo | null, pathname: string) {
  const all = getNavItems(user);
  const byId = new Map(all.map((i) => [i.id, i]));

  const primaryOrder = ["dashboard", "workouts", "consultations", "profile"];
  const primary = primaryOrder.map((id) => byId.get(id)).filter(Boolean) as NavItem[];

  const primaryHrefs = new Set(primary.map((i) => i.href));
  const secondary = all.filter((i) => !primaryHrefs.has(i.href));

  // If the current page is in secondary, keep primary stable; "More" button already highlights secondary pages.
  // `pathname` is kept for future tweaks; avoid unused var lint by touching it lightly.
  void pathname;

  return { primary, secondary };
}
