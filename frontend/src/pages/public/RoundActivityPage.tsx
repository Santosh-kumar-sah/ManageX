import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock3 } from 'lucide-react';
import { apiClient, ApiError } from '@/api/client';
import { useAuth } from '@/api/AuthContext';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import type { EventItem, EventRound, SubmissionItem } from '@/types/events';
import { loadEventWithParticipantFallback } from './participantEventAccess';

interface TestQuestion { id: string; position: number; prompt: string; options: string[]; points: number }
interface TestAttempt {
  id: string; attemptNumber: number; answers: Record<string, number>; expiresAt: string;
  submittedAt: string | null; score: number | null; maxScore: number | null;
}
interface TestState {
  round: { name: string; durationMinutes: number; attemptLimit: number; participationMode: string; canManageTeamAttempt: boolean; resultsPublished: boolean; qualificationStatus: string | null };
  attempt: TestAttempt | null; canStart: boolean; questions: TestQuestion[];
}

export function RoundActivityPage() {
  const { eventId, roundId } = useParams();
  const { user } = useAuth();
  const [event, setEvent] = useState<EventItem | null>(null);
  const [round, setRound] = useState<EventRound | null>(null);
  const [test, setTest] = useState<TestState | null>(null);
  const [submission, setSubmission] = useState<SubmissionItem | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [repo, setRepo] = useState('');
  const [demo, setDemo] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [dirty, setDirty] = useState(false);
  const answerVersion = useRef(0);
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve());
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const base = event && round ? `/organisations/${event.organisationId}/events/${event.id}/rounds/${round.id}` : '';

  const refresh = useCallback(async () => {
    if (!eventId || !roundId) return;
    setLoading(true);
    try {
      const details = await loadEventWithParticipantFallback(eventId, Boolean(user));
      if (!details.rounds) {
        const roundResponse = await apiClient<{ rounds: EventRound[] }>(`/events/${eventId}/rounds`);
        details.rounds = roundResponse.data?.rounds || [];
      }
      const loadedEvent = details?.event;
      const loadedRound = details?.rounds?.find((item) => item.id === roundId);
      if (!loadedEvent || !loadedRound) throw new Error('Round unavailable.');
      setEvent(loadedEvent); setRound(loadedRound);
      const endpoint = `/organisations/${loadedEvent.organisationId}/events/${loadedEvent.id}/rounds/${loadedRound.id}`;
      if (loadedRound.format === 'mcq') {
        const response = await apiClient<TestState>(`${endpoint}/mcq/my-test`);
        if (response.data) { setTest(response.data); setAnswers(response.data.attempt?.answers || {}); }
      } else if (loadedRound.format === 'idea' || loadedRound.format === 'project' || loadedRound.format === 'presentation') {
        const response = await apiClient<{ submission: SubmissionItem | null }>(`${endpoint}/my-submission`);
        const saved = response.data?.submission || null;
        setSubmission(saved); setTitle(saved?.title || ''); setDescription(saved?.description || '');
        setRepo(saved?.repositoryUrl || ''); setDemo(saved?.demoUrl || '');
        setFields((saved?.customFields || {}) as Record<string, string>);
      }
      setError('');
    } catch (cause) { setError(cause instanceof ApiError ? cause.message : 'Could not load this round.'); }
    finally { setLoading(false); }
  }, [eventId, roundId, user]);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    const expiresAt = test?.attempt?.expiresAt;
    if (!expiresAt || test?.attempt?.submittedAt) return;
    const update = () => setSecondsLeft(Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000)));
    update(); const timer = window.setInterval(update, 1000); return () => window.clearInterval(timer);
  }, [test?.attempt?.expiresAt, test?.attempt?.submittedAt]);
  useEffect(() => {
    const attempt = test?.attempt;
    if (!attempt || attempt.submittedAt) return;
    const delay = Math.max(0, new Date(attempt.expiresAt).getTime() - Date.now()) + 500;
    const timeout = window.setTimeout(() => { void refresh(); }, delay);
    return () => window.clearTimeout(timeout);
  }, [test?.attempt?.id, test?.attempt?.expiresAt, test?.attempt?.submittedAt, refresh]);
  useEffect(() => {
    if (!dirty || !base || !test?.attempt || test.attempt.submittedAt) return;
    const attemptId = test.attempt.id;
    const version = answerVersion.current;
    const timer = window.setTimeout(async () => {
      try {
        saveQueue.current = saveQueue.current.catch(() => undefined).then(() =>
          apiClient(`${base}/mcq/attempts/${attemptId}/answers`, { method: 'POST', body: JSON.stringify({ answers }) })
        );
        await saveQueue.current;
        if (version === answerVersion.current) { setDirty(false); setNotice('Answers saved.'); }
      } catch (cause) { setError(cause instanceof ApiError ? cause.message : 'Could not save answers.'); }
    }, 700);
    return () => window.clearTimeout(timer);
  }, [answers, dirty, base, test?.attempt]);

  async function startTest() {
    setBusy(true); setError('');
    try {
      const response = await apiClient<{ attempt: TestAttempt; questions: TestQuestion[] }>(`${base}/mcq/attempts`, { method: 'POST' });
      if (response.data) setTest((current) => current && { ...current, attempt: response.data!.attempt, questions: response.data!.questions });
      setNotice('Your test has started. The timer is running.');
    } catch (cause) { setError(cause instanceof ApiError ? cause.message : 'Could not start the test.'); }
    finally { setBusy(false); }
  }

  async function submitTest() {
    if (!test?.attempt) return;
    setBusy(true); setError('');
    try {
      await saveQueue.current.catch(() => undefined);
      await apiClient(`${base}/mcq/attempts/${test.attempt.id}/submit`, { method: 'POST', body: JSON.stringify({ answers }) });
      setDirty(false); setConfirmSubmit(false); setNotice('Test submitted. Results will appear when the organiser releases them.');
      await refresh();
    } catch (cause) { setError(cause instanceof ApiError ? cause.message : 'Could not submit the test.'); }
    finally { setBusy(false); }
  }

  async function submitResponse(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const payload = { title, description, repositoryUrl: repo, demoUrl: demo,
        customFields: round?.format === 'idea' ? fields : {} };
      await apiClient(`${base}/submissions`, { method: 'POST', body: JSON.stringify(payload) });
      setNotice('Your response was saved.'); await refresh();
    } catch (cause) { setError(cause instanceof ApiError ? cause.message : 'Could not save your response.'); }
    finally { setBusy(false); }
  }

  if (loading && !round) return <p className="mx-auto max-w-4xl p-8" role="status">Loading round…</p>;
  if (!event || !round) return <div className="mx-auto max-w-4xl p-8"><Alert variant="error">{error || 'Round unavailable.'}</Alert></div>;
  const open = round.status === 'open' && (!round.submissionOpensAt || Date.now() >= new Date(round.submissionOpensAt).getTime())
    && (!round.submissionClosesAt || Date.now() < new Date(round.submissionClosesAt).getTime());
  const activeAttempt = Boolean(test?.attempt && !test.attempt.submittedAt && test.questions.length > 0);
  const canEditResponse = !submission || !submission.teamId || submission.submitterUserId === user?.id;

  return <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-8">
    <Link to={`/events/${eventId}`} className="inline-flex items-center gap-2 text-sm text-brand-700"><ArrowLeft size={16} /> Back to event</Link>
    <header className="rounded-2xl bg-brand-900 p-6 text-white sm:p-8">
      <p className="text-sm text-brand-100">Round {round.roundNumber} · {round.format === 'mcq' ? 'MCQ test' : round.format?.replace('_', ' ')}</p>
      <h1 className="mt-2 text-3xl font-bold">{round.name}</h1>
      {round.instructions && <p className="mt-3 max-w-2xl text-brand-100">{round.instructions}</p>}
    </header>
    {error && <Alert variant="error">{error}</Alert>}{notice && <Alert variant="success">{notice}</Alert>}
    {!open && !activeAttempt && <Alert variant="info">{round.status === 'completed' && (test?.attempt?.submittedAt || submission)
      ? 'This round has ended. Your saved work is shown below.'
      : 'This round is not currently accepting responses.'}</Alert>}

    {round.format === 'mcq' && <Card><CardHeader><CardTitle>Screening test</CardTitle></CardHeader><CardContent className="space-y-5">
      <div className="flex flex-wrap gap-4 text-sm text-slate-600"><span>{test?.round.durationMinutes} minutes</span><span>{test?.round.attemptLimit} attempt(s)</span><span>{test?.round.participationMode === 'team' ? 'One team attempt; the teammate who starts completes it' : 'Individual attempt'}</span></div>
      {test?.attempt?.submittedAt && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4"><div className="flex items-center gap-2 font-semibold"><CheckCircle2 size={18} /> Attempt submitted</div>
        <p className="mt-1 text-sm">{test.round.resultsPublished ? `Score: ${test.attempt.score} / ${test.attempt.maxScore}` : 'Your score will appear after the organiser releases results.'}</p></div>}
      {test?.round.qualificationStatus && <p className="rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm font-semibold">Team result: {test.round.qualificationStatus}</p>}
      {test?.canStart && !activeAttempt && <Button disabled={busy} onClick={startTest}>Start test</Button>}
      {test?.attempt && !test.attempt.submittedAt && !activeAttempt && <p className="text-sm text-slate-600">A teammate is taking this team attempt. Check back after they submit.</p>}
      {activeAttempt && <><p className="flex items-center gap-2 font-semibold text-amber-700" role="timer"><Clock3 size={18} /> {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')} remaining</p>
        {test?.questions.map((question) => <fieldset key={question.id} className="rounded-xl border p-5"><legend className="px-1 font-semibold">{question.position}. {question.prompt} <span className="text-xs font-normal text-slate-500">({question.points} points)</span></legend>
          <div className="mt-3 space-y-2">{question.options.map((option, index) => <label key={index} className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 hover:bg-slate-50"><input type="radio" name={question.id} checked={answers[question.id] === index} disabled={secondsLeft === 0 || busy} onChange={() => { answerVersion.current += 1; setAnswers({ ...answers, [question.id]: index }); setDirty(true); setNotice(''); }} />{option}</label>)}</div>
        </fieldset>)}
        {confirmSubmit ? <div className="rounded-xl border border-amber-200 bg-amber-50 p-4"><p className="mb-3 font-medium">Submit this attempt? You cannot change its answers afterward.</p><div className="flex gap-2"><Button disabled={busy} onClick={submitTest}>Confirm submission</Button><Button variant="outline" onClick={() => setConfirmSubmit(false)}>Keep working</Button></div></div>
          : <Button disabled={busy || secondsLeft === 0} onClick={() => setConfirmSubmit(true)}>Submit test</Button>}
      </>}
      {!test && <p role="status" className="text-sm">Checking your test access…</p>}
    </CardContent></Card>}

    {(round.format === 'idea' || round.format === 'project' || round.format === 'presentation') && <Card><CardHeader><CardTitle>{round.format === 'idea' ? 'Submit your idea' : 'Submit your project'}</CardTitle></CardHeader><CardContent>
      <form onSubmit={submitResponse} className="space-y-5">
        {!canEditResponse && <p className="rounded-lg border bg-slate-50 p-3 text-sm text-slate-600">A teammate submitted this response. They can edit it while the round is open.</p>}
        <label className="block space-y-2 text-sm font-medium">Title <Input required minLength={2} maxLength={255} value={title} disabled={!open || busy || !canEditResponse} onChange={(event) => setTitle(event.target.value)} /></label>
        <label className="block space-y-2 text-sm font-medium">Description <Textarea rows={5} maxLength={5000} value={description} disabled={!open || busy || !canEditResponse} onChange={(event) => setDescription(event.target.value)} /></label>
        {round.format === 'idea' ? (round.responseFields || []).map((field) => <label key={field.key} className="block space-y-2 text-sm font-medium">{field.label}{field.required ? ' *' : ''}
          {field.type === 'text' ? <Textarea required={field.required} maxLength={2000} value={fields[field.key] || ''} disabled={!open || busy || !canEditResponse} onChange={(event) => setFields({ ...fields, [field.key]: event.target.value })} />
            : <Input type="url" required={field.required} maxLength={2000} value={fields[field.key] || ''} disabled={!open || busy || !canEditResponse} onChange={(event) => setFields({ ...fields, [field.key]: event.target.value })} />}
        </label>) : <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-2 text-sm font-medium">Repository URL <Input type="url" value={repo} disabled={!open || busy || !canEditResponse} onChange={(event) => setRepo(event.target.value)} /></label>
          <label className="block space-y-2 text-sm font-medium">Demo URL <Input type="url" value={demo} disabled={!open || busy || !canEditResponse} onChange={(event) => setDemo(event.target.value)} /></label>
        </div>}
        {submission && <p className="text-sm text-emerald-700">Your response is saved. You can edit it while the round is open.</p>}
        <Button type="submit" disabled={!open || busy || !canEditResponse}>{submission ? 'Save changes' : 'Submit response'}</Button>
      </form>
    </CardContent></Card>}
  </main>;
}
