import { Router, Request, Response } from 'express';
import { authJwt, requireRole } from '../../shared/middleware/authJwt';
import { ROLES } from '../../shared/constants';
import { getPresignedUploadUrl, getPresignedStreamUrl, convertPptxToSlides } from '../../shared/utils/s3';
import { asyncHandler, success } from '../../shared/utils/response';
import { z } from 'zod';
import { validate } from '../../shared/middleware/validate';

const router = Router();

const presignSchema = z.object({
  filename: z.string().min(1),
  mimetype: z.string().min(1),
  folder: z.string().optional(),
});

// Vendor requests a pre-signed URL to upload directly to S3
router.post(
  '/presign',
  authJwt,
  requireRole(ROLES.VENDOR),
  validate(presignSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const { filename, mimetype, folder } = req.body;
    const result = await getPresignedUploadUrl(filename, mimetype, folder);
    res.json(success(result, 'Pre-signed upload URL generated'));
  })
);

// Any user gets a signed URL to stream/download a file (publicly available files like thumbnails)
router.get(
  '/stream/:fileKey',
  asyncHandler(async (req: Request, res: Response) => {
    const fileKey = decodeURIComponent(req.params.fileKey as string);
    const url = await getPresignedStreamUrl(fileKey);
    res.json(success({ url }, 'Stream URL generated'));
  })
);

// Convert PPTX to PNG slides and return signed URLs
router.post(
  '/convert-pptx',
  authJwt,
  asyncHandler(async (req: Request, res: Response) => {
    const { fileKey } = req.body;
    if (!fileKey) return res.status(400).json({ success: false, message: 'fileKey required' });
    const slideKeys = await convertPptxToSlides(fileKey);
    const urls = await Promise.all(slideKeys.map(k => getPresignedStreamUrl(k)));
    res.json(success({ slides: urls }, 'Slides generated'));
  })
);

export default router;
