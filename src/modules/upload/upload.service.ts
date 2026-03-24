import path from 'path';
import fs from 'fs';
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

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async processUpload(file: any) {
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
