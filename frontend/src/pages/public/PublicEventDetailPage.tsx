import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button, buttonStyles } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  Calendar,
  Clock,
  MapPin,
  Globe,
  Users,
  CheckCircle2,
  AlertCircle,
  Building2,
  Code2,
  ArrowLeft,
  Share2,
  Crown,
  LogOut,
  PlusCircle,
  UserPlus,
  ExternalLink,
  FileText,
  Trash2,
  Trophy,
  Mail,
  Key,
  Presentation,
  Layers,
  ArrowRight,
} from 'lucide-react';
import { apiClient, ApiError } from '@/api/client';
import { useAuth } from '@/api/AuthContext';
import { formatEventDate, formatEventRange } from '@/lib/eventDates';
import {
  EVENT_STATUS_LABELS,
  EVENT_STATUS_VARIANTS,
  EventItem,
  RegistrationItem,
  TeamItem,
  TeamInvitation,
  MyPendingInvitation,
  SubmissionItem,
  EventResultItem,
  EventRound,
} from '@/types/events';
import { ParticipantEvaluationSchedule } from '@/components/events/ParticipantEvaluationSchedule';
import { Dialog, ConfirmDialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { FormField } from '@/components/ui/FormField';
import './publicEvents.css';
import { loadEventWithParticipantFallback } from './participantEventAccess';
import { participantRoundView } from './participantRoundView';
import './participantRoundGuide.css';

type EventSection = 'overview' | 'about' | 'team' | 'submission' | 'rounds' | 'schedule' | 'results';
type AcademicProfile = { institution: string; course: string; studyYear: string };
const academicLabels: Record<keyof AcademicProfile, string> = {
  institution: 'Institution', course: 'Course or programme', studyYear: 'Year of study',
};

export function PublicEventDetailPage({
  initialEvent = null,
  initialRegistration = null,
  initialMyTeam = null,
  initialTeams = [],
  initialSubmission = null,
  initialResults = [],
  initialPendingInvites = [],
  initialRounds = [],
  initialLoading = true,
}: {
  initialEvent?: EventItem | null;
  initialRegistration?: RegistrationItem | null;
  initialMyTeam?: TeamItem | null;
  initialTeams?: TeamItem[];
  initialSubmission?: SubmissionItem | null;
  initialResults?: EventResultItem[];
  initialPendingInvites?: MyPendingInvitation[];
  initialRounds?: EventRound[];
  initialLoading?: boolean;
} = {}) {
  const { eventId } = useParams<{ eventId: string }>();
  const location = useLocation();
  const { user, isAuthenticated } = useAuth();
  const inviteTokenInLink = location.hash.startsWith('#teamInvite=')
    ? location.hash.slice('#teamInvite='.length) : null;
  const teamInviteToken = inviteTokenInLink && /^[0-9a-f]{64}$/i.test(inviteTokenInLink)
    ? inviteTokenInLink : null;

  const [event, setEvent] = useState<EventItem | null>(initialEvent);
  const [registration, setRegistration] = useState<RegistrationItem | null>(initialRegistration);
  const [academicProfile, setAcademicProfile] = useState<AcademicProfile>({ institution: '', course: '', studyYear: '' });
  const [academicConfirmed, setAcademicConfirmed] = useState(false);
  const [academicLoading, setAcademicLoading] = useState(false);
  const [teams, setTeams] = useState<TeamItem[]>(initialTeams);
  const [myTeam, setMyTeam] = useState<TeamItem | null>(initialMyTeam);
  const [isLoadingTeams, setIsLoadingTeams] = useState(false);
  const [showCreateTeamModal, setShowCreateTeamModal] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamDesc, setNewTeamDesc] = useState('');
  const [isCreatingTeam, setIsCreatingTeam] = useState(false);
  const [teamActionError, setTeamActionError] = useState<string | null>(null);
  const [teamActionSuccess, setTeamActionSuccess] = useState<string | null>(null);
  const [showLeaveTeamConfirm, setShowLeaveTeamConfirm] = useState(false);
  const [isLeavingTeam, setIsLeavingTeam] = useState(false);
  const [joiningTeamId, setJoiningTeamId] = useState<string | null>(null);

  // Invitations State (EVT-006, ADR-007)
  const [teamInvitations, setTeamInvitations] = useState<TeamInvitation[]>([]);
  const [myPendingInvites, setMyPendingInvites] = useState<MyPendingInvitation[]>(initialPendingInvites);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [isInviting, setIsInviting] = useState(false);
  const [showTokenAcceptModal, setShowTokenAcceptModal] = useState(false);
  const [acceptTokenInput, setAcceptTokenInput] = useState('');
  const [isAcceptingToken, setIsAcceptingToken] = useState(false);
  const [revokingInviteId, setRevokingInviteId] = useState<string | null>(null);
  const [generatedTokenNotice, setGeneratedTokenNotice] = useState<string | null>(null);

  // Submissions State (EVT-007)
  const [mySubmission, setMySubmission] = useState<SubmissionItem | null>(initialSubmission);
  const [isLoadingSubmission, setIsLoadingSubmission] = useState(false);
  const [showSubmissionModal, setShowSubmissionModal] = useState(false);
  const [subTitle, setSubTitle] = useState(initialSubmission?.title || '');
  const [subDesc, setSubDesc] = useState(initialSubmission?.description || '');
  const [subRepoUrl, setSubRepoUrl] = useState(initialSubmission?.repositoryUrl || '');
  const [subDemoUrl, setSubDemoUrl] = useState(initialSubmission?.demoUrl || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [submissionSuccess, setSubmissionSuccess] = useState<string | null>(null);

  // Results State (EVT-009)
  const [publicResults, setPublicResults] = useState<EventResultItem[]>(initialResults);
  const [isLoadingResults, setIsLoadingResults] = useState(false);

  // Rounds State (EVT-010 / Phase 4D)
  const [eventRounds, setEventRounds] = useState<EventRound[]>(initialRounds);
  const [isLoadingRounds, setIsLoadingRounds] = useState(false);
  const [roundsLoaded, setRoundsLoaded] = useState(Boolean(initialEvent) || initialRounds.length > 0);

  const [isLoading, setIsLoading] = useState(initialEvent ? false : initialLoading);
  const [isStatusLoading, setIsStatusLoading] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);
  const [actionErrorMessage, setActionErrorMessage] = useState<string | null>(null);
  const [showWithdrawConfirm, setShowWithdrawConfirm] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [activeSection, setActiveSection] = useState<EventSection>(teamInviteToken ? 'team' : 'overview');
  const eventRequestId = useRef(0);

  // 1. Fetch public event details
  const fetchEventDetails = useCallback(async () => {
    if (!eventId) return;
    const requestId = ++eventRequestId.current;

    try {
      setIsLoading(true);
      setErrorMessage(null);

      const details = await loadEventWithParticipantFallback(eventId, isAuthenticated);
      if (requestId !== eventRequestId.current) return;
      if (details.rounds) setEventRounds(details.rounds);
      if (details.event) {
        setEvent(details.event);
      } else {
        setErrorMessage('Event not found or is not publicly accessible.');
      }
    } catch (err) {
      if (requestId !== eventRequestId.current) return;
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Failed to load event details. Please try again.');
      }
    } finally {
      if (requestId === eventRequestId.current) setIsLoading(false);
    }
  }, [eventId, isAuthenticated]);

  // 2. Fetch authenticated user's registration status
  const fetchRegistrationStatus = useCallback(async (orgId: string, evtId: string) => {
    if (!isAuthenticated) {
      setRegistration(null);
      return;
    }

    try {
      setIsStatusLoading(true);
      const res = await apiClient<{ registration: RegistrationItem | null }>(
        `/organisations/${orgId}/events/${evtId}/my-registration`
      );
      setRegistration(res.data?.registration || null);
    } catch {
      // If fetching status fails (e.g. not registered), set null
      setRegistration(null);
    } finally {
      setIsStatusLoading(false);
    }
  }, [isAuthenticated]);

  const isHackathon = event?.eventType === 'hackathon';
  const requiredAcademicFields = event?.requiredAcademicFields || [];
  const needsAcademicProfile = requiredAcademicFields.length > 0 && registration?.status !== 'registered';

  useEffect(() => {
    if (!isAuthenticated || !needsAcademicProfile) return;
    let active = true;
    setAcademicLoading(true);
    apiClient<{ profile: AcademicProfile }>('/auth/academic-profile')
      .then((response) => { if (active && response.data?.profile) setAcademicProfile(response.data.profile); })
      .catch(() => { if (active) setActionErrorMessage('Could not load your academic details. Please retry.'); })
      .finally(() => { if (active) setAcademicLoading(false); });
    return () => { active = false; };
  }, [isAuthenticated, needsAcademicProfile]);

  async function confirmAndSaveAcademicProfile() {
    if (!needsAcademicProfile) return true;
    if (requiredAcademicFields.some((field) => !academicProfile[field].trim())) {
      setActionErrorMessage('Complete the required academic details before joining.');
      return false;
    }
    if (!academicConfirmed) {
      setActionErrorMessage('Review and confirm your academic details before joining.');
      return false;
    }
    await apiClient('/auth/academic-profile', { method: 'PUT', body: JSON.stringify(academicProfile) });
    return true;
  }

  const fetchTeams = useCallback(async (orgId: string, evtId: string) => {
    try {
      setIsLoadingTeams(true);
      const res = await apiClient<{ teams: TeamItem[] }>(
        `/organisations/${orgId}/events/${evtId}/teams`
      );
      if (res.data?.teams) {
        setTeams(res.data.teams);
      }
    } catch {
      // silently handle
    } finally {
      setIsLoadingTeams(false);
    }
  }, []);

  const fetchMyTeam = useCallback(async (orgId: string, evtId: string) => {
    if (!isAuthenticated) {
      setMyTeam(null);
      return;
    }
    try {
      const res = await apiClient<{ team: TeamItem | null }>(
        `/organisations/${orgId}/events/${evtId}/my-team`
      );
      setMyTeam(res.data?.team || null);
    } catch {
      setMyTeam(null);
    }
  }, [isAuthenticated]);

  const fetchTeamInvitations = useCallback(async (orgId: string, evtId: string, teamId: string) => {
    try {
      const res = await apiClient<{ invitations: TeamInvitation[] }>(
        `/organisations/${orgId}/events/${evtId}/teams/${teamId}/invites`
      );
      if (res.data?.invitations) {
        setTeamInvitations(res.data.invitations);
      }
    } catch {
      // not owner or error
    }
  }, []);

  const fetchMyPendingInvites = useCallback(async (orgId: string, evtId: string) => {
    if (!isAuthenticated) return;
    try {
      const res = await apiClient<{ invitations: MyPendingInvitation[] }>(
        `/organisations/${orgId}/events/${evtId}/my-team-invitations`
      );
      if (res.data?.invitations) {
        setMyPendingInvites(res.data.invitations);
      }
    } catch {
      // silently handle
    }
  }, [isAuthenticated]);

  const fetchMySubmission = useCallback(async (orgId: string, evtId: string) => {
    if (!isAuthenticated) return;
    try {
      setIsLoadingSubmission(true);
      const res = await apiClient<{ submission: SubmissionItem | null }>(
        `/organisations/${orgId}/events/${evtId}/my-submission`
      );
      if (res.data?.submission) {
        setMySubmission(res.data.submission);
        setSubTitle(res.data.submission.title);
        setSubDesc(res.data.submission.description || '');
        setSubRepoUrl(res.data.submission.repositoryUrl || '');
        setSubDemoUrl(res.data.submission.demoUrl || '');
      } else {
        setMySubmission(null);
      }
    } catch {
      setMySubmission(null);
    } finally {
      setIsLoadingSubmission(false);
    }
  }, [isAuthenticated]);

  const fetchPublicResults = useCallback(async (evtId: string) => {
    try {
      setIsLoadingResults(true);
      const res = await apiClient<{ results: EventResultItem[] }>(`/events/${evtId}/results`);
      if (res.data?.results) {
        setPublicResults(res.data.results);
      }
    } catch {
      // results not published or error
    } finally {
      setIsLoadingResults(false);
    }
  }, []);

  const fetchEventRounds = useCallback(async (evtId: string, participantOnly = false) => {
    try {
      setIsLoadingRounds(true);
      setRoundsLoaded(false);
      const res = await apiClient<{ rounds: EventRound[] }>(
        participantOnly ? `/events/${evtId}/participant` : `/events/${evtId}/rounds`
      );
      if (res.data?.rounds) {
        setEventRounds(res.data.rounds);
      }
    } catch {
      // silently handle
    } finally {
      setIsLoadingRounds(false);
      setRoundsLoaded(true);
    }
  }, []);

  useEffect(() => {
    fetchEventDetails();
  }, [fetchEventDetails]);

  useEffect(() => {
    if (event?.organisationId && event?.id) {
      fetchRegistrationStatus(event.organisationId, event.id);
      if (isHackathon) {
        fetchTeams(event.organisationId, event.id);
        fetchMyTeam(event.organisationId, event.id);
        fetchMyPendingInvites(event.organisationId, event.id);
        fetchEventRounds(event.id, isAuthenticated && (event.visibility === 'private' || event.status !== 'published'));
      }
      fetchMySubmission(event.organisationId, event.id);
      if (event.resultsPublishedAt) {
        fetchPublicResults(event.id);
      }
    }
  }, [
    event?.organisationId,
    event?.id,
    event?.resultsPublishedAt,
    isHackathon,
    isAuthenticated,
    event?.visibility,
    event?.status,
    fetchRegistrationStatus,
    fetchTeams,
    fetchMyTeam,
    fetchMyPendingInvites,
    fetchEventRounds,
    fetchMySubmission,
    fetchPublicResults,
  ]);

  useEffect(() => {
    if (event?.organisationId && event?.id && myTeam?.id) {
      const isOwner =
        myTeam.createdById === user?.id ||
        myTeam.members?.some((m) => m.userId === user?.id && m.isOwner);
      if (isOwner) {
        fetchTeamInvitations(event.organisationId, event.id, myTeam.id);
      }
    }
  }, [event?.organisationId, event?.id, myTeam, user?.id, fetchTeamInvitations]);

  // 3. Register Handler
  async function handleRegister() {
    if (!event) return;
    setIsActionLoading(true);
    setActionErrorMessage(null);
    setActionSuccessMessage(null);

    try {
      if (!(await confirmAndSaveAcademicProfile())) return;
      const res = await apiClient<{ registration: RegistrationItem }>(
        `/organisations/${event.organisationId}/events/${event.id}/register`,
        {
          method: 'POST',
          body: JSON.stringify({ customAnswers: {}, academicConfirmed }),
        }
      );

      if (res.data?.registration) {
        setRegistration(res.data.registration);
        setActionSuccessMessage('Successfully registered for this event!');
        if (isHackathon) {
          fetchMyTeam(event.organisationId, event.id);
          fetchTeams(event.organisationId, event.id);
          fetchMyPendingInvites(event.organisationId, event.id);
          if (event.visibility === 'private') {
            setTeamActionSuccess('You are registered. Create or join a team to get started.');
            setActiveSection('team');
            void fetchEventRounds(event.id, true);
          }
        }
        fetchMySubmission(event.organisationId, event.id);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setActionErrorMessage(err.message);
      } else {
        setActionErrorMessage('Failed to complete registration. Please try again.');
      }
    } finally {
      setIsActionLoading(false);
    }
  }

  // 4. Withdraw Handler
  async function handleWithdraw() {
    if (!event) return;
    setIsActionLoading(true);
    setActionErrorMessage(null);
    setActionSuccessMessage(null);

    try {
      const res = await apiClient<{ registration: RegistrationItem }>(
        `/organisations/${event.organisationId}/events/${event.id}/withdraw`,
        {
          method: 'POST',
        }
      );

      if (res.data?.registration) {
        setRegistration(res.data.registration);
        setActionSuccessMessage('Your registration has been withdrawn.');
        setShowWithdrawConfirm(false);
        if (isHackathon) {
          fetchMyTeam(event.organisationId, event.id);
          fetchTeams(event.organisationId, event.id);
        }
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setActionErrorMessage(err.message);
      } else {
        setActionErrorMessage('Failed to withdraw registration. Please try again.');
      }
    } finally {
      setIsActionLoading(false);
    }
  }

  // 5. Team Handlers (Phase 6C-1)
  async function handleCreateTeam(e: React.FormEvent) {
    e.preventDefault();
    if (!event || !newTeamName.trim()) return;

    setIsCreatingTeam(true);
    setTeamActionError(null);
    setTeamActionSuccess(null);

    try {
      const res = await apiClient<{ team: TeamItem }>(
        `/organisations/${event.organisationId}/events/${event.id}/teams`,
        {
          method: 'POST',
          body: JSON.stringify({
            name: newTeamName.trim(),
            description: newTeamDesc.trim() || undefined,
          }),
        }
      );

      if (res.data?.team) {
        setMyTeam(res.data.team);
        setTeamActionSuccess(`Team "${res.data.team.name}" created successfully!`);
        setShowCreateTeamModal(false);
        setNewTeamName('');
        setNewTeamDesc('');
        fetchTeams(event.organisationId, event.id);
        fetchMyTeam(event.organisationId, event.id);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setTeamActionError(err.message);
      } else {
        setTeamActionError('Failed to create team. Please try again.');
      }
    } finally {
      setIsCreatingTeam(false);
    }
  }

  async function handleJoinTeam(teamId: string) {
    if (!event) return;

    setJoiningTeamId(teamId);
    setTeamActionError(null);
    setTeamActionSuccess(null);

    try {
      await apiClient<{ message: string; teamId: string }>(
        `/organisations/${event.organisationId}/events/${event.id}/teams/${teamId}/join`,
        {
          method: 'POST',
        }
      );

      setTeamActionSuccess('Joined team successfully!');
      fetchMyTeam(event.organisationId, event.id);
      fetchTeams(event.organisationId, event.id);
    } catch (err) {
      if (err instanceof ApiError) {
        setTeamActionError(err.message);
      } else {
        setTeamActionError('Failed to join team. Please try again.');
      }
    } finally {
      setJoiningTeamId(null);
    }
  }

  async function handleLeaveTeam() {
    if (!event || !myTeam) return;

    setIsLeavingTeam(true);
    setTeamActionError(null);
    setTeamActionSuccess(null);

    try {
      await apiClient(
        `/organisations/${event.organisationId}/events/${event.id}/teams/${myTeam.id}/leave`,
        {
          method: 'POST',
        }
      );

      setMyTeam(null);
      setShowLeaveTeamConfirm(false);
      setTeamActionSuccess('You have left the team.');
      fetchTeams(event.organisationId, event.id);
    } catch (err) {
      if (err instanceof ApiError) {
        setTeamActionError(err.message);
      } else {
        setTeamActionError('Failed to leave team. Please try again.');
      }
    } finally {
      setIsLeavingTeam(false);
    }
  }

  // 6. Invitation Handlers (Phase 6C-2)
  async function handleSendInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!event || !myTeam || !inviteEmail.trim()) return;

    setIsInviting(true);
    setTeamActionError(null);
    setTeamActionSuccess(null);
    setGeneratedTokenNotice(null);

    try {
      const res = await apiClient<{ invitation: { token: string; email: string; expiresAt: string } }>(
        `/organisations/${event.organisationId}/events/${event.id}/teams/${myTeam.id}/invites`,
        {
          method: 'POST',
          body: JSON.stringify({ email: inviteEmail.trim() }),
        }
      );

      if (res.data?.invitation) {
        setTeamActionSuccess(`Invitation created for ${res.data.invitation.email}.`);
        if (res.data.invitation.token) {
          setGeneratedTokenNotice(`${window.location.origin}/events/${event.id}?invited=1#teamInvite=${res.data.invitation.token}`);
        }
        setShowInviteModal(false);
        setInviteEmail('');
        fetchTeamInvitations(event.organisationId, event.id, myTeam.id);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setTeamActionError(err.message);
      } else {
        setTeamActionError('Failed to send team invitation.');
      }
    } finally {
      setIsInviting(false);
    }
  }

  async function handleRevokeInvite(invitationId: string) {
    if (!event || !myTeam) return;

    setRevokingInviteId(invitationId);
    setTeamActionError(null);
    setTeamActionSuccess(null);

    try {
      await apiClient(
        `/organisations/${event.organisationId}/events/${event.id}/teams/${myTeam.id}/invites/${invitationId}`,
        {
          method: 'DELETE',
        }
      );

      setTeamActionSuccess('Invitation revoked successfully.');
      fetchTeamInvitations(event.organisationId, event.id, myTeam.id);
    } catch (err) {
      if (err instanceof ApiError) {
        setTeamActionError(err.message);
      } else {
        setTeamActionError('Failed to revoke invitation.');
      }
    } finally {
      setRevokingInviteId(null);
    }
  }

  async function handleAcceptToken(token: string) {
    if (!event || !token.trim()) return;

    setIsAcceptingToken(true);
    setTeamActionError(null);
    setTeamActionSuccess(null);

    try {
      if (!(await confirmAndSaveAcademicProfile())) return;
      await apiClient(
        `/organisations/${event.organisationId}/events/${event.id}/team-invites/${token.trim()}/accept`,
        {
          method: 'POST',
          body: JSON.stringify({ academicConfirmed }),
        }
      );

      setTeamActionSuccess('Successfully joined team from invitation!');
      setShowTokenAcceptModal(false);
      setAcceptTokenInput('');
      fetchRegistrationStatus(event.organisationId, event.id);
      fetchMyTeam(event.organisationId, event.id);
      fetchTeams(event.organisationId, event.id);
      fetchMyPendingInvites(event.organisationId, event.id);
      fetchEventDetails();
    } catch (err) {
      if (err instanceof ApiError) {
        setTeamActionError(err.message);
      } else {
        setTeamActionError('Failed to accept invitation.');
      }
    } finally {
      setIsAcceptingToken(false);
    }
  }

  async function handleDeclineInvite(token: string) {
    if (!event || !token) return;

    try {
      await apiClient(
        `/organisations/${event.organisationId}/events/${event.id}/team-invites/${token}/reject`,
        {
          method: 'POST',
        }
      );

      setTeamActionSuccess('Invitation declined.');
      fetchMyPendingInvites(event.organisationId, event.id);
    } catch (err) {
      if (err instanceof ApiError) {
        setTeamActionError(err.message);
      }
    }
  }

  // 7. Submission Handlers (Phase 6C-3)
  async function handleSaveSubmission(e: React.FormEvent) {
    e.preventDefault();
    if (!event || !subTitle.trim()) return;

    setIsSubmitting(true);
    setSubmissionError(null);
    setSubmissionSuccess(null);

    try {
      const res = await apiClient<{ submission: SubmissionItem }>(
        `/organisations/${event.organisationId}/events/${event.id}/submissions`,
        {
          method: 'POST',
          body: JSON.stringify({
            title: subTitle.trim(),
            description: subDesc.trim() || undefined,
            repositoryUrl: subRepoUrl.trim() || undefined,
            demoUrl: subDemoUrl.trim() || undefined,
          }),
        }
      );

      if (res.data?.submission) {
        setMySubmission(res.data.submission);
        setSubmissionSuccess('Project submission saved successfully!');
        setShowSubmissionModal(false);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmissionError(err.message);
      } else {
        setSubmissionError('Failed to save project submission.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleShare() {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  }

  const formatDate = (isoString?: string | null) => {
    if (!isoString) return '';
    return formatEventDate(isoString, event?.timezone || 'UTC');
  };

  // Registration window check
  const now = new Date();
  const regOpen = event?.registrationOpensAt ? new Date(event.registrationOpensAt) : null;
  const regClose = event?.registrationClosesAt
    ? new Date(event.registrationClosesAt)
    : event?.endAt
    ? new Date(event.endAt)
    : event?.startAt
    ? new Date(event.startAt)
    : null;

  const isRegistrationNotYetOpen = regOpen && now < regOpen;
  const isRegistrationClosed = regClose && now > regClose;
  const isEventOpenForRegistration =
    event?.status === 'published' && !isRegistrationNotYetOpen && !isRegistrationClosed;
  const canChangeTeam = Boolean(event && !['completed', 'cancelled', 'archived'].includes(event.status));
  const isRegistered = registration?.status === 'registered';

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-10 w-3/4" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
          <div>
            <Skeleton className="h-64 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (errorMessage || !event) {
    const invitedVisitor = new URLSearchParams(location.search).get('invited') === '1' && !isAuthenticated;
    const invitationPath = `${location.pathname}${location.search}${location.hash}`;
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        {invitedVisitor ? <Card className="mx-auto max-w-lg text-left">
          <CardHeader><CardTitle>Join your private hackathon</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-slate-600">Sign in with the email address that received the invitation. If you are new to ManageX, create a participant account and verify your email first. {teamInviteToken ? 'You can then review and accept the team invitation. Registration happens when you join.' : 'Then register for the hackathon to create or join a team.'}</p>
            <div className="flex flex-wrap gap-3">
              <Link to="/auth/login" state={{ from: { pathname: invitationPath } }} className={buttonStyles({})}>Sign in</Link>
              <Link to="/auth/register" state={{ from: { pathname: invitationPath } }} className={buttonStyles({ variant: 'outline' })}>Create participant account</Link>
            </div>
          </CardContent>
        </Card> : <Alert variant="error" title="Event unavailable">
          {errorMessage || 'This event could not be found. It may no longer be public.'}
        </Alert>}
        <div className="mt-6">
          <Link to="/events" className={buttonStyles({ variant: 'outline' })}>
              <ArrowLeft className="h-4 w-4" />
              <span>Browse events</span>
          </Link>
        </div>
      </div>
    );
  }

  const canSubmitNow = ['published', 'in_progress'].includes(event.status)
    && (!event.submissionOpensAt || now >= new Date(event.submissionOpensAt))
    && (!event.submissionClosesAt || now <= new Date(event.submissionClosesAt));
  const firstRoundFormat = eventRounds.find((round) => round.roundNumber === 1)?.format || 'legacy';
  const showGenericSubmission = !isHackathon || (roundsLoaded && firstRoundFormat === 'legacy');
  const scheduledRounds = eventRounds.filter((round) => !round.format || round.format === 'legacy' || round.format === 'presentation');
  const participantExperience = Boolean(isHackathon && isRegistered);
  const activityRounds = eventRounds.filter((round) => round.format && round.format !== 'legacy');
  const relevantRound = activityRounds.find((round) => round.status !== 'completed') || activityRounds.at(-1);
  const relevantRoundGuidance = relevantRound ? participantRoundView(relevantRound, event.timezone, Boolean(myTeam), now.getTime()) : null;
  const overviewRounds = [...eventRounds].sort((first, second) => first.roundNumber - second.roundNumber);
  const sections = [
    ...(participantExperience ? [{ id: 'overview' as const, label: 'Overview', detail: 'Your progress', icon: Layers }] : []),
    { id: 'about' as const, label: 'Event details', detail: 'What to expect', icon: Calendar },
    ...(isHackathon ? [{ id: 'team' as const, label: 'Your team', detail: myTeam ? `${myTeam.memberCount} member${myTeam.memberCount === 1 ? '' : 's'}` : isRegistered ? 'Find your team' : 'Join first', icon: Users }] : []),
    ...(isRegistered && showGenericSubmission ? [{ id: 'submission' as const, label: 'Submission', detail: mySubmission ? 'Saved' : canSubmitNow ? 'To do' : 'Unavailable', icon: FileText }] : []),
    ...(isHackathon && isRegistered && activityRounds.length
      ? [{ id: 'rounds' as const, label: 'Rounds', detail: `${activityRounds.length} ${activityRounds.length === 1 ? 'round' : 'rounds'}`, icon: Layers }] : []),
    ...(isHackathon && isRegistered && myTeam && scheduledRounds.length > 0
      ? [{ id: 'schedule' as const, label: 'Schedule', detail: 'Your sessions', icon: Presentation }]
      : []),
    ...(event.resultsPublishedAt ? [{ id: 'results' as const, label: 'Results', detail: 'Published', icon: Trophy }] : []),
  ];
  const selectedSection = sections.some((section) => section.id === activeSection) ? activeSection : participantExperience ? 'overview' : 'about';
  const nextStep = event.resultsPublishedAt
    ? { title: 'Results are available', detail: 'See the results published by the organiser.', section: 'results' as EventSection }
    : !isRegistered
      ? isEventOpenForRegistration
        ? { title: 'Ready to take part?', detail: 'Register for this event to unlock your participant tools.', section: null }
        : { title: 'Explore the event', detail: 'Check the schedule and event details while registration is unavailable.', section: null }
    : isHackathon && !myTeam && (!relevantRound || relevantRound.participationMode !== 'individual')
      ? { title: 'Find your team', detail: 'Create a team, join an open team, or use an invitation code.', section: 'team' as EventSection }
      : !showGenericSubmission && relevantRound
        ? { title: `Round ${relevantRound.roundNumber}: ${relevantRound.name}`, detail: relevantRoundGuidance?.detail || 'Review this round and its next action.', section: 'rounds' as EventSection }
      : !mySubmission && canSubmitNow
        ? { title: 'Prepare your submission', detail: 'Add your project details and links when you are ready.', section: 'submission' as EventSection }
        : mySubmission
          ? { title: 'Submission saved', detail: 'Your project is on file. Check your schedule and event updates here.', section: 'submission' as EventSection }
          : { title: 'Registration confirmed', detail: 'Check the event details and return when submissions are available.', section: null };

  function openSection(section: EventSection) {
    setActiveSection(section);
    window.requestAnimationFrame(() => {
      document.getElementById(`event-section-panel-${section}`)?.scrollIntoView({
        behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ? 'instant' : 'smooth',
        block: 'start',
      });
    });
  }

  const sectionNavigation = <nav className={`participant-section-nav ${participantExperience ? 'participant-section-tabs' : ''}`} aria-label="Event sections">
    {sections.map(({ id, label, detail, icon: Icon }, index) => (
      <button key={id} id={`event-section-tab-${id}`} type="button" aria-pressed={selectedSection === id}
        aria-controls={`event-section-panel-${id}`} onClick={() => openSection(id)}>
        <span className="participant-section-index" aria-hidden="true">0{index + 1}</span>
        <Icon size={20} aria-hidden="true" />
        <strong>{label}</strong>
        <small>{detail}</small>
      </button>
    ))}
  </nav>;

  return (
    <div className={`public-event-detail-page mx-auto px-4 py-7 sm:px-8 sm:py-10 ${participantExperience ? 'participant-event-experience max-w-7xl' : 'max-w-6xl'}`}>
      <div className={participantExperience ? 'participant-experience-stage' : undefined}>
      {participantExperience && <div className="participant-experience-backdrop" aria-hidden="true" />}
      {/* Top Back Navigation & Action Bar */}
      <div className="participant-event-actions mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/events"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>All events</span>
        </Link>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {event.hasOrganiserContact
            ? <Link to={`/events/${event.id}/contact`} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">Contact organiser</Link>
            : <span className="text-xs text-slate-500" title="The organiser has not enabled event questions">Organiser contact unavailable</span>}
          <Link to={`/events/help/contact?category=event_report&eventId=${event.id}`} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">Report event</Link>
          <button type="button" onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors">
            <Share2 className="h-3.5 w-3.5 text-slate-400" />
            <span>{copiedLink ? 'Link copied' : 'Share event'}</span>
          </button>
        </div>
      </div>

          <header className="public-event-hero mb-7">
            <div className="public-event-hero-content">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={isHackathon ? 'brand' : 'neutral'}>
                {isHackathon ? (
                  <span className="flex items-center gap-1">
                    <Code2 className="h-3 w-3" />
                    Hackathon
                  </span>
                ) : (
                  'General Event'
                )}
              </Badge>

              <Badge variant={EVENT_STATUS_VARIANTS[event.status]}>{EVENT_STATUS_LABELS[event.status]}</Badge>

              {event.organisation && (
                <span className="public-event-hero-host inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                  <Building2 className="h-3.5 w-3.5 text-slate-400" />
                  <span>Hosted by {event.organisation.name}</span>
                </span>
              )}
            </div>

            <h1 className="break-words text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
              {event.title}
            </h1>

            {/* Quick Meta Ribbon */}
            <div className="public-event-hero-meta">
              <div className="public-event-hero-meta-item">
                <Clock className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-800">Event Schedule</div>
                  <div>{formatEventRange(event.startAt, event.endAt, event.timezone)}</div>
                </div>
              </div>

              <div className="public-event-hero-meta-item">
                {event.locationType === 'virtual' ? (
                  <Globe className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                ) : (
                  <MapPin className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="font-semibold text-slate-800">
                    {event.locationType === 'virtual'
                      ? 'Virtual Event'
                      : event.locationType === 'hybrid'
                      ? 'Hybrid Format'
                      : 'In-Person Venue'}
                  </div>
                  <div className="text-slate-500">
                    {event.location || (event.locationType === 'virtual' ? 'Online meeting' : 'Venue TBA')}
                  </div>
                </div>
              </div>
            </div>
            </div>
            {!participantExperience && <img className="public-event-hero-art" src="/art/public-event-hero.webp" alt="" aria-hidden="true" decoding="async" />}
          </header>

      {participantExperience ? <div className="participant-tabs-shell">
        {sectionNavigation}
        <span className="participant-registration-indicator"><CheckCircle2 size={16} aria-hidden="true" /> Registration confirmed</span>
      </div> : <section className="participant-hub" aria-labelledby="participant-hub-title">
        <div className="participant-hub-heading">
          <div>
            <p className="participant-hub-eyebrow">YOUR EVENT SPACE</p>
            <h2 id="participant-hub-title">{participantExperience ? 'Your hackathon dashboard' : 'Your event dashboard'}</h2>
            <p>{isHackathon
              ? 'Move between event details, your team, submission and evaluation schedule.'
              : 'Find the event details and manage your registration and submission.'}</p>
          </div>
          <div className="participant-hub-next">
            <span>{event.resultsPublishedAt || (isRegistered && mySubmission) ? 'Your progress' : isRegistered ? 'Your next step' : 'Get started'}</span>
            <strong>{nextStep.title}</strong>
            <p>{nextStep.detail}</p>
            {nextStep.section && <button type="button" onClick={() => { if (nextStep.section) openSection(nextStep.section); }}>
              {nextStep.section === 'team' ? 'Open team' : nextStep.section === 'rounds' ? 'View rounds' : nextStep.section === 'results' ? 'View results' : 'Open submission'} <ArrowRight size={16} aria-hidden="true" />
            </button>}
            {!isRegistered && isEventOpenForRegistration && <button type="button" onClick={() => document.getElementById('event-registration')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })}>
              View registration <ArrowRight size={16} aria-hidden="true" />
            </button>}
          </div>
        </div>
        {sectionNavigation}
      </section>}

      <div className="participant-workspace-grid grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <aside id="event-registration" aria-label="Event registration" className={`min-w-0 lg:sticky lg:top-20 lg:col-start-2 lg:row-start-1 ${isRegistered ? 'order-2' : 'order-1'} lg:order-none`}>
          <Card className="participant-registration-card border-t-2 border-t-brand-700 p-5">
            <CardHeader className="p-0 pb-4 border-b border-border">
              <CardTitle className="text-lg font-bold text-slate-900 flex items-center justify-between">
                <span>Registration</span>
                {event.capacity && (
                  <Badge variant="neutral" className="text-xs font-normal">
                    Capacity: {event.capacity}
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>

            <CardContent className="p-0 pt-4 space-y-4">
              {/* Action feedback alerts */}
              {actionSuccessMessage && (
                <Alert variant="success" title="Success">
                  {actionSuccessMessage}
                </Alert>
              )}

              {actionErrorMessage && (
                <Alert variant="error" title="Registration Error">
                  {actionErrorMessage}
                </Alert>
              )}

              {/* Status Timeline */}
              <div className="space-y-2 text-xs text-slate-600">
                <div className="flex justify-between py-1 border-b border-border">
                  <span className="text-slate-500">Registration Opens</span>
                  <span className="font-medium text-slate-800">
                    {event.registrationOpensAt ? formatDate(event.registrationOpensAt) : 'Immediately'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-border">
                  <span className="text-slate-500">Registration Closes</span>
                  <span className="font-medium text-slate-800">
                    {event.registrationClosesAt
                      ? formatDate(event.registrationClosesAt)
                      : event.endAt
                      ? formatDate(event.endAt)
                      : formatDate(event.startAt)}
                  </span>
                </div>
              </div>

              {/* Authentication / Registration State */}
              {isStatusLoading ? (
                <div className="py-6 text-center">
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : !isAuthenticated ? (
                /* 1. Unauthenticated Visitor */
                <div className="space-y-3 pt-2">
                  <div className="rounded-md bg-slate-50 p-3 text-xs text-slate-600 leading-relaxed border border-border">
                    <p className="font-semibold text-slate-800 mb-1">Sign in to join</p>
                    {event.visibility === 'private'
                      ? 'Sign in with the verified email address that received this invitation.'
                      : 'Anyone with a verified ManageX account can register for a public event.'}
                  </div>

                  <Link
                    to="/auth/login"
                    state={{ from: { pathname: `${location.pathname}${location.search}` } }}
                    className={buttonStyles({ className: 'w-full' })}
                  >
                    Sign in to register
                  </Link>

                  <div className="text-center text-xs text-slate-500 pt-1">
                    Don't have an account?{' '}
                    <Link to="/auth/register" state={{ from: { pathname: `${location.pathname}${location.search}` } }} className="text-brand-600 hover:underline font-medium">
                      Create an account
                    </Link>
                  </div>
                </div>
              ) : isRegistered ? (
                /* 2. Authenticated & Registered */
                <div className="space-y-4 pt-2">
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-4">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-xs font-bold text-emerald-900">You are registered</h4>
                        <p className="text-xs text-emerald-700 mt-0.5">
                          Registered under{' '}
                          <span className="font-medium">{user?.email}</span>
                        </p>
                        {registration?.registeredAt && (
                          <p className="text-xs text-emerald-600 mt-1">
                            Registered on {formatDate(registration.registeredAt)}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {!showWithdrawConfirm ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowWithdrawConfirm(true)}
                      className="w-full text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200"
                    >
                      Withdraw Registration
                    </Button>
                  ) : (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg space-y-2">
                      <p className="text-xs text-rose-800">
                        Are you sure you want to withdraw from this event?
                      </p>
                      <div className="flex gap-2">
                        <Button
                          variant="destructive"
                          size="sm"
                          disabled={isActionLoading}
                          onClick={handleWithdraw}
                          className="flex-1"
                        >
                          {isActionLoading ? 'Withdrawing...' : 'Confirm Withdrawal'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowWithdrawConfirm(false)}
                          className="flex-1"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* 3. Authenticated & Not Registered / Withdrawn */
                <div className="space-y-3 pt-2">
                  {needsAcademicProfile && (
                    <div className="rounded-lg border border-brand-200 bg-brand-50/40 p-4 space-y-3">
                      <div>
                        <p className="font-semibold text-slate-900">Your academic details</p>
                        <p className="text-xs text-slate-600">Required for this hackathon. You can reuse these details for another event.</p>
                      </div>
                      {requiredAcademicFields.map((field) => (
                        <label key={field} className="block text-sm font-medium text-slate-800">
                          {academicLabels[field]} <span aria-hidden="true">*</span>
                          <Input className="mt-1" value={academicProfile[field]}
                            onChange={(change) => { setAcademicProfile((current) => ({ ...current, [field]: change.target.value })); setAcademicConfirmed(false); }}
                            maxLength={field === 'studyYear' ? 40 : 200} disabled={academicLoading || isActionLoading} required />
                        </label>
                      ))}
                      <label className="flex items-start gap-2 text-xs text-slate-700">
                        <input type="checkbox" checked={academicConfirmed} disabled={academicLoading || isActionLoading}
                          onChange={(change) => setAcademicConfirmed(change.target.checked)} className="mt-0.5" />
                        I have reviewed these details and confirm they are correct for this event.
                      </label>
                    </div>
                  )}
                  {registration?.status === 'withdrawn' && (
                    <div className="rounded-md bg-amber-50 border border-amber-200 p-2.5 text-xs text-amber-800">
                      You previously withdrew from this event. You can re-register while registration remains open.
                    </div>
                  )}

                  {!isEventOpenForRegistration ? (
                    <div className="rounded-md bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800 flex items-start gap-2">
                      <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">Registration Closed</p>
                        <p className="mt-0.5">
                          {event.status !== 'published'
                            ? `Registration is closed because this event is currently ${EVENT_STATUS_LABELS[event.status]}.`
                            : isRegistrationNotYetOpen
                            ? `Registration opens on ${formatDate(event.registrationOpensAt)}.`
                            : 'Registration for this event is now closed.'}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <Button
                      onClick={handleRegister}
                      disabled={isActionLoading || academicLoading}
                      className="w-full justify-center"
                    >
                      {isActionLoading
                        ? 'Registering...'
                        : registration?.status === 'withdrawn'
                        ? 'Register again'
                        : 'Register for Event'}
                    </Button>
                  )}

                  <p className="text-center text-xs text-slate-500">
                    Signed in as <span className="font-medium text-slate-700">{user?.fullName || user?.email}</span>
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </aside>
        <div className={`min-w-0 lg:col-start-1 lg:row-start-1 ${isRegistered ? 'order-1' : 'order-2'} lg:order-none`}>
          {participantExperience && <section id="event-section-panel-overview" role="region" aria-labelledby="event-section-tab-overview"
            hidden={selectedSection !== 'overview'} className="participant-section-panel participant-overview-panel">
            <div className="participant-overview-heading">
              <p className="participant-overview-eyebrow">Your hackathon dashboard</p>
              <h2>Your progress</h2>
              <p>See your rounds, team and next action in one place.</p>
            </div>
            <div className="participant-overview-main">
              <div className="participant-round-timeline" aria-label="Competition rounds">
                {overviewRounds.length ? overviewRounds.map((round) => { const guidance = participantRoundView(round, event.timezone, Boolean(myTeam), now.getTime()); return <div key={round.id} className="participant-round-step">
                  <span className="participant-round-step-number" aria-hidden="true">{round.roundNumber}</span>
                  <div>
                    <h3>Round {round.roundNumber}: {round.name}</h3>
                    <p>{round.format === 'mcq' ? 'MCQ test' : round.format === 'idea' ? 'Idea submission' : round.format === 'project' ? 'Project submission' : round.format === 'presentation' ? 'Presentation' : 'Judged round'}</p>
                    <p>{guidance.window}</p>
                    <p>{guidance.detail}</p>
                    {round.format && round.format !== 'legacy' && (guidance.action === 'Open team'
                      ? <button type="button" className="participant-round-link" onClick={() => openSection('team')}>Open team <ArrowRight size={14} aria-hidden="true" /></button>
                      : <Link className="participant-round-link" to={`/events/${event.id}/rounds/${round.id}`}>{guidance.action} <ArrowRight size={14} aria-hidden="true" /></Link>)}
                  </div>
                  <span className={`participant-round-status participant-round-status-${round.status}`}>
                    {guidance.status}
                  </span>
                </div>; }) : <p className="participant-round-empty">The organiser has not announced any rounds yet.</p>}
              </div>
              <div className="participant-overview-next">
                <p className="participant-overview-eyebrow">Your next step</p>
                <h3>{nextStep.title}</h3>
                <p>{nextStep.detail}</p>
                {nextStep.section && <button type="button" onClick={() => { if (nextStep.section) openSection(nextStep.section); }}>
                  {nextStep.section === 'team' ? 'Open team' : nextStep.section === 'rounds' ? 'View rounds' : nextStep.section === 'results' ? 'View results' : 'Open submission'}
                  <ArrowRight size={16} aria-hidden="true" />
                </button>}
              </div>
            </div>
            <div className="participant-overview-team">
              <div className="participant-overview-team-icon"><Users size={22} aria-hidden="true" /></div>
              <div>
                <h3>{myTeam ? myTeam.name : 'Your team'}</h3>
                <p>{myTeam ? `${myTeam.memberCount} ${myTeam.memberCount === 1 ? 'member' : 'members'} in your team` : 'Create a team, join an open team or accept an invitation.'}</p>
              </div>
              <button type="button" onClick={() => openSection('team')}>Manage team <ArrowRight size={16} aria-hidden="true" /></button>
            </div>
          </section>}
          <div id="event-section-panel-about" role="region" aria-labelledby="event-section-tab-about" hidden={selectedSection !== 'about'} className="participant-section-panel space-y-5">
          {/* About / Description */}
          <Card className="p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 border-b border-border pb-3">
              About this event
            </h2>
            <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {event.description || 'The organiser has not added a description.'}
            </div>

            {(registration?.participantInstructions || event.participantInstructions) && registration?.status === 'registered' && (
              <div className="mt-6 pt-4 border-t border-border bg-slate-50 p-4 rounded-lg">
                <h3 className="text-xs font-semibold text-slate-900 mb-2">
                  Joining instructions
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                  {registration?.participantInstructions || event.participantInstructions}
                </p>
              </div>
            )}
          </Card>

          {/* Hackathon Details (If applicable) */}
          {isHackathon && (
            <Card className="p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900 border-b border-border pb-3 flex items-center gap-2">
                <Code2 className="h-5 w-5 text-brand-600" />
                <span>Hackathon rules</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3 rounded-lg bg-surface-subtle border border-border">
                  <div className="font-semibold text-slate-800 flex items-center gap-1.5 mb-1">
                    <Users className="h-3.5 w-3.5 text-brand-600" />
                    <span>Team size</span>
                  </div>
                  <div className="text-slate-600">
                    Teams may range from{' '}
                    <span className="font-semibold text-slate-900">
                      {event.teamSizeMin || 1}
                    </span>{' '}
                    to{' '}
                    <span className="font-semibold text-slate-900">
                      {event.teamSizeMax ?? 10} members
                    </span>.
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-surface-subtle border border-border">
                  <div className="font-semibold text-slate-800 flex items-center gap-1.5 mb-1">
                    <Calendar className="h-3.5 w-3.5 text-brand-600" />
                    <span>Project Submissions</span>
                  </div>
                  <div className="text-slate-600">
                    {event.submissionOpensAt && event.submissionClosesAt ? (
                      <span>
                        Opens: {formatDate(event.submissionOpensAt)}
                        <br />
                        Closes: {formatDate(event.submissionClosesAt)}
                      </span>
                    ) : (
                      <span>Submissions accepted during the event window.</span>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          )}
          </div>

          {/* Hackathon Teams (Phase 6C-1) */}
          <div id="event-section-panel-team" role="region" aria-labelledby="event-section-tab-team" hidden={selectedSection !== 'team'} className="participant-section-panel space-y-5">
          {isHackathon && (
            <Card className="p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <Users className="h-5 w-5 text-brand-600" />
                    <span>Hackathon Teams</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Form teams of {event.teamSizeMin || 1} to {event.teamSizeMax ?? 10} members.
                  </p>
                </div>
              </div>

              {teamActionSuccess && (
                <Alert variant="success" title="Success">
                  {teamActionSuccess}
                </Alert>
              )}

              {teamActionError && (
                <Alert variant="error" title="Team Error">
                  {teamActionError}
                </Alert>
              )}

              {/* View 1: Current User is in a Team */}
              {myTeam ? (
                <div className="p-4 rounded-lg border border-brand-200 bg-brand-50/20 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-bold text-slate-900">{myTeam.name}</h3>
                        <Badge variant="brand" className="text-xs">Your Team</Badge>
                        {(myTeam.createdById === user?.id || myTeam.members?.some(m => m.userId === user?.id && m.isOwner)) && (
                          <Badge variant="success" className="text-xs flex items-center gap-1">
                            <Crown className="h-3 w-3" />
                            Owner
                          </Badge>
                        )}
                        <Badge variant="neutral" className="text-xs">
                          {myTeam.members?.length || myTeam.memberCount} / {event.teamSizeMax ?? 10} Members
                        </Badge>
                      </div>
                      {myTeam.description && (
                        <p className="text-xs text-slate-600 mt-1">{myTeam.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {(myTeam.createdById === user?.id || myTeam.members?.some(m => m.userId === user?.id && m.isOwner)) &&
                        (myTeam.members?.length || myTeam.memberCount) < (event.teamSizeMax ?? 10) && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs flex items-center gap-1"
                            onClick={() => {
                              setGeneratedTokenNotice(null);
                              setShowInviteModal(true);
                            }}
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            Invite Member
                          </Button>
                        )}
                      <Button
                        size="sm"
                        variant="destructive"
                        className="text-xs flex items-center gap-1"
                        onClick={() => setShowLeaveTeamConfirm(true)}
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Leave Team
                      </Button>
                    </div>
                  </div>

                  {/* Team Members List */}
                  <div className="pt-3 border-t border-brand-100">
                    <div className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                      Roster
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {myTeam.members && myTeam.members.length > 0 ? (
                        myTeam.members.map((member) => (
                          <div
                            key={member.id}
                            className="flex items-center justify-between p-2.5 rounded-md bg-white border border-slate-200 text-xs shadow-xs"
                          >
                            <div className="min-w-0 pr-2">
                              <div className="font-semibold text-slate-900 truncate">
                                {member.user?.fullName || 'Participant'}
                              </div>
                              <div className="text-xs text-slate-500 truncate font-mono">
                                {member.user?.email || member.userId}
                              </div>
                            </div>
                            {member.isOwner && (
                              <Badge variant="brand" className="text-[10px] shrink-0 flex items-center gap-1">
                                <Crown className="h-3 w-3" />
                                Owner
                              </Badge>
                            )}
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-slate-500 italic">No member details available.</p>
                      )}
                    </div>
                  </div>

                  {/* Sent Invitations (Visible to Team Owner) */}
                  {(myTeam.createdById === user?.id || myTeam.members?.some(m => m.userId === user?.id && m.isOwner)) && (
                    <div className="pt-3 border-t border-brand-100 space-y-2">
                      <div className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                        Sent Invitations ({teamInvitations.length})
                      </div>
                      {generatedTokenNotice && (
                        <Alert variant="info" title="Invitation link">
                          <p className="font-mono text-xs select-all text-slate-800 break-all">{generatedTokenNotice}</p>
                          <p className="text-xs mt-1 text-slate-500">
                            Share this link with the person you invited. It expires in 7 days.
                          </p>
                        </Alert>
                      )}
                      {teamInvitations.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">No invitations sent yet.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {teamInvitations.map((inv) => (
                            <div
                              key={inv.id}
                              className="flex items-center justify-between p-2.5 rounded bg-white border border-slate-200 text-xs"
                            >
                              <div className="min-w-0 pr-2">
                                <span className="font-medium text-slate-800 block truncate">{inv.invitedEmail}</span>
                                <span className="text-xs text-slate-400 block">
                                  Expires {formatDate(inv.expiresAt)}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <Badge
                                  variant={
                                    inv.status === 'accepted'
                                      ? 'success'
                                      : inv.status === 'pending'
                                      ? 'brand'
                                      : 'neutral'
                                  }
                                  className="text-[10px] capitalize"
                                >
                                  {inv.status}
                                </Badge>
                                {inv.status === 'pending' && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-6 px-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-50 text-xs"
                                    isLoading={revokingInviteId === inv.id}
                                    onClick={() => handleRevokeInvite(inv.id)}
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : !isRegistered ? (
                /* View 2: User is NOT registered */
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
                  {teamInviteToken ? <>
                    <p className="font-medium text-slate-800 mb-1">You have a team invitation</p>
                    <p className="mb-3">Review the hackathon details and rules before accepting. Accepting registers you for this event and adds you to the team if registration and team places are available.</p>
                    <Button type="button" variant="primary" isLoading={isAcceptingToken} onClick={() => handleAcceptToken(teamInviteToken)}>
                      Accept invitation and join team
                    </Button>
                  </> : myPendingInvites.length > 0 ? <>
                    <p className="font-medium text-slate-800 mb-2">Your team invitations</p>
                    <p className="mb-3">Accepting an invitation registers you for this hackathon and joins the team if places are available.</p>
                    <div className="space-y-2">
                      {myPendingInvites.map((inv) => <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-white p-3">
                        <span className="font-semibold">{inv.teamName}</span>
                        <Button type="button" variant="primary" isLoading={isAcceptingToken} onClick={() => handleAcceptToken(inv.id)}>Accept and join</Button>
                      </div>)}
                    </div>
                  </> : <>
                    <p className="font-medium text-slate-800 mb-1">Register to join a team</p>
                    <p>Once you register for this hackathon, you can create or join a team.</p>
                  </>}
                </div>
              ) : (
                /* View 3: User IS registered, NOT in a team */
                <div className="space-y-4">
                  {teamInviteToken && <div className="rounded-lg border border-brand-200 bg-brand-50 p-4 text-xs text-slate-700">
                    <p className="font-semibold mb-2">You have a team invitation</p>
                    <Button type="button" variant="primary" isLoading={isAcceptingToken} onClick={() => handleAcceptToken(teamInviteToken)}>
                      Accept invitation and join team
                    </Button>
                  </div>}
                  {/* Received Invitations Banner */}
                  {myPendingInvites.length > 0 && (
                    <div className="p-3.5 rounded-lg bg-brand-50 border border-brand-200 text-xs text-brand-900 space-y-2">
                      <div className="font-bold flex items-center gap-1.5 text-brand-900">
                        <Mail className="h-4 w-4 text-brand-600" />
                        <span>Your team invitations</span>
                      </div>
                      <div className="space-y-2">
                        {myPendingInvites.map((inv) => (
                          <div
                            key={inv.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded bg-white border border-brand-100"
                          >
                            <div>
                              <span className="font-semibold text-slate-900">{inv.teamName}</span>
                              <span className="text-slate-500 text-xs block">
                                Invited by {inv.invitedByName} · Expires {formatDate(inv.expiresAt)}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                variant="primary"
                                className="text-xs"
                                onClick={() => handleAcceptToken(inv.id)}
                              >
                                Join Team
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-xs text-slate-500 hover:text-slate-700"
                                onClick={() => handleDeclineInvite(inv.id)}
                              >
                                Decline
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <span className="font-bold">You are not in a team yet.</span>
                      <p className="text-amber-800 text-xs mt-0.5">
                        Create a team, join an open team, or use an invitation code.
                      </p>
                    </div>
                    {canChangeTeam && (
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-xs flex items-center gap-1"
                          onClick={() => {
                            setTeamActionError(null);
                            setShowTokenAcceptModal(true);
                          }}
                        >
                          <Key className="h-3.5 w-3.5" />
                          Use invitation code
                        </Button>
                        <Button
                          size="sm"
                          variant="primary"
                          className="text-xs"
                          onClick={() => {
                            setTeamActionError(null);
                            setShowCreateTeamModal(true);
                          }}
                        >
                          Create Team
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Available Teams List */}
                  <div>
                    <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5">
                      Event Teams ({teams.length})
                    </h3>
                    {isLoadingTeams ? (
                      <div className="py-4 text-center space-y-2">
                        <Skeleton className="h-10 w-full" />
                        <Skeleton className="h-10 w-full" />
                      </div>
                    ) : teams.length === 0 ? (
                      <div className="p-6 text-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-500">
                        No teams have been formed yet. Be the first to create one!
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {teams.map((t) => {
                          const isFull = t.memberCount >= (event.teamSizeMax ?? 10);
                          const isJoiningThis = joiningTeamId === t.id;
                          return (
                            <div
                              key={t.id}
                              className="p-3 rounded-lg border border-slate-200 bg-white hover:border-slate-300 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h4 className="text-sm font-semibold text-slate-900">{t.name}</h4>
                                  <Badge
                                    variant={isFull ? 'neutral' : 'success'}
                                    className="text-[10px]"
                                  >
                                    {t.memberCount} / {event.teamSizeMax ?? 10} Members
                                  </Badge>
                                  {isFull && (
                                    <Badge variant="warning" className="text-[10px]">
                                      Full
                                    </Badge>
                                  )}
                                </div>
                                {t.description && (
                                  <p className="text-xs text-slate-500 mt-1 line-clamp-1">{t.description}</p>
                                )}
                                {t.owner && (
                                  <p className="text-xs text-slate-400 mt-0.5">
                                    Owner: {t.owner.fullName || t.owner.email}
                                  </p>
                                )}
                              </div>
                              <div className="shrink-0">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={isFull || isJoiningThis || !canChangeTeam}
                                  isLoading={isJoiningThis}
                                  onClick={() => handleJoinTeam(t.id)}
                                  className="text-xs flex items-center gap-1.5"
                                >
                                  {!isFull && <UserPlus className="h-3.5 w-3.5" />}
                                  <span>{isFull ? 'Team Full' : 'Join Team'}</span>
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </Card>
          )}
          </div>

          {/* Project Submission Card (EVT-007) */}
          <div id="event-section-panel-submission" role="region" aria-labelledby="event-section-tab-submission" hidden={selectedSection !== 'submission'} className="participant-section-panel space-y-5">
          {isRegistered && (
            <Card className="p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <FileText className="h-5 w-5 text-brand-600" />
                    <span>Project Submission</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Add your project details and links before the deadline.
                  </p>
                </div>
                {(!event.submissionClosesAt || new Date() <= new Date(event.submissionClosesAt)) &&
                  ['published', 'in_progress'].includes(event.status) && (
                    <Button
                      size="sm"
                      variant="primary"
                      className="text-xs flex items-center gap-1.5"
                      onClick={() => {
                        setSubmissionError(null);
                        setSubmissionSuccess(null);
                        setShowSubmissionModal(true);
                      }}
                    >
                      <PlusCircle className="h-4 w-4" />
                      {mySubmission ? 'Edit Submission' : 'Submit Project'}
                    </Button>
                  )}
              </div>

              {submissionSuccess && (
                <Alert variant="success" title="Success">
                  {submissionSuccess}
                </Alert>
              )}

              {submissionError && (
                <Alert variant="error" title="Submission Error">
                  {submissionError}
                </Alert>
              )}

              {isLoadingSubmission ? (
                <div className="py-4 text-center">
                  <Skeleton className="h-16 w-full" />
                </div>
              ) : mySubmission ? (
                <div className="p-4 rounded-lg border border-slate-200 bg-white space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900">{mySubmission.title}</h3>
                    <Badge variant="success" className="text-xs capitalize">
                      {mySubmission.status}
                    </Badge>
                  </div>

                  {mySubmission.description && (
                    <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed">
                      {mySubmission.description}
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
                    {mySubmission.repositoryUrl ? (
                      <div className="flex items-center gap-2 min-w-0">
                        <Code2 className="h-4 w-4 text-slate-400 shrink-0" />
                        <span className="text-slate-500 shrink-0">Repository:</span>
                        <a
                          href={mySubmission.repositoryUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-brand-600 hover:underline flex items-center gap-1 truncate"
                        >
                          <span className="truncate">{mySubmission.repositoryUrl}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      </div>
                    ) : (
                      <div className="text-slate-400 italic">No repository URL provided.</div>
                    )}

                    {mySubmission.demoUrl ? (
                      <div className="flex items-center gap-2 min-w-0">
                        <Globe className="h-4 w-4 text-slate-400 shrink-0" />
                        <span className="text-slate-500 shrink-0">Live Demo:</span>
                        <a
                          href={mySubmission.demoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-brand-600 hover:underline flex items-center gap-1 truncate"
                        >
                          <span className="truncate">{mySubmission.demoUrl}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      </div>
                    ) : (
                      <div className="text-slate-400 italic">No demo URL provided.</div>
                    )}
                  </div>

                  {mySubmission.submittedAt && (
                    <div className="text-xs text-slate-400 pt-1">
                      Submitted on {formatDate(mySubmission.submittedAt)}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-6 text-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-500 space-y-2">
                  <p>You have not submitted a project for this event yet.</p>
                  {(!event.submissionClosesAt || new Date() <= new Date(event.submissionClosesAt)) &&
                  ['published', 'in_progress'].includes(event.status) ? null : (
                    <p className="text-amber-700 font-medium">Submissions are currently closed.</p>
                  )}
                </div>
              )}
            </Card>
          )}
          </div>

          <div id="event-section-panel-rounds" role="region" aria-labelledby="event-section-tab-rounds" hidden={selectedSection !== 'rounds'} className="participant-section-panel space-y-4">
            {isHackathon && isRegistered && eventRounds.filter((round) => round.format && round.format !== 'legacy').map((round) => { const guidance = participantRoundView(round, event.timezone, Boolean(myTeam), now.getTime()); return <Card key={round.id} className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-4"><div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">Round {round.roundNumber} · {round.format?.replace('_', ' ')}</p>
                <h2 className="text-lg font-semibold">{round.name}</h2>
                <p className="text-sm text-slate-600">{round.description || (round.format === 'mcq' ? 'Complete the screening test when it opens.' : 'Review the task and submit your response.')}</p>
                <p className="text-xs text-slate-500">{guidance.status} · {guidance.window}</p>
                <p className="text-xs text-slate-500">{guidance.detail}</p>
              </div>
              {guidance.action === 'Open team'
                ? <Button variant="outline" size="sm" onClick={() => openSection('team')}>Open team</Button>
                : <Link to={`/events/${event.id}/rounds/${round.id}`} className={buttonStyles({ variant: 'outline', size: 'sm' })}>{guidance.action}</Link>}</div>
            </Card>; })}
          </div>

          {/* Participant Evaluation Appointments (EVT-009 / Phase 4D) */}
          <div id="event-section-panel-schedule" role="region" aria-labelledby="event-section-tab-schedule" hidden={selectedSection !== 'schedule'} className="participant-section-panel space-y-5">
          {isHackathon && isRegistered && myTeam && (
            <Card className="p-6 space-y-4" data-testid="participant-evaluation-section">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-brand-50 text-brand-600 rounded-lg">
                    <Presentation className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">Evaluation Schedule</h2>
                    <p className="text-xs text-slate-500">
                      Check when your team presents and how to join.
                    </p>
                  </div>
                </div>
              </div>

              {isLoadingRounds ? (
                <div className="space-y-3">
                  <Skeleton className="h-24 w-full" />
                </div>
              ) : scheduledRounds.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border bg-surface-subtle p-5 text-sm text-slate-600">
                  The organiser has not published an evaluation round yet. Check back here for your team's schedule.
                </p>
              ) : (
                <div className="space-y-3">
                  {scheduledRounds.map((round) => (
                    <ParticipantEvaluationSchedule
                      key={round.id}
                      eventId={event.id}
                      roundId={round.id}
                      roundName={round.name}
                      roundNumber={round.roundNumber}
                      teamId={myTeam.id}
                      teamName={myTeam.name}
                      timezone={event.timezone}
                      showEmptyState={true}
                    />
                  ))}
                </div>
              )}
            </Card>
          )}
          </div>

          {/* Published Results & Leaderboard (EVT-009) */}
          <div id="event-section-panel-results" role="region" aria-labelledby="event-section-tab-results" hidden={selectedSection !== 'results'} className="participant-section-panel space-y-5">
          {event.resultsPublishedAt && (
            <Card className="p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-amber-100 rounded-lg text-amber-700">
                    <Trophy className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">Official Results & Leaderboard</h2>
                    <p className="text-xs text-slate-500">
                      Scores and rankings published on {formatDate(event.resultsPublishedAt)}.
                    </p>
                  </div>
                </div>

              </div>

              {isLoadingResults ? (
                <div className="py-4 space-y-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : publicResults.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
                  No submissions were scored for this event.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {publicResults.map((result) => {
                    const isTop1 = result.rank === 1;
                    const isTop2 = result.rank === 2;
                    const isTop3 = result.rank === 3;
                    return (
                      <div
                        key={result.submissionId}
                        className={`p-3.5 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isTop1
                            ? 'bg-amber-50/60 border-amber-300'
                            : isTop2
                            ? 'bg-slate-50 border-slate-300'
                            : isTop3
                            ? 'bg-orange-50/40 border-orange-200'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`h-8 w-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                              isTop1
                                ? 'bg-amber-400 text-amber-950 shadow-xs'
                                : isTop2
                                ? 'bg-slate-300 text-slate-900'
                                : isTop3
                                ? 'bg-amber-600 text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            #{result.rank}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-sm text-slate-900 flex items-center gap-2">
                              <span className="truncate">{result.teamName || result.title}</span>
                              {result.teamName && (
                                <span className="text-xs text-slate-400 font-normal">({result.title})</span>
                              )}
                            </div>
                            {result.description && (
                              <p className="text-xs text-slate-500 line-clamp-1">{result.description}</p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-4 shrink-0 sm:self-center">
                          {result.demoUrl && (
                            <a
                              href={result.demoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-medium text-brand-600 hover:underline flex items-center gap-1"
                            >
                              <span>Demo</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                          <div className="text-right">
                            <span className="text-xs text-slate-500 block">Total Score</span>
                            <span className="text-sm font-bold text-slate-900">
                              {Number(result.totalScore).toFixed(1)} pts
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          )}
          </div>
        </div>
      </div>

      </div>

      {/* Create Team Dialog */}
      <Dialog
        isOpen={showCreateTeamModal}
        onClose={() => !isCreatingTeam && setShowCreateTeamModal(false)}
        title="Create Hackathon Team"
        description={`Create a new team for ${event?.title || 'this event'}. You will become the team owner.`}
      >
        <form onSubmit={handleCreateTeam} className="space-y-4">
          <FormField htmlFor="team-name" label="Team Name" required>
            <Input
              id="team-name"
              value={newTeamName}
              onChange={(e) => setNewTeamName(e.target.value)}
              placeholder="e.g. Cyber Innovators"
              required
              minLength={2}
              maxLength={120}
              autoFocus
            />
          </FormField>

          <FormField htmlFor="team-description" label="Description (Optional)">
            <Textarea
              id="team-description"
              value={newTeamDesc}
              onChange={(e) => setNewTeamDesc(e.target.value)}
              placeholder="What problem is your team solving?"
              rows={3}
              maxLength={1000}
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isCreatingTeam}
              onClick={() => setShowCreateTeamModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isCreatingTeam}
              disabled={!newTeamName.trim()}
            >
              Create Team
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Leave Team Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showLeaveTeamConfirm}
        onClose={() => !isLeavingTeam && setShowLeaveTeamConfirm(false)}
        onConfirm={handleLeaveTeam}
        title="Leave Team"
        description="Are you sure you want to leave this team? If you are the owner and sole member, the team will be removed. If other members remain, ownership will transfer to the next member."
        confirmLabel="Leave Team"
        cancelLabel="Stay in Team"
        variant="destructive"
        isLoading={isLeavingTeam}
      />

      {/* Invite Member Dialog */}
      <Dialog
        isOpen={showInviteModal}
        onClose={() => !isInviting && setShowInviteModal(false)}
        title="Invite Team Member"
        description="Enter your teammate's email address. They can create an account and join after opening the invitation link. The link expires in 7 days."
      >
        <form onSubmit={handleSendInvite} className="space-y-4">
          <FormField htmlFor="invite-email" label="Participant Email" required>
            <Input
              id="invite-email"
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="e.g. teammate@example.com"
              required
              autoFocus
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isInviting}
              onClick={() => setShowInviteModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isInviting}
              disabled={!inviteEmail.trim()}
            >
              Send invitation
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Accept Invitation Token Dialog */}
      <Dialog
        isOpen={showTokenAcceptModal}
        onClose={() => !isAcceptingToken && setShowTokenAcceptModal(false)}
        title="Accept Team Invitation"
        description="Enter the invitation code from your team owner."
      >
        <div className="space-y-4">
          <FormField htmlFor="invitation-code" label="Invitation code" required>
            <Input
              id="invitation-code"
              value={acceptTokenInput}
              onChange={(e) => setAcceptTokenInput(e.target.value)}
              placeholder="Paste your invitation code"
              required
              autoFocus
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isAcceptingToken}
              onClick={() => setShowTokenAcceptModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              isLoading={isAcceptingToken}
              disabled={!acceptTokenInput.trim()}
              onClick={() => handleAcceptToken(acceptTokenInput)}
            >
              Join Team
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Submission Dialog */}
      <Dialog
        isOpen={showSubmissionModal}
        onClose={() => !isSubmitting && setShowSubmissionModal(false)}
        title={mySubmission ? 'Edit Project Submission' : 'Submit Project'}
        description={`Add your project and links for ${event?.title || 'this event'}.`}
      >
        <form onSubmit={handleSaveSubmission} className="space-y-4">
          <FormField htmlFor="submission-title" label="Project Title" required>
            <Input
              id="submission-title"
              value={subTitle}
              onChange={(e) => setSubTitle(e.target.value)}
              placeholder="Project name"
              required
              minLength={2}
              maxLength={255}
              autoFocus
            />
          </FormField>

          <FormField htmlFor="submission-description" label="Project Description (Optional)">
            <Textarea
              id="submission-description"
              value={subDesc}
              onChange={(e) => setSubDesc(e.target.value)}
              placeholder="What did you build?"
              rows={3}
              maxLength={5000}
            />
          </FormField>

          <FormField htmlFor="submission-repository" label="Repository URL (Optional)">
            <Input
              id="submission-repository"
              type="url"
              value={subRepoUrl}
              onChange={(e) => setSubRepoUrl(e.target.value)}
              placeholder="https://github.com/..."
            />
          </FormField>

          <FormField htmlFor="submission-demo" label="Live Demo URL (Optional)">
            <Input
              id="submission-demo"
              type="url"
              value={subDemoUrl}
              onChange={(e) => setSubDemoUrl(e.target.value)}
              placeholder="https://..."
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => setShowSubmissionModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
              disabled={!subTitle.trim()}
            >
              {mySubmission ? 'Update Submission' : 'Submit Project'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
