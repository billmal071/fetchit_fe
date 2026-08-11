import HiwCard from './hiw_card';

const HowItWorks = () => {
  return (
    <div
      id="how-it-works"
      className="mx-auto mt-5 mb-12 max-w-screen-2xl rounded-3xl px-6 py-12 md:mt-20 md:mb-0 md:px-12 lg:mt-[100px] lg:px-12"
    >
      <div className="text-center">
        <h3 className="text-strong mb-[20.04px] text-[22.4px] font-medium lg:mb-10 lg:text-[32px]">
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
          position={1}
        />
        <HiwCard
          tagLine="WE ASSIGN A VERIFIED EXPERT"
          image="/faq2.png"
          title="We Match You With A Pro"
          description="A trained, verified Fetchit partner picks up your request instantly and gets to work."
          buttonText="Meet Our Experts"
          position={2}
        />
        <HiwCard
          tagLine="GET REAL-TIME UPDATES"
          image="/faq3.png"
          title="Track Task, Stress-Free"
          description="Monitor progress, stay updated, and relax while we complete your request efficiently."
          buttonText="Track Your Request"
          position={1}
        />
      </div>
    </div>
  );
};

export default HowItWorks;