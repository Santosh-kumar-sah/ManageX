import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/api/AuthContext';
import { apiClient } from '@/api/client';
import { Alert } from '@/components/ui/Alert';

type Category = 'account_access' | 'product_help' | 'technical_issue' | 'event_report';

export function PlatformSupportPage() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const [available, setAvailable] = useState<boolean | null>(null);
  const [category, setCategory] = useState<Category>(params.get('category') === 'event_report' ? 'event_report' : 'product_help');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [replyEmail, setReplyEmail] = useState(user?.email || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reference, setReference] = useState('');
  const helpPath = pathname.startsWith('/events') ? '/events/help' : pathname.startsWith('/app') ? '/app/help' : '/help';
  const eventId = params.get('eventId');

  useEffect(() => { if (user?.email) setReplyEmail(user.email); }, [user?.email]);
  useEffect(() => {
    let active = true;
    apiClient<{ platformAvailable: boolean }>('/support/status')
      .then((response) => { if (active) setAvailable(Boolean(response.data?.platformAvailable)); })
      .catch(() => { if (active) { setAvailable(false); setError('Support availability could not be checked. Please try again later.'); } });
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !available) return;
    setBusy(true); setError('');
    try {
      const response = await apiClient<{ reference: string }>('/support/requests', {
        method: 'POST',
        body: JSON.stringify({ category, subject: subject.trim(), message: message.trim(), replyEmail: replyEmail.trim(),
          pagePath: window.location.pathname, ...(eventId && /^[0-9a-f-]{36}$/i.test(eventId) ? { eventId } : {}) }),
      });
      setReference(response.data?.reference || 'Sent');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Your message could not be sent. Please try again.'); }
    finally { setBusy(false); }
  }

  return <div className="mx-auto max-w-2xl px-4 py-10 sm:px-8">
    <Link to={helpPath} className="text-sm font-semibold text-brand-700 hover:underline">← Help Centre</Link>
    <h1 className="mt-5 text-3xl font-semibold text-slate-900">Contact ManageX</h1>
    <p className="mt-2 text-slate-600">Use this for account access, platform issues or reporting an event. For event rules or schedules, contact its organiser from the event page.</p>
    {reference ? <Alert className="mt-6" variant="success" title="Message sent">Keep reference {reference} for your records. We will reply by email.</Alert> : <>
      {error && <Alert className="mt-6" variant="error">{error}</Alert>}
      {available === false && <Alert className="mt-6" variant="warning">ManageX email support is currently unavailable. Please check the Help Centre and try again later.</Alert>}
      {available === null && <p role="status" className="mt-6 text-sm text-slate-600">Checking support availability…</p>}
      <form onSubmit={submit} className="mt-6 space-y-5 rounded-xl border border-slate-200 bg-white p-6">
        <label className="block text-sm font-semibold text-slate-800">What do you need help with?
          <select value={category} onChange={(event) => setCategory(event.target.value as Category)} disabled={busy || !available}
            className="mt-2 block w-full rounded-md border border-slate-300 bg-white p-3 font-normal">
            <option value="account_access">Account access</option><option value="product_help">Using ManageX</option>
            <option value="technical_issue">Technical issue</option><option value="event_report">Report an event</option>
          </select>
        </label>
        <label className="block text-sm font-semibold text-slate-800">Your email
          <input type="email" required maxLength={254} value={replyEmail} onChange={(event) => setReplyEmail(event.target.value)} disabled={busy || !available || Boolean(user)}
            className="mt-2 block w-full rounded-md border border-slate-300 p-3 font-normal" />
        </label>
        <label className="block text-sm font-semibold text-slate-800">Subject
          <input required minLength={5} maxLength={120} value={subject} onChange={(event) => setSubject(event.target.value)} disabled={busy || !available}
            className="mt-2 block w-full rounded-md border border-slate-300 p-3 font-normal" />
        </label>
        <label className="block text-sm font-semibold text-slate-800">Tell us what happened
          <textarea required minLength={20} maxLength={4000} rows={7} value={message} onChange={(event) => setMessage(event.target.value)} disabled={busy || !available}
            className="mt-2 block w-full rounded-md border border-slate-300 p-3 font-normal" />
        </label>
        <p className="text-xs text-slate-600">Please do not include passwords, sign-in links or payment details.</p>
        <button type="submit" disabled={busy || !available} className="rounded-md bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{busy ? 'Sending…' : 'Send message'}</button>
      </form>
    </>}
  </div>;
}
