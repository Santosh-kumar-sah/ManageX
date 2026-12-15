import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '@/api/AuthContext';
import { apiClient } from '@/api/client';
import { Alert } from '@/components/ui/Alert';
import { loadEventWithParticipantFallback } from '@/pages/public/participantEventAccess';
import type { EventItem } from '@/types/events';

export function EventContactPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const { isAuthenticated, user } = useAuth();
  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [deliveryAvailable, setDeliveryAvailable] = useState<boolean | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reference, setReference] = useState('');

  useEffect(() => {
    if (!eventId) return;
    let active = true;
    loadEventWithParticipantFallback(eventId, isAuthenticated)
      .then((result) => { if (active) { setEvent(result.event); if (!result.event) setLoadError('This event could not be opened.'); } })
      .catch(() => { if (active) setLoadError('This event could not be opened.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [eventId, isAuthenticated]);

  useEffect(() => {
    let active = true;
    apiClient<{ eventQuestionsAvailable: boolean }>('/support/status')
      .then((response) => { if (active) setDeliveryAvailable(Boolean(response.data?.eventQuestionsAvailable)); })
      .catch(() => { if (active) setDeliveryAvailable(false); });
    return () => { active = false; };
  }, []);

  async function submit(formEvent: FormEvent) {
    formEvent.preventDefault();
    if (busy || !eventId || !event?.hasOrganiserContact || !deliveryAvailable) return;
    setBusy(true); setError('');
    try {
      const response = await apiClient<{ reference: string }>(`/support/events/${eventId}/questions`, {
        method: 'POST', body: JSON.stringify({ message: message.trim() }),
      });
      setReference(response.data?.reference || 'Sent');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Your question could not be sent. Please try again.'); }
    finally { setBusy(false); }
  }

  return <div className="mx-auto max-w-2xl px-4 py-10 sm:px-8">
    <Link to={eventId ? `/events/${eventId}` : '/events'} className="text-sm font-semibold text-brand-700 hover:underline">← Back to event</Link>
    <h1 className="mt-5 text-3xl font-semibold text-slate-900">Contact organiser</h1>
    <p className="mt-2 text-slate-600">Ask about this event’s rules, schedule or judging. For account or platform problems, use <Link className="font-semibold text-brand-700 underline" to="/events/help/contact">ManageX support</Link>.</p>
    {loading && <p role="status" className="mt-6 text-slate-600">Loading event…</p>}
    {loadError && <Alert className="mt-6" variant="error">{loadError}</Alert>}
    {!loading && !loadError && event && <>
      <p className="mt-5 rounded-lg bg-brand-50 p-4 font-semibold text-slate-800">{event.title}</p>
      {!event.hasOrganiserContact && <Alert className="mt-6" variant="warning">The organiser has not enabled event questions.</Alert>}
      {deliveryAvailable === false && <Alert className="mt-6" variant="warning">Email delivery is temporarily unavailable. Please try again later.</Alert>}
      {deliveryAvailable === null && <p role="status" className="mt-6 text-sm text-slate-600">Checking email availability…</p>}
      {!isAuthenticated && <Alert className="mt-6" variant="info">Sign in with a verified account to send a question. <Link className="underline" to="/auth/login" state={{ from: { pathname: `/events/${eventId}/contact` } }}>Sign in</Link></Alert>}
      {reference ? <Alert className="mt-6" variant="success" title="Question sent">Keep reference {reference} for your records. The organiser can reply to {user?.email}.</Alert> : <>
        {error && <Alert className="mt-6" variant="error">{error}</Alert>}
        <form onSubmit={submit} className="mt-6 space-y-4 rounded-xl border border-slate-200 bg-white p-6">
          <label className="block text-sm font-semibold text-slate-800">Your question
            <textarea required minLength={10} maxLength={4000} rows={7} value={message} onChange={(change) => setMessage(change.target.value)}
              disabled={busy || !isAuthenticated || !event.hasOrganiserContact || !deliveryAvailable}
              className="mt-2 block w-full rounded-md border border-slate-300 p-3 font-normal" />
          </label>
          <p className="text-xs text-slate-600">Your account name and email will be shared with the organiser so they can reply.</p>
          <button type="submit" disabled={busy || !isAuthenticated || !event.hasOrganiserContact || !deliveryAvailable}
            className="rounded-md bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{busy ? 'Sending…' : 'Send question'}</button>
        </form>
      </>}
    </>}
  </div>;
}
