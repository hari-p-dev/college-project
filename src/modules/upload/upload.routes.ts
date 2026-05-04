import { Router, Request, Response } from 'express';
import { authJwt, requireRole } from '../../shared/middleware/authJwt';
import { ROLES } from '../../shared/constants/index';
import { getPresignedUploadUrl, getPresignedStreamUrl, convertPptxToSlides } from '../../shared/utils/s3';
import { asyncHandler, success } from '../../shared/utils/response';
import { z } from 'zod';
import { validate } from '../../shared/middleware/validate';

const router = Router();
console.log('[UPLOAD ROUTES] module loaded');

const presignSchema = z.object({
  filename: z.string().min(1),
  mimetype: z.string().min(1),
  folder: z.string().optional(),
});

// Vendor/Staff requests a pre-signed URL to upload directly to S3
router.post(
  '/presign',
  authJwt,
  requireRole(ROLES.VENDOR, ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.INSTRUCTOR),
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
    console.log('[STREAM] hit, fileKey:', req.params.fileKey, 'auth header:', req.headers.authorization ? 'present' : 'absent');
    const fileKey = decodeURIComponent(req.params.fileKey as string);
    const url = await getPresignedStreamUrl(fileKey);
    console.log('[STREAM] success, url length:', url?.length);
    res.json(success({ url }, 'Stream URL generated'));
  })
);

// Convert PPTX to PNG slides at upload time, return S3 keys (not URLs)
router.post(
  '/ppt-convert',
  authJwt,
  requireRole(ROLES.VENDOR, ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.INSTRUCTOR),
  asyncHandler(async (req: Request, res: Response) => {
    const { fileKey } = req.body;
    if (!fileKey) return res.status(400).json({ success: false, message: 'fileKey required' });
    const slideKeys = await convertPptxToSlides(fileKey);
    res.json(success({ slideKeys }, 'Slides processed'));
  })
);

export default router;
