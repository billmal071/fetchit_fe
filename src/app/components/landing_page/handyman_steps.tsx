import Link from 'next/link';

/**
 * Staggered like the testimonials grid: from md up, two cards on each side and
 * one taller card centred between them, over ten equal rows.
 */
const steps = [
  {
    number: '01',
    title: 'Create your account',
    description:
      'Sign up or sign in, then choose “Handyman / Skilled Worker” to set up your account for home-service work.',
    position: 'md:col-start-1 md:row-start-1 md:row-span-5',
  },
  {
    number: '02',
    title: 'Complete your profile',
    description:
      'Add your service, location, experience, profile details, and rate so customers know what you offer.',
    position: 'md:col-start-2 md:row-start-3 md:row-span-6',
  },
  {
    number: '03',
    title: 'Submit for verification',
    description:
      'Provide your identity details and supporting documents for review. Job requests unlock after your profile is approved.',
    position: 'md:col-start-3 md:row-start-1 md:row-span-5',
  },
  {
    number: '04',
    title: 'Browse jobs and apply',
    description:
      'Once verified, browse available customer requests and apply for the jobs that match your skills with a quote.',
    position: 'md:col-start-1 md:row-start-6 md:row-span-5',
  },
  {
    number: '05',
    title: 'Do the work and get paid',
    description:
      'When a customer hires you, arrange the visit with them, complete the job, and receive payment directly from the customer.',
    position: 'md:col-start-3 md:row-start-6 md:row-span-5',
  },
];

export default function HandymanSteps() {
  return (
    <section
      id="become-a-handyman"
      className="mx-auto mt-5 mb-12 max-w-screen-2xl rounded-3xl px-6 py-10 md:mt-16 md:mb-0 md:px-10 xl:px-12"
    >
      <div className="mb-8 text-center">
        <p className="text-brand mb-2 text-xs font-semibold tracking-[0.18em] uppercase">
          For handymen
        </p>
        <h3 className="text-strong mb-5 text-xl font-medium lg:mb-8 lg:text-2xl xl:text-[28px]">
          Start working with Fetchit
        </h3>
        <p className="text-body mx-auto max-w-2xl text-sm leading-relaxed sm:text-base">
          Set up your profile, get verified, and apply for home-service jobs from customers in your
          area.
        </p>
      </div>

      {/* The tile artwork is near-white, so it only shows in light mode. */}
      <div className="flex w-full justify-center bg-center py-4 lg:bg-[url('/Testimonial_bg.png')] lg:bg-cover lg:py-12 lg:dark:bg-none">
        <ol className="testimonials-grid mx-auto flex w-full max-w-6xl flex-col gap-3 md:grid md:grid-cols-3 md:grid-rows-[repeat(10,minmax(40px,1fr))]">
          {steps.map(({ number, title, description, position }) => (
            <li
              key={number}
              className={`testimonial-card bg-brand/90 flex flex-col gap-3 overflow-hidden rounded-2xl p-5 motion-reduce:animate-none! md:justify-center lg:p-6 ${position}`}
            >
              <span className="self-start rounded-full border border-white/70 px-3 py-1 text-[11px] font-medium text-white">
                STEP {number}
              </span>
              <h4 className="text-base font-semibold text-white lg:text-lg">{title}</h4>
              <p className="text-[13px] leading-[160%] text-[#F5F5F5] lg:text-sm">{description}</p>
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-8 flex flex-col items-center gap-3 text-center sm:mt-10 sm:flex-row sm:justify-center sm:gap-5">
        <p className="text-body text-sm">Ready to join Fetchit as a handyman?</p>
        <Link
          href="/register"
          className="bg-brand hover:bg-brand-hover focus-visible:ring-brand inline-flex min-h-11 items-center justify-center rounded-full px-6 py-2.5 text-sm font-semibold text-white transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          Sign up to get started
        </Link>
      </div>
      <p className="text-subtle mt-3 text-center text-sm">
        Already have an account?{' '}
        <Link href="/login" className="text-brand font-medium underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </section>
  );
}
