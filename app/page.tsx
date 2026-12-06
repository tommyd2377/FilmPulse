import { getSupportEmail } from "@/lib/social/support-email"
import { SocialApp } from "@/components/social/social-app"

type MainView = "welcome" | "home" | "popular" | "search" | "profile" | "edit" | "editProfile" | "privacy" | "support" | "terms" | "settings" | "recommendations"

export default async function Home({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams
  const allowed: MainView[] = ["welcome", "home", "popular", "search", "profile", "edit", "editProfile", "privacy", "support", "terms", "settings", "recommendations"]
  return <SocialApp supportEmail={getSupportEmail()} initialView={allowed.includes(view as MainView) ? view as MainView : "welcome"} />
}
