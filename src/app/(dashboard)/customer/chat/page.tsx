import { NoticePage } from '@/app/components/dashboard/shell/notice-page';

// The API has no chat yet, so there are no conversations to show.
export default function CustomerChatRoute() {
  return (
    <NoticePage
      title="Chat"
      message="Chat isn’t available yet. Once you hire a handyman, their phone number shows on the job."
      action={{ href: '/customer/requests', label: 'See my handyman jobs' }}
    />
  );
}
