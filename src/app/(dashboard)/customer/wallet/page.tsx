import { NoticePage } from '@/app/components/dashboard/shell/notice-page';

// The API has no customer wallet endpoints yet.
export default function CustomerWalletPage() {
  return (
    <NoticePage
      title="Wallet"
      message="Your wallet isn’t available yet. You pay handymen directly, and you can’t pay for shopping in the app yet."
      action={{ href: '/customer', label: 'Back to dashboard' }}
    />
  );
}
