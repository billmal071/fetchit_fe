import HiwCard from './hiw_card';

const HowItWorks = () => {
  return (
    <div
      id="how-it-works"
      className="mx-auto mt-5 mb-12 max-w-screen-2xl rounded-3xl px-6 py-10 md:mt-16 md:mb-0 md:px-10 xl:px-12"
    >
      <div className="text-center">
        <h3 className="text-strong mb-5 text-xl font-medium lg:mb-8 lg:text-2xl xl:text-[28px]">
          How It Works
        </h3>
      </div>
      {/* mx-auto matters here: this used to be Tailwind's `container`, which caps
          the width per breakpoint but does not centre, so the cards hugged the
          left edge on tablet. */}
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-[38px] md:grid-cols-2 lg:grid-cols-3">
        <HiwCard
          tagLine="REQUEST"
          image="/faq1.png"
          title="Choose What You Need"
          description="From personal shopping to trusted handymen, simply tell us the task — big or small."
          buttonText="Request a Service"
          href="/register"
          position={1}
        />
        <HiwCard
          tagLine="WE ASSIGN A VERIFIED EXPERT"
          image="/faq2.png"
          title="We Match You With A Pro"
          description="Verified Fetchit partners respond to your request, and you choose who does it."
          buttonText="How We Check Them"
          href="#faqs"
          position={2}
        />
        <HiwCard
          tagLine="GET REAL-TIME UPDATES"
          image="/faq3.png"
          title="Track Task, Stress-Free"
          description="Monitor progress, stay updated, and relax while we complete your request efficiently."
          buttonText="Track Your Request"
          href="/login"
          position={1}
        />
      </div>
    </div>
  );
};

export default HowItWorks;