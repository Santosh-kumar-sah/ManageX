import { randomUUID } from 'node:crypto';
import { env } from '../../config/env.js';
import { ServiceUnavailableError, NotFoundError } from '../common/errors.js';
import { sendEmail } from '../email/emailService.js';
import { withSystemTransaction } from '../database/transaction.js';
import { getPublicEventById, getParticipantEventById } from '../events/eventService.js';

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function receiptReference() {
  return `MX-${randomUUID()}`;
}

async function deliver(to, subject, text) {
  const result = await sendEmail({
    to, subject, text,
    html: `<div style="font-family:Arial,sans-serif;white-space:pre-wrap">${escapeHtml(text)}</div>`,
  });
  if (!result.delivered) throw new ServiceUnavailableError('Your message could not be sent. Please try again.', 'SUPPORT_DELIVERY_FAILED');
}

export function isEmailDeliveryAvailable() {
  return Boolean(env.BREVO_API_KEY || env.SMTP_HOST || env.NODE_ENV === 'test');
}

export function isPlatformSupportAvailable() {
  return Boolean(env.SUPPORT_INBOX_EMAIL && isEmailDeliveryAvailable());
}

export async function sendPlatformSupportRequest({ category, subject, message, replyEmail, pagePath, eventId, user }) {
  if (!isPlatformSupportAvailable()) {
    throw new ServiceUnavailableError('Technical support is being set up. Please try again later.', 'SUPPORT_NOT_CONFIGURED');
  }
  const reference = receiptReference();
  const text = [
    `Reference: ${reference}`,
    `Category: ${category}`,
    `Subject: ${subject}`,
    `Reply to: ${user?.email || replyEmail}`,
    `Account ID: ${user?.id || 'Signed-out visitor'}`,
    `Page: ${pagePath || 'Not provided'}`,
    `Event ID: ${eventId || 'Not provided'}`,
    '', 'Message:', message,
  ].join('\n');
  await deliver(env.SUPPORT_INBOX_EMAIL, `ManageX support request ${reference}`, text);
  return { reference };
}

export async function sendOrganiserQuestion({ eventId, user, message }) {
  if (!isEmailDeliveryAvailable()) {
    throw new ServiceUnavailableError('Event questions are temporarily unavailable. Please try again later.', 'SUPPORT_DELIVERY_UNAVAILABLE');
  }
  let event;
  try {
    event = await getPublicEventById(eventId);
  } catch (error) {
    if (!(error instanceof NotFoundError)) throw error;
    event = (await getParticipantEventById(eventId, user.id)).event;
  }
  const destination = await withSystemTransaction(async (client) => {
    const result = await client.query(
      'SELECT support_contact_email FROM events WHERE id = $1 AND organisation_id = $2',
      [event.id, event.organisationId]
    );
    return result.rows[0]?.support_contact_email || null;
  });
  if (!destination) {
    throw new ServiceUnavailableError('The organiser has not added a contact address for this event.', 'EVENT_CONTACT_UNAVAILABLE');
  }
  const reference = receiptReference();
  const text = [
    `Reference: ${reference}`,
    `Event: ${event.title}`,
    `Event ID: ${event.id}`,
    `From: ${user.fullName || user.email} <${user.email}>`,
    '', 'Question:', message,
  ].join('\n');
  await deliver(destination, `ManageX event question ${reference}`, text);
  return { reference };
}
