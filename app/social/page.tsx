import { SocialApp } from "@/components/social/social-app"

type MainView = "welcome" | "home" | "popular" | "search" | "profile" | "edit" | "settings" | "recommendations"

export default async function SocialPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams
  const allowed: MainView[] = ["welcome", "home", "popular", "search", "profile", "edit", "settings", "recommendations"]
  return <SocialApp initialView={allowed.includes(view as MainView) ? view as MainView : "welcome"} />
}
