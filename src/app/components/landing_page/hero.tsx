import { Button } from "@/components/ui/button"
import HeroCircles from "./hero_circles"


export default function Hero() {
  return (
    <main className="min-h-screen bg-white">
      <div className="flex flex-col lg:flex-row items-center justify-between gap-8 lg:gap-12 px-6 sm:px-8 lg:px-[77px] py-12 sm:py-16 lg:py-24 ">
        {/* Left content */}
        <div className="flex-1 w-full lg:w-auto">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold leading-tight mb-4 font-sans">
            Personal Shopping & <br className="hidden sm:block" />
            Home Services, <span className="bg-yellow-300 px-2 sm:px-3 py-1 inline-block">One App.</span>
          </h1>

          <p className="text-base sm:text-lg text-gray-600 mb-8 font-sans max-w-md leading-relaxed">
            Order essentials through your personal shopper or book trusted handymen for repairs and home services all
            from Fetchit.
          </p>

          <div className="flex gap-4 flex-wrap">
            <Button className="bg-purple-600 hover:bg-purple-700 text-white px-6 sm:px-8 py-2 sm:py-3 font-medium">
              Get Started
            </Button>
            <Button
              variant="outline"
              className="border-purple-600 text-purple-600 hover:bg-purple-50 px-6 sm:px-8 py-2 sm:py-3 font-medium bg-transparent"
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
