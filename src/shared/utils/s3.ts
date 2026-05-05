import { S3Client, GetObjectCommand, DeleteObjectCommand, ListObjectsV2Command, DeleteObjectsCommand } from '@aws-sdk/client-s3';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { v4 as uuidv4 } from 'uuid';
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import logger from './logger';

const s3 = new S3Client({
  region: process.env.AWS_REGION!,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

const BUCKET = process.env.S3_BUCKET_NAME!;

export async function getPresignedUploadUrl(filename: string, mimetype: string, folder = 'courses') {
  const ext = filename.split('.').pop();
  const key = `${folder}/${uuidv4()}.${ext}`;

  const url = await getSignedUrl(
    s3,
    new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: mimetype }),
    { expiresIn: 300 } // 5 minutes to upload
  );

  return { uploadUrl: url, fileKey: key };
}

export async function getPresignedStreamUrl(fileKey: string) {
  return getSignedUrl(
    s3,
    new GetObjectCommand({ Bucket: BUCKET, Key: fileKey }),
    { expiresIn: 3600 } // 1 hour to watch
  );
}

export async function deleteS3Object(fileKey: string) {
  await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: fileKey }));
}

export async function convertPptxToSlides(fileKey: string): Promise<string[]> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pptx-'));
  const pptxPath = path.join(tmpDir, 'input.pptx');
  const outDir = path.join(tmpDir, 'out');
  fs.mkdirSync(outDir);
  logger.info(`[PPT] start — fileKey: ${fileKey}, tmpDir: ${tmpDir}`);

  try {
    // Download PPTX from S3
    logger.info(`[PPT] downloading from S3...`);
    const obj = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: fileKey }));
    const chunks: Uint8Array[] = [];
    for await (const chunk of obj.Body as AsyncIterable<Uint8Array>) chunks.push(chunk);
    // eslint-disable-next-line no-undef
    fs.writeFileSync(pptxPath, Buffer.concat(chunks as Buffer[]));
    logger.info(`[PPT] downloaded — size: ${fs.statSync(pptxPath).size} bytes`);

    // Step 1: PPTX → PDF
    // Auto-detect LibreOffice path (Windows default installs vs Linux/Mac)
    let libreoffice = process.env.LIBREOFFICE_PATH || '';
    if (!libreoffice) {
      const winPaths = [
        'C:\\Program Files\\LibreOffice\\program\\soffice.exe',
        'C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe',
      ];
      const found = winPaths.find(p => fs.existsSync(p));
      libreoffice = found || 'soffice'; // soffice works on Linux/Mac
    }
    logger.info(`[PPT] converting PPTX→PDF via: ${libreoffice}`);
    execSync(`"${libreoffice}" --headless --convert-to pdf --outdir "${outDir}" "${pptxPath}"`, { timeout: 60000 });
    const pdfPath = path.join(outDir, 'input.pdf');
    logger.info(`[PPT] PDF created — size: ${fs.statSync(pdfPath).size} bytes`);

    // Step 2: PDF → PNG per page via pdftoppm
    logger.info(`[PPT] converting PDF→PNG via pdftoppm...`);
    execSync(`pdftoppm -r 150 -png "${pdfPath}" "${path.join(outDir, 'slide')}"`, { timeout: 120000 });

    // Upload each PNG to S3
    const pngs = fs.readdirSync(outDir)
      .filter(f => f.startsWith('slide') && f.endsWith('.png'))
      .sort((a, b) => {
        const na = parseInt(a.match(/\d+/)?.[0] || '0');
        const nb = parseInt(b.match(/\d+/)?.[0] || '0');
        return na - nb;
      });
    logger.info(`[PPT] PNG slides generated: ${pngs.length} — ${pngs.join(', ')}`);

    const slideFolder = fileKey.replace(/\.[^.]+$/, '-slides');
    const slideKeys: string[] = [];

    // Delete old slides if any
    const existing = await s3.send(new ListObjectsV2Command({ Bucket: BUCKET, Prefix: slideFolder + '/' }));
    if (existing.Contents?.length) {
      logger.info(`[PPT] deleting ${existing.Contents.length} old slides...`);
      await s3.send(new DeleteObjectsCommand({
        Bucket: BUCKET,
        Delete: { Objects: existing.Contents.map(o => ({ Key: o.Key! })) }
      }));
    }

    for (const png of pngs) {
      const key = `${slideFolder}/${png}`;
      const buf = fs.readFileSync(path.join(outDir, png));
      await s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: buf, ContentType: 'image/png' }));
      slideKeys.push(key);
      logger.info(`[PPT] uploaded: ${key}`);
    }

    logger.info(`[PPT] done — ${slideKeys.length} slides uploaded`);
    return slideKeys;
  } catch (err) {
    const error = err as Error;
    logger.error(`[PPT] ERROR at fileKey=${fileKey}: ${error.message}`);
    throw err;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
