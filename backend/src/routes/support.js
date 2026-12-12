import { Router } from 'express';
import { z } from 'zod';
import { sendSuccess } from '../platform/common/responses.js';
import { ValidationError } from '../platform/common/errors.js';
import { requireAuth, requireVerifiedUser } from '../platform/middleware/auth.js';
import { createRateLimiter } from '../platform/middleware/rateLimiter.js';
import {
  isEmailDeliveryAvailable, isPlatformSupportAvailable, sendPlatformSupportRequest, sendOrganiserQuestion,
} from '../platform/support/supportService.js';

export const supportRouter = Router();

const platformRequestSchema = z.object({
  category: z.enum(['account_access', 'product_help', 'technical_issue', 'event_report']),
  subject: z.string().trim().min(5).max(120),
  message: z.string().trim().min(20).max(4000),
  replyEmail: z.string().trim().email().max(254),
  pagePath: z.string().max(500).regex(/^\/(?!\/)/).optional(),
  eventId: z.string().uuid().optional(),
}).strict();

const eventQuestionSchema = z.object({
  message: z.string().trim().min(10).max(4000),
}).strict();

const platformLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000, maxRequests: 6, keyPrefix: 'support-platform',
  message: 'Too many support requests. Please try again later.',
});
const eventLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000, maxRequests: 8, keyPrefix: 'support-event',
  message: 'Too many event questions. Please try again later.',
});

supportRouter.get('/status', (req, res) => sendSuccess(res, 200, {
  platformAvailable: isPlatformSupportAvailable(),
  eventQuestionsAvailable: isEmailDeliveryAvailable(),
}));

supportRouter.post('/requests', platformLimiter, async (req, res, next) => {
  try {
    const parsed = platformRequestSchema.safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Check the support form.', parsed.error.issues.map((issue) => ({
      field: issue.path.join('.'), message: issue.message,
    })));
    const result = await sendPlatformSupportRequest({ ...parsed.data, user: req.user });
    return sendSuccess(res, 201, result);
  } catch (error) { next(error); }
});

supportRouter.post('/events/:eventId/questions', requireAuth, requireVerifiedUser, eventLimiter,
  async (req, res, next) => {
    try {
      const eventIdResult = z.string().uuid().safeParse(req.params.eventId);
      if (!eventIdResult.success) throw new ValidationError('Enter a valid event ID.');
      const parsed = eventQuestionSchema.safeParse(req.body);
      if (!parsed.success) throw new ValidationError('Write a question of at least 10 characters.');
      const result = await sendOrganiserQuestion({ eventId: eventIdResult.data, user: req.user, message: parsed.data.message });
      return sendSuccess(res, 201, result);
    } catch (error) { next(error); }
  }
);
