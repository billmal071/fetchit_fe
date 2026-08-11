"use client"
import { Button } from "@/components/ui/button"
import HeroCircles from "./hero_circles"



export default function Hero() {
  return (
    <main className="lg:min-h-[610px] min-h-[440px] bg-background max-w-screen-2xl mx-auto lg:mt-48">
      <div className="flex flex-col lg:flex-row items-center justify-between gap-8 lg:gap-12 px-6 sm:px-8 lg:px-[77px] py-12 sm:py-16 lg:py-24 ">
        {/* Left content */}
        <div className="flex-1 w-full lg:w-auto lg:max-w-[650px]">
          {/* Leading steps with the font size. It used to jump to 48px type at sm
              while staying on leading-10 (40px), so the lines collided. */}
          <h1 className="text-[26px] sm:text-5xl lg:text-[52px] font-medium leading-10 sm:leading-[56px] lg:leading-20 mb-5 ">
            Personal Shopping & <br className="hidden sm:block" />
            {/* The highlight pins a dark ink: the heading colour follows the theme
                and would turn near-white on the yellow in dark mode. */}
            Home Services, <span className="bg-yellow-300 text-accent-yellow-foreground px-2 sm:px-3 py-1 inline-block">One App.</span>
          </h1>

          <p className="text-[11px] sm:text-[22px] text-body lg:mb-[50px] font-light leading-[17.5px] sm:leading-[34px] lg:leading-[35px] mb-[25px]">
            Order essentials through your personal shopper or book trusted handymen for repairs and home services all
            from Fetchit.
          </p>

          {/* The buttons only got a size at lg, leaving 11px labels on a 36px box
              across the whole tablet range — hence the sm/md steps. */}
          <div className="flex gap-4 flex-wrap w-full justify-center lg:justify-start">
            <Button className="bg-brand hover:bg-brand/20 text-white px-6 sm:px-8 font-normal h-11 sm:h-14 lg:h-[65px] sm:w-[180px] lg:w-[196px] text-[11px] sm:text-base md:text-lg lg:text-[22px]">
              Get Started
            </Button>
            <Button
              variant="outline"
              className="border-brand text-brand hover:bg-brand/10 px-6 sm:px-8 bg-transparent h-11 sm:h-14 lg:h-[65px] sm:w-[180px] lg:w-[195px] text-[11px] sm:text-base md:text-lg lg:text-[22px] font-normal"
            >
              Learn More
            </Button>
          </div>
        </div>

        {/* Right content - Circles */}
        <div className="flex-1 w-full lg:w-auto flex items-center justify-center">
          <HeroCircles />
        </div>
      </div>
    </main>
  )
}
