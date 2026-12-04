import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { WorkspaceToolsContext } from './workspaceTools';
import { WorkspaceOverviewPage } from './WorkspaceOverviewPage';

// Mock useOrg hook to test with active organisation context
vi.mock('@/api/OrgContext', () => ({
  useOrg: vi.fn(() => ({
    activeOrg: {
      id: 'org-test-123',
      name: 'Innovation Hub',
      slug: 'innovation-hub',
      status: 'active',
      memberCount: 8,
      role: { slug: 'organisation_admin', name: 'Organisation Admin' },
    },
    organisations: [
      {
        id: 'org-test-123',
        name: 'Innovation Hub',
        slug: 'innovation-hub',
        status: 'active',
        memberCount: 8,
        role: { slug: 'organisation_admin', name: 'Organisation Admin' },
      },
    ],
    switchOrg: vi.fn(),
  })),
}));

// Mock useAuth hook
vi.mock('@/api/AuthContext', () => ({
  useAuth: vi.fn(() => ({
    user: {
      id: 'user-1',
      fullName: 'Test User',
      email: 'test@managex.internal',
      isPlatformAdmin: false,
      status: 'active',
    },
  })),
}));

// Mock apiClient to avoid network requests during static test render
vi.mock('@/api/client', () => ({
  apiClient: vi.fn().mockResolvedValue({ data: { modules: [] } }),
}));

describe('Stage 2 — Workspace Overview & Dashboard UX', () => {
  it('1. Renders the active organisation name and role dynamically', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WorkspaceOverviewPage />
      </MemoryRouter>
    );

    expect(html).toContain('Innovation Hub');
    expect(html).toContain('Organisation Admin');
    expect(html).toContain('8 members');
  });

  it('2. Does NOT contain developer API probe or uptime heartbeat counters', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WorkspaceOverviewPage />
      </MemoryRouter>
    );

    expect(html).not.toContain('Express API Probe');
    expect(html).not.toContain('uptimeSeconds');
    expect(html).not.toContain('/api/v1/health');
    expect(html).not.toContain('Refresh API Status');
  });

  it('3. Does NOT contain developer phase milestone badges', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WorkspaceOverviewPage />
      </MemoryRouter>
    );

    expect(html).not.toContain('Scheduled for Phase 6');
    expect(html).not.toContain('Scheduled for Phase 7');
    expect(html).not.toContain('Scheduled for Phase 8');
    expect(html).not.toContain('View Placeholder Shell');
  });

  it('links to enabled workspace tools and marks unavailable tools without a link', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WorkspaceToolsContext.Provider value={{ orgId: 'org-test-123', canOpenSettings: true, tools: [
          { slug: 'events', isEnabled: true, isPlatformAvailable: true },
          { slug: 'meetings', isEnabled: false, isPlatformAvailable: true },
          { slug: 'projects', isEnabled: true, isPlatformAvailable: false },
        ] }}>
          <WorkspaceOverviewPage />
        </WorkspaceToolsContext.Provider>
      </MemoryRouter>
    );
    expect(html).toContain('href="/app/organisations/org-test-123/events"');
    expect(html).toContain('href="/app/organisations/org-test-123/modules"');
    expect(html).not.toContain('href="/app/organisations/org-test-123/meetings"');
    expect(html).not.toContain('href="/app/organisations/org-test-123/projects"');
    expect(html).toContain('Projects &amp; Tasks');
    expect(html).toContain('src="/art/workspace-sculpture.webp"');
    expect(html).toContain('src="/art/workspace-events.webp"');
    expect(html).toContain('src="/art/workspace-meetings.webp"');
    expect(html).toContain('src="/art/workspace-projects.webp"');
    expect(html).toContain('aria-label="Open Events &amp; Hackathons in a new tab"');
    expect(html).not.toContain('aria-label="Open Meetings in a new tab"');
    expect(html).not.toContain('aria-label="Open Projects &amp; Tasks in a new tab"');
  });

  it('offers a separate new-tab link while each module card keeps its same-tab link', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WorkspaceToolsContext.Provider value={{ orgId: 'org-test-123', tools: [
          { slug: 'events', isEnabled: true, isPlatformAvailable: true },
          { slug: 'meetings', isEnabled: true, isPlatformAvailable: true },
          { slug: 'projects', isEnabled: true, isPlatformAvailable: true },
        ] }}>
          <WorkspaceOverviewPage />
        </WorkspaceToolsContext.Provider>
      </MemoryRouter>
    );
    const links = [...html.matchAll(/<a\b[^>]*>/g)].map(match => match[0]);

    for (const slug of ['events', 'meetings', 'projects']) {
      const destination = `/app/organisations/org-test-123/${slug}`;
      const moduleLinks = links.filter(link => link.includes(`href="${destination}"`));
      expect(moduleLinks).toHaveLength(2);
      expect(moduleLinks.some(link => link.includes('class="workspace-tool-card has-new-tab"') && !link.includes('target="_blank"'))).toBe(true);
      expect(moduleLinks.some(link => link.includes('target="_blank"') && link.includes('rel="noopener noreferrer"') && link.includes('in a new tab'))).toBe(true);
    }
  });

  it('shows loading while real tools are unknown, including after switching organisations', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WorkspaceToolsContext.Provider value={{ orgId: 'previous-org', tools: [
          { slug: 'meetings', isEnabled: true, isPlatformAvailable: true },
        ] }}>
          <WorkspaceOverviewPage />
        </WorkspaceToolsContext.Provider>
      </MemoryRouter>
    );
    expect(html).toContain('Loading workspace tools');
    expect(html).not.toContain('href="/app/organisations/org-test-123/meetings"');
    expect(html).not.toContain('No recent activity logged yet');
  });

  it('6. Renders truthful zero-organisation empty state with Create Organisation for regular users', async () => {
    const OrgContextModule = await import('@/api/OrgContext');
    vi.spyOn(OrgContextModule, 'useOrg').mockReturnValueOnce({
      activeOrg: null,
      organisations: [],
      activeDetails: null,
      isLoading: false,
      switchOrg: vi.fn(),
      refreshOrganisations: vi.fn(),
      createOrganisation: vi.fn(),
    });

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WorkspaceOverviewPage />
      </MemoryRouter>
    );

    expect(html).toContain('Personal workspace');
    expect(html).toContain('href="/events/dashboard"');
    expect(html).toContain('Create organisation');
    expect(html).not.toContain('hackathon participant');
  });

  it('7. Renders Operator Console CTA alongside Create Organisation for Platform Admin with zero tenant orgs', async () => {
    const OrgContextModule = await import('@/api/OrgContext');
    const AuthContextModule = await import('@/api/AuthContext');

    vi.spyOn(OrgContextModule, 'useOrg').mockReturnValueOnce({
      activeOrg: null,
      organisations: [],
      activeDetails: null,
      isLoading: false,
      switchOrg: vi.fn(),
      refreshOrganisations: vi.fn(),
      createOrganisation: vi.fn(),
    });

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValueOnce({
      user: {
        id: 'platform-admin-1',
        fullName: 'Super Admin',
        email: 'superadmin@managex.internal',
        isPlatformAdmin: true,
        platformRole: 'platform_super_admin',
        status: 'active',
      },
      isLoading: false,
      isAuthenticated: true,
      refreshUser: vi.fn(),
      logout: vi.fn(),
    });

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WorkspaceOverviewPage />
      </MemoryRouter>
    );

    expect(html).toContain('Platform workspace');
    expect(html).toContain('Open platform administration');
    expect(html).toContain('Create organisation');
  });
});
