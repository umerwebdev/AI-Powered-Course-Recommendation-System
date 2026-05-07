import type { Metadata } from "next";
import { Inter, Outfit, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import Script from "next/script";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: "SmartCourse — AI-Powered Course Recommendation System",
  description: "Discover the perfect course using AI. Describe what you want to learn in plain English and SmartCourse finds the best matches from YouTube, Coursera, Udemy, and more.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <Script src="https://cdn.tailwindcss.com" strategy="beforeInteractive" />
        <script dangerouslySetInnerHTML={{
          __html: `
            tailwind.config = {
              theme: {
                extend: {
                  colors: {
                    navy: { 950: '#020817', 900: '#0a1628', 800: '#0d1f3c', 700: '#102a50', 600: '#1a3a6e' },
                    electric: '#0ea5e9',
                  },
                  fontFamily: {
                    sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
                    display: ['var(--font-outfit)', 'sans-serif'],
                    mono: ['var(--font-jetbrains-mono)', 'monospace'],
                  },
                  animation: {
                    'fade-up': 'fadeUp 0.7s ease forwards',
                    'fade-in': 'fadeIn 0.5s ease forwards',
                    'slide-left': 'slideLeft 0.6s ease forwards',
                    'slide-right': 'slideRight 0.6s ease forwards',
                    'bounce-slow': 'bounce 3s infinite',
                    'spin-slow': 'spin 8s linear infinite',
                  }
                }
              }
            }
          `
        }} />
      </head>
      <body 
        className={`${inter.variable} ${outfit.variable} ${jetbrainsMono.variable} antialiased`}
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
