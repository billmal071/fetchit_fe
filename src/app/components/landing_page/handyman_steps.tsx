import Link from 'next/link';
import Image from 'next/image';

const steps = [
  {
    number: '01',
    title: 'Create your account',
    description:
      'Sign up or sign in, then choose “Handyman / Skilled Worker” to set up your account for home-service work.',
    image: '/faq1.png',
  },
  {
    number: '02',
    title: 'Complete your profile',
    description:
      'Add your service, location, experience, profile details, and rate so customers know what you offer.',
    image: '/faq2.png',
  },
  {
    number: '03',
    title: 'Submit for verification',
    description:
      'Provide your identity details and supporting documents for review. Job requests unlock after your profile is approved.',
    image: '/faq3.png',
  },
  {
    number: '04',
    title: 'Browse jobs and apply',
    description:
      'Once verified, browse available customer requests and apply for the jobs that match your skills with a quote.',
    image: '/faq1.png',
  },
  {
    number: '05',
    title: 'Do the work and get paid',
    description:
      'When a customer hires you, arrange the visit with them, complete the job, and receive payment directly from the customer.',
    image: '/faq2.png',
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
          Set up your profile, get verified, and apply for home-service jobs
          from customers in your area.
        </p>
      </div>

      <ol className="mx-auto grid max-w-6xl grid-cols-1 gap-[38px] md:grid-cols-2 lg:grid-cols-3">
        {steps.map(({ number, title, description, image }) => (
          <li
            key={number}
            className="border-hairline bg-brand/10 relative mx-auto flex min-h-[323px] w-full flex-col overflow-hidden rounded-3xl pt-[26px] lg:min-h-[450px]"
          >
            <div className="mb-4 px-5 sm:px-6">
              <span className="border-body text-body inline-block rounded-full border-2 px-3 py-1.5 text-[11px] font-normal leading-[120%] sm:px-4 sm:py-2 sm:text-sm">
                STEP {number}
              </span>
            </div>
            <div className="mb-4 px-5 sm:px-6">
              <h4 className="text-strong mb-3 max-w-[85%] text-base leading-[140%] font-bold sm:text-lg">
                {title}
              </h4>
              <p className="text-body text-[11px] leading-[156%] font-normal sm:text-sm">
                {description}
              </p>
            </div>
            <div className="relative mt-auto h-[150px] w-full lg:h-[220px]">
              <Image
                src={image}
                alt={title}
                fill
                sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                className="object-cover"
              />
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-8 flex flex-col items-center gap-3 text-center sm:mt-10 sm:flex-row sm:justify-center sm:gap-5">
        <p className="text-body text-sm">Ready to join Fetchit as a handyman?</p>
        <Link
          href="/register"
          className="bg-brand hover:bg-brand-hover inline-flex min-h-11 items-center justify-center rounded-full px-6 py-2.5 text-sm font-semibold text-white transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          Sign up to get started
        </Link>
      </div>
      <p className="text-subtle mt-3 text-center text-sm">
        Already have an account?{' '}
        <Link href="/login" className="font-medium text-brand underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </section>
  );
}
