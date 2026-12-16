import { NoticePage } from '@/app/components/dashboard/shell/notice-page';

// The API has no shopper earnings or payout endpoints yet.
export default function ShopperWalletPage() {
  return (
    <NoticePage
      title="Wallet"
      message="Your wallet isn’t available yet. The fee for each job shows on its order."
      action={{ href: '/shopper/orders?filter=completed', label: 'See completed orders' }}
    />
  );
}
