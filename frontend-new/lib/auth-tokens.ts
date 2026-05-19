import { storage } from "@/lib/storage";

export async function getAccessToken(): Promise<string | null> {
  try {
    const stored = await storage.getItem("auth_tokens");
    if (!stored) return null;
    const parsed = JSON.parse(stored);
    return parsed?.accessToken || null;
  } catch {
    return null;
  }
}

