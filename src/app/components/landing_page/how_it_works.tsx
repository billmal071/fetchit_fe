import HiwCard from './hiw_card';

const HowItWorks = () => {
  return (
    <div
      id="how-it-works"
      className="mt-5 md:mt-20 lg:mt-[100px] lg:px-[48x] px-12 mb-12 md:mb-0 p-12 rounded-3xl max-w-screen-2xl mx-auto"
    >
      <div className="text-center justify-center">
        <h3 className="font-medium lg:text-[32px] lg:mb-10 text-[22.4px] mb-[20.04px]">
          How It Works
        </h3>
      </div>
      <div className="grid lg:grid-cols-3 gap-[38px] container grid-cols-1">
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