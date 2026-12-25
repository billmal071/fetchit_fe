'use client';

import { SessionWatch } from '@/app/components/shared/session-watch';
import { retryUnlessDenied } from '@/hooks/use-admin';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { useState, type ReactNode } from 'react';
import { Toaster } from 'sonner';

interface ProvidersProps {
  children: ReactNode;
}

/**
 * React Query only. The root layout already owns the theme, the nuqs adapter
 * and the toaster, so this stays narrow enough to drop in without doubling
 * any of them up.
 */
export function QueryProvider({ children }: ProvidersProps) {
  // Created in state so each browser session gets exactly one client, and it
  // is never shared across requests on the server.
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            retry: retryUnlessDenied,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <SessionWatch />
      {children}
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}

/** Full standalone stack, for trees that don't sit under the root layout. */
export function Providers({ children }: ProvidersProps) {
  return (
    <QueryProvider>
      <NuqsAdapter>
        {children}
        <Toaster richColors position="top-right" />
      </NuqsAdapter>
    </QueryProvider>
  );
}
