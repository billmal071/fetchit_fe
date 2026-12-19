import PageWrapper from '@/app/components/page_wrapper';

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <PageWrapper>
      <article className="font-ui text-body mx-auto flex max-w-3xl flex-col gap-8 px-6 py-10 text-sm leading-relaxed sm:text-base lg:pt-36 lg:pb-16">
        {children}
      </article>
    </PageWrapper>
  );
}
