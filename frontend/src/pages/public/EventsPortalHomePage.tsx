import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight, CalendarDays, MapPin, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { Alert } from '@/components/ui/Alert';
import { apiClient, ApiError } from '@/api/client';
import type { EventItem } from '@/types/events';
import './publicEvents.css';

const eventTypes = [
  { value: 'all', label: 'All events' },
  { value: 'hackathon', label: 'Hackathons' },
  { value: 'general_event', label: 'General events' },
] as const;

function eventTypeFromSearch(search: string): typeof eventTypes[number]['value'] {
  const type = new URLSearchParams(search).get('type');
  return eventTypes.find(({ value }) => value === type)?.value ?? 'all';
}

function eventTime(iso: string, timezone: string, options: Intl.DateTimeFormatOptions) {
  if (!iso) return 'To be announced';
  try {
    return new Intl.DateTimeFormat(undefined, { ...options, timeZone: timezone || 'UTC' }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function EventListing({ event }: { event: EventItem }) {
  const host = typeof event.organisation === 'string' ? event.organisation : event.organisation?.name;
  const format = event.locationType === 'virtual' ? 'Online' : event.locationType === 'hybrid' ? 'Hybrid' : 'In person';
  const dateOptions: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' };

  return (
    <li className="public-event-card">
      <div className="public-event-date" aria-hidden="true">
        <span className="block text-xs font-semibold">{eventTime(event.startAt, event.timezone, { month: 'short' })}</span>
        <span className="block text-3xl font-semibold tracking-tight">{eventTime(event.startAt, event.timezone, { day: 'numeric' })}</span>
      </div>
      <div className="public-event-card-body">
        <div className="public-event-card-tags">
          <span className="public-event-type">{event.eventType === 'hackathon' ? 'Hackathon' : 'General event'}</span>
          <span className="inline-flex items-center gap-1 text-slate-600"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{format}</span>
        </div>
        <h2 className="public-event-card-title">
          <Link to={`/events/${event.id}`}>{event.title}</Link>
        </h2>
        {host && <p className="public-event-host">Hosted by {host}</p>}
      </div>
      {event.description && <p className="public-event-description line-clamp-3">{event.description}</p>}
      <Link to={`/events/${event.id}`} className="public-event-row-action" aria-label={`View ${event.title}`}>
        View event <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </Link>
      <div className="public-event-card-meta">
        <span><strong>Starts</strong> <time dateTime={event.startAt}>{eventTime(event.startAt, event.timezone, dateOptions)}</time></span>
        <span><strong>Ends</strong> <time dateTime={event.endAt}>{eventTime(event.endAt, event.timezone, dateOptions)}</time></span>
        <span>{event.timezone || 'UTC'}</span>
        {event.capacity != null && <span>{event.capacity} places</span>}
      </div>
    </li>
  );
}

export function EventsPortalHomePage() {
  const { search } = useLocation();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<typeof eventTypes[number]['value']>(() => eventTypeFromSearch(search));
  const latestRequest = useRef(0);

  useEffect(() => {
    setSelectedType(eventTypeFromSearch(search));
  }, [search]);

  const fetchEvents = useCallback(async (search: string) => {
    const requestId = ++latestRequest.current;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      params.set('limit', '50');
      const result = await apiClient<{ events: EventItem[] }>(`/events?${params}`);
      if (requestId === latestRequest.current) setEvents(result.data?.events || []);
    } catch (error) {
      if (requestId === latestRequest.current) {
        setErrorMessage(error instanceof ApiError ? error.message : 'We could not load the events. Please try again.');
      }
    } finally {
      if (requestId === latestRequest.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => { void fetchEvents(searchQuery); }, 300);
    return () => {
      clearTimeout(timer);
      latestRequest.current++;
    };
  }, [searchQuery, fetchEvents]);

  const filteredEvents = selectedType === 'all' ? events : events.filter((event) => event.eventType === selectedType);
  const hasFilters = searchQuery.trim() !== '' || selectedType !== 'all';

  return (
    <div className="public-events-page">
      <header className="public-discovery-hero">
        <div className="public-discovery-hero-inner">
          <p className="public-discovery-eyebrow">Events &amp; hackathons</p>
          <h1>Find your next event</h1>
          <p className="public-discovery-intro">Discover public hackathons and events, check the details, and choose how to take part.</p>
          <div className="public-discovery-search">
            <label className="sr-only" htmlFor="public-event-search">Search public events</label>
            <Search className="pointer-events-none h-5 w-5 text-slate-500" aria-hidden="true" />
            <Input id="public-event-search" type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search events" className="h-12 border-0 bg-transparent pl-0 shadow-none focus-visible:ring-0" />
          </div>
        </div>
      </header>
      <div className="public-discovery-content">
        <div aria-label="Filter by event type" role="group" className="public-discovery-filters">
          {eventTypes.map(({ value, label }) => (
            <button key={value} type="button" aria-pressed={selectedType === value} onClick={() => setSelectedType(value)}
              className={selectedType === value ? 'is-active' : ''}>
              {label}
            </button>
          ))}
        </div>
        <div className="public-discovery-results-heading">
          <div>
            <p className="public-discovery-eyebrow">Explore</p>
            <h2>Public events</h2>
            <p>Find the dates, format and organiser before you join.</p>
          </div>
          {!isLoading && !errorMessage && <p role="status">{filteredEvents.length} {filteredEvents.length === 1 ? 'event' : 'events'}</p>}
        </div>
      </div>
      {errorMessage ? (
        <Alert variant="error" className="public-discovery-feedback">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{errorMessage}</span><Button size="sm" variant="outline" onClick={() => fetchEvents(searchQuery)}>Try again</Button>
          </div>
        </Alert>
      ) : isLoading ? (
        <div role="status" className="public-discovery-feedback space-y-4 py-6">
          <span className="sr-only">Loading events</span>
          {[0, 1, 2].map((row) => <Skeleton key={row} className="h-20 w-full rounded-lg" />)}
        </div>
      ) : filteredEvents.length ? (
        <ul aria-label="Public events" className="public-event-grid">
          {filteredEvents.map((event) => <EventListing key={event.id} event={event} />)}
        </ul>
      ) : (
        <section className="public-discovery-feedback rounded-xl border border-border bg-white px-5 py-12 text-center sm:py-16">
          <CalendarDays className="mx-auto mb-4 h-8 w-8 text-brand-700" aria-hidden="true" />
          <h2 className="text-xl font-semibold text-slate-900">{hasFilters ? 'No matching events' : 'No public events yet'}</h2>
          <p className="mt-2 text-sm text-slate-600">{hasFilters ? 'Try a different event name or reset your filters.' : 'Events will appear here when organisers publish them.'}</p>
          {hasFilters && (
            <Button className="mt-5" variant="outline" onClick={() => { setSearchQuery(''); setSelectedType('all'); }}>Reset filters</Button>
          )}
        </section>
      )}
    </div>
  );
}
