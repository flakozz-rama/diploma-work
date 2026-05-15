import { Capacitor } from "@capacitor/core";
import OneSignal from "onesignal-cordova-plugin";

let initialized = false;

export async function initOneSignal(): Promise<void> {
  if (initialized) return;
  if (typeof window === "undefined") return;

  // Only initialize on native mobile builds.
  if (!Capacitor.isNativePlatform()) return;

  const appId = process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID;
  if (!appId) {
    console.warn("NEXT_PUBLIC_ONESIGNAL_APP_ID is not set");
    return;
  }

  try {
    OneSignal.Debug.setLogLevel(6);
    OneSignal.initialize(appId);
    await OneSignal.Notifications.requestPermission(false);
    initialized = true;
  } catch (error) {
    console.error("Failed to init OneSignal:", error);
  }
}

export async function loginOneSignal(externalUserId: string): Promise<void> {
  await initOneSignal();
  if (!initialized) return;
  try {
    OneSignal.login(externalUserId);
  } catch (error) {
    console.error("OneSignal login failed:", error);
  }
}

export async function logoutOneSignal(): Promise<void> {
  if (!initialized) return;
  try {
    OneSignal.logout();
  } catch (error) {
    // ignore
  }
}

