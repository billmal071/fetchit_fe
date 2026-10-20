import { apiClient } from '@/lib/api-client';
import type { ApiSuccessResponse } from '@/types/auth';
import type { DocumentType, HandymanDocument } from '@/types/handyman';

/**
 * File upload seam.
 *
 * The API stores files itself: `POST /uploads` takes `multipart/form-data` and
 * answers with the stored object, so a file reaches object storage over the
 * same authenticated client as every other call — no third-party upload host
 * and no `NEXT_PUBLIC_UPLOAD_URL` to configure.
 *
 * Handyman verification documents go through `POST /handyman/documents/upload`
 * instead, which stores the file *and* records the document in one call.
 */

/** What a file is being uploaded for; picks the storage prefix server-side. */
export type UploadPurpose = 'AVATAR' | 'RECEIPT';

/** Mirrors the API's allowlist, which is enforced by sniffing the bytes. */
export const ACCEPTED_UPLOAD_TYPES = 'application/pdf,image/jpeg,image/png,image/webp';

/** Mirrors the API's STORAGE_MAX_FILE_SIZE default. */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export interface UploadedFile {
  key: string;
  url: string;
  size: number;
  contentType: string;
}

/** The same allowlist as ACCEPTED_UPLOAD_TYPES, as a list for comparison. */
const ACCEPTED_MIME_TYPES = ACCEPTED_UPLOAD_TYPES.split(',');

/**
 * Rejects a file the API would refuse, so the user hears about it before
 * spending the round trip.
 *
 * The type check is a courtesy, not a control: the browser reports
 * `file.type` from the extension, so it is trivially wrong or absent. The API
 * decides for real by sniffing the bytes. An empty `file.type` is therefore
 * allowed through rather than rejected — refusing it would block files the API
 * would have accepted.
 *
 * @returns an error message, or `null` when the file looks acceptable.
 */
export function validateUpload(file: File): string | null {
  if (file.size > MAX_UPLOAD_BYTES) {
    return 'File must be less than 5MB';
  }
  if (file.type && !ACCEPTED_MIME_TYPES.includes(file.type)) {
    return 'File must be a PDF, JPEG, PNG or WebP';
  }
  return null;
}

export function assertValid(file: File): void {
  const problem = validateUpload(file);
  if (problem) throw new Error(problem);
}

/** Uploads one file and resolves to its public URL. */
export async function uploadFile(file: File, purpose: UploadPurpose = 'AVATAR'): Promise<string> {
  assertValid(file);

  const body = new FormData();
  body.append('purpose', purpose);
  body.append('file', file);

  const response = await apiClient.post<ApiSuccessResponse<UploadedFile>>('/uploads', body);
  const url = response.data?.url;
  if (!url) {
    throw new Error('Upload succeeded but the response contained no file URL');
  }
  return url;
}

/**
 * Uploads a verification document and records it against the handyman profile
 * in a single call. Returns the created document.
 */
export async function uploadHandymanDocument(
  file: File,
  type: DocumentType
): Promise<HandymanDocument> {
  assertValid(file);

  const body = new FormData();
  body.append('type', type);
  body.append('file', file);

  const response = await apiClient.post<ApiSuccessResponse<HandymanDocument>>(
    '/handyman/documents/upload',
    body
  );
  return response.data;
}
