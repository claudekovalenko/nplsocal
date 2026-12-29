import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * How this browser puts the app on a home screen:
 *  - 'button'   it hands us a prompt, so one tap does it (Chrome, Edge, Samsung)
 *  - 'ios'      only by hand, from the Share menu
 *  - 'menu'     only by hand, from the browser menu (Firefox on Android)
 *  - 'in-app'   it cannot: the page is open inside another app's browser
 *  - null       no way to install, or already installed
 */
export type InstallWay = 'button' | 'ios' | 'menu' | 'in-app' | null;

const HIDDEN_UNTIL = 'npl:install-hidden-until';
const INSTALLED = 'npl:installed';
const WEEK = 7 * 24 * 60 * 60 * 1000;

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {}
};

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as unknown as { standalone?: boolean }).standalone === true;

function wayByHand(): InstallWay {
  const ua = navigator.userAgent;
  // An iPad says it is a Mac; the touch screen gives it away.
  const ios = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  const android = /android/i.test(ua);
  if ((ios || android) && /FBAN|FBAV|Instagram|Line\/|; wv\)/.test(ua)) return 'in-app';
  if (ios) return 'ios';
  // Other Android browsers offer the prompt, and stay quiet once installed.
  if (android && /firefox/i.test(ua)) return 'menu';
  return null;
}

export function useInstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(() => isStandalone() || read(INSTALLED) === '1');
  const [hidden, setHidden] = useState(() => Number(read(HIDDEN_UNTIL) ?? 0) > Date.now());

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      // Browsers only offer this when the app is not there, so it was removed.
      setInstalled(false);
      try {
        localStorage.removeItem(INSTALLED);
      } catch {}
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
      write(INSTALLED, '1');
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  /** Out of the way for a week, then offered again. */
  const hide = useCallback(() => {
    setHidden(true);
    write(HIDDEN_UNTIL, String(Date.now() + WEEK));
  }, []);

  const install = useCallback(async () => {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    // The browser's prompt can only be used once, whatever they answered.
    setDeferred(null);
    if (outcome === 'accepted') setInstalled(true);
    else hide();
  }, [deferred, hide]);

  const way: InstallWay = installed || hidden ? null : deferred ? 'button' : wayByHand();
  return { way, install, hide };
}
