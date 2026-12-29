import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { WifiOff } from 'lucide-react';
import InstallBar from '@/components/InstallBar';
import { useOnline } from '@/hooks/useOnline';

export default function PwaBanners() {
  const online = useOnline();

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      // A phone app is opened, glanced at and backgrounded, so an hourly timer
      // alone meant people sat on an old build for days. Check whenever the app
      // comes back to the foreground or regains a connection as well.
      const check = () => {
        if (document.visibilityState === 'visible' && navigator.onLine) reg.update();
      };
      const timer = setInterval(check, 30 * 60 * 1000);
      document.addEventListener('visibilitychange', check);
      window.addEventListener('online', check);
      window.addEventListener('focus', check);
      check();
      return () => {
        clearInterval(timer);
        document.removeEventListener('visibilitychange', check);
        window.removeEventListener('online', check);
        window.removeEventListener('focus', check);
      };
    },
  });

  // Apply a new build without waiting for a tap (people sat on stale versions
  // without realising it), but never under someone's thumb: applying reloads
  // the page, and doing that the moment a build landed made the app flash and
  // jump mid-read, mid-form. So wait for the next natural break: the app going
  // to the background, or a move to another page.
  const { pathname } = useLocation();
  const pathAtUpdate = useRef<string | null>(null);
  useEffect(() => {
    if (!needRefresh) return;
    if (pathAtUpdate.current === null) pathAtUpdate.current = pathname;
    if (document.visibilityState === 'hidden' || pathname !== pathAtUpdate.current) {
      updateServiceWorker(true);
      return;
    }
    const onHide = () => document.visibilityState === 'hidden' && updateServiceWorker(true);
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [needRefresh, pathname, updateServiceWorker]);

  // Sits above the tab bar, which grows by the home-indicator inset.
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem_+_env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2 px-4 md:bottom-5">
      {!online && (
        <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-line bg-bg/90 px-4 py-2 text-xs text-muted backdrop-blur-xl">
          <WifiOff className="h-3.5 w-3.5" /> Offline. Saved pages still work.
        </div>
      )}
      {/* The registration form is a link with one job, so nothing else is offered there. */}
      {!pathname.startsWith('/register/') && <InstallBar />}
    </div>
  );
}
