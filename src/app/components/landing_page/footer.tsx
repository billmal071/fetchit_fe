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
    <footer className="w-full bg-yellow-400 text-black">
      <div className="w-full px-4 py-8 md:py-12 lg:py-16">
        <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between md:gap-6">
       
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <div className="bg-black text-white p-2 rounded">
                <span className="font-bold text-lg">F</span>
              </div>
              <span className="font-bold text-xl text-black">Fetchit</span>
            </div>
            <p className="text-sm text-black font-medium">Everything You Need. Delivered.</p>
          </div>

         
          <div className="flex flex-col gap-3">
            <h3 className="text-sm font-bold text-black">Join Our Newsletter</h3>
            <form onSubmit={handleSubscribe} className="flex flex-col gap-3 sm:flex-row sm:gap-2">
              <input
                type="email"
                placeholder="Enter your mail"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="px-4 py-2 rounded-full border-2 border-black bg-white text-black placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-black focus:ring-offset-2 focus:ring-offset-yellow-400 text-sm w-full sm:w-auto"
              />
              <Button
                type="submit"
                disabled={isSubmitting}
                className="bg-black text-white hover:bg-gray-800 font-semibold rounded-full px-6 py-2 text-sm w-full sm:w-auto"
              >
                Subscribe
              </Button>
            </form>
          </div>

       
          <div className="flex flex-col gap-3 justify-start md:justify-end">
            <a
              href="https://twitter.com"
              target="_blank"
              rel="noopener noreferrer"
              className="bg-white text-black p-3 rounded hover:bg-gray-100 transition-colors"
              aria-label="X (Twitter)"
            >
              <X size={20} />
            </a>
            <a
              href="https://whatsapp.com"
              target="_blank"
              rel="noopener noreferrer"
              className="bg-white text-black p-3 rounded hover:bg-gray-100 transition-colors"
              aria-label="WhatsApp"
            >
              <MessageCircle size={20} />
            </a>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              className="bg-white text-black p-3 rounded hover:bg-gray-100 transition-colors"
              aria-label="Instagram"
            >
              <Instagram size={20} />
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
