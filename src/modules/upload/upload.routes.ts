import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { UploadController } from './upload.controller';
import { authJwt, requireRole } from '../../shared/middleware/authJwt';
import { ROLES } from '../../shared/constants';

const router = Router();
const ctrl = new UploadController();

// Ensure uploads directory exists for multer
const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, `${uniqueSuffix}-${file.originalname.replace(/\s+/g, '-')}`);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 100 * 1024 * 1024 }
});

router.post('/', authJwt, requireRole(ROLES.VENDOR), upload.single('file'), ctrl.uploadFile);

export default router;
