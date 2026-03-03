import { Request, Response } from 'express';
import { UploadService } from './upload.service';
import { success, asyncHandler } from '../../shared/utils/response';

const service = new UploadService();

export class UploadController {
    uploadFile = asyncHandler(async (req: Request, res: Response) => {
        if (!req.file) {
            throw Object.assign(new Error('No file uploaded'), { status: 400 });
        }

        const result = await service.processUpload(req.file);
        res.json(success(result, 'File uploaded successfully'));
    });
}
