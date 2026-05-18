"use client";

import { User } from "lucide-react";
import { Button } from "./ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { profileApi } from "@/lib/api";
import { getApiBaseUrl } from "@/lib/config";

export function Header() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const apiBaseUrl = useMemo(() => getApiBaseUrl(), []);

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  useEffect(() => {
    let cancelled = false;

    const loadProfile = async () => {
      if (!user) {
        setAvatarUrl(null);
        return;
      }

      try {
        const profile = await profileApi.getMyProfile();
        if (!cancelled) setAvatarUrl(profile.avatarUrl ?? null);
      } catch {
        // If profile fetch fails, just fall back to generated avatar.
        if (!cancelled) setAvatarUrl(null);
      }
    };

    loadProfile();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const getInitials = () => {
    if (!user?.email) return 'U';
    return user.email.substring(0, 2).toUpperCase();
  };

  const resolvedAvatarSrc = useMemo(() => {
    if (avatarUrl && avatarUrl.trim().length > 0) {
      const v = avatarUrl.trim();
      if (v.startsWith("http://") || v.startsWith("https://")) return v;
      if (v.startsWith("/")) return `${apiBaseUrl}${v}`;
      return `${apiBaseUrl}/${v}`;
    }
    if (user?.email) {
      return `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.email}`;
    }
    return undefined;
  }, [apiBaseUrl, avatarUrl, user?.email]);

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
      <div className="flex h-16 items-center justify-end px-4 md:px-6">
        <div className="flex items-center gap-2 md:gap-4">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="relative h-10 w-10 rounded-full hover:ring-2 hover:ring-[#3B82F6]/20 transition-all">
                <Avatar>
                  <AvatarImage src={resolvedAvatarSrc} />
                  <AvatarFallback className="bg-gradient-to-br from-[#3B82F6] to-[#22D3EE] text-white font-medium">
                    {getInitials()}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none">Account</p>
                  <p className="text-xs leading-none text-muted-foreground truncate">
                    {user?.email || 'user@example.com'}
                  </p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/profile" className="cursor-pointer">
                  <User className="mr-2 h-4 w-4" />
                  Profile & Settings
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout} className="text-[#EF4444] cursor-pointer focus:text-[#EF4444]">
                Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
