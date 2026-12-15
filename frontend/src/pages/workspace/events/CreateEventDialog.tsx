import React, { useState } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { apiClient, ApiError } from '@/api/client';
import { EventItem, EventType, EventVisibility, EventLocationType } from '@/types/events';

interface CreateEventDialogProps {
  isOpen: boolean;
  onClose: () => void;
  orgId: string;
  onEventCreated: (event: EventItem) => void;
}

const COMMON_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
];

export function CreateEventDialog({
  isOpen,
  onClose,
  orgId,
  onEventCreated,
}: CreateEventDialogProps) {
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [eventType, setEventType] = useState<EventType>('general_event');
  const [visibility, setVisibility] = useState<EventVisibility>('private');
  const [timezone, setTimezone] = useState(
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  );

  // Default dates: tomorrow 09:00 to 17:00
  const getDefaultDates = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);

    const tomorrowEnd = new Date(tomorrow);
    tomorrowEnd.setHours(17, 0, 0, 0);

    const pad = (n: number) => String(n).padStart(2, '0');
    const toLocalIso = (d: Date) =>
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

    return {
      start: toLocalIso(tomorrow),
      end: toLocalIso(tomorrowEnd),
    };
  };

  const initialDates = getDefaultDates();
  const [startAt, setStartAt] = useState(initialDates.start);
  const [endAt, setEndAt] = useState(initialDates.end);
  const [locationType, setLocationType] = useState<EventLocationType>('in_person');
  const [location, setLocation] = useState('');
  const [virtualUrl, setVirtualUrl] = useState('');
  const [capacity, setCapacity] = useState<string>('');
  const [teamSizeMax, setTeamSizeMax] = useState('');
  const [requiredAcademicFields, setRequiredAcademicFields] = useState<Array<'institution' | 'course' | 'studyYear'>>([]);
  const [registrationOpensAt, setRegistrationOpensAt] = useState('');
  const [registrationClosesAt, setRegistrationClosesAt] = useState('');
  const [participantInstructions, setParticipantInstructions] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!title.trim()) {
      setErrorMsg('Event title is required.');
      return;
    }

    const startDate = new Date(startAt);
    const endDate = new Date(endAt);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      setErrorMsg('Please specify valid start and end dates.');
      return;
    }

    if (endDate <= startDate) {
      setErrorMsg('End time must be strictly after the start time.');
      return;
    }

    let regOpenDate: Date | null = null;
    let regCloseDate: Date | null = null;

    if (registrationOpensAt) {
      regOpenDate = new Date(registrationOpensAt);
      if (isNaN(regOpenDate.getTime())) {
        setErrorMsg('Invalid registration opening date-time.');
        return;
      }
    }

    if (registrationClosesAt) {
      regCloseDate = new Date(registrationClosesAt);
      if (isNaN(regCloseDate.getTime())) {
        setErrorMsg('Invalid registration closing date-time.');
        return;
      }
      if (regCloseDate > startDate) {
        setErrorMsg('Registration closing time cannot be after the event start time.');
        return;
      }
      if (regOpenDate && regCloseDate <= regOpenDate) {
        setErrorMsg('Registration closing time must be after opening time.');
        return;
      }
    }

    if (capacity) {
      const capNum = Number(capacity);
      if (!Number.isInteger(capNum) || capNum <= 0) {
        setErrorMsg('Capacity must be a positive integer.');
        return;
      }
    }

    if (eventType === 'hackathon') {
      const limit = Number(teamSizeMax);
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        setErrorMsg('Choose a maximum team size between 1 and 100.');
        return;
      }
    }

    try {
      setIsSubmitting(true);

      const payload = {
        title: title.trim(),
        slug: slug.trim() ? slug.trim() : undefined,
        description: description.trim() ? description.trim() : undefined,
        eventType,
        visibility,
        timezone,
        startAt: startDate.toISOString(),
        endAt: endDate.toISOString(),
        locationType,
        location: locationType !== 'virtual' && location.trim() ? location.trim() : undefined,
        virtualUrl:
          locationType !== 'in_person' && virtualUrl.trim() ? virtualUrl.trim() : undefined,
        registrationOpensAt: regOpenDate ? regOpenDate.toISOString() : undefined,
        registrationClosesAt: regCloseDate ? regCloseDate.toISOString() : undefined,
        capacity: capacity ? parseInt(capacity, 10) : undefined,
        teamSizeMax: eventType === 'hackathon' ? Number(teamSizeMax) : undefined,
        requiredAcademicFields: eventType === 'hackathon' ? requiredAcademicFields : [],
        participantInstructions: participantInstructions.trim()
          ? participantInstructions.trim()
          : undefined,
      };

      const res = await apiClient<{ event: EventItem }>(`/organisations/${orgId}/events`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (res.data?.event) {
        onEventCreated(res.data.event);
        onClose();
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Failed to create event. Please check your inputs.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Create New Event"
      description="Plan and draft a new event or hackathon. It will be created in Draft status."
      className="max-w-2xl max-h-[90vh] overflow-y-auto"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        {errorMsg && <Alert variant="error">{errorMsg}</Alert>}

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Event Title <span className="text-rose-500">*</span>
          </label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Annual Global Hackathon 2026"
            required
            disabled={isSubmitting}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Event Type
            </label>
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value as EventType)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
              disabled={isSubmitting}
            >
              <option value="general_event">General Event / Conference</option>
              <option value="hackathon">Hackathon & Challenge</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Visibility
            </label>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as EventVisibility)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
              disabled={isSubmitting}
            >
              <option value="private">Private (Organisation Only)</option>
              <option value="public">Public (Listed Once Published)</option>
            </select>
          </div>
        </div>

        {eventType === 'hackathon' && (
          <div className="rounded-lg border border-brand-200 bg-brand-50/50 p-4">
            <label htmlFor="create-team-size-max" className="block text-sm font-medium text-slate-700 mb-1">
              Maximum members per team <span className="text-rose-500">*</span>
            </label>
            <Input
              id="create-team-size-max"
              type="number"
              min="1"
              max="100"
              step="1"
              value={teamSizeMax}
              onChange={(e) => setTeamSizeMax(e.target.value)}
              placeholder="e.g. 4"
              required
              disabled={isSubmitting}
            />
            <p className="mt-1 text-xs text-slate-600">Participants will see this limit when forming teams. You can change it later if no existing team exceeds the new limit.</p>
          </div>
        )}

        {eventType === 'hackathon' && (
          <fieldset className="rounded-lg border border-slate-200 p-4">
            <legend className="px-1 text-sm font-semibold text-slate-800">Academic details for registration</legend>
            <p className="mb-3 text-sm text-slate-600">Choose only the details participants must confirm before joining. Leave all unchecked for an open registration form.</p>
            {([['institution', 'Institution'], ['course', 'Course or programme'], ['studyYear', 'Year of study']] as const).map(([field, label]) => (
              <label key={field} className="mr-5 inline-flex items-center gap-2 text-sm text-slate-800">
                <input type="checkbox" checked={requiredAcademicFields.includes(field)} disabled={isSubmitting}
                  onChange={(event) => setRequiredAcademicFields((current) => event.target.checked ? [...current, field] : current.filter((item) => item !== field))} />
                {label}
              </label>
            ))}
          </fieldset>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Start Date & Time <span className="text-rose-500">*</span>
            </label>
            <Input
              type="datetime-local"
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              required
              disabled={isSubmitting}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              End Date & Time <span className="text-rose-500">*</span>
            </label>
            <Input
              type="datetime-local"
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
              required
              disabled={isSubmitting}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Event Timezone <span className="text-rose-500">*</span>
            </label>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
              disabled={isSubmitting}
            >
              {!COMMON_TIMEZONES.includes(timezone) && (
                <option value={timezone}>{timezone}</option>
              )}
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Location Type
            </label>
            <select
              value={locationType}
              onChange={(e) => setLocationType(e.target.value as EventLocationType)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
              disabled={isSubmitting}
            >
              <option value="in_person">In-Person</option>
              <option value="virtual">Virtual Online</option>
              <option value="hybrid">Hybrid</option>
            </select>
          </div>
        </div>

        {locationType !== 'virtual' && (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Physical Location / Venue
            </label>
            <Input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Building 4, Conference Hall A, San Francisco"
              disabled={isSubmitting}
            />
          </div>
        )}

        {locationType !== 'in_person' && (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Virtual URL (Stream or Conference)
            </label>
            <Input
              type="url"
              value={virtualUrl}
              onChange={(e) => setVirtualUrl(e.target.value)}
              placeholder="https://meet.google.com/abc-defg-hij"
              disabled={isSubmitting}
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Registration Opens At (Optional)
            </label>
            <Input
              type="datetime-local"
              value={registrationOpensAt}
              onChange={(e) => setRegistrationOpensAt(e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Registration Closes At (Optional)
            </label>
            <Input
              type="datetime-local"
              value={registrationClosesAt}
              onChange={(e) => setRegistrationClosesAt(e.target.value)}
              disabled={isSubmitting}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Max Capacity (Optional)
            </label>
            <Input
              type="number"
              min="1"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              placeholder="e.g. 150"
              disabled={isSubmitting}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Custom Slug (Optional)
            </label>
            <Input
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="e.g. global-hackathon-2026"
              disabled={isSubmitting}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Event Description
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief overview of the event theme, agenda, and expectations..."
            className="w-full rounded-md border border-slate-300 p-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
            disabled={isSubmitting}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Participant Instructions (Optional, Visible to Registrants)
          </label>
          <textarea
            rows={2}
            value={participantInstructions}
            onChange={(e) => setParticipantInstructions(e.target.value)}
            placeholder="Instructions or links displayed to confirmed registrants..."
            className="w-full rounded-md border border-slate-300 p-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
            disabled={isSubmitting}
          />
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting}>
            Create Draft Event
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
