import { act, renderHook, waitFor } from '@testing-library/react';
import { useState, useMemo } from 'react';
import { useOnboardingDraft } from './use-onboarding-draft';

const BASE = 'shopper_onboarding_draft';

interface Props {
  userId?: string;
  userPending?: boolean;
}

/** A tiny form wired the way the onboarding pages wire it. */
const useForm = ({ userId, userPending = false }: Props) => {
  const [form, setForm] = useState({ name: '', password: '' });
  const snapshot = useMemo(() => ({ form: { name: form.name } }), [form.name]);
  const draft = useOnboardingDraft({
    base: BASE,
    userId,
    userPending,
    reset: () => setForm({ name: '', password: '' }),
    restore: (saved) => setForm((f) => ({ ...f, ...(saved.form as object) })),
    snapshot,
  });
  return { form, setForm, ...draft };
};

describe('useOnboardingDraft', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => jest.restoreAllMocks());

  it('is not ready while users/me is loading and writes nothing', () => {
    const { result } = renderHook(() => useForm({ userPending: true }));
    expect(result.current.ready).toBe(false);
    expect(localStorage.length).toBe(0);
  });

  it('becomes ready WITHOUT a draft when users/me fails (no blank page)', async () => {
    localStorage.setItem(`${BASE}:u1`, JSON.stringify({ form: { name: 'Ada' } }));
    const { result } = renderHook(() => useForm({ userId: undefined, userPending: false }));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.form.name).toBe('');
    act(() => result.current.setForm({ name: 'typed', password: 'x' }));
    // Nothing is saved without a user to scope it to.
    expect(localStorage.getItem(`${BASE}:u1`)).toBe(JSON.stringify({ form: { name: 'Ada' } }));
    expect(localStorage.length).toBe(1);
  });

  it('restores the per-user draft and saves only the secret-free snapshot', async () => {
    localStorage.setItem(`${BASE}:u1`, JSON.stringify({ form: { name: 'Ada' } }));
    const { result } = renderHook(() => useForm({ userId: 'u1' }));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.form.name).toBe('Ada');

    act(() => result.current.setForm({ name: 'Grace', password: 'hunter2' }));
    const saved = localStorage.getItem(`${BASE}:u1`) as string;
    expect(JSON.parse(saved)).toEqual({ form: { name: 'Grace' } });
    expect(saved).not.toContain('hunter2');
  });

  it('survives a corrupt draft', async () => {
    localStorage.setItem(`${BASE}:u1`, '{not json');
    const { result } = renderHook(() => useForm({ userId: 'u1' }));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.form.name).toBe('');
  });

  it("never saves user A's values under user B's key", async () => {
    const { result, rerender } = renderHook((p: Props) => useForm(p), {
      initialProps: { userId: 'a' } as Props,
    });
    await waitFor(() => expect(result.current.ready).toBe(true));
    act(() => result.current.setForm({ name: 'A-secret-name', password: '' }));
    expect(localStorage.getItem(`${BASE}:a`)).toContain('A-secret-name');

    rerender({ userId: 'b' });
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.form.name).toBe('');
    expect(localStorage.getItem(`${BASE}:b`)).not.toContain('A-secret-name');
  });

  it('does not throw when storage is full', async () => {
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    const { result } = renderHook(() => useForm({ userId: 'u1' }));
    await waitFor(() => expect(result.current.ready).toBe(true));
  });

  it('clear() removes the current user draft', async () => {
    const { result } = renderHook(() => useForm({ userId: 'u1' }));
    await waitFor(() => expect(result.current.ready).toBe(true));
    act(() => result.current.setForm({ name: 'x', password: '' }));
    expect(localStorage.getItem(`${BASE}:u1`)).not.toBeNull();
    act(() => result.current.clear());
    expect(localStorage.getItem(`${BASE}:u1`)).toBeNull();
  });
});
