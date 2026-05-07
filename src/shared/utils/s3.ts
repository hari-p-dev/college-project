import { S3Client, GetObjectCommand, DeleteObjectCommand, ListObjectsV2Command, DeleteObjectsCommand } from '@aws-sdk/client-s3';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { v4 as uuidv4 } from 'uuid';
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { Buffer } from 'buffer';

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

export async function uploadToS3(localPath: string, key: string, contentType: string) {
  const buf = fs.readFileSync(localPath);
  await s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: buf, ContentType: contentType }));
  return key;
}

export async function convertPptxToSlides(fileKey: string): Promise<string[]> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pptx-'));
  const isPdf = fileKey.toLowerCase().endsWith('.pdf');
  const inputExt = isPdf ? 'pdf' : 'pptx';
  const inputPath = path.join(tmpDir, `input.${inputExt}`);

  try {
    // 1. Download from S3
    // eslint-disable-next-line no-console
    console.log(`[PPT] downloading ${fileKey} from S3...`);
    const obj = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: fileKey }));
    const chunks: Uint8Array[] = [];
    for await (const chunk of obj.Body as AsyncIterable<Uint8Array>) chunks.push(chunk);
    fs.writeFileSync(inputPath, Buffer.concat(chunks));
    
    return await convertFileToSlides(inputPath, fileKey);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export async function convertFileToSlides(inputPath: string, originalKey: string): Promise<string[]> {
  const tmpDir = path.dirname(inputPath);
  const isPdf = inputPath.toLowerCase().endsWith('.pdf');
  const outDir = path.join(tmpDir, 'out');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);
  
  // eslint-disable-next-line no-console
  console.log(`[PPT] conversion start — inputPath: ${inputPath}, isPdf: ${isPdf}`);

  try {
    // 0. Dependency Checks (Non-fatal, just log and return empty)
    let libreoffice = process.env.LIBREOFFICE_PATH || '';
    if (!libreoffice && !isPdf) {
      const winPaths = [
        'C:\\Program Files\\LibreOffice\\program\\soffice.exe',
        'C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe',
      ];
      const found = winPaths.find(p => fs.existsSync(p));
      libreoffice = found || 'soffice';
    }

    // Check if pdftoppm exists
    let hasPdftoppm = true;
    try {
      execSync('pdftoppm -v', { stdio: 'ignore' });
    } catch {
      // eslint-disable-next-line no-console
    console.warn('[PPT] WARN: Poppler (pdftoppm) not found. Slide conversion will be skipped.');
      hasPdftoppm = false;
    }

    let hasLibreoffice = true;
    if (!isPdf) {
       try {
         execSync(`"${libreoffice}" --version`, { stdio: 'ignore' });
       } catch {
         // eslint-disable-next-line no-console
    console.warn('[PPT] WARN: LibreOffice not found. PPT to PDF conversion will be skipped.');
         hasLibreoffice = false;
       }
    }

    // If we can't do the conversion, return empty slide array gracefully
    if (!hasPdftoppm || (!isPdf && !hasLibreoffice)) {
      // eslint-disable-next-line no-console
  console.warn('[PPT] Skipping conversion due to missing dependencies.');
      return [];
    }

    let pdfPath = inputPath;

    // 2. Step 1: PPTX → PDF (Skip if already PDF)
    if (!isPdf) {
      console.log(`[PPT] converting PPTX→PDF via: ${libreoffice}`);
      execSync(`"${libreoffice}" --headless --convert-to pdf --outdir "${outDir}" "${inputPath}"`, { timeout: 60000 });
      pdfPath = path.join(outDir, 'input.pdf');
      if (!fs.existsSync(pdfPath)) {
        // eslint-disable-next-line no-console
    console.warn('[PPT] LibreOffice failed to produce PDF output.');
        return [];
      }
    }

    // 3. Step 2: PDF → PNG per page via pdftoppm
    // eslint-disable-next-line no-console
  console.log(`[PPT] converting PDF→PNG via pdftoppm...`);
    execSync(`pdftoppm -r 150 -png "${pdfPath}" "${path.join(outDir, 'slide')}"`, { timeout: 120000 });

    // 4. Upload each PNG to S3
    const pngs = fs.readdirSync(outDir)
      .filter(f => f.startsWith('slide') && f.endsWith('.png'))
      .sort((a, b) => {
        const na = parseInt(a.match(/\d+/)?.[0] || '0');
        const nb = parseInt(b.match(/\d+/)?.[0] || '0');
        return na - nb;
      });
    
    if (pngs.length === 0) {
      // eslint-disable-next-line no-console
    console.warn('[PPT] No slides were generated from the document.');
      return [];
    }

    const slideFolder = originalKey.replace(/\.[^.]+$/, '-slides');
    const slideKeys: string[] = [];

    // Delete old slides if any
    const existing = await s3.send(new ListObjectsV2Command({ Bucket: BUCKET, Prefix: slideFolder + '/' }));
    if (existing.Contents?.length) {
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
    }

    return slideKeys;
  } catch (err: unknown) {
    const error = err as any;
    // eslint-disable-next-line no-console
    console.error(`[PPT] ERROR during conversion:`, error?.message || error);
    // Even on error, we return empty slides so the main upload success isn't blocked
    return [];
  }
}
