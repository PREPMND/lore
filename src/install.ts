import { useSyncExternalStore } from 'react';

/**
 * Installing the web app ("download" on phones and desktops). Browsers that support it (Chrome, Edge, Samsung, Android)
 * fire `beforeinstallprompt`; we keep it and show our own button, and the browser shows its own trusted install dialog.
 * Nothing is downloaded from us: no APK or EXE, so nothing for antivirus or the OS to flag. iPhone uses Add to Home Screen.
 */
type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
let deferred: Prompt | null = null;
const subs = new Set<() => void>();
const ping = () => subs.forEach((f) => f());

if (typeof window !== 'undefined') {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as Prompt; ping(); });
  addEventListener('appinstalled', () => { deferred = null; ping(); });
  // the service worker only makes the app installable and shows an offline notice; it never caches data
  if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

export const isInstalled = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || !!(navigator as { standalone?: boolean }).standalone;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Whether our install button can open the browser's install dialog right now. */
export const useCanInstall = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => !!deferred, () => false);

export async function install(): Promise<boolean> {
  if (!deferred) return false;
  await deferred.prompt();
  const { outcome } = await deferred.userChoice;
  deferred = null; ping();
  return outcome === 'accepted';
}
