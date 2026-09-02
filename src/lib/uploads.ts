import { env } from '@/config/env';

/**
 * File upload seam.
 *
 * The API has no binary upload route — `POST /handyman/documents` only accepts
 * an already-hosted `fileUrl` (the Swagger example is
 * `https://storage.example.com/doc.pdf`). So a file has to reach object storage
 * before it can be registered as a verification document.
 *
 * Point `NEXT_PUBLIC_UPLOAD_URL` at that storage endpoint. It is expected to
 * accept `multipart/form-data` with a `file` field and answer with a JSON body
 * carrying the public URL under `url`, `fileUrl`, `secure_url` or `data.url`
 * (the Cloudinary/S3-signer shapes).
 */

export class UploadNotConfiguredError extends Error {
  constructor() {
    super(
      'No file upload host is configured. Set NEXT_PUBLIC_UPLOAD_URL to enable document uploads.'
    );
    this.name = 'UploadNotConfiguredError';
  }
}

export function isUploadConfigured(): boolean {
  return Boolean(env.NEXT_PUBLIC_UPLOAD_URL);
}

function extractUrl(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null;
  const body = payload as Record<string, unknown>;
  const candidates = [
    body.url,
    body.fileUrl,
    body.secure_url,
    (body.data as Record<string, unknown> | undefined)?.url,
    (body.data as Record<string, unknown> | undefined)?.fileUrl,
  ];
  return (candidates.find((value) => typeof value === 'string' && value) as string) ?? null;
}

/** Uploads one file and resolves to its public URL. */
export async function uploadFile(file: File): Promise<string> {
  const endpoint = env.NEXT_PUBLIC_UPLOAD_URL;
  if (!endpoint) throw new UploadNotConfiguredError();

  const body = new FormData();
  body.append('file', file);

  const response = await fetch(endpoint, { method: 'POST', body });
  if (!response.ok) {
    throw new Error(`Upload failed (${response.status})`);
  }

  const url = extractUrl(await response.json().catch(() => null));
  if (!url) {
    throw new Error('Upload succeeded but the response contained no file URL');
  }
  return url;
}
