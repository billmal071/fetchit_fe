import { NoticePage } from '@/app/components/dashboard/shell/notice-page';

// The API has no chat yet, so there are no conversations to show.
export default function ChatRoute() {
  return (
    <NoticePage
      title="Chat"
      message="Chat isn’t available yet. You can call a customer from your ongoing jobs once they hire you."
      action={{ href: '/handymen/services?tab=ongoing', label: 'See ongoing jobs' }}
    />
  );
}
