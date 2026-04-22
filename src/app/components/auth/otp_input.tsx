// "use client"

// import { useRef, useState, type KeyboardEvent, type ClipboardEvent } from "react"
// import { Input } from "@/components/ui/input"

// interface OtpInputProps {
//   length?: number
//   value: string
//   onChange: (value: string) => void
// }

// export function OtpInput({ length = 6, value, onChange }: OtpInputProps) {
//   const inputRefs = useRef<(HTMLInputElement | null)[]>([])
//   const [focusedIndex, setFocusedIndex] = useState<number | null>(null)

//   const handleChange = (index: number, inputValue: string) => {
//     const newValue = inputValue.replace(/[^0-9]/g, "")
//     if (newValue.length <= 1) {
//       const newOtp = value.split("")
//       newOtp[index] = newValue
//       onChange(newOtp.join(""))

//       if (newValue && index < length - 1) {
//         inputRefs.current[index + 1]?.focus()
//       }
//     }
//   }

//   const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
//     if (e.key === "Backspace" && !value[index] && index > 0) {
//       inputRefs.current[index - 1]?.focus()
//     }
//     if (e.key === "ArrowLeft" && index > 0) {
//       inputRefs.current[index - 1]?.focus()
//     }
//     if (e.key === "ArrowRight" && index < length - 1) {
//       inputRefs.current[index + 1]?.focus()
//     }
//   }

//   const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
//     e.preventDefault()
//     const pastedData = e.clipboardData
//       .getData("text")
//       .replace(/[^0-9]/g, "")
//       .slice(0, length)
//     onChange(pastedData)
//     const focusIndex = Math.min(pastedData.length, length - 1)
//     inputRefs.current[focusIndex]?.focus()
//   }

//   return (
//     <div className="flex gap-2 sm:gap-3 justify-center">
//       {Array.from({ length }).map((_, index) => (
//         <Input
//           key={index}
//           ref={(el) => {
//             inputRefs.current[index] = el
//           }}
//           type="text"
//           inputMode="numeric"
//           maxLength={1}
//           value={value[index] || ""}
//           onChange={(e) => handleChange(index, e.target.value)}
//           onKeyDown={(e) => handleKeyDown(index, e)}
//           onPaste={handlePaste}
//           onFocus={() => setFocusedIndex(index)}
//           onBlur={() => setFocusedIndex(null)}
//           className={`w-10 h-12 sm:w-12 sm:h-14 text-center text-xl font-semibold transition-all ${
//             focusedIndex === index ? "!border-[#6639CA] ring-1 !ring-[#6639CA]" : ""
//           }`}
//         />
//       ))}
//     </div>
//   )
// }
