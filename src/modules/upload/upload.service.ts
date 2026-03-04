import path from 'path';
import fs from 'fs';
import { UploadRepository } from './upload.repository';

const repo = new UploadRepository();

export class UploadService {
    private uploadDir = path.join(process.cwd(), 'uploads');

    constructor() {
        this.ensureUploadDir();
    }

    private ensureUploadDir() {
        if (!fs.existsSync(this.uploadDir)) {
            fs.mkdirSync(this.uploadDir, { recursive: true });
        }
    }

    async processUpload(file: Express.Multer.File) {
        // Current implementation just uses DiskStorage, so the file is already saved.
        // We just return the metadata.
        const fileUrl = `/uploads/${file.filename}`;

        return {
            url: fileUrl,
            filename: file.filename,
            originalName: file.originalname,
            mimetype: file.mimetype,
            size: file.size
        };
    }
}
