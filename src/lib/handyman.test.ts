/**
 * The handyman verification flow is a strict three-step state machine on the
 * backend. These tests pin the wire contract of the two pieces that were wrong:
 * the document upload (which previously did not exist at all, so step 2 was
 * skipped and step 3 always 400'd) and the surfacing of the backend's own
 * error code/details instead of a generic message.
 */
import { handymanService } from './handyman';
import { ApiError, getApiErrorMessage } from './api-client';

const originalFetch = global.fetch;

interface FetchCall {
  url: string;
  init: RequestInit;
}

const captureFetch = (response: unknown, ok = true, status = 200) => {
  const calls: FetchCall[] = [];
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init: init ?? {} });
    return {
      ok,
      status,
      json: async () => response,
      text: async () => JSON.stringify(response),
    } as Response;
  }) as unknown as typeof fetch;
  return calls;
};

describe('handymanService.uploadDocument', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('accessToken', 'test-access');
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('posts multipart form data to /handyman/documents/upload', async () => {
    const calls = captureFetch({
      success: true,
      message: 'Document uploaded',
      data: { id: 'doc-1', type: 'GOVERNMENT_ID', status: 'PENDING' },
    });

    const file = new File(['id-bytes'], 'nin.pdf', { type: 'application/pdf' });
    const result = await handymanService.uploadDocument({ file, type: 'GOVERNMENT_ID' });

    expect(result).toEqual({ id: 'doc-1', type: 'GOVERNMENT_ID', status: 'PENDING' });
    expect(calls).toHaveLength(1);

    const [call] = calls;
    expect(call.url).toContain('/handyman/documents/upload');
    expect(call.init.method).toBe('POST');

    const body = call.init.body as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect(body.get('type')).toBe('GOVERNMENT_ID');
    expect((body.get('file') as File).name).toBe('nin.pdf');
  });

  it('leaves Content-Type unset so the browser can add the multipart boundary', async () => {
    const calls = captureFetch({ success: true, message: 'ok', data: {} });

    await handymanService.uploadDocument({
      file: new File(['selfie'], 'me.png', { type: 'image/png' }),
      type: 'SELFIE',
    });

    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers['Content-Type']).toBeUndefined();
    expect(headers['Authorization']).toBe('Bearer test-access');
  });
});

describe('handymanService.submitDocuments', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('accessToken', 'test-access');
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('sends no body — the backend takes none', async () => {
    const calls = captureFetch({ success: true, message: 'ok', data: { id: 'p1' } });

    await handymanService.submitDocuments();

    expect(calls[0].url).toContain('/handyman/documents/submit');
    expect(calls[0].init.body).toBeUndefined();
  });

  it('surfaces the backend error code rather than a generic message', async () => {
    captureFetch(
      {
        success: false,
        statusCode: 400,
        error: 'Bad Request',
        code: 'INVALID_VERIFICATION_TRANSITION',
        message: 'Cannot transition from UNVERIFIED to DOCUMENTS_SUBMITTED',
      },
      false,
      400
    );

    await expect(handymanService.submitDocuments()).rejects.toMatchObject({
      code: 'INVALID_VERIFICATION_TRANSITION',
      message: 'Cannot transition from UNVERIFIED to DOCUMENTS_SUBMITTED',
    });
  });
});

describe('getApiErrorMessage', () => {
  it('appends field-level validation details', () => {
    const error = new ApiError('Validation failed', 400, 'Bad Request', '/handyman', undefined, [
      { field: 'bio', message: 'bio should not be empty' },
      { field: 'categoryIds', message: 'each value in categoryIds must be a UUID' },
    ]);

    expect(getApiErrorMessage(error, 'fallback')).toBe(
      'Validation failed: bio should not be empty, each value in categoryIds must be a UUID'
    );
  });

  it('falls back when the thrown value carries no message', () => {
    expect(getApiErrorMessage({ nope: true }, 'Could not submit')).toBe('Could not submit');
  });
});

describe('handymanService profile categories (wire shape)', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('accessToken', 'test-access');
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  // Prisma `include: { categories: { include: { category: true } } }` — join
  // rows, no `categoryIds`. This is what GET/PATCH/complete actually return.
  const joinRows = [
    {
      handymanProfileId: 'hp',
      categoryId: 'c1',
      category: { id: 'c1', name: 'Plumbing', slug: 'plumbing' },
    },
    {
      handymanProfileId: 'hp',
      categoryId: 'c2',
      category: { id: 'c2', name: 'Electrical', slug: 'electrical' },
    },
  ];

  it.each([
    ['getProfile', () => handymanService.getProfile()],
    ['updateProfile', () => handymanService.updateProfile({ categoryIds: ['c1', 'c2'] })],
  ] as const)('%s unwraps join rows and derives categoryIds', async (_name, call) => {
    captureFetch({
      success: true,
      data: { id: 'hp', hourlyRate: '5000.00', categories: joinRows },
    });
    const profile = await call();
    expect(profile.categories).toEqual([
      { id: 'c1', name: 'Plumbing', slug: 'plumbing' },
      { id: 'c2', name: 'Electrical', slug: 'electrical' },
    ]);
    expect(profile.categoryIds).toEqual(['c1', 'c2']);
    expect(profile.hourlyRate).toBe(5000);
  });

  it('keeps an empty categories list as present-but-empty, not absent', async () => {
    captureFetch({ success: true, data: { id: 'hp', categories: [] } });
    const profile = await handymanService.updateProfile({ bio: 'x' });
    expect(profile.categories).toEqual([]);
    expect(profile.categoryIds).toEqual([]);
  });

  it('leaves categories absent when the response omits them', async () => {
    captureFetch({ success: true, data: { id: 'hp', bio: 'x' } });
    const profile = await handymanService.updateProfile({ bio: 'x' });
    expect(profile).not.toHaveProperty('categories');
    expect(profile).not.toHaveProperty('categoryIds');
  });

  it('keeps response categoryIds when the response carries no join rows', async () => {
    captureFetch({ success: true, data: { id: 'hp', categoryIds: ['c1'] } });
    const profile = await handymanService.getProfile();
    expect(profile.categoryIds).toEqual(['c1']);
    expect(profile).not.toHaveProperty('categories');
  });
});
