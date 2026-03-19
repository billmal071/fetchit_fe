'use client';

export function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="mb-6 relative w-32 h-32">
        {/* Smiling face illustration */}
        <svg
          className="w-full h-full"
          viewBox="0 0 200 200"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Circle background */}
          <circle cx="100" cy="100" r="95" fill="#f3e8ff" stroke="#a78bfa" strokeWidth="2" />

          {/* Eyes */}
          <circle cx="75" cy="85" r="8" fill="#8b5cf6" />
          <circle cx="125" cy="85" r="8" fill="#8b5cf6" />

          {/* Smile */}
          <path
            d="M 75 115 Q 100 130 125 115"
            stroke="#8b5cf6"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />

          {/* Decorative dots */}
          <circle cx="150" cy="60" r="6" fill="#dbeafe" opacity="0.6" />
          <circle cx="50" cy="140" r="4" fill="#dbeafe" opacity="0.6" />
          <circle cx="145" cy="150" r="5" fill="#dbeafe" opacity="0.6" />
        </svg>
      </div>

      <h3 className="text-xl font-semibold text-gray-800 mb-2">
        Complete your profile to start getting discovered by customers.
      </h3>
      <p className="text-gray-500 text-sm max-w-md">
        Fill in your details, upload your portfolio, and start receiving service requests from customers looking for your expertise.
      </p>
    </div>
  );
}
