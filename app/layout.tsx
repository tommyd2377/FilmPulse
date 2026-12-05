import type React from "react"
import "./globals.css"
import type { Metadata } from "next"
import { ThemeProvider } from "@/components/theme-provider"

export const metadata: Metadata = {
  title: "FilmPulse",
  description: "Find films through people you follow and share a ranked lineup of your ten favorites.",
  applicationName: "FilmPulse",
  appleWebApp: { capable: true, title: "FilmPulse" },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/filmpulse-favicon.png", sizes: "32x32", type: "image/png" },
      { url: "/filmpulse-icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
    apple: { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} storageKey="filmpulse-theme">
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
