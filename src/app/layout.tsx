import type { Metadata } from "next";
import { Ubuntu } from "next/font/google"; // <-- use Ubuntu instead of Geist
import "./globals.css";

const ubuntu = Ubuntu({
  subsets: ["latin"],
  weight: ["400", "500", "700"], // Regular, Medium, Bold
  variable: "--font-ubuntu",      // optional CSS variable
});

export const metadata: Metadata = {
  title: "Fetchit",
  description: "Everything you need delivered",
};

import { Toaster } from 'sonner';

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={ubuntu.className}>
      <body className="antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
