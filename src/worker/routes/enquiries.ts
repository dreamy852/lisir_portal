import {Hono} from 'hono';
import {enquirySchema} from '../../shared/schemas';
import {createRateLimitMiddleware, getClientIp} from '../middleware/rateLimit';
import {dispatchEmail} from '../services/email';
import {verifyTurnstileToken} from '../services/turnstile';
import type {AppVariables, WorkerEnv} from '../types';

export const enquiryRoutes = new Hono<{Bindings: WorkerEnv; Variables: AppVariables}>();

enquiryRoutes.post(
  '/enquiries',
  createRateLimitMiddleware('enquiry_submit', 8, 5 * 60 * 1000),
  async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({error: 'invalid_json'}, 400);
    }

    const parsed = enquirySchema.safeParse(body);
    if (!parsed.success) {
      return c.json({error: 'validation_error', issues: parsed.error.flatten()}, 400);
    }

    const data = parsed.data;
    const ip = getClientIp(c.req.raw);
    const turnstile = await verifyTurnstileToken(data.turnstileToken, ip, c.env);
    if (!turnstile.success) {
      return c.json({error: 'turnstile_failed', message: turnstile.error}, 400);
    }

    const id = `enq_${crypto.randomUUID()}`;
    await c.env.DB.prepare(
      `INSERT INTO enquiries (id, name, email, phone, subject, message, preferred_language)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(id, data.name, data.email.toLowerCase(), data.phone, data.subject, data.message, data.preferredLanguage)
      .run();

    const ownerEmail = c.env.OWNER_NOTIFICATION_EMAIL?.trim();
    if (ownerEmail) {
      await dispatchEmail(c.env.DB, c.env, {
        to: ownerEmail,
        templateKey: 'owner_enquiry',
        language: 'en',
        payload: {
          senderName: data.name,
          senderEmail: data.email,
          enquirySubject: data.subject,
          enquiryMessage: data.message,
        },
        relatedEntityType: 'enquiry',
        relatedEntityId: id,
      });
    }

    return c.json({enquiryId: id, status: 'received'}, 201);
  },
);
