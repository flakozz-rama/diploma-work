"use client";

import { Home, Apple, Dumbbell, MessageSquare, User, Users, Shield, Headphones, ChevronLeft, ChevronRight, Camera, TrendingUp } from "lucide-react";
import { cn } from "./ui/utils";
import { Button } from "./ui/button";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useSidebar } from "@/contexts/SidebarContext";

export function Sidebar() {
  const { collapsed, setCollapsed } = useSidebar();
  const pathname = usePathname();
  const { user } = useAuth();

  const getUserMenuItems = () => {
    const userRole = user?.roles?.[0]?.toLowerCase() || 'user';

    const items = [
      { id: 'dashboard', label: 'Dashboard', icon: Home, href: '/dashboard' },
      { id: 'ai-camera', label: 'AI Camera', icon: Camera, href: '/ai-camera' },
      { id: 'workouts', label: 'Workouts', icon: Dumbbell, href: '/workouts' },
      { id: 'progress', label: 'Progress', icon: TrendingUp, href: '/progress' },
      { id: 'nutrition', label: 'Nutrition', icon: Apple, href: '/nutrition' },
      { id: 'consultations', label: 'Consultations', icon: MessageSquare, href: '/consultations' },
      { id: 'profile', label: 'Profile', icon: User, href: '/profile' },
    ];

    if (userRole === 'coach') {
      return [
        { id: 'coach-dashboard', label: 'Coach Dashboard', icon: Dumbbell, href: '/coach-dashboard' },
        { id: 'consultations', label: 'Consultations', icon: MessageSquare, href: '/consultations' },
        { id: 'profile', label: 'Profile', icon: User, href: '/profile' },
      ];
    }

    if (userRole === 'admin') {
      return [
        { id: 'admin-users', label: 'User Management', icon: Users, href: '/admin-users' },
        { id: 'admin-content', label: 'Content Moderation', icon: Shield, href: '/admin-content' },
        { id: 'profile', label: 'Profile', icon: User, href: '/profile' },
      ];
    }

    if (userRole === 'support') {
      return [
        { id: 'support-dashboard', label: 'Support Tickets', icon: Headphones, href: '/support-dashboard' },
        { id: 'profile', label: 'Profile', icon: User, href: '/profile' },
      ];
    }

    return items;
  };

  const menuItems = getUserMenuItems();

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 h-screen bg-white border-r transition-all duration-300 z-40 shadow-sm",
        collapsed ? "w-16" : "w-64"
      )}
    >
      <div className="flex flex-col h-full">
        {/* Logo Section */}
        <div className={cn(
          "h-16 border-b flex items-center transition-all duration-300",
          collapsed ? "justify-center px-2" : "px-4"
        )}>
          <Link href="/dashboard" className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity">
            <div className="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center shadow-sm flex-shrink-0">
              <span className="text-white text-xl font-bold">AI</span>
            </div>
            {!collapsed && (
              <span className="text-xl font-bold bg-gradient-to-r from-[#3B82F6] to-[#22D3EE] bg-clip-text text-transparent whitespace-nowrap">
                AI Gym Pro
              </span>
            )}
          </Link>
        </div>

        <div className="flex-1 py-4 overflow-y-auto">
          <nav className="space-y-1 px-2">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;

              return (
                <Link key={item.id} href={item.href}>
                  <Button
                    variant={isActive ? "default" : "ghost"}
                    className={cn(
                      "w-full justify-start gap-3 transition-all h-11",
                      isActive && "gradient-primary text-white hover:opacity-90 shadow-md",
                      !isActive && "hover:bg-[#F1F5F9] text-gray-700",
                      collapsed && "justify-center px-0"
                    )}
                  >
                    <Icon className={cn("h-5 w-5 flex-shrink-0", isActive && "drop-shadow")} />
                    {!collapsed && <span className="font-medium">{item.label}</span>}
                  </Button>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t bg-gray-50/50">
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-center hover:bg-white text-gray-600 transition-colors"
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4 mr-2" />
                <span className="text-sm">Collapse</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </aside>
  );
}
