import { NoticePage } from '@/app/components/dashboard/shell/notice-page';

// The API has no chat yet, so there are no conversations to show.
export default function ShopperMessagesPage() {
  return (
    <NoticePage
      title="Messages"
      message="Messages aren’t available yet. Your orders show the customer’s list and notes."
      action={{ href: '/shopper/orders', label: 'See my orders' }}
    />
  );
}
