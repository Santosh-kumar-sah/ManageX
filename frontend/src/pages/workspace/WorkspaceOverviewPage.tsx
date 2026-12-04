import { useContext } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Building2, Compass, Shield, Users } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/api/AuthContext';
import { useOrg } from '@/api/OrgContext';
import { workspaceTools, WorkspaceToolsContext } from './workspaceTools';

const workspaceArtwork: Record<string, { src: string; width: number; height: number }> = {
  events: { src: '/art/workspace-events.webp', width: 1536, height: 1024 },
  meetings: { src: '/art/workspace-meetings.webp', width: 1536, height: 1024 },
  projects: { src: '/art/workspace-projects.webp', width: 1312, height: 1199 },
};

export function WorkspaceOverviewPage() {
  const { user } = useAuth();
  const { activeOrg, isLoading } = useOrg();
  const catalogue = useContext(WorkspaceToolsContext);

  if (isLoading && !activeOrg) return <p role="status">Loading workspace…</p>;

  if (!activeOrg) {
    const admin = user?.isPlatformAdmin;
    return (
      <div className="workspace-overview">
        <div className="workspace-overview-hero workspace-overview-hero-personal">
          <div>
            <p className="workspace-eyebrow">Your space</p>
            <h1>{admin ? 'Platform workspace' : 'Personal workspace'}</h1>
            <p>{admin ? 'Oversee the accounts and organisations that use ManageX.' : 'Your events and organisations are one step away.'}</p>
          </div>
          {admin ? <Shield size={34} aria-hidden="true" /> : <Building2 size={34} aria-hidden="true" />}
        </div>
        <section className="workspace-welcome" aria-labelledby="workspace-start-heading">
          <p className="workspace-eyebrow">Get started</p>
          <h2 id="workspace-start-heading">{admin ? 'Platform administration' : 'Your events and organisations'}</h2>
          <p>{admin ? 'Manage accounts, organisations and tools across ManageX.' : 'Open your event registrations, find an event to join, or create a workspace for your team.'}</p>
          <nav aria-label="Workspace actions">
            <Link className="workspace-action-link" to={admin ? '/platform' : '/events/dashboard'}>{admin ? 'Open platform administration' : 'Participant dashboard'}<ArrowRight size={17} aria-hidden="true" /></Link>
            {!admin && <Link className="workspace-text-link" to="/events">Browse public events</Link>}
            <Link className="workspace-text-link" to="/app/organisations">Create organisation</Link>
          </nav>
        </section>
      </div>
    );
  }

  const orgHref = '/app/organisations/' + activeOrg.id;
  const tools = catalogue.orgId === activeOrg.id ? catalogue.tools : undefined;
  const error = catalogue.orgId === activeOrg.id && catalogue.error;
  const rows = workspaceTools.flatMap(tool => {
    const record = tools?.find(item => item.slug === tool.slug);
    if (!record) return [];
    return [{ ...tool, enabled: record.isEnabled && record.isPlatformAvailable }];
  });
  const firstName = user?.fullName?.trim().split(/\s+/)[0];

  return (
    <div className="workspace-overview">
      <header className="workspace-overview-hero">
        <div className="workspace-overview-hero-main">
          <p className="workspace-eyebrow">Organisation overview</p>
          <h1>{firstName ? `Welcome back, ${firstName}` : 'Welcome to your workspace'}</h1>
          <p>Choose an area to continue your work in {activeOrg.name}.</p>
        </div>
        <img className="workspace-overview-art" src="/art/workspace-sculpture.webp" alt="" aria-hidden="true" width="1536" height="1024" decoding="async" />
      </header>

      <div className="workspace-overview-grid">
        <section className="workspace-overview-main" aria-labelledby="workspace-tools-heading">
          <div className="workspace-section-heading">
            <div>
              <p className="workspace-eyebrow">Everything in one place</p>
              <h2 id="workspace-tools-heading">Workspace tools</h2>
              <p>Open the area you need. Your access follows your organisation’s settings.</p>
            </div>
            {catalogue.canOpenSettings && <Link className="workspace-text-link" to={orgHref + '/modules'}>Manage tools <ArrowUpRight size={16} aria-hidden="true" /></Link>}
          </div>
          {error ? (
            <Alert variant="error">{error} <button type="button" className="workspace-text-link" onClick={catalogue.refresh}>Try again</button></Alert>
          ) : !tools ? (
            <div role="status" aria-label="Loading workspace tools" className="workspace-tool-grid">
              <Skeleton className="h-48 w-full" /><Skeleton className="h-48 w-full" /><Skeleton className="h-48 w-full" />
            </div>
          ) : rows.length ? (
            <ul className="workspace-tool-grid">
              {rows.map(({ slug, name, description, icon: Icon, enabled }, index) => {
                const artwork = workspaceArtwork[slug];
                const content = <>
                  <span className="workspace-tool-card-top">
                    {artwork
                      ? <img className="workspace-tool-art" src={artwork.src} alt="" aria-hidden="true" width={artwork.width} height={artwork.height} loading="lazy" decoding="async" />
                      : <span className="workspace-tool-icon"><Icon size={23} aria-hidden="true" /></span>}
                    <span className="workspace-tool-number">0{index + 1}</span>
                  </span>
                  <span className="workspace-tool-card-copy"><strong>{name}</strong><span>{description}</span></span>
                  <span className="workspace-tool-card-bottom">{enabled ? 'Open workspace' : 'Currently off'}{enabled && <ArrowRight size={17} aria-hidden="true" />}</span>
                </>;
                const destination = orgHref + '/' + slug;
                return <li key={slug}>{enabled
                  ? <>
                      <Link className="workspace-tool-card has-new-tab" to={destination}>{content}</Link>
                      <Link className="workspace-tool-new-tab" to={destination} target="_blank" rel="noopener noreferrer"
                        aria-label={`Open ${name} in a new tab`}>
                        New tab <ArrowUpRight size={15} aria-hidden="true" />
                      </Link>
                    </>
                  : <div className="workspace-tool-card is-disabled" aria-disabled="true">{content}</div>}
                </li>;
              })}
            </ul>
          ) : (
            <div className="workspace-empty-panel"><p>No tools are available for this organisation.</p></div>
          )}
        </section>

        <aside className="workspace-overview-aside" aria-label="Organisation details and shortcuts">
          <section className="workspace-summary-card">
            <p className="workspace-eyebrow">At a glance</p>
            <h2>{activeOrg.name}</h2>
            <dl>
              <div><dt>Your role</dt><dd>{activeOrg.role?.name || 'Member'}</dd></div>
              {typeof activeOrg.memberCount === 'number' && <div><dt><Users size={16} aria-hidden="true" /> Members</dt><dd>{activeOrg.memberCount} {activeOrg.memberCount === 1 ? 'member' : 'members'}</dd></div>}
              {tools && <div><dt>Available tools</dt><dd>{rows.filter(row => row.enabled).length} of {rows.length}</dd></div>}
            </dl>
          </section>
          <section className="workspace-shortcuts-card">
            <h2>Useful links</h2>
            <nav aria-label="Workspace shortcuts">
              <Link to="/app/organisations"><Building2 size={17} aria-hidden="true" /> All organisations <ArrowUpRight size={15} aria-hidden="true" /></Link>
              <Link to="/events"><Compass size={17} aria-hidden="true" /> Browse public events <ArrowUpRight size={15} aria-hidden="true" /></Link>
              {catalogue.canOpenSettings && <Link to={orgHref + '/modules'}><Shield size={17} aria-hidden="true" /> Workspace tools <ArrowUpRight size={15} aria-hidden="true" /></Link>}
            </nav>
          </section>
        </aside>
      </div>
    </div>
  );
}
