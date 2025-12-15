'use client';

import type React from 'react';

import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { useState } from 'react';

export default function Footer() {
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    setTimeout(() => {
      setEmail('');
      setIsSubmitting(false);
    }, 500);
  };

  return (
    <footer className="w-full bg-[#FFD101] py-8 text-black md:py-12 lg:py-16">
      <div className="flex flex-row items-center justify-between gap-[33.85px] px-[21.61px] md:justify-center md:gap-[103px] md:px-[83px]">
        <div className="flex flex-col gap-[6.51px] md:gap-[25px]">
          <div className="flex items-center gap-2">
            <div className="rounded p-2 text-white">
                          <Image
                            src="/F_logo.svg"
                            alt="Fetchit logo"
                            width={24}
                            height={24}
                          />
            </div>
            <span className="text-[9.38px] font-medium text-black md:text-[32px]">Fetchit</span>
          </div>
          <p className="font-regular text-[6.51px] text-black md:text-[25px]">
            Everything You Need. Delivered.
          </p>
        </div>

        <div className="flex w-[141.41px] flex-col gap-[7.8px] md:w-[543px] md:gap-[30px]">
          <h3 className="text-[5.21px] font-medium text-black md:text-[20px]">
            Join Our Newsletter
          </h3>
          <form onSubmit={handleSubscribe} className="flex gap-[3.91px] sm:flex-row sm:gap-[15px]">
            <input
              type="email"
              placeholder="Enter your mail"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="h-[20.83px] w-[91.15px] rounded-full border-2 border-[#282828] bg-[#FBD93F]/80 px-4 py-2 text-sm text-black placeholder-gray-500 focus:ring-2 focus:ring-black focus:ring-offset-2 focus:ring-offset-yellow-400 focus:outline-none md:h-20 md:w-[350px]"
            />
            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-[20.83px] w-[46.35px] !rounded-full !bg-black px-6 py-2 text-[6.51px] font-normal text-white hover:bg-gray-800 sm:w-auto md:h-20 md:w-[170px] md:text-[25px]"
            >
              Subscribe
            </Button>
          </form>
        </div>

        <div className="flex flex-col justify-start gap-[5.21px] md:justify-end md:gap-5">
          <a
            href="https://twitter.com"
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-[26.04px] w-[26.04px] items-center justify-center rounded bg-white p-3 text-black transition-colors hover:bg-gray-100 md:h-[100px] md:w-[100px] md:rounded-2xl"
            aria-label="X (Twitter)"
          >
            <Image src="/socials.svg" alt="Fetchit logo" width={24} height={24} />
          </a>
          <a
            href="https://whatsapp.com"
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-[26.04px] w-[26.04px] items-center justify-center rounded bg-white p-3 text-black transition-colors hover:bg-gray-100 md:h-[100px] md:w-[100px] md:rounded-2xl"
            aria-label="WhatsApp"
          >
            <Image src="/socials1.svg" alt="Fetchit logo" width={24} height={24} />
          </a>
          <a
            href="https://instagram.com"
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colorsrounded flex h-[26.04px] w-[26.04px] items-center justify-center bg-white p-3 text-black hover:bg-gray-100 md:h-[100px] md:w-[100px] md:rounded-2xl"
            aria-label="Instagram"
          >
            <Image src="/socials2.svg" alt="Fetchit logo" width={24} height={24} />
          </a>
        </div>
      </div>
    </footer>
  );
}
