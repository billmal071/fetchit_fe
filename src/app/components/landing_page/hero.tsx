"use client"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import HeroCircles from "./hero_circles"



export default function Hero() {
  return (
    <main className="min-h-[440px] bg-background max-w-screen-2xl mx-auto lg:mt-28 lg:min-h-[520px] 2xl:mt-40">
      <div className="flex flex-col lg:flex-row items-center justify-between gap-8 lg:gap-12 px-6 sm:px-8 xl:px-16 py-10 sm:py-14 lg:py-16">
        {/* Left content */}
        <div className="flex-1 w-full lg:w-auto lg:max-w-[650px]">
          {/* Leading steps with the font size. It used to jump to 48px type at sm
              while staying on leading-10 (40px), so the lines collided. */}
          <h1 className="text-[26px] sm:text-4xl lg:text-[40px] xl:text-[46px] font-medium leading-tight mb-5">
            Personal Shopping & <br className="hidden sm:block" />
            {/* The highlight pins a dark ink: the heading colour follows the theme
                and would turn near-white on the yellow in dark mode. */}
            Home Services, <span className="bg-yellow-300 text-accent-yellow-foreground px-2 sm:px-3 py-1 inline-block">One App.</span>
          </h1>

          <p className="text-xs sm:text-base xl:text-lg text-body font-light leading-relaxed mb-6 lg:mb-8">
            Order essentials through your personal shopper or book trusted handymen for repairs and home services all
            from Fetchit.
          </p>

          {/* The buttons only got a size at lg, leaving 11px labels on a 36px box
              across the whole tablet range — hence the sm/md steps. */}
          <div className="flex gap-4 flex-wrap w-full justify-center lg:justify-start">
            <Button asChild className="bg-brand hover:bg-brand-hover text-white px-6 sm:px-8 font-normal h-11 sm:h-12 sm:w-[170px] text-sm sm:text-base">
              <Link href="/register">Get Started</Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="border-brand text-brand hover:bg-brand/10 px-6 sm:px-8 bg-transparent h-11 sm:h-12 sm:w-[170px] text-sm sm:text-base font-normal"
            >
              <Link href="#about">Learn More</Link>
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
