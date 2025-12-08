"use client"

interface ProfileImage {
  id: string
  angle: number // degrees from top, going clockwise
  radius: number // distance from circle center
  circleCenter: { cx: number; cy: number } // SVG coordinates
  image: string
}

const profileImages: ProfileImage[] = [
  { id: "1", angle: 135, radius: 90, circleCenter: { cx: 110, cy: 210 }, image: "https://i.pravatar.cc/48?img=1" },
  { id: "4", angle: 180, radius: 90, circleCenter: { cx: 110, cy: 210 }, image: "https://i.pravatar.cc/48?img=4" },

  // Middle navy circle (cx: 200, cy: 210)
  { id: "2", angle: 45, radius: 90, circleCenter: { cx: 200, cy: 210 }, image: "https://i.pravatar.cc/48?img=2" },
  { id: "5", angle: 270, radius: 90, circleCenter: { cx: 200, cy: 210 }, image: "https://i.pravatar.cc/48?img=5" },

  // Right gold circle (cx: 290, cy: 210)
  { id: "3", angle: 45, radius: 90, circleCenter: { cx: 290, cy: 210 }, image: "https://i.pravatar.cc/48?img=3" },
  { id: "6", angle: 225, radius: 90, circleCenter: { cx: 290, cy: 210 }, image: "https://i.pravatar.cc/48?img=6" },
  { id: "7", angle: 0, radius: 90, circleCenter: { cx: 290, cy: 210 }, image: "https://i.pravatar.cc/48?img=7" },
]

export default function HeroCircles() {
  const getPositionPercentage = (angle: number, radius: number, center: { cx: number; cy: number }) => {
    const radians = (angle - 90) * (Math.PI / 180)
    const x = center.cx + radius * Math.cos(radians)
    const y = center.cy + radius * Math.sin(radians)
    return { x: (x / 500) * 100, y: (y / 420) * 100 }
  }

  return (
    <div className="relative w-full max-w-2xl mx-auto aspect-square sm:aspect-auto">
      <svg viewBox="0 0 500 420" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
        {/* Left navy circle */}
        <circle cx="110" cy="210" r="90" fill="none" stroke="#1a1a2e" strokeWidth="2.5" />

        {/* Middle navy circle */}
        <circle cx="200" cy="210" r="90" fill="none" stroke="#1a1a2e" strokeWidth="2.5" />

        {/* Right gold circle */}
        <circle cx="290" cy="210" r="90" fill="none" stroke="#fbbf24" strokeWidth="2.5" />
      </svg>

      {/* Profile images positioned on circles */}
      <div className="absolute inset-0">
        {profileImages.map((profile) => {
          const pos = getPositionPercentage(profile.angle, profile.radius, profile.circleCenter)
          return (
            <div
              key={profile.id}
              className="absolute w-12 h-12 sm:w-14 sm:h-14 transform -translate-x-1/2 -translate-y-1/2"
              style={{
                top: `${pos.y}%`,
                left: `${pos.x}%`,
              }}
            >
              <div className="w-full h-full rounded-full overflow-hidden border-3 border-white shadow-lg bg-gray-200">
                <img
                  src={profile.image || "/placeholder.svg"}
                  alt={`Profile ${profile.id}`}
                  className="w-full h-full object-cover"
                  crossOrigin="anonymous"
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
