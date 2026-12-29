import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Trophy,
  Calendar,
  ChevronRight,
  Building2,
} from 'lucide-react';
import { Card, CardTitle, CardContent } from '@/components/ui/Card';
import { Button, buttonStyles } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { Alert } from '@/components/ui/Alert';
import { apiClient, ApiError } from '@/api/client';
import { useAuth } from '@/api/AuthContext';
import { formatEventRange } from '@/lib/eventDates';
import './publicEvents.css';

interface RegistrationItem {
  id: string;
  status: string;
  registeredAt: string | null;
  withdrawnAt?: string | null;
  reactivatedAt?: string | null;
  customAnswers: Record<string, unknown>;
  participantInstructions?: string | null;
}

interface EventMetadata {
  id: string;
  organisationId: string;
  title: string;
  slug: string;
  description: string | null;
  eventType: string;
  status: string;
  visibility: string;
  startAt: string | null;
  endAt: string | null;
  timezone: string;
  locationType: string;
  location: string | null;
  virtualUrl: string | null;
  registrationOpensAt?: string | null;
  registrationClosesAt?: string | null;
  resultsPublishedAt: string | null;
  organisation: {
    name: string;
    slug: string;
  };
}

interface TeamMember {
  userId: string;
  fullName: string;
  email: string;
  isOwner: boolean;
  joinedAt: string | null;
}

interface HackathonTeam {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isOwner: boolean;
  members: TeamMember[];
}

interface RoundItem {
  id: string;
  roundNumber: number;
  name: string;
  description: string | null;
  submissionOpensAt: string | null;
  submissionClosesAt: string | null;
  advancementRule: string;
  status: string;
}

interface SubmissionItem {
  id: string;
  roundId: string | null;
  roundNumber: number | null;
  roundName: string | null;
  teamId: string | null;
  submitterUserId: string;
  title: string;
  description: string | null;
  repositoryUrl: string | null;
  demoUrl: string | null;
  status: string;
  submittedAt: string | null;
}

interface AdvancementItem {
  id: string;
  roundId: string;
  roundNumber: number;
  roundName: string;
  status: string;
  qualificationRank: number | null;
  isManual: boolean;
  createdAt: string | null;
}

interface DashboardEntry {
  registration: RegistrationItem;
  event: EventMetadata;
  team: HackathonTeam | null;
  rounds: RoundItem[];
  submissions: SubmissionItem[];
  advancements: AdvancementItem[];
  resultsPublished: boolean;
}

