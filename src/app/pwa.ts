/** Service worker registration with a gentle "new version" toast (never force-reload mid-game). */
import { bus } from '../core/events';

let applyUpdate: ((reload?: boolean) => Promise<void>) | null = null;

export async function registerPwa(): Promise<void> {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  const { registerSW } = await import('virtual:pwa-register');
  applyUpdate = registerSW({
    immediate: true,
    onNeedRefresh() { bus.emit('app:update-ready'); },
    onOfflineReady() { /* everything precached: the game now runs in airplane mode */ },
  });
  // the new version took over (it skips waiting): offer a restart; the next start uses it anyway
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) bus.emit('app:update-ready'); });
}

let restarting = false;
/** Activate the waiting version and reload. If the hand-over stalls (it can on iOS), reload anyway. */
export function restartToUpdate(): void {
  if (restarting) return;
  restarting = true;
  void applyUpdate?.(true);
  setTimeout(() => location.reload(), 2500);
}

/**
 * Self-check (owner report: an iPad kept coming back to an old copy). Ask the server which
 * build is current — `version.ver` is not precached, so this always goes to the network — and
 * if it isn't this one, drop the service worker and its caches and reload. Saves live in
 * localStorage / IndexedDB and are untouched. Offline: nothing happens.
 */
export async function checkForUpdate(auto = false): Promise<'current' | 'updating' | 'offline'> {
  let latest = '';
  try {
    const r = await fetch(import.meta.env.BASE_URL + 'version.ver?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return 'offline';
    latest = (await r.text()).trim();
  } catch { return 'offline'; }
  if (!latest || latest === __BUILD__) return 'current';
  // never loop: an automatic refresh is tried once per build per session
  if (auto) {
    try { if (sessionStorage.getItem('hotaru.refreshed') === latest) return 'current'; sessionStorage.setItem('hotaru.refreshed', latest); } catch { /* fine */ }
  }
  await hardRefresh();
  return 'updating';
}

async function hardRefresh(): Promise<void> {
  try {
    const regs = (await navigator.serviceWorker?.getRegistrations()) ?? [];
    await Promise.all(regs.map((r) => r.unregister()));
  } catch { /* fine */ }
  try {
    if ('caches' in window) await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
  } catch { /* fine */ }
  const u = new URL(location.href);
  u.searchParams.set('v', String(Date.now()));
  location.replace(u.toString());
}
