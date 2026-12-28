import { useState, type FormEvent } from 'react';
import { Copy, Mail, Phone, UserPlus } from 'lucide-react';
import { followUp } from '@/content/push';
import { quickFollowUpMessage, saveFollowUp, type QuickFollowUp as Entry } from '@/lib/followUpStore';
import { uid } from '@/lib/pushStore';
import { todayPacific } from '@/lib/format';
import { LIMITS } from '@/lib/limits';

/** The same remembered name the report form uses, so the reporter types it once. */
const WHO = 'npl:reporter';
const saved = () => {
  try {
    const w = JSON.parse(localStorage.getItem(WHO) ?? '{}');
    return { name: String(w.reporter ?? ''), team: String(w.area ?? '') };
  } catch {
    return { name: '', team: '' };
  }
};

const empty = (foundBy = ''): Entry => ({ name: '', phone: '', note: '', foundBy });

/**
 * Name and phone number of someone who wants a follow-up, nothing more. Who sent it
 * comes from the name remembered by the report form, when there is one.
 * Send saves it to the tracker (which counts it and never shows who it is) and
 * opens the phone's email app with it written out for the follow-up team.
 *
 * `eventFor` files it under the push on push days and under the ongoing field
 * work otherwise, like reports.
 */
export default function QuickFollowUp({ eventFor }: { eventFor: (day: string) => string }) {
  const [form, setForm] = useState<Entry>(() => empty(saved().name));
  const [opened, setOpened] = useState(false);
  const [queued, setQueued] = useState(false);
  const [copied, setCopied] = useState(false);
  const set = <K extends keyof Entry>(k: K, v: Entry[K]) => setForm((f) => ({ ...f, [k]: v }));
  const message = quickFollowUpMessage(form);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const day = todayPacific();
    // Save in the background; the email opens straight away, while the tap still counts as one.
    saveFollowUp({
      id: uid(),
      event_id: eventFor(day),
      day,
      name: form.name.trim(),
      phone: form.phone.trim(),
      found_by: form.foundBy.trim(),
      team: saved().team,
    }).then((r) => setQueued(r.queued));
    window.location.href = message.mailto;
    setOpened(true);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${message.subject}\n\n${message.body}`);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  if (opened) {
    return (
      <div className="card p-6 text-center md:p-8">
        <Mail className="mx-auto h-8 w-8 text-accent" strokeWidth={1.5} />
        <h3 className="mt-4 text-2xl">Saved. Now hit send in your email.</h3>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">
          {queued ? 'No signal right now: it is saved on your phone and goes to the tracker by itself later. ' : 'It is counted in the tracker. '}
          Your email app opened with it written out to {followUp.sendTo} for the follow-up team.
        </p>
        <pre className="mx-auto mt-6 max-w-md whitespace-pre-wrap rounded-xl border border-line bg-bg p-4 text-left text-xs leading-relaxed text-muted">
          {message.body}
        </pre>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a href={message.mailto} className="btn-secondary">
            <Mail className="h-4 w-4" /> Open email again
          </a>
          <button type="button" onClick={copy} className="btn-secondary">
            <Copy className="h-4 w-4" /> {copied ? 'Copied' : 'Copy message'}
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setForm(empty(form.foundBy));
              setOpened(false);
              setQueued(false);
              setCopied(false);
            }}
          >
            <UserPlus className="h-4 w-4" /> Add another person
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card space-y-5 p-6 md:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm">Their name</span>
          <input
            className="field mt-1.5"
            autoComplete="off"
            maxLength={LIMITS.name}
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
          />
        </label>
        <label className="block">
          <span className="flex items-center gap-1.5 text-sm">
            <Phone className="h-3.5 w-3.5 text-accent" /> Their phone number
          </span>
          <input
            type="tel"
            inputMode="tel"
            autoComplete="off"
            required
            placeholder="(555) 555-5555"
            className="field mt-1.5 text-lg"
            maxLength={LIMITS.phone}
            value={form.phone}
            onChange={(e) => set('phone', e.target.value)}
          />
        </label>
      </div>
      <div>
        <button type="submit" className="btn-primary min-w-40">
          <Mail className="h-4 w-4" /> Send follow-up
        </button>
        <p className="mt-2 text-xs text-faint">Opens your email to {followUp.sendTo}. Only add someone who said yes to a call or text.</p>
      </div>
    </form>
  );
}
