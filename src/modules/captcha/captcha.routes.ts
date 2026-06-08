import { Router, Request, Response } from 'express';
import { generateCaptcha } from '../../shared/utils/captcha';

const router = Router();

/**
 * GET /api/captcha
 * Returns a fresh CAPTCHA image (base64 SVG data URI) and its UUID.
 * No authentication required — this is called from the login page.
 */
router.get('/', (_req: Request, res: Response) => {
  const result = generateCaptcha();
  res.json({ success: true, data: result });
});

export default router;
