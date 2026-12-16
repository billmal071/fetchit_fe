import About from '../components/landing_page/about';
import Benefits from '../components/landing_page/benefits';
import { FAQSection } from '../components/landing_page/faq';
import Hero from '../components/landing_page/hero';
import HandymanSteps from '../components/landing_page/handyman_steps';
import HowItWorks from '../components/landing_page/how_it_works';
import ScrollDelivery from '../components/landing_page/scroll_delivery';
import { TestimonialsGrid } from '../components/landing_page/testimonial_grid';
import PageWrapper from '../components/page_wrapper';

export default function LandingPage() {
  return (
    <PageWrapper>
      <ScrollDelivery />
      <section>
        <Hero />
        <About />
        <Benefits />
        <HowItWorks />
        <HandymanSteps />
        <TestimonialsGrid />
        <FAQSection />
      </section>
    </PageWrapper>
  );
}
