import { renderHook } from '@testing-library/react';
import { JOB_FILTERS } from '@/lib/admin-console';
import { useListParams } from './use-list-params';

let url: Record<string, string | number>;
const setParams = jest.fn();

jest.mock('nuqs', () => ({
  parseAsString: { withDefault: () => ({}) },
  parseAsInteger: { withDefault: () => ({}) },
  useQueryStates: () => [url, setParams],
}));

const USER = '3de5d2fd-8d8d-4f4a-9c97-594830604048';
const read = () => renderHook(() => useListParams({ status: JOB_FILTERS })).result.current;

beforeEach(() => {
  setParams.mockClear();
  url = { q: '', status: '', role: '', user: '', page: 1 };
});

it('passes on filters the API knows', () => {
  url = { ...url, status: 'OPEN', user: USER, page: 3 };
  expect(read()).toMatchObject({ status: 'OPEN', user: USER, page: 3 });
});

it('ignores hand-edited values the API would refuse', () => {
  url = { q: 'x'.repeat(300), status: 'open!', role: '', user: '../users/me', page: -2 };
  const params = read();
  expect(params).toMatchObject({ status: '', user: '', page: 1 });
  expect(params.q).toHaveLength(100);
});

it('goes back to the first page when a filter changes', () => {
  read().setFilter('status', 'OPEN');
  expect(setParams).toHaveBeenCalledWith({ status: 'OPEN', page: null });
});
