"use client"

import type React from "react"

import { X, MessageCircle, Instagram, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useState, useEffect, useRef } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

gsap.registerPlugin(ScrollTrigger)

export default function Footer() {
  const [email, setEmail] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSubscribed, setIsSubscribed] = useState(false)
  const footerRef = useRef<HTMLElement>(null)
  const brandRef = useRef<HTMLDivElement>(null)
  const newsletterRef = useRef<HTMLDivElement>(null)
  const socialsRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const successRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Brand section slides in from left
      gsap.fromTo(
        brandRef.current,
        { opacity: 0, x: -30 },
        {
          opacity: 1,
          x: 0,
          duration: 0.7,
          ease: 'expo.out',
          scrollTrigger: {
            trigger: footerRef.current,
            start: 'top 90%',
            toggleActions: 'play none none none',
          },
        }
      )

      // Newsletter fades in
      gsap.fromTo(
        newsletterRef.current,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.7,
          delay: 0.1,
          ease: 'expo.out',
          scrollTrigger: {
            trigger: footerRef.current,
            start: 'top 90%',
            toggleActions: 'play none none none',
          },
        }
      )

      // Social icons stagger in from right with bounce
      const socialLinks = socialsRef.current?.children
      if (socialLinks) {
        gsap.fromTo(
          socialLinks,
          { opacity: 0, y: -20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.6,
            stagger: 0.15,
            delay: 0.2,
            ease: 'bounce.out',
            scrollTrigger: {
              trigger: footerRef.current,
              start: 'top 90%',
              toggleActions: 'play none none none',
            },
          }
        )
      }
    }, footerRef)

    return () => ctx.revert()
  }, [])

  const handleSocialHover = (e: React.MouseEvent<HTMLAnchorElement>, isEnter: boolean) => {
    gsap.to(e.currentTarget, {
      y: isEnter ? -5 : 0,
      scale: isEnter ? 1.1 : 1,
      duration: 0.3,
      ease: 'back.out(1.7)',
    })
  }

  const handleButtonHover = (isEnter: boolean) => {
    if (!buttonRef.current || isSubscribed) return
    gsap.to(buttonRef.current, {
      scale: isEnter ? 1.05 : 1,
      duration: 0.2,
      ease: 'power2.out',
    })
  }

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSubscribed) return

    setIsSubmitting(true)

    // Button press animation
    if (buttonRef.current) {
      gsap.to(buttonRef.current, {
        scale: 0.95,
        duration: 0.1,
        yoyo: true,
        repeat: 1,
      })
    }

    setTimeout(() => {
      setEmail("")
      setIsSubmitting(false)
      setIsSubscribed(true)

      // Success animation
      if (successRef.current) {
        gsap.fromTo(
          successRef.current,
          { scale: 0, opacity: 0 },
          {
            scale: 1,
            opacity: 1,
            duration: 0.5,
            ease: 'back.out(1.7)',
          }
        )
      }

      // Reset after 3 seconds
      setTimeout(() => {
        setIsSubscribed(false)
      }, 3000)
    }, 600)
  }

  return (
    <footer ref={footerRef} className="w-full bg-[#FFD101] text-black py-8 md:py-12 lg:py-16">

        <div className="flex gap-[33.85px] flex-row md:justify-center items-center justify-between md:gap-[103px] md:px-[83px] px-[21.61px]">

          <div ref={brandRef} className="flex flex-col gap-[6.51px] md:gap-[25px] opacity-0">
            <div className="flex items-center gap-2">
              <div className="bg-black text-white p-2 rounded">
                <span className="font-bold text-lg">F</span>
              </div>
              <span className="font-medium text-[9.38px] text-black md:text-[32px]">Fetchit</span>
            </div>
            <p className="text-[6.51px] text-black font-regular md:text-[25px]">Everything You Need. Delivered.</p>
          </div>


          <div ref={newsletterRef} className="flex flex-col gap-[7.8px] md:gap-[30px] w-[141.41px] md:w-[543px] opacity-0">
            <h3 className="text-[5.21px] font-medium text-black md:text-[20px]">Join Our Newsletter</h3>
            <form onSubmit={handleSubscribe} className="flex gap-[3.91px] sm:flex-row sm:gap-[15px] relative">
              <input
                type="email"
                placeholder="Enter your mail"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={isSubscribed}
                className="px-4 py-2 rounded-full border-2 border-[#282828] bg-[#FBD93F]/80 text-black placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-black focus:ring-offset-2 focus:ring-offset-yellow-400 text-sm w-[91.15px] md:w-[350px] md:h-20 h-[20.83px] disabled:opacity-50"
              />
              {isSubscribed ? (
                <div
                  ref={successRef}
                  className="flex items-center justify-center gap-2 bg-green-500 text-white rounded-full px-6 py-2 md:h-20 md:w-[170px] w-[46.35px] h-[20.83px]"
                >
                  <Check size={20} className="md:w-6 md:h-6 w-3 h-3" />
                  <span className="hidden md:inline text-[25px]">Done!</span>
                </div>
              ) : (
                <Button
                  ref={buttonRef}
                  type="submit"
                  disabled={isSubmitting}
                  onMouseEnter={() => handleButtonHover(true)}
                  onMouseLeave={() => handleButtonHover(false)}
                  className="!bg-black text-white hover:!bg-gray-800 font-normal !rounded-full px-6 py-2 text-[6.51px] sm:w-auto md:h-20 md:w-[170px] md:text-[25px] w-[46.35px] h-[20.83px] cursor-pointer transition-colors"
                >
                  {isSubmitting ? 'Sending...' : 'Subscribe'}
                </Button>
              )}
            </form>
          </div>


          <div ref={socialsRef} className="flex flex-col gap-[5.21px] justify-start md:justify-end md:gap-5">
            <a
              href="https://twitter.com"
              target="_blank"
              rel="noopener noreferrer"
              onMouseEnter={(e) => handleSocialHover(e, true)}
              onMouseLeave={(e) => handleSocialHover(e, false)}
              className="bg-white text-black p-3 hover:bg-gray-100 rounded md:rounded-2xl md:h-[100px] md:w-[100px] flex items-center justify-center w-[26.04px] h-[26.04px] opacity-0 cursor-pointer"
              aria-label="X (Twitter)"
            >
              <X size={20} />
            </a>
            <a
              href="https://whatsapp.com"
              target="_blank"
              rel="noopener noreferrer"
              onMouseEnter={(e) => handleSocialHover(e, true)}
              onMouseLeave={(e) => handleSocialHover(e, false)}
              className="bg-white text-black p-3 hover:bg-gray-100 rounded md:rounded-2xl md:h-[100px] md:w-[100px] flex items-center justify-center w-[26.04px] h-[26.04px] opacity-0 cursor-pointer"
              aria-label="WhatsApp"
            >
              <MessageCircle size={20} />
            </a>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              onMouseEnter={(e) => handleSocialHover(e, true)}
              onMouseLeave={(e) => handleSocialHover(e, false)}
              className="bg-white text-black p-3 hover:bg-gray-100 rounded md:rounded-2xl md:h-[100px] md:w-[100px] flex items-center justify-center w-[26.04px] h-[26.04px] opacity-0 cursor-pointer"
              aria-label="Instagram"
            >
              <Instagram size={20} />
            </a>
          </div>

      </div>
    </footer>
  )
}
