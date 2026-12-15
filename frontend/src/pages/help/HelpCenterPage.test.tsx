import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { HelpCenterPage } from './HelpCenterPage';
import { PlatformSupportPage } from './PlatformSupportPage';
import * as AuthModule from '@/api/AuthContext';

describe('support entry points', () => {
  it('keeps participant help in the event area and separates organiser questions', () => {
    const html = renderToStaticMarkup(<MemoryRouter initialEntries={['/events/help']}><HelpCenterPage /></MemoryRouter>);
    expect(html).toContain('href="/events/help/contact"');
    expect(html).toContain('For event rules, dates or judging');
    expect(html).toContain('Join a hackathon team');
  });

  it('uses workspace help for organisers', () => {
    const html = renderToStaticMarkup(<MemoryRouter initialEntries={['/app/help']}><HelpCenterPage /></MemoryRouter>);
    expect(html).toContain('href="/app/help/contact"');
  });

  it('keeps the contact form disabled until availability is confirmed', () => {
    vi.spyOn(AuthModule, 'useAuth').mockReturnValue({
      user: null, isLoading: false, isAuthenticated: false, refreshUser: vi.fn(), logout: vi.fn(),
    });
    const html = renderToStaticMarkup(<MemoryRouter initialEntries={['/events/help/contact']}><PlatformSupportPage /></MemoryRouter>);
    expect(html).toContain('Checking support availability');
    expect(html).toContain('disabled=""');
    vi.restoreAllMocks();
  });
});
