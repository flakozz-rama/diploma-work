import {
  Apple,
  Camera,
  Dumbbell,
  Headphones,
  Home,
  MessageSquare,
  Shield,
  TrendingUp,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { UserInfo } from "@/lib/services/auth.service";

export type NavItem = {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  /** Group for rendering in "More" menus. */
  section?: "main" | "training" | "work" | "admin";
};

export type AppRole = "admin" | "support" | "coach" | "user";

export function getPrimaryRole(user: UserInfo | null | undefined): AppRole {
  const roles = (user?.roles ?? []).map((r) => r.toLowerCase());
  if (roles.includes("admin")) return "admin";
  if (roles.includes("support")) return "support";
  if (roles.includes("coach")) return "coach";
  return "user";
}

export function getNavItems(user: UserInfo | null | undefined): NavItem[] {
  const role = getPrimaryRole(user);

  if (role === "coach") {
    return [
      { id: "coach-dashboard", label: "Coach", icon: Dumbbell, href: "/coach-dashboard", section: "work" },
      { id: "consultations", label: "Consultations", icon: MessageSquare, href: "/consultations", section: "work" },
      { id: "ai-camera", label: "AI Camera", icon: Camera, href: "/ai-camera", section: "training" },
      { id: "dashboard", label: "Dashboard", icon: Home, href: "/dashboard", section: "main" },
      { id: "profile", label: "Profile", icon: User, href: "/profile", section: "main" },
    ];
  }

  if (role === "admin") {
    return [
      { id: "dashboard", label: "Dashboard", icon: Home, href: "/dashboard", section: "main" },
      { id: "admin-users", label: "Users", icon: Users, href: "/admin-users", section: "admin" },
      { id: "admin-content", label: "Moderation", icon: Shield, href: "/admin-content", section: "admin" },
      { id: "consultations", label: "Consultations", icon: MessageSquare, href: "/consultations", section: "work" },
      { id: "profile", label: "Profile", icon: User, href: "/profile", section: "main" },
    ];
  }

  if (role === "support") {
    return [
      { id: "support-dashboard", label: "Support", icon: Headphones, href: "/support-dashboard", section: "work" },
      { id: "consultations", label: "Consultations", icon: MessageSquare, href: "/consultations", section: "work" },
      { id: "dashboard", label: "Dashboard", icon: Home, href: "/dashboard", section: "main" },
      { id: "profile", label: "Profile", icon: User, href: "/profile", section: "main" },
    ];
  }

  // Default user
  return [
    { id: "dashboard", label: "Dashboard", icon: Home, href: "/dashboard", section: "main" },
    { id: "workouts", label: "Workouts", icon: Dumbbell, href: "/workouts", section: "training" },
    { id: "ai-camera", label: "AI Camera", icon: Camera, href: "/ai-camera", section: "training" },
    { id: "progress", label: "Progress", icon: TrendingUp, href: "/progress", section: "training" },
    { id: "nutrition", label: "Nutrition", icon: Apple, href: "/nutrition", section: "training" },
    { id: "consultations", label: "Consultations", icon: MessageSquare, href: "/consultations", section: "work" },
    { id: "profile", label: "Profile", icon: User, href: "/profile", section: "main" },
  ];
}

function pickUnique<T>(items: T[], key: (x: T) => string): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    const k = key(item);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(item);
  }
  return out;
}

function byHref(items: NavItem[], href: string): NavItem | undefined {
  return items.find((i) => i.href === href);
}

/**
 * Smart "bottom bar" selection:
 * - Keeps role-appropriate default primary pages
 * - Ensures current page is always reachable from the bar (swaps in when needed)
 * - Leaves remaining items for the "More" sheet
 */
export function getMobilePrimaryItems(
  user: UserInfo | null | undefined,
  pathname: string,
): { primary: NavItem[]; secondary: NavItem[] } {
  const items = getNavItems(user);
  const role = getPrimaryRole(user);

  const defaultsByRole: Record<AppRole, string[]> = {
    user: ["/dashboard", "/workouts", "/consultations", "/profile"],
    coach: ["/coach-dashboard", "/consultations", "/dashboard", "/profile"],
    support: ["/support-dashboard", "/consultations", "/dashboard", "/profile"],
    admin: ["/dashboard", "/admin-users", "/admin-content", "/profile"],
  };

  const desired = defaultsByRole[role].map((href) => byHref(items, href)).filter(Boolean) as NavItem[];

  // Prefer making the "active" page visible in bottom bar (even if not default)
  const active =
    items.find((i) => pathname === i.href) ||
    // handle nested routes: keep the closest matching prefix
    items
      .filter((i) => i.href !== "/" && pathname.startsWith(i.href + "/"))
      .sort((a, b) => b.href.length - a.href.length)[0];

  let primary = pickUnique(desired, (i) => i.href);

  if (active && !primary.some((p) => p.href === active.href)) {
    // Replace the 3rd slot (index 2) as a sane default swap target.
    const replaceIndex = Math.min(2, Math.max(0, primary.length - 1));
    primary = primary.map((p, idx) => (idx === replaceIndex ? active : p));
    primary = pickUnique(primary, (i) => i.href);
  }

  primary = primary.slice(0, 4);
  const primaryHrefs = new Set(primary.map((i) => i.href));
  const secondary = items.filter((i) => !primaryHrefs.has(i.href));

  return { primary, secondary };
}
