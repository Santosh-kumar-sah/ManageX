import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Plus, Trash2 } from 'lucide-react';
import { apiClient, ApiError } from '@/api/client';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import type { EventRound, RoundResponseField, SubmissionItem } from '@/types/events';
import { MCQ_CSV_TEMPLATE, parseMcqCsv, type McqDraftQuestion } from './mcqImport';

interface McqResult {
  id: string;
  teamId: string;
  teamName: string;
  participantName: string;
  attemptNumber: number;
  submittedAt: string | null;
  score: number | null;
  maxScore: number | null;
}

const blankQuestion = (): McqDraftQuestion => ({ prompt: '', options: ['', '', '', ''], correctIndex: 0, points: 1 });
const blankField = (): RoundResponseField => ({ key: '', label: '', type: 'text', required: true });

export function RoundSetupPage() {
  const { orgId, eventId, roundId } = useParams();
  const base = `/organisations/${orgId}/events/${eventId}/rounds/${roundId}`;
  const back = `/app/organisations/${orgId}/events/${eventId}?tab=judging`;
  const [round, setRound] = useState<EventRound | null>(null);
  const [questions, setQuestions] = useState<McqDraftQuestion[]>([]);
  const [savedQuestions, setSavedQuestions] = useState<McqDraftQuestion[]>([]);
  const [canViewResults, setCanViewResults] = useState(true);
  const [resultsEverPublished, setResultsEverPublished] = useState(false);
  const [fields, setFields] = useState<RoundResponseField[]>([]);
  const [paste, setPaste] = useState('');
  const [results, setResults] = useState<McqResult[]>([]);
  const [ideaSubmissions, setIdeaSubmissions] = useState<SubmissionItem[]>([]);
  const [manualSelections, setManualSelections] = useState<Record<string, boolean>>({});
  const [previewAnswers, setPreviewAnswers] = useState<Record<number, number>>({});
  const [previewSubmitted, setPreviewSubmitted] = useState(false);
  const [showQuestionPreview, setShowQuestionPreview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const reload = useCallback(async () => {
    if (!orgId || !eventId || !roundId) return;
    setLoading(true);
    try {
      const roundResponse = await apiClient<{ round: EventRound }>(base);
      const loaded = roundResponse.data?.round;
      if (!loaded) throw new Error('Round not found.');
      setRound(loaded);
      setFields(loaded.responseFields || []);
      if (loaded.format === 'mcq') {
        const questionResponse = await apiClient<{ questions: Array<{ id: string; prompt: string; options: string[]; correct_index: number; points: number }> }>(`${base}/mcq/questions`);
        const loadedQuestions = (questionResponse.data?.questions || []).map((item) => ({
          id: item.id, prompt: item.prompt, options: item.options, correctIndex: item.correct_index, points: item.points,
        }));
        setQuestions(loadedQuestions);
        setSavedQuestions(loadedQuestions);
        setPreviewAnswers({});
        setPreviewSubmitted(false);
        try {
          const resultResponse = await apiClient<{ attempts: McqResult[]; resultsEverPublished: boolean }>(`${base}/mcq/results`);
          setResults(resultResponse.data?.attempts || []);
          setResultsEverPublished(Boolean(resultResponse.data?.resultsEverPublished));
          setCanViewResults(true);
        } catch (cause) {
          if (!(cause instanceof ApiError) || cause.statusCode !== 403) throw cause;
          setCanViewResults(false);
          setResults([]);
        }
      } else if (loaded.format === 'idea') {
        const submissions = await apiClient<{ submissions: SubmissionItem[] }>(`${base}/submissions?limit=100`);
        setIdeaSubmissions(submissions.data?.submissions || []);
      }
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Could not load this round.');
    } finally { setLoading(false); }
  }, [orgId, eventId, roundId, base]);

  useEffect(() => { void reload(); }, [reload]);

  async function act(work: () => Promise<unknown>, success: string) {
    setBusy(true); setError(''); setNotice('');
    try { await work(); setNotice(success); await reload(); }
    catch (cause) { setError(cause instanceof ApiError ? cause.message : 'Could not save this change.'); }
    finally { setBusy(false); }
  }

  function importText(value: string) {
    try {
      const parsed = parseMcqCsv(value);
      if (parsed.errors.length) { setError(parsed.errors.join(' ')); return; }
      if (questions.length + parsed.questions.length > 200) { setError('A test can contain at most 200 questions.'); return; }
      const existing = new Set(questions.map((item) => item.prompt.trim().toLowerCase()));
      if (parsed.questions.some((item) => existing.has(item.prompt.trim().toLowerCase()))) {
        setError('One or more imported questions already exist in this test.'); return;
      }
      setQuestions((current) => [...current, ...parsed.questions]);
      setError(''); setNotice(`${parsed.questions.length} questions added to the review list. Save them before opening the test.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not read the questions.'); }
  }

  function downloadTemplate() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([MCQ_CSV_TEMPLATE], { type: 'text/csv' }));
    link.download = 'managex-mcq-template.csv'; link.click();
    URL.revokeObjectURL(link.href);
  }

  if (loading && !round) return <p className="p-8" role="status">Loading round setup…</p>;
  if (!round) return <Alert variant="error">{error || 'Round not found.'}</Alert>;
  const editable = round.status === 'pending';
  const canCorrectKey = round.format === 'mcq' && round.status === 'completed' && canViewResults &&
    !round.resultsPublishedAt && !resultsEverPublished;
  const unsavedQuestions = round.format === 'mcq' && JSON.stringify(questions) !== JSON.stringify(savedQuestions);
  const teamIds = [...new Set(results.filter((item) => item.submittedAt).map((item) => item.teamId))];
  const completedResults = results.filter((item) => Boolean(item.submittedAt));
  const scorePercents = completedResults.flatMap((item) =>
    typeof item.score === 'number' && typeof item.maxScore === 'number' && item.maxScore > 0
      ? [(item.score / item.maxScore) * 100] : []);
  const averagePercent = scorePercents.length
    ? Math.round(scorePercents.reduce((sum, percent) => sum + percent, 0) / scorePercents.length)
    : null;

  return <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-8">
    <Link to={back} className="inline-flex items-center gap-2 text-sm text-brand-700"><ArrowLeft size={16} /> Back to event</Link>
    <header className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">Round {round.roundNumber} · {round.format === 'legacy' || !round.format ? 'Judged round' : round.format === 'mcq' ? 'MCQ test' : round.format}</p>
      <h1 className="text-3xl font-bold text-slate-900">{round.name}</h1>
      <p className="text-slate-600">Set up what participants will do, review it, then open the round.</p>
    </header>
    {error && <Alert variant="error">{error}</Alert>}
    {notice && <Alert variant="success">{notice}</Alert>}
    <Card><CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
      <div><p className="font-semibold">Round status: {round.status}</p>
        <p className="text-sm text-slate-600">{editable ? 'Participants cannot respond until you open this round.'
          : round.status === 'open' ? 'Participants can respond while the round window is open.'
            : 'This round is closed to new responses.'}</p></div>
      {editable && <Button disabled={busy || unsavedQuestions} onClick={() => act(() => apiClient(base, { method: 'PATCH', body: JSON.stringify({ status: 'open' }) }), 'Round opened.')}>
        Open round
      </Button>}
      {round.status === 'open' && <Button disabled={busy} variant="outline" onClick={() => act(() => apiClient(base, { method: 'PATCH', body: JSON.stringify({ status: 'completed' }) }), 'Round completed.')}>
        Complete round
      </Button>}
    </CardContent></Card>
    {unsavedQuestions && <Alert variant="info">Save your question changes before opening the round.</Alert>}

    {round.format === 'mcq' && <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-xl font-semibold text-slate-900">Test overview</h2>
          <p className="text-sm text-slate-600">Review attempts, questions and the participant experience.</p></div>
        <Button type="button" variant="outline" aria-expanded={showQuestionPreview}
          aria-controls="mcq-question-preview" onClick={() => setShowQuestionPreview((open) => !open)}>
          {showQuestionPreview ? 'Hide question preview' : 'Preview questions'}
        </Button>
      </div>
      {canViewResults && <Card><CardHeader><CardTitle>Attempts and results</CardTitle></CardHeader><CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border bg-slate-50 p-3"><p className="text-xs text-slate-600">Completed attempts</p><p className="text-2xl font-semibold">{completedResults.length}</p></div>
          <div className="rounded-lg border bg-slate-50 p-3"><p className="text-xs text-slate-600">In progress</p><p className="text-2xl font-semibold">{results.length - completedResults.length}</p></div>
          <div className="rounded-lg border bg-slate-50 p-3"><p className="text-xs text-slate-600">Average score</p><p className="text-2xl font-semibold">{averagePercent === null ? '—' : `${averagePercent}%`}</p></div>
        </div>
        <p className="text-sm text-slate-600">{round.resultsPublishedAt ? 'Results are visible to participants.' : 'Results are visible only to organisers until you release them.'}</p>
        {results.length === 0 ? <p className="text-sm text-slate-600">No attempts yet.</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th className="p-2">Participant</th><th className="p-2">Team</th><th className="p-2">Attempt</th><th className="p-2">Score</th></tr></thead><tbody>{results.map((item) => <tr key={item.id} className="border-t"><td className="p-2">{item.participantName}</td><td className="p-2">{item.teamName || '—'}</td><td className="p-2">{item.attemptNumber}</td><td className="p-2">{item.submittedAt ? `${item.score} / ${item.maxScore}` : 'In progress'}</td></tr>)}</tbody></table></div>}
        <div className="flex flex-wrap gap-2"><Button disabled={busy || !results.length} onClick={() => act(() => apiClient(`${base}/mcq/results/release`, { method: 'POST', body: JSON.stringify({ publish: !round.resultsPublishedAt }) }), round.resultsPublishedAt ? 'Results hidden.' : 'Results released.')}>
          {round.resultsPublishedAt ? 'Hide results' : 'Release results'}
        </Button>
          {round.advancementRule !== 'manual' && <Button disabled={busy || !results.length} variant="outline" onClick={() => act(() => apiClient(`${base}/mcq/advance`, { method: 'POST', body: JSON.stringify({ selections: [] }) }), 'Teams advanced according to the round rule.')}>
            Advance teams
          </Button>}
        </div>
        {round.advancementRule === 'manual' && teamIds.length > 0 && <div className="space-y-2"><p className="font-medium">Choose teams to advance</p>
          {teamIds.map((teamId) => <label key={teamId} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(manualSelections[teamId])} onChange={(event) => setManualSelections({ ...manualSelections, [teamId]: event.target.checked })} />{results.find((item) => item.teamId === teamId)?.teamName || teamId}</label>)}
          <Button disabled={busy} onClick={() => act(() => apiClient(`${base}/mcq/advance`, { method: 'POST', body: JSON.stringify({ selections: teamIds.map((teamId) => ({ teamId, status: manualSelections[teamId] ? 'qualified' : 'eliminated' })) }) }), 'Manual advancement saved.')}>Save advancement</Button>
        </div>}
      </CardContent></Card>}
      {showQuestionPreview && <Card id="mcq-question-preview"><CardHeader><CardTitle>Participant preview</CardTitle></CardHeader><CardContent className="space-y-2 text-sm">
        <p>Participants see <strong>Start test</strong>, {round.mcqDurationMinutes || '—'} minutes, and {round.mcqAttemptLimit || '—'} allowed attempt(s).</p>
        <p>They see each question and its options, but never the correct answer before release.</p>
        <p>Answer key: {questions.length} question(s), {questions.reduce((sum, question) => sum + question.points, 0)} available points.</p>
        {savedQuestions.length > 0 && <div className="space-y-3 border-t pt-4">
          <p className="font-semibold">Practice the saved question set</p>
          <p className="text-slate-600">This organiser preview does not create a participant attempt.</p>
          {savedQuestions.map((question, index) => <fieldset key={index} className="rounded-lg border p-3">
            <legend className="px-1 font-medium">{index + 1}. {question.prompt}</legend>
            <div className="space-y-1">{question.options.map((option, optionIndex) => <label key={optionIndex} className="flex items-center gap-2 p-1">
              <input type="radio" name={`preview-answer-${index}`} checked={previewAnswers[index] === optionIndex} onChange={() => { setPreviewAnswers({ ...previewAnswers, [index]: optionIndex }); setPreviewSubmitted(false); }} />{option}
            </label>)}</div>
          </fieldset>)}
          <Button type="button" variant="outline" onClick={() => setPreviewSubmitted(true)}>Check practice answers</Button>
          {previewSubmitted && <p role="status" className="font-semibold">Practice score: {savedQuestions.reduce((total, question, index) => total + (previewAnswers[index] === question.correctIndex ? question.points : 0), 0)} / {savedQuestions.reduce((total, question) => total + question.points, 0)}</p>}
        </div>}
      </CardContent></Card>}
      <Card><CardHeader><CardTitle>Questions and answer key</CardTitle></CardHeader><CardContent className="space-y-5">
        <p className="text-sm text-slate-600">Create questions here or import a spreadsheet. ManageX checks the format; review the correct answers yourself before opening.</p>
        {editable && <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
          <div className="space-y-3">
            <Button type="button" variant="outline" onClick={downloadTemplate}><Download size={16} /> Download CSV template</Button>
            <label className="block text-sm font-medium">Import completed CSV
              <input type="file" accept=".csv,text/csv" className="mt-2 block w-full text-sm" onChange={async (event) => {
                const file = event.target.files?.[0]; if (!file) return;
                if (file.size > 500_000) { setError('The CSV must be under 500 KB.'); return; }
                importText(await file.text()); event.target.value = '';
              }} />
            </label>
          </div>
          <div className="space-y-2"><label htmlFor="bulk-mcq" className="text-sm font-medium">Or paste CSV rows</label>
            <Textarea id="bulk-mcq" rows={4} value={paste} onChange={(event) => setPaste(event.target.value)} placeholder="Paste the template columns and question rows" />
            <Button type="button" variant="outline" onClick={() => { importText(paste); setPaste(''); }}>Add pasted questions</Button>
          </div>
        </div>}
        {questions.length === 0 && <p className="rounded-xl border border-dashed p-5 text-sm text-slate-600">No questions added yet.</p>}
        <div className="space-y-4">{questions.map((question, index) => <div key={index} className="rounded-xl border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between"><strong>Question {index + 1}</strong>{editable && <button type="button" aria-label={`Remove question ${index + 1}`} onClick={() => setQuestions(questions.filter((_, i) => i !== index))}><Trash2 size={16} /></button>}</div>
          <Input aria-label={`Question ${index + 1} text`} value={question.prompt} disabled={!editable} onChange={(event) => setQuestions(questions.map((item, i) => i === index ? { ...item, prompt: event.target.value } : item))} />
          <div className="grid gap-2 sm:grid-cols-2">{question.options.map((option, optionIndex) => <label key={optionIndex} className="flex items-center gap-2 text-sm">
            <input type="radio" name={`answer-${index}`} checked={question.correctIndex === optionIndex} disabled={!editable && !canCorrectKey} onChange={() => setQuestions(questions.map((item, i) => i === index ? { ...item, correctIndex: optionIndex } : item))} aria-label={`Option ${String.fromCharCode(65 + optionIndex)} is correct`} />
            <span>{String.fromCharCode(65 + optionIndex)}</span><Input value={option} disabled={!editable} onChange={(event) => setQuestions(questions.map((item, i) => i === index ? { ...item, options: item.options.map((old, j) => j === optionIndex ? event.target.value : old) } : item))} />
          </label>)}</div>
          <label className="block text-sm">Points <Input type="number" min={1} max={100} value={question.points} disabled={!editable} onChange={(event) => setQuestions(questions.map((item, i) => i === index ? { ...item, points: Number(event.target.value) } : item))} /></label>
          {canCorrectKey && question.id && question.correctIndex !== savedQuestions[index]?.correctIndex && <Button type="button" variant="outline" disabled={busy} onClick={() => act(() => apiClient(`${base}/mcq/questions/${question.id}/answer`, { method: 'PATCH', body: JSON.stringify({ correctIndex: question.correctIndex }) }), 'Answer key corrected and existing attempts regraded.')}>Confirm answer correction</Button>}
        </div>)}</div>
        {editable && <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setQuestions([...questions, blankQuestion()])}><Plus size={16} /> Add question</Button>
          <Button disabled={busy || questions.length === 0} onClick={() => act(() => apiClient(`${base}/mcq/questions`, { method: 'PUT', body: JSON.stringify({ questions }) }), 'Question set saved.')}>Save question set</Button></div>}
      </CardContent></Card>
    </>}

    {round.format === 'idea' && <Card><CardHeader><CardTitle>Idea response form</CardTitle></CardHeader><CardContent className="space-y-4">
      <p className="text-sm text-slate-600">Participants provide an idea title and the answers below. Text and HTTP/HTTPS links are supported.</p>
      {fields.map((field, index) => <div key={index} className="grid gap-2 rounded-xl border p-4 sm:grid-cols-[1fr_1fr_auto_auto]">
        <Input aria-label={`Field ${index + 1} label`} value={field.label} disabled={!editable} placeholder="Question or field label" onChange={(event) => setFields(fields.map((item, i) => i === index ? { ...item, label: event.target.value, key: event.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) } : item))} />
        <select aria-label={`Field ${index + 1} type`} value={field.type} disabled={!editable} onChange={(event) => setFields(fields.map((item, i) => i === index ? { ...item, type: event.target.value as 'text' | 'url' } : item))} className="rounded-lg border px-3"><option value="text">Text</option><option value="url">Link</option></select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={field.required} disabled={!editable} onChange={(event) => setFields(fields.map((item, i) => i === index ? { ...item, required: event.target.checked } : item))} />Required</label>
        {editable && <button type="button" aria-label={`Remove field ${index + 1}`} onClick={() => setFields(fields.filter((_, i) => i !== index))}><Trash2 size={16} /></button>}
      </div>)}
      {editable && <div className="flex gap-2"><Button variant="outline" disabled={fields.length >= 12} onClick={() => setFields([...fields, blankField()])}><Plus size={16} /> Add field</Button>
        <Button disabled={busy} onClick={() => act(() => apiClient(base, { method: 'PATCH', body: JSON.stringify({ responseFields: fields }) }), 'Idea form saved.')}>Save form</Button></div>}
      <div className="rounded-xl bg-slate-50 p-4 text-sm"><strong>Participant preview</strong><p>Idea title</p>{fields.map((field, index) => <p key={index}>{field.label || 'Untitled field'} {field.required ? '*' : ''}</p>)}</div>
    </CardContent></Card>}
    {round.format === 'idea' && <Card><CardHeader><CardTitle>Ideas received</CardTitle></CardHeader><CardContent className="space-y-4">
      <p className="text-sm text-slate-600">Review responses here. Judging is optional; you can add criteria and assign judges in the event workspace without scheduling meetings.</p>
      <Link to={`${back}&subtab=criteria`} className="text-sm text-brand-700 underline">Scoring criteria and judges</Link>
      {ideaSubmissions.length === 0 ? <p className="text-sm text-slate-600">No ideas submitted yet.</p> : ideaSubmissions.map((item) => <article key={item.id} className="space-y-2 rounded-xl border p-4 text-sm">
        <h3 className="font-semibold">{item.title}</h3><p>{item.description}</p><p className="text-slate-600">{item.teamName || item.submitterName}</p>
        {fields.map((field) => <p key={field.key}><strong>{field.label}:</strong> {field.type === 'url' && item.customFields?.[field.key]
          ? <a href={String(item.customFields[field.key])} target="_blank" rel="noopener noreferrer" className="ml-1 text-brand-700 underline">Open link</a>
          : String(item.customFields?.[field.key] || '—')}</p>)}
      </article>)}
    </CardContent></Card>}

    {(round.format === 'project' || round.format === 'presentation' || round.format === 'legacy') && <Card><CardContent className="space-y-3 p-5 text-sm">
      <p>{round.format === 'presentation' ? 'Participants submit project details, then attend a scheduled evaluation.' : 'Participants submit project details and links through the existing submission flow.'}</p>
      {(round.format === 'presentation' || round.format === 'legacy') && <Link className="text-brand-700 underline" to={`${back.replace('?tab=judging', '')}/rounds/${roundId}/evaluation`}>Configure judging and schedule</Link>}
      {round.format === 'project' && <Link className="text-brand-700 underline" to={`${back}&subtab=criteria`}>Scoring criteria and judges</Link>}
      <p className="text-slate-600">Existing submissions, judge assignments, and result publication remain in the event workspace.</p>
    </CardContent></Card>}
  </div>;
}
