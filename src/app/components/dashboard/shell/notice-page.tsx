import Link from 'next/link';
import { EmptyState } from '@/app/components/dashboard/handymen/empty-state';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';

interface NoticePageProps {
  title: string;
  message: string;
  action: { href: string; label: string };
}

/** A section that isn't live yet: says so, and offers the next useful place to go. */
export function NoticePage({ title, message, action }: NoticePageProps) {
  return (
    <SurfaceCard title={title}>
      <EmptyState message={message} />
      <Link
        href={action.href}
        className="font-ui bg-brand hover:bg-brand-hover focus-visible:ring-brand mx-auto mb-4 inline-flex h-11 items-center justify-center rounded-full px-6 text-sm font-semibold text-white transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        {action.label}
      </Link>
    </SurfaceCard>
  );
}
