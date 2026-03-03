import request from 'supertest';
import app from '../../app';
import path from 'path';
import fs from 'fs';

describe('POST /api/upload', () => {
    const testFilePath = path.join(__dirname, 'test-file.txt');

    beforeAll(() => {
        fs.writeFileSync(testFilePath, 'test file content');
    });

    afterAll(() => {
        if (fs.existsSync(testFilePath)) {
            fs.unlinkSync(testFilePath);
        }
    });

    it('uploads a file successfully', async () => {
        const res = await request(app)
            .post('/api/upload')
            .attach('file', testFilePath);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.url).toBeDefined();
        expect(res.body.data.originalName).toBe('test-file.txt');
    });

    it('fails if no file is uploaded', async () => {
        const res = await request(app).post('/api/upload');
        expect(res.status).toBe(400);
    });
});
