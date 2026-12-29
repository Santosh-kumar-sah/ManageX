import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { describe, expect, it } from 'vitest';
import { RegisterPage } from './RegisterPage';

function renderRegister(path: string) {
  return renderToStaticMarkup(<StaticRouter location={path}><RegisterPage /></StaticRouter>);
}

describe('registration entry', () => {
  it('selects organisation setup only when the organiser link requests it', () => {
    const organiser = renderRegister('/auth/register?accountType=organisation');
    expect(organiser).toContain('Organisation name');
    expect(organiser).toContain('aria-pressed="true"');

    const participant = renderRegister('/auth/register');
    expect(participant).not.toContain('Organisation name');
    expect(participant).toContain('Register for events and join hackathons');
  });
});
