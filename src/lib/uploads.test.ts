/**
 * The upload seam posts real multipart bodies to the API's own storage routes.
 * Getting the field names or the endpoint wrong fails only at runtime, in a
 * flow that needs a logged-in user and a file picker — so pin them here.
 */
import { uploadFile, uploadHandymanDocument, validateUpload, MAX_UPLOAD_BYTES } from './uploads';

const originalFetch = global.fetch;

const jsonResponse = (data: unknown): Response =>
  ({
    ok: true,
    status: 201,
    json: async () => ({ success: true, message: 'Uploaded', data }),
    text: async () => JSON.stringify({ success: true, message: 'Uploaded', data }),
  }) as Response;

/** A File small enough to pass validation; contents are irrelevant to the seam. */
const makeFile = (name = 'receipt.png', type = 'image/png'): File =>
  new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], name, { type });

describe('lib/uploads', () => {
  let lastRequest: { url: string; init: RequestInit | undefined };

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('accessToken', 'test-access');
    lastRequest = { url: '', init: undefined };
    global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      lastRequest = { url: String(input), init };
      return jsonResponse({
        key: 'avatars/user-1/abc.png',
        url: 'https://files.test/avatars/user-1/abc.png',
        size: 4,
        contentType: 'image/png',
      });
    }) as unknown as typeof fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  describe('validateUpload', () => {
    it('accepts a file within the API limit', () => {
      expect(validateUpload(makeFile())).toBeNull();
    });


    it('rejects a type the API would refuse, before the round trip', () => {
      expect(validateUpload(makeFile('clip.gif', 'image/gif'))).toMatch(/PDF, JPEG, PNG or WebP/);
      expect(validateUpload(makeFile('photo.heic', 'image/heic'))).toMatch(/PDF, JPEG, PNG or WebP/);
    });

    it('allows an empty file.type through — the API decides by sniffing bytes', () => {
      expect(validateUpload(makeFile('mystery', ''))).toBeNull();
    });

    it('accepts every type on the allowlist', () => {
      for (const type of ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']) {
        expect(validateUpload(makeFile('f', type))).toBeNull();
      }
    });

    it('rejects a file the API would refuse on size', () => {
      const big = makeFile();
      Object.defineProperty(big, 'size', { value: MAX_UPLOAD_BYTES + 1 });
      expect(validateUpload(big)).toMatch(/5MB/);
    });
  });

  describe('uploadFile', () => {
    it('posts multipart to /uploads with the purpose and returns the stored URL', async () => {
      const url = await uploadFile(makeFile(), 'RECEIPT');

      expect(url).toBe('https://files.test/avatars/user-1/abc.png');
      expect(lastRequest.url).toContain('/uploads');
      expect(lastRequest.init?.method).toBe('POST');

      const body = lastRequest.init?.body as FormData;
      expect(body).toBeInstanceOf(FormData);
      expect(body.get('purpose')).toBe('RECEIPT');
      expect(body.get('file')).toBeInstanceOf(File);

      // Multer needs to set the multipart boundary itself; a hand-written
      // Content-Type would make every upload fail to parse.
      const headers = lastRequest.init?.headers as Record<string, string>;
      expect(headers['Content-Type']).toBeUndefined();
      expect(headers['Authorization']).toBe('Bearer test-access');
    });

    it('refuses an oversized file before spending a round trip', async () => {
      const big = makeFile();
      Object.defineProperty(big, 'size', { value: MAX_UPLOAD_BYTES + 1 });

      await expect(uploadFile(big)).rejects.toThrow(/5MB/);
      expect(global.fetch).not.toHaveBeenCalled();
    });
  });

  describe('uploadHandymanDocument', () => {
    it('posts the file and the document type to the one-call route', async () => {
      await uploadHandymanDocument(makeFile('id.png'), 'GOVERNMENT_ID');

      expect(lastRequest.url).toContain('/handyman/documents/upload');

      const body = lastRequest.init?.body as FormData;
      expect(body.get('type')).toBe('GOVERNMENT_ID');
      expect(body.get('file')).toBeInstanceOf(File);
    });
  });
});
