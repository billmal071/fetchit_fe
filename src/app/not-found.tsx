'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Home } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Logo } from '@/app/components/shared/logo';

/**
 * Design node 3354:448 — a 1000x700 bordered card centred under the Fetchit
 * header bar. The "404" is two copies of the same glyph offset by 14px: a dark
 * plum shadow behind the brand-purple front layer.
 */
export default function NotFound() {
  const router = useRouter();

  const handleGoBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push('/');
    }
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-surface">
      <header className="shrink-0 border-b border-hairline px-6 py-6 md:px-[90px]">
        <div className="flex items-center gap-[6.48px]">
          <Logo className="h-[51.84px] w-[51.84px] text-strong" />
          <span className="font-heading text-[28px] font-medium text-strong md:text-[34.56px]">
            Fetchit
          </span>
        </div>
      </header>

      <main className="flex min-h-0 flex-1 items-center justify-center p-4 md:p-6">
        <div className="flex h-full max-h-[700px] w-full max-w-[1000px] flex-col items-center justify-center gap-[30px] rounded-[20px] border border-hairline px-6 py-10">
          <div className="flex w-[434px] max-w-full min-h-0 flex-col items-center gap-[30px]">
            {/* Layered glyph: each layer is 260.209 of the 274.209 total box
                (the 14px offset), expressed as a percentage so the pair scales
                together on narrow screens. */}
            <div className="relative aspect-[274.209/84.062] w-[274px] max-w-full shrink">
              <Image
                src="/images/404-back.svg"
                alt=""
                width={260}
                height={84}
                unoptimized
                priority
                className="absolute top-0 left-0 h-full w-[94.89%]"
              />
              <Image
                src="/images/404-front.svg"
                alt="404"
                width={260}
                height={84}
                unoptimized
                priority
                className="absolute top-0 right-0 h-full w-[94.89%]"
              />
            </div>

            <p className="font-label text-base leading-normal text-body md:text-[20px]">
              Something went wrong. The page cannot be found.
            </p>
          </div>

          <div className="mt-[17px] flex shrink-0 flex-wrap items-center justify-center gap-4">
            {/* Returns to whatever page you came from; a 404 opened directly
                (no history to go back to) falls through to the landing page. */}
            <Button
              variant="outline"
              onClick={handleGoBack}
              className="h-auto gap-[10px] !rounded-full border-hairline bg-transparent px-[35px] py-[22.5px] font-heading text-base font-medium text-strong hover:bg-surface-subtle md:text-[20px]"
            >
              <ArrowLeft className="!h-6 !w-6" strokeWidth={2} />
              Go back
            </Button>

            <Button
              asChild
              className="h-auto gap-[10px] !rounded-full bg-strong px-[35px] py-[22.5px] font-heading text-base font-medium text-surface hover:bg-strong/90 md:text-[20px]"
            >
              <Link href="/">
                <Home className="!h-6 !w-6" strokeWidth={2} />
                Go Home
              </Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
