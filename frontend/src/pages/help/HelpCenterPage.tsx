import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

const articles = [
  { audience: 'Organisers', title: 'Set up an event', body: 'Create an event in your workspace, review its dates and registration settings, then publish it when ready.' },
  { audience: 'Organisers', title: 'Invite organisation members', body: 'Open Members & Roles in your workspace to invite colleagues and choose their access.' },
  { audience: 'Participants', title: 'Join an event', body: 'Open the event link, sign in or create an account, then use the registration option on the event page.' },
  { audience: 'Participants', title: 'Join a hackathon team', body: 'After registration, open Your team on the event page. Create a team or accept an invitation from a teammate.' },
  { audience: 'Participants', title: 'Find your round activity', body: 'Open My events, choose your hackathon, and check Rounds for tests, submissions, deadlines and results.' },
  { audience: 'Account', title: 'Reset your password', body: 'Use Forgot password on the sign-in page. Follow the link sent to your account email.' },
];

export function HelpCenterPage() {
  const [query, setQuery] = useState('');
  const { pathname } = useLocation();
  const base = pathname.startsWith('/events') ? '/events/help' : pathname.startsWith('/app') ? '/app/help' : '/help';
  const visible = articles.filter((article) => `${article.audience} ${article.title} ${article.body}`.toLowerCase().includes(query.trim().toLowerCase()));

  return <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
    <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">ManageX help</p>
    <h1 className="mt-2 text-4xl font-semibold text-slate-900">How can we help?</h1>
    <p className="mt-3 max-w-2xl text-slate-600">Find practical steps for your workspace, account or event participation.</p>
    <label htmlFor="help-search" className="mt-8 block text-sm font-semibold text-slate-800">Search help topics</label>
    <input id="help-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)}
      placeholder="Search by topic" className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900" />
    <div className="mt-6 grid gap-4 sm:grid-cols-2">
      {visible.map((article) => <article key={article.title} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <span className="text-xs font-semibold uppercase tracking-wide text-brand-700">{article.audience}</span>
        <h2 className="mt-2 text-lg font-semibold text-slate-900">{article.title}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">{article.body}</p>
      </article>)}
    </div>
    {visible.length === 0 && <p role="status" className="mt-6 text-slate-600">No topics found. Try another search or contact ManageX.</p>}
    <div className="mt-8 rounded-xl border border-brand-200 bg-brand-50 p-6">
      <h2 className="text-lg font-semibold text-slate-900">Still need help?</h2>
      <p className="mt-1 text-sm text-slate-600">For account or platform problems, contact ManageX. For event rules, dates or judging, use Contact organiser on that event page.</p>
      <Link to={`${base}/contact`} className="mt-4 inline-flex rounded-md bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800">Contact ManageX</Link>
    </div>
  </div>;
}
