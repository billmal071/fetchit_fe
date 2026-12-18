import { renderToString } from 'react-dom/server';
import { renderHook } from '@testing-library/react';
import { useMounted } from './use-mounted';

function Probe() {
  return <span>{String(useMounted())}</span>;
}

describe('useMounted', () => {
  it('is true on the client', () => {
    const { result } = renderHook(() => useMounted());
    expect(result.current).toBe(true);
  });

  it('is false during server rendering', () => {
    expect(renderToString(<Probe />)).toContain('false');
  });
});
