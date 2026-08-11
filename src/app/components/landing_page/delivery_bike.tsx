'use client';

export default function DeliveryBike() {
  return (
    <svg
      viewBox="0 0 64 64"
      // The line art is drawn in currentColor so the rider stays visible over
      // both a light and a dark page.
      className="text-strong h-8 w-10 md:h-14 md:w-12 lg:h-14 lg:w-30"
      fill="none"
      style={{ overflow: 'visible' }}
    >
      {/* Wheels */}
      <circle cx="18" cy="46" r="10" stroke="currentColor" strokeWidth="3" />
      <circle cx="46" cy="46" r="10" stroke="currentColor" strokeWidth="3" />

      {/* Front fork (RIGHT) */}
      <line x1="40" y1="30" x2="46" y2="46" stroke="currentColor" strokeWidth="3" />

      {/* Frame */}
      <path
        d="M18 46 L28 38 L40 38 L46 46"
        stroke="currentColor"
        strokeWidth="3"
      />

      {/* Fuel tank */}
      <path
        d="M25 25 H39 C43 25 44 31 40 33 H27 C23 33 22 27 25 25 Z"
        fill="currentColor"
      />

      {/* Engine */}
      <rect x="29" y="34" width="12" height="8" rx="2" fill="currentColor" />

      {/* Seat (slightly forward) */}
      <path
        d="M31 23 H43 C45.5 23 46.5 26 44 27.5 H32 C29.5 27.5 29 24.5 31 23 Z"
        fill="currentColor"
      />

      {/* Handlebar */}
      <path
        d="M38 24 L44 22"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Exhaust (rear / LEFT) */}
      <line
        x1="22"
        y1="42"
        x2="10"
        y2="42"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Smoke with gap */}
      <g>
        {[
          { cx: 2, cy: 40, r: 4, d: 1.4 },
          { cx: 0, cy: 44, r: 3.5, d: 1.6 },
          { cx: -2, cy: 42, r: 3, d: 1.8 },
        ].map((s, i) => (
          <circle
            key={i}
            cx={s.cx}
            cy={s.cy}
            r={s.r}
            fill="#BDBDBD"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <animate
              attributeName="cx"
              from={s.cx}
              to={s.cx - 10}
              dur={`${s.d}s`}
              repeatCount="indefinite"
            />
            <animate
              attributeName="cy"
              from={s.cy}
              to={s.cy - 4}
              dur={`${s.d}s`}
              repeatCount="indefinite"
            />
            <animate
              attributeName="opacity"
              from="0.9"
              to="0"
              dur={`${s.d}s`}
              repeatCount="indefinite"
            />
          </circle>
        ))}
      </g>

      {/* Rider — moved BACK and seated correctly */}
      <g transform="translate(-3, 0)">
        {/* Torso */}
        <line
          x1="34"
          y1="26"
          x2="34"
          y2="18"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Head */}
        <circle cx="34" cy="14" r="4" fill="currentColor" />

        {/* Arm reaching handle */}
        <line
          x1="34"
          y1="22"
          x2="38"
          y2="24"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>

      {/* Delivery box (rear / LEFT) */}
      <g>
        <rect
          x="2"
          y="14"
          width="18"
          height="14"
          rx="2.5"
          fill="#F59E0B"
          stroke="currentColor"
          strokeWidth="2"
        />
        <line
          x1="2"
          y1="21"
          x2="20"
          y2="21"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </g>
    </svg>
  );
}
