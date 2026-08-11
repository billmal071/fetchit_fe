import React from 'react';
import Image from 'next/image';
import { X } from 'lucide-react';

interface ImageGalleryModalProps {
  images: string[];
  initialIndex?: number;
  onClose: () => void;
}

export function ImageGalleryModal({ images, initialIndex = 0, onClose }: ImageGalleryModalProps) {
  const [activeIndex, setActiveIndex] = React.useState(initialIndex);

  if (!images || images.length === 0) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 backdrop-blur-md bg-black/60">
      {/* Close button at top right */}
      <button
        onClick={onClose}
        className="absolute top-6 right-6 text-white hover:text-gray-300 transition-colors z-[70] lg:mr-[250px] lg:mt-20"
      >
        <X className="h-8 w-8" />
      </button>

      <div className="bg-surface rounded-2xl w-full max-w-4xl overflow-hidden flex flex-col pt-4 px-4 pb-6 gap-4">
        {/* Main Large Image */}
        <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-surface-muted">
          <Image
            src={images[activeIndex]}
            alt={`Image ${activeIndex + 1}`}
            fill
            className="object-cover"
          />
        </div>

        {/* Thumbnail Strip */}
        {images.length > 1 && (
          <div className="bg-brand/10 rounded-xl p-3 flex items-center justify-center gap-4">
            {images.map((image, index) => (
              <button
                key={index}
                onClick={() => setActiveIndex(index)}
                className={`relative h-20 w-20 rounded-lg overflow-hidden border-2 transition-all ${
                  activeIndex === index ? 'border-brand scale-105 shadow-md' : 'border-transparent opacity-70 hover:opacity-100'
                }`}
              >
                <Image
                  src={image}
                  alt={`Thumbnail ${index + 1}`}
                  fill
                  className="object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
