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
  labelKey: string;
  href: string;
  icon: any;
};

function hasRole(user: UserInfo | null, role: string) {
  const roles = user?.roles ?? [];
  return roles.includes(role) || roles.includes(role.toUpperCase()) || roles.includes(`ROLE_${role.toUpperCase()}`);
}

export function getNavItems(user: UserInfo | null): NavItem[] {
  const items: NavItem[] = [
    { id: "dashboard", labelKey: "nav.dashboard", href: "/dashboard", icon: LayoutDashboard },
    { id: "workouts", labelKey: "nav.workouts", href: "/workouts", icon: ClipboardList },
    { id: "ai-camera", labelKey: "nav.ai_camera", href: "/ai-camera", icon: Camera },
    { id: "progress", labelKey: "nav.progress", href: "/progress", icon: BarChart3 },
    { id: "nutrition", labelKey: "nav.nutrition", href: "/nutrition", icon: Utensils },
    { id: "consultations", labelKey: "nav.consultations", href: "/consultations", icon: Video },
    { id: "profile", labelKey: "nav.profile", href: "/profile", icon: UserIcon },
  ];

  if (hasRole(user, "COACH")) items.push({ id: "coach", labelKey: "nav.coach", href: "/coach-dashboard", icon: MessageCircle });
  if (hasRole(user, "SUPPORT")) items.push({ id: "support", labelKey: "nav.support", href: "/support-dashboard", icon: Shield });
  if (hasRole(user, "ADMIN")) {
    items.push({ id: "admin-users", labelKey: "nav.admin_users", href: "/admin-users", icon: Users });
    items.push({ id: "admin-content", labelKey: "nav.admin_content", href: "/admin-content", icon: Shield });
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
