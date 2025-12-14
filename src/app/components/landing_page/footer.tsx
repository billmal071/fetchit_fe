"use client"

import type React from "react"

import { X, MessageCircle, Instagram } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useState } from "react"

export default function Footer() {
  const [email, setEmail] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
   
    setTimeout(() => {
      setEmail("")
      setIsSubmitting(false)
    }, 500)
  }

  return (
    <footer className="w-full bg-[#FFD101] text-black py-8 md:py-12 lg:py-16">
     
        <div className="flex gap-[33.85px] flex-row md:justify-center items-center justify-between md:gap-[103px] md:px-[83px] px-[21.61px]">
       
          <div className="flex flex-col gap-[6.51px] md:gap-[25px]">
            <div className="flex items-center gap-2">
              <div className="bg-black text-white p-2 rounded">
                <span className="font-bold text-lg">F</span>
              </div>
              <span className="font-medium text-[9.38px] text-black md:text-[32px]">Fetchit</span>
            </div>
            <p className="text-[6.51px] text-black font-regular md:text-[25px]">Everything You Need. Delivered.</p>
          </div>

         
          <div className="flex flex-col gap-[7.8px] md:gap-[30px] w-[141.41px] md:w-[543px]">
            <h3 className="text-[5.21px] font-medium text-black md:text-[20px]">Join Our Newsletter</h3>
            <form onSubmit={handleSubscribe} className="flex gap-[3.91px] sm:flex-row sm:gap-[15px]">
              <input
                type="email"
                placeholder="Enter your mail"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="px-4 py-2 rounded-full border-2 border-[#282828] bg-[#FBD93F]/80 text-black placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-black focus:ring-offset-2 focus:ring-offset-yellow-400 text-sm w-[91.15px] md:w-[350px] md:h-20 h-[20.83px]"
              />
              <Button
                type="submit"
                disabled={isSubmitting}
                className="!bg-black text-white hover:bg-gray-800 font-normal !rounded-full px-6 py-2 text-[6.51px] sm:w-auto md:h-20 md:w-[170px] md:text-[25px] w-[46.35px] h-[20.83px]"
              >
                Subscribe
              </Button>
            </form>
          </div>

       
          <div className="flex flex-col gap-[5.21px] justify-start md:justify-end md:gap-5">
            <a
              href="https://twitter.com"
              target="_blank"
              rel="noopener noreferrer"
              className="bg-white text-black p-3 hover:bg-gray-100 transition-colors rounded md:rounded-2xl md:h-[100px] md:w-[100px] flex items-center justify-center w-[26.04px] h-[26.04px]"
              aria-label="X (Twitter)"
            >
              <X size={20} />
            </a>
            <a
              href="https://whatsapp.com"
              target="_blank"
              rel="noopener noreferrer"
              className="bg-white text-black p-3 hover:bg-gray-100 transition-colors rounded md:rounded-2xl md:h-[100px] md:w-[100px] flex items-center justify-center w-[26.04px] h-[26.04px]"
              aria-label="WhatsApp"
            >
              <MessageCircle size={20} />
            </a>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              className="bg-white text-black p-3 hover:bg-gray-100 transition-colorsrounded md:rounded-2xl md:h-[100px] md:w-[100px] flex items-center justify-center w-[26.04px] h-[26.04px]"
              aria-label="Instagram"
            >
              <Instagram size={20} />
            </a>
          </div>
        
      </div>
    </footer>
  )
}
