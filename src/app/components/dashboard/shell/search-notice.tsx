'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINK =
  'text-brand focus-visible:ring-brand rounded font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:outline-none';

interface SearchNoticeProps {
  term: string;
  /** Another list the same term can be searched in. */
  other?: { href: string; label: string };
}

/** Says a list is filtered by the header search, and how to clear it. */
export function SearchNotice({ term, other }: SearchNoticeProps) {
  const pathname = usePathname() ?? '';
  if (!term) return null;

  return (
    <div className="font-ui text-body flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <p role="status" className="min-w-0 break-words">
        Results for “{term}”
      </p>
      {other && (
        <Link href={`${other.href}?q=${encodeURIComponent(term)}`} className={LINK}>
          {other.label}
        </Link>
      )}
      <Link href={pathname} className={LINK}>
        Clear search
      </Link>
    </div>
  );
}
