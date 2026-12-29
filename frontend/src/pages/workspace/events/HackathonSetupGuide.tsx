import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Eye } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { formatEventDateTime } from '@/lib/eventDates';
import type { EventItem, EventRound } from '@/types/events';
import type { EventDetailTab, JudgingSubTab } from './EventDetailPage';
import './hackathonSetupGuide.css';

interface Props {
  event: EventItem;
  rounds: EventRound[];
  roundsLoading: boolean;
  criteriaCount: number;
  judgeCount: number;
  organisationId: string;
  canManageRounds: boolean;
  canManageJudging: boolean;
  onOpenTab: (tab: EventDetailTab, subtab?: JudgingSubTab) => void;
}

export function HackathonSetupGuide({ event, rounds, roundsLoading, criteriaCount, judgeCount,
  organisationId, canManageRounds, canManageJudging, onOpenTab }: Props) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const mcqRounds = rounds.filter((round) => round.format === 'mcq');
  const judgedRounds = rounds.filter((round) => round.format !== 'mcq');
  const questionsReady = mcqRounds.length > 0 && mcqRounds.every((round) => (round.mcqQuestionCount || 0) > 0);
  const published = event.status !== 'draft';
  const steps = [
    { label: 'Registration', detail: event.registrationClosesAt ? 'Registration window saved' : 'Review the registration window and capacity', done: Boolean(event.registrationClosesAt), tab: 'settings' as const },
    { label: 'Teams', detail: event.teamSizeMax ? `Team size: ${event.teamSizeMin || 1}–${event.teamSizeMax} members` : 'Review the team size limit', done: Boolean(event.teamSizeMax), tab: 'teams' as const },
    { label: 'Rounds', detail: roundsLoading ? 'Checking saved rounds' : rounds.length ? `${rounds.length} round${rounds.length === 1 ? '' : 's'} saved` : 'Add your first round', done: rounds.length > 0, tab: 'judging' as const, subtab: 'rounds' as const },
    ...(mcqRounds.length ? [{ label: 'MCQ questions', detail: roundsLoading ? 'Checking question sets' : `${mcqRounds.reduce((sum, round) => sum + (round.mcqQuestionCount || 0), 0)} questions across ${mcqRounds.length} MCQ round${mcqRounds.length === 1 ? '' : 's'}`, done: questionsReady, tab: 'judging' as const, subtab: 'rounds' as const }] : []),
    ...(judgedRounds.length ? [{ label: 'Judging', detail: `${criteriaCount} criteria · ${judgeCount} judge assignments. Review each judged round.`, done: criteriaCount > 0 && judgeCount > 0, tab: 'judging' as const, subtab: 'criteria' as const }] : []),
    { label: 'Publish', detail: published ? `Event status: ${event.status.replace('_', ' ')}` : 'Publish when the event is ready', done: published, tab: 'settings' as const },
  ];
  const firstMcq = mcqRounds[0];

  return <section className="mx-hackathon-guide" aria-labelledby="hackathon-setup-heading">
    <div className="mx-hackathon-guide-head">
      <div>
        <p className="mx-hackathon-guide-kicker">Organiser guide</p>
        <h2 id="hackathon-setup-heading">Set up your hackathon</h2>
        <p>Review the saved settings, then open each area to finish the details.</p>
      </div>
      <button type="button" onClick={() => setPreviewOpen(true)} className="mx-hackathon-guide-preview"><Eye size={17} aria-hidden="true" /> Participant preview</button>
    </div>
    <ol className="mx-hackathon-guide-steps">
      {steps.map((step, index) => <li key={step.label}>
        <span className={`mx-hackathon-guide-index ${step.done ? 'is-done' : ''}`} aria-hidden="true">{step.done ? <Check size={16} /> : index + 1}</span>
        <div><strong>{step.label}</strong><p>{step.detail}</p></div>
        {(step.tab !== 'judging' || (step.subtab === 'rounds' ? canManageRounds : canManageJudging)) &&
          <button type="button" onClick={() => onOpenTab(step.tab, 'subtab' in step ? step.subtab : undefined)} aria-label={`Open ${step.label} settings`}>
            Open <ArrowRight size={15} aria-hidden="true" />
          </button>}
      </li>)}
    </ol>
    {firstMcq && canManageRounds && <Link className="mx-hackathon-guide-question-link" to={`/app/organisations/${organisationId}/events/${event.id}/rounds/${firstMcq.id}/setup`}>Edit MCQ questions <ArrowRight size={15} aria-hidden="true" /></Link>}
    <p className="mx-hackathon-guide-note">These are setup reminders. Event permissions, round access and publishing are enforced when you use each feature.</p>
    <Dialog isOpen={previewOpen} onClose={() => setPreviewOpen(false)} title="Participant preview" description="A summary of the event information participants can see. Their available actions also depend on registration, team and round eligibility.">
      <div className="mx-hackathon-guide-preview-body">
        <h3>{event.title}</h3>
        <p>{formatEventDateTime(event.startAt, event.timezone)} · {event.locationType.replace('_', ' ')}</p>
        <p>{event.description || 'Add an event description to help participants understand what to expect.'}</p>
        <h4>Competition rounds</h4>
        {rounds.length ? <ol>{rounds.map((round) => <li key={round.id}>Round {round.roundNumber}: {round.name} · {round.status === 'pending' ? 'Not open yet' : round.status}</li>)}</ol> : <p>No rounds saved yet.</p>}
        {event.visibility === 'public' && published && <Link to={`/events/${event.id}`} target="_blank" rel="noopener noreferrer" className="mx-hackathon-guide-question-link">Open live participant page <ArrowRight size={15} aria-hidden="true" /></Link>}
        {event.visibility === 'private' && <p>Invited participants can open the private event link after signing in.</p>}
      </div>
    </Dialog>
  </section>;
}
