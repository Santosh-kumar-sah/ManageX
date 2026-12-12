import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.SUPPORT_INBOX_EMAIL = 'support@example.test';

const [{ createApp }, { getTestMailbox, clearTestMailbox, setTransporterForTesting }] = await Promise.all([
  import('../app.js'), import('../platform/email/emailService.js'),
]);
const app = createApp();
const validRequest = {
  category: 'account_access', subject: 'Unable to access my account',
  message: 'I cannot sign in with my existing account email.', replyEmail: 'visitor@example.test',
  pagePath: '/auth/login',
};

async function csrfAgent() {
  const agent = request.agent(app);
  const bootstrap = await agent.get('/api/v1/auth/csrf').expect(200);
  const csrfCookie = bootstrap.headers['set-cookie'].find((cookie) => cookie.startsWith('managex_csrf='));
  assert.ok(csrfCookie);
  return { agent, token: decodeURIComponent(csrfCookie.split(';')[0].split('=')[1]) };
}

test('support status exposes availability without inbox address', async () => {
  const response = await request(app).get('/api/v1/support/status').expect(200);
  assert.equal(response.body.data.platformAvailable, true);
  assert.equal(response.body.data.eventQuestionsAvailable, true);
  assert.equal(JSON.stringify(response.body).includes('support@example.test'), false);
});

test('anonymous support request requires a CSRF token and validates input', async () => {
  const { agent, token } = await csrfAgent();
  await agent.post('/api/v1/support/requests').send(validRequest).expect(401);
  const invalid = await agent.post('/api/v1/support/requests').set('X-CSRF-Token', token)
    .send({ ...validRequest, message: 'short' }).expect(422);
  assert.equal(invalid.body.error.code, 'VALIDATION_ERROR');
});

test('valid support request reaches configured inbox and returns a reference', async () => {
  clearTestMailbox();
  const { agent, token } = await csrfAgent();
  const response = await agent.post('/api/v1/support/requests').set('X-CSRF-Token', token)
    .send(validRequest).expect(201);
  assert.match(response.body.data.reference, /^MX-/);
  const sent = getTestMailbox().at(-1);
  assert.equal(sent.to, 'support@example.test');
  assert.ok(sent.text.includes(validRequest.message));
  assert.ok(sent.text.includes(validRequest.replyEmail));
});

test('provider failure never returns a success receipt', async () => {
  setTransporterForTesting({ sendMail: async () => { throw new Error('provider unavailable'); } });
  try {
    const { agent, token } = await csrfAgent();
    const response = await agent.post('/api/v1/support/requests').set('X-CSRF-Token', token)
      .send(validRequest).expect(503);
    assert.equal(response.body.success, false);
    assert.equal(response.body.data, undefined);
  } finally { setTransporterForTesting(null); }
});

test('event questions require an authenticated account', async () => {
  const { agent, token } = await csrfAgent();
  await agent.post('/api/v1/support/events/00000000-0000-4000-8000-000000000001/questions')
    .set('X-CSRF-Token', token).send({ message: 'Can I take part online?' }).expect(401);
});

test('public support messages are rate limited', async () => {
  const { agent, token } = await csrfAgent();
  for (let index = 0; index < 6; index += 1) {
    await agent.post('/api/v1/support/requests').set('X-CSRF-Token', token)
      .set('X-Forwarded-For', '203.0.113.144').send(validRequest).expect(201);
  }
  const response = await agent.post('/api/v1/support/requests').set('X-CSRF-Token', token)
    .set('X-Forwarded-For', '203.0.113.144').send(validRequest).expect(429);
  assert.equal(response.body.error.code, 'RATE_LIMIT_EXCEEDED');
});
