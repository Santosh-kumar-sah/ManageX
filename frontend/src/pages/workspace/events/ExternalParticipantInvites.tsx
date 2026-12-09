import { useEffect, useState } from 'react';
import { apiClient, ApiError } from '@/api/client';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';

interface Invitation {
  id: string; email: string; status: 'pending' | 'accepted' | 'revoked';
  expiresAt: string; acceptedAt: string | null;
}

export function ExternalParticipantInvites({ organisationId, eventId }: {
  organisationId: string; eventId: string;
}) {
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [inviteUrl, setInviteUrl] = useState('');
  const [revokeId, setRevokeId] = useState<string | null>(null);
  const base = `/organisations/${organisationId}/events/${eventId}/participant-invitations`;

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiClient<{ invitations: Invitation[] }>(base)
      .then((response) => { if (active) setInvitations(response.data?.invitations || []); })
      .catch((cause) => { if (active) setError(cause instanceof ApiError ? cause.message : 'Could not load invitations.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [base]);

  async function invite(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const response = await apiClient<{ invitation: Invitation; inviteUrl: string; emailDelivered: boolean }>(
        base, { method: 'POST', body: JSON.stringify({ email: email.trim() }) }
      );
      if (!response.data) throw new Error('Invitation was not saved.');
      setInvitations((current) => [response.data!.invitation,
        ...current.filter((item) => item.id !== response.data!.invitation.id)]);
      setInviteUrl(response.data.inviteUrl);
      setNotice(response.data.emailDelivered
        ? `Invitation sent to ${response.data.invitation.email}.`
        : `Invitation saved for ${response.data.invitation.email}, but email delivery failed. Copy the event link and share it with them.`);
      setEmail('');
    } catch (cause) { setError(cause instanceof ApiError ? cause.message : 'Could not send invitation.'); }
    finally { setBusy(false); }
  }

  async function revoke() {
    if (!revokeId || busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const response = await apiClient<{ invitation: Invitation }>(`${base}/${revokeId}/revoke`, { method: 'POST' });
      if (response.data?.invitation) {
        setInvitations((current) => current.map((item) => item.id === revokeId ? response.data!.invitation : item));
        setNotice('Invitation revoked. This person can no longer access this private event unless they are an organisation member.');
      }
      setRevokeId(null);
    } catch (cause) { setError(cause instanceof ApiError ? cause.message : 'Could not revoke invitation.'); }
    finally { setBusy(false); }
  }

  return <Card>
    <CardHeader><CardTitle className="text-base">Invite external participants</CardTitle>
      <p className="text-sm text-slate-600">Only people invited at their verified email address can open and register for this private hackathon. Invitations expire after seven days.</p>
    </CardHeader>
    <CardContent className="space-y-4">
      <form onSubmit={invite} className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor="external-participant-email">Participant email</label>
        <Input id="external-participant-email" type="email" required maxLength={255}
          value={email} onChange={(event) => setEmail(event.target.value)}
          placeholder="participant@example.com" className="sm:flex-1" />
        <Button type="submit" isLoading={busy}>Send invitation</Button>
      </form>
      {error && <Alert variant="error">{error}</Alert>}
      {notice && <Alert variant="success">{notice}</Alert>}
      {inviteUrl && <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-3 text-sm">
        <span className="break-all text-slate-600">{inviteUrl}</span>
        <Button type="button" size="sm" variant="outline" onClick={() => void navigator.clipboard.writeText(inviteUrl)}>Copy link</Button>
      </div>}
      <div className="space-y-2" aria-live="polite">
        {loading ? <p className="text-sm text-slate-500">Loading invitations...</p>
          : invitations.length === 0 ? <p className="text-sm text-slate-500">No external invitations yet.</p>
            : invitations.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-sm">
              <div><p className="font-medium text-slate-900">{item.email}</p>
                <p className="text-slate-500">{item.status === 'pending' && new Date(item.expiresAt) < new Date() ? 'Expired' : item.status}</p>
              </div>
              {item.status !== 'revoked' && <Button type="button" size="sm" variant="outline" onClick={() => setRevokeId(item.id)}>Revoke</Button>}
            </div>)}
      </div>
    </CardContent>
    <ConfirmDialog isOpen={Boolean(revokeId)} onClose={() => setRevokeId(null)} onConfirm={() => void revoke()}
      title="Revoke invitation" description="This will remove the invited person's access to this private hackathon, including any current registration and round activity."
      confirmLabel="Revoke invitation" variant="destructive" isLoading={busy} />
  </Card>;
}
