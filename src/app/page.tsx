import About from './components/landing_page/about';
import Benefits from './components/landing_page/benefits';
import { FAQSection } from './components/landing_page/faq';
// import GsapTutorial from './components/landing_page/gsap';
import Hero from './components/landing_page/hero';
import HowItWorks from './components/landing_page/how_it_works';
import ScrollDelivery from './components/landing_page/scroll_delivery';
import { TestimonialsGrid } from './components/landing_page/testimonial_grid';
import PageWrapper from './components/page_wrapper';


export default function Home() {
  return (
    <PageWrapper>
      {/* Scroll animation lives once */}
      <ScrollDelivery />

      <section>
        <Hero />
       {/* <GsapTutorial/> */}
        <About />
        <Benefits />
        <HowItWorks />
        <TestimonialsGrid />
        <FAQSection />
        
      </section>
    </PageWrapper>
  );
}
