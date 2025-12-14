import About from './components/landing_page/about';
import Benefits from './components/landing_page/benefits';
import { FAQSection } from './components/landing_page/faq';
import Hero from './components/landing_page/hero';
import HowItWorks from './components/landing_page/how_it_works';
import { TestimonialsGrid } from './components/landing_page/testimonial_grid';
import PageWrapper from './components/page_wrapper';

export default function Home() {
  return (
    <PageWrapper>
      <section className="">
        <Hero />
        <About />
        <Benefits />
        <HowItWorks />
        <TestimonialsGrid />
        <FAQSection />
      </section>
    </PageWrapper>
  );
}
