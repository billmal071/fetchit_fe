'use client';

import { useAdminUser } from '@/hooks/use-admin-console';

/** Says a list only shows one person's records (opened from their page), and how to undo it. */
export function UserFilterNotice({ userId, onClear }: { userId: string; onClear: () => void }) {
  const { data: user } = useAdminUser(userId);
  if (!userId) return null;
  return (
    <div className="font-ui text-body flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <p>Only showing {user ? user.username : 'one person'}.</p>
      <button
        type="button"
        onClick={onClear}
        className="text-brand focus-visible:ring-brand rounded font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:outline-none"
      >
        Show everyone
      </button>
    </div>
  );
}
