import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { authJwt, requireRole } from '../../shared/middleware/authJwt';
import { ROLES } from '../../shared/constants/index';
import { getPresignedUploadUrl, getPresignedStreamUrl, convertPptxToSlides, uploadToS3, convertFileToSlides } from '../../shared/utils/s3';
import { asyncHandler, success } from '../../shared/utils/response';
import { z } from 'zod';
import { validate } from '../../shared/middleware/validate';

const router = Router();

// Multer setup
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const uploadDir = path.join(process.cwd(), 'uploads', 'tmp');
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    cb(null, `${uuidv4()}${path.extname(file.originalname)}`);
  }
});
const upload = multer({ storage });

// Public: upload for instructor applications (rate-limited, no auth)
router.post(
  '/application',
  upload.single('file'),
  asyncHandler(async (req: Request, res: Response) => {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
    const fileKey = `applications/${req.file.filename}`;
    await uploadToS3(req.file.path, fileKey, req.file.mimetype);
    fs.unlinkSync(req.file.path);
    res.json(success({ fileKey, url: fileKey }, 'File uploaded'));
  })
);

const presignSchema = z.object({
  filename: z.string().min(1),
  mimetype: z.string().min(1),
  folder: z.string().optional(),
});

// Direct PPT Upload & Convert via Multer
router.post(
  '/ppt',
  authJwt,
  requireRole(ROLES.VENDOR, ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.INSTRUCTOR),
  upload.single('file'),
  asyncHandler(async (req: Request, res: Response) => {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
    
    const localPath = req.file.path;
    const originalName = req.file.originalname;
    const fileKey = `courses/${req.file.filename}`;
    
    try {
      // 1. Upload original to S3
      await uploadToS3(localPath, fileKey, req.file.mimetype);
      
      // 2. Convert to slides
      const slideKeys = await convertFileToSlides(localPath, fileKey);
      
      res.json(success({ fileKey, originalName, slideKeys }, 'PPT uploaded and processed'));
    } finally {
      // Clean up local file
      if (fs.existsSync(localPath)) fs.unlinkSync(localPath);
    }
  })
);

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
    let fileKey = decodeURIComponent(req.params.fileKey as string);
    // Fix legacy keys that have comma instead of slash (data migration issue)
    if (fileKey.includes(',') && !fileKey.includes('/')) {
      fileKey = fileKey.replace(',', '/');
    }
    const url = await getPresignedStreamUrl(fileKey);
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
