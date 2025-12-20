"use client"

import { useEffect } from "react"
import { CheckCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

interface SuccessModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  type: "account-created" | "password-changed"
  onContinue: () => void
}

const modalContent = {
  "account-created": {
    title: "Account Created!",
    description: "Your account has been successfully created. Welcome aboard!",
    buttonText: "Get Started",
  },
  "password-changed": {
    title: "Welcome Back!",
    description: "Your password has been successfully changed. You can now login with your new password.",
    buttonText: "Continue to Login",
  },
}

export function SuccessModal({ open, onOpenChange, type, onContinue }: SuccessModalProps) {
  const content = modalContent[type]

  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => {
        // Auto close after 5 seconds
      }, 5000)
      return () => clearTimeout(timer)
    }
  }, [open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md text-center">
        <DialogHeader className="flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
            <CheckCircle className="w-10 h-10 text-green-600" />
          </div>
          <DialogTitle className="text-xl font-semibold">{content.title}</DialogTitle>
          <DialogDescription className="text-muted-foreground">{content.description}</DialogDescription>
        </DialogHeader>
        <Button onClick={onContinue} className="w-full mt-4 bg-primary hover:bg-primary/90">
          {content.buttonText}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