export function StudentDashboardPage({
  initialRegistrations = null,
  initialLoading = true,
}: {
  initialRegistrations?: DashboardEntry[] | null;
  initialLoading?: boolean;
} = {}) {
  const { user } = useAuth();
  const [registrations, setRegistrations] = useState<DashboardEntry[]>(
    initialRegistrations || []
  );
  const [isLoading, setIsLoading] = useState(
    initialRegistrations !== null ? false : initialLoading
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  type TabFilter = 'all' | 'active' | 'withdrawn' | 'past';
  const [currentTab, setCurrentTab] = useState<TabFilter>('all');

  function isEventPast(event: EventMetadata): boolean {
    if (event.status === 'completed' || event.status === 'archived') return true;
    if (!event.endAt) return false;
    return new Date(event.endAt).getTime() < Date.now();
  }

  const activeRegistrations = registrations.filter(
    (r) => r.registration.status === 'registered' && !isEventPast(r.event)
  );
  const withdrawnRegistrations = registrations.filter(
    (r) => r.registration.status === 'withdrawn'
  );
  const pastRegistrations = registrations.filter(
    (r) => isEventPast(r.event)
  );

  const displayedRegistrations =
    currentTab === 'active'
      ? activeRegistrations
      : currentTab === 'withdrawn'
      ? withdrawnRegistrations
      : currentTab === 'past'
      ? pastRegistrations
      : registrations;

  const fetchDashboard = useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage(null);

      const res = await apiClient<{ registrations: DashboardEntry[] }>(
        '/events/participant/dashboard'
      );
      setRegistrations(res.data?.registrations || []);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('We could not load your events. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  return (
    <div className="participant-dashboard-experience participant-experience-stage min-h-[calc(100vh-4rem)]">
      <div className="participant-experience-backdrop" aria-hidden="true" />
      <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-14">
        <header className="participant-dashboard-header flex flex-col items-start justify-between gap-5 rounded-2xl p-6 sm:flex-row sm:items-center sm:p-8">
          <div className="min-w-0">
            {user?.fullName && <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-[#9fe3bb]">Welcome back, {user.fullName}</p>}
            <h1 className="text-4xl font-semibold tracking-tight text-[#f7fff8] sm:text-5xl">My events</h1>
            <p className="mt-3 max-w-2xl break-words text-base text-[#daefe1]">Choose an event to see your registration, team, submissions and results.</p>
          </div>
          <Link to="/events" className="participant-dashboard-browse inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-semibold">
            Browse events <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </header>

        {/* Error state */}
        {errorMessage && (
          <Alert variant="error" className="my-6">
            <div className="flex items-center justify-between">
              <span>{errorMessage}</span>
              <Button size="sm" variant="outline" onClick={fetchDashboard}>
                Retry
              </Button>
            </div>
          </Alert>
        )}

        <div aria-label="Filter registrations" role="group" className="participant-dashboard-filters mt-6 flex flex-wrap gap-1 rounded-xl p-2">
          {([
            ['all', 'All events', registrations.length],
            ['active', 'Active', activeRegistrations.length],
            ['withdrawn', 'Withdrawn', withdrawnRegistrations.length],
            ['past', 'Past events', pastRegistrations.length],
          ] as const).map(([value, label, count]) => (
            <button
              key={value}
              type="button"
              aria-pressed={currentTab === value}
              onClick={() => setCurrentTab(value)}
              className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${currentTab === value ? 'bg-brand-100 text-brand-900 font-semibold' : 'text-slate-600 hover:bg-surface-subtle hover:text-slate-900'}`}
            >
              {label}{!isLoading && !errorMessage && ` (${count})`}
            </button>
          ))}
        </div>

        {/* Content Area */}
        <div className="mt-6 space-y-5">
          {errorMessage ? null : isLoading ? (
            <div role="status" aria-label="Loading your events" className="space-y-5">
              {[1, 2].map((i) => (
                <Card key={i} className="participant-dashboard-card p-6 space-y-4 animate-pulse">
                  <Skeleton className="h-6 w-1/3 rounded" />
                  <Skeleton className="h-4 w-1/4 rounded" />
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
                    <Skeleton className="h-20 rounded" />
                    <Skeleton className="h-20 rounded" />
                    <Skeleton className="h-20 rounded" />
                  </div>
                </Card>
              ))}
            </div>
          ) : displayedRegistrations.length === 0 ? (
            <Card className="participant-dashboard-card text-center py-14 px-6">
              <div className="h-14 w-14 rounded-full bg-brand-50 flex items-center justify-center mx-auto text-brand-600 mb-4">
                <Trophy className="h-7 w-7" />
              </div>
              <CardTitle className="text-xl font-bold text-slate-900">
                {registrations.length === 0
                  ? 'No registrations yet'
                  : `No ${currentTab === 'active' ? 'Active' : currentTab === 'withdrawn' ? 'Withdrawn' : 'Past'} Events Found`}
              </CardTitle>
              <p className="mt-2 text-sm text-slate-500 leading-relaxed">
                {registrations.length === 0
                  ? 'Find a public event and register. Your event details and updates will appear here.'
                  : currentTab === 'active'
                  ? 'Browse public events to find one to join.'
                  : currentTab === 'withdrawn'
                  ? 'You do not have any withdrawn registrations.'
                  : 'Finished events will appear here.'}
              </p>
              <div className="mt-6">
                {registrations.length === 0 || currentTab === 'active' ? (
                  <Link to="/events" className={buttonStyles({})}>
                    <span>Browse public events</span>
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <Button size="md" variant="outline" onClick={() => setCurrentTab('all')}>
                    <span>View all registrations</span>
                  </Button>
                )}
              </div>
            </Card>
          ) : (
            displayedRegistrations.map(({ event, registration, resultsPublished }) => {
              const isPast = isEventPast(event);
              const isRegistered = registration.status === 'registered';
              return (
                <Card key={event.id} className="participant-dashboard-card overflow-hidden transition-colors hover:border-brand-300">
                  <Link to={`/events/${event.id}`} className="block rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"
                    aria-label={`View details for ${event.title}`}>
                    <CardContent className="flex flex-col justify-between gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
                      <div className="min-w-0 space-y-3">
                        <div className="flex flex-wrap gap-2">
                          <Badge variant={event.eventType === 'hackathon' ? 'brand' : 'neutral'}>
                            {event.eventType === 'hackathon' ? 'Hackathon' : 'General event'}
                          </Badge>
                          <Badge variant={isRegistered ? 'success' : 'neutral'}>
                            {isRegistered ? 'Registered' : 'Withdrawn'}
                          </Badge>
                          {isPast && <Badge variant="neutral">Past event</Badge>}
                          {resultsPublished && <Badge variant="warning">Results available</Badge>}
                        </div>
                        <div>
                          <h2 className="text-xl font-semibold text-slate-900">{event.title}</h2>
                          {event.organisation?.name && <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                            <Building2 className="h-4 w-4" aria-hidden="true" />Organised by {event.organisation.name}
                          </p>}
                        </div>
                        <p className="flex items-start gap-2 text-sm text-slate-600">
                          <Calendar className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                          {formatEventRange(event.startAt, event.endAt, event.timezone)}
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-brand-700">
                        View details <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </CardContent>
                  </Link>
                </Card>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export { StudentDashboardPage as ParticipantDashboardPage };
