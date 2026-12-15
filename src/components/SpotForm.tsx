import { lazy, Suspense, useState, type FormEvent } from 'react';
import { CheckCircle2, CloudOff, LocateFixed, MapPin } from 'lucide-react';
import { dayLabel, todayPacific } from '@/lib/format';
import { addSpot } from '@/lib/spotsStore';
import { followUp } from '@/content/push';

const PushMap = lazy(() => import('@/components/PushMap'));
// Region lookups live with the map data; load them with the map, not up front.
const mapData = () => import('@/components/PushMap');

// The same box the database checks: Ventura to San Diego, the coast to the desert.
const inSoCal = (lat: number, lon: number) => lat >= 32.5 && lat <= 35.2 && lon >= -119.6 && lon <= -116.0;

/**
 * Add where your team went, in two taps: pick the region, press Add. "Use my
 * location" or the map pins the exact spot if you want; without one the place
 * sits in the middle of its region. No names, no phone numbers.
 */
export default function SpotForm({
  days,
  eventFor,
  onAdded,
}: {
  days: string[];
  eventFor: (day: string) => string;
  onAdded?: () => void;
}) {
  const today = todayPacific();
  const [point, setPoint] = useState<[number, number] | null>(null);
  const [region, setRegion] = useState('');
  const [place, setPlace] = useState('');
  const [day, setDay] = useState(days.includes(today) ? today : days[0]);
  const [showMap, setShowMap] = useState(false);
  const [locating, setLocating] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'queued'>('idle');

  const pin = async (lat: number, lon: number) => {
    if (!inSoCal(lat, lon)) {
      setProblem('That is outside Southern California. Pick the region instead.');
      return;
    }
    setProblem(null);
    setPoint([lat, lon]);
    const r = (await mapData()).regionAt(lat, lon);
    if (r !== 'Other' || !region) setRegion(r);
  };

  const locate = () => {
    if (!('geolocation' in navigator)) {
      setProblem('This phone cannot share its location. Just pick the region.');
      return;
    }
    setLocating(true);
    setProblem(null);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating(false);
        pin(p.coords.latitude, p.coords.longitude);
      },
      (err) => {
        setLocating(false);
        setProblem(
          err.code === err.PERMISSION_DENIED
            ? 'Location is off for this site. Just pick the region — that is enough.'
            : 'Could not find your location just now. Just pick the region — that is enough.',
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    let at = point;
    if (!at && region) at = (await mapData()).regionCenter(region);
    if (!at) {
      setProblem(region === 'Other' ? 'For "Other", use your location or tap the map.' : 'Pick the region you were in.');
      return;
    }
    setState('sending');
    const { queued } = await addSpot({
      eventId: eventFor(day),
      day,
      region: region || 'Other',
      place: place.trim(),
      lat: at[0],
      lon: at[1],
    });
    setState(queued ? 'queued' : 'sent');
    if (!queued) onAdded?.();
  };

  if (state === 'sent' || state === 'queued') {
    return (
      <div className="card p-8 text-center">
        {state === 'sent' ? (
          <CheckCircle2 className="mx-auto h-8 w-8 text-accent" strokeWidth={1.5} />
        ) : (
          <CloudOff className="mx-auto h-8 w-8 text-muted" strokeWidth={1.5} />
        )}
        <h3 className="mt-4 text-2xl">{state === 'sent' ? 'On the map.' : 'Saved on your phone.'}</h3>
        <p className="mt-2 text-sm text-muted">
          {state === 'sent' ? 'Everyone following the push can see it now.' : 'It will go onto the map by itself as soon as it can.'}
        </p>
        <button
          type="button"
          className="btn-secondary mt-6"
          onClick={() => {
            setPoint(null);
            setPlace('');
            setState('idle');
          }}
        >
          Add another place
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card space-y-6 p-6 md:p-8">
      <fieldset>
        <legend className="eyebrow">Region</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {followUp.regions.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={region === r}
              onClick={() => {
                setRegion(r);
                setProblem(null);
              }}
              className={`min-h-10 rounded-full border px-3.5 text-sm transition ${
                region === r ? 'border-fg bg-fg text-bg' : 'border-line-strong text-muted hover:text-fg'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-3">
        <label className="block sm:col-span-2">
          <span className="eyebrow">Name of the place (optional)</span>
          <input
            className="field mt-2"
            value={place}
            maxLength={120}
            onChange={(e) => setPlace(e.target.value)}
            placeholder="e.g. MacArthur Park, Little Saigon Plaza"
          />
        </label>
        <label className="block">
          <span className="eyebrow">Day</span>
          <select className="field mt-2" value={day} onChange={(e) => setDay(e.target.value)}>
            {days.map((d) => (
              <option key={d} value={d}>
                {dayLabel(d)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div>
        <span className="eyebrow">Exact spot (optional)</span>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button type="button" onClick={locate} className="btn-secondary" disabled={locating}>
            <LocateFixed className="h-4 w-4" /> {locating ? 'Finding you…' : 'Use my location'}
          </button>
          <button type="button" onClick={() => setShowMap((v) => !v)} className="btn-secondary" aria-expanded={showMap}>
            <MapPin className="h-4 w-4" /> {showMap ? 'Hide map' : 'Pick on map'}
          </button>
        </div>
        {point && (
          <p className="mt-2 text-sm text-muted">
            Pinned{region ? <> in <span className="text-fg">{region}</span></> : null}.{' '}
            <button type="button" className="underline underline-offset-2 hover:text-fg" onClick={() => setPoint(null)}>
              Remove pin
            </button>
          </p>
        )}
        {showMap && (
          <div className="mt-4">
            <Suspense fallback={<div className="h-[min(52vh,420px)] rounded-xl border border-line" />}>
              <PushMap pick={{ point, onPick: pin }} />
            </Suspense>
          </div>
        )}
      </div>

      {problem && (
        <p role="alert" className="text-sm text-red-400">
          {problem}
        </p>
      )}

      <p className="text-xs text-faint">
        Shown to everyone on the push map, to the nearest block. Never your name or anyone's number.
      </p>
      <button type="submit" className="btn-primary min-w-40" disabled={state === 'sending'}>
        {state === 'sending' ? 'Adding…' : 'Add to the map'}
      </button>
    </form>
  );
}
