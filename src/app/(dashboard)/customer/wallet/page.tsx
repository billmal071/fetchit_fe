'use client';

import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { EmptyState } from '@/app/components/dashboard/handymen/empty-state';

// The API has no customer wallet endpoints yet, so this page holds the
// section's place in the nav until balances and payments can be loaded.
export default function CustomerWalletPage() {
  return (
    <SurfaceCard title="Wallet">
      <EmptyState message="Your wallet is coming soon. Payments to your handymen and personal shoppers will show up here." />
    </SurfaceCard>
  );
}
