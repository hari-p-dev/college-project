import { Request, Response } from 'express';
import { NoteService } from './note.service';
import { success, asyncHandler } from '../../shared/utils/response';

const service = new NoteService();

export class NoteController {
    saveNote = asyncHandler(async (req: Request, res: Response) => {
        const { lessonId, content } = req.body;
        const userId = req.user!.userId;
        const data = await service.saveNote(userId, lessonId, content);
        res.json(success(data, 'Note saved successfully'));
    });

    getNote = asyncHandler(async (req: Request, res: Response) => {
        const lessonId = req.params.lessonId as string;
        const userId = req.user!.userId;
        const data = await service.getNote(userId, lessonId);
        res.json(success(data));
    });
}
