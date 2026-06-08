import { Router, Request, Response } from 'express';
import { generateCaptcha } from '../../shared/utils/captcha';

const router = Router();

router.get('/', (_req: Request, res: Response) => {
  const result = generateCaptcha();
  res.json({ success: true, data: result });
});

export default router;
