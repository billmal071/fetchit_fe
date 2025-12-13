import About from "./components/landing_page/about";
import Benefits from "./components/landing_page/benefits";
import { FAQSection } from "./components/landing_page/faq";
import Footer from "./components/landing_page/footer";
import Hero from "./components/landing_page/hero";
import HowItWorks from "./components/landing_page/how_it_works";
import {TestimonialsGrid} from "./components/landing_page/testimonial_grid";


export default function Home() {
  return (
    <div className="">
     <Hero/>
     <About/>
     <Benefits/>
     <HowItWorks/>
     <TestimonialsGrid />
     <FAQSection/>
     <Footer/>
    </div>
  );
}
