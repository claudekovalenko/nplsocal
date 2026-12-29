import { useState } from 'react';
import { ChevronDown, Ellipsis, EllipsisVertical, Share, SquarePlus, X } from 'lucide-react';
import { useInstallPrompt, type InstallWay } from '@/hooks/useInstallPrompt';

const icon = 'mx-0.5 inline h-4 w-4 align-[-0.2em]';

const STEPS: Record<'ios' | 'menu' | 'in-app', React.ReactNode[]> = {
  ios: [
    <>
      Tap Share <Share className={icon} aria-hidden />. If you don't see it, tap <Ellipsis className={icon} aria-label="the three dots" />{' '}
      first.
    </>,
    <>
      Scroll down and tap <b className="font-medium">Add to Home Screen</b> <SquarePlus className={icon} aria-hidden />.
    </>,
    <>
      Tap <b className="font-medium">Add</b>.
    </>,
  ],
  menu: [
    <>
      Tap the menu <EllipsisVertical className={icon} aria-hidden />.
    </>,
    <>
      Tap <b className="font-medium">Install</b> or <b className="font-medium">Add to Home screen</b>.
    </>,
  ],
  'in-app': [
    <>
      Tap the menu <Ellipsis className={icon} aria-hidden /> and choose to open this page in your browser.
    </>,
    <>Then look for this bar again.</>,
  ],
};

/**
 * A small bar at the bottom for people who do not have the app yet. Where the
 * browser can install in one tap it is a button; everywhere else it opens up
 * to show the steps for the phone in their hand. Closing it hides it a week.
 */
export default function InstallBar() {
  const { way, install, hide } = useInstallPrompt();
  if (!way) return null;
  return <Bar way={way} install={install} hide={hide} />;
}

function Bar({ way, install, hide }: { way: NonNullable<InstallWay>; install: () => void; hide: () => void }) {
  const [open, setOpen] = useState(false);
  const steps = way === 'button' ? null : STEPS[way];

  return (
    <section
      aria-label="Get the app"
      className="pointer-events-auto w-full max-w-md rounded-xl border border-line bg-bg/95 shadow-2xl backdrop-blur-xl"
    >
      <div className="flex items-center gap-3 py-2 pl-3 pr-1">
        <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" className="h-9 w-9 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1 text-sm leading-tight">
          <div className="font-medium">Get the NPL app</div>
          <div className="mt-0.5 text-xs text-muted">On your home screen</div>
        </div>
        {steps ? (
          <button
            type="button"
            className="btn-primary !h-11 !px-4 !text-xs"
            aria-expanded={open}
            aria-controls="install-steps"
            onClick={() => setOpen((o) => !o)}
          >
            How <ChevronDown className={`h-4 w-4 transition-transform ${open ? '' : 'rotate-180'}`} aria-hidden />
          </button>
        ) : (
          <button type="button" className="btn-primary !h-11 !px-4 !text-xs" onClick={install}>
            Install
          </button>
        )}
        <button type="button" className="grid h-11 w-10 place-items-center text-muted hover:text-fg" aria-label="Not now" onClick={hide}>
          <X className="h-4 w-4" />
        </button>
      </div>
      {steps && open && (
        <ol id="install-steps" className="space-y-3 border-t border-line px-4 py-4 text-sm">
          {steps.map((step, i) => (
            <li key={i} className="flex gap-3">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-medium text-bg">{i + 1}</span>
              <span className="pt-0.5">{step}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
