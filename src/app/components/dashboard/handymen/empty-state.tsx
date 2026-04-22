'use client';
import Image from 'next/image';

export function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="mb-6 relative ">
        <Image src="/empty-state.png" alt="Empty State" width={128} height={128} />
      </div>

       <p className="text-[20px] text-[#282828] mb-2">
         Complete your profile to start getting discovered by customers.
       </p>
    </div>
  );
}
