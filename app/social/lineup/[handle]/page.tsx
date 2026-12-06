import { getSupportEmail } from "@/lib/social/support-email"
import { SocialApp } from "@/components/social/social-app"

export default async function LineupPage({ params, searchParams }: { params: Promise<{ handle: string }>; searchParams: Promise<{ view?: string }> }) {
  const { handle } = await params
  const { view } = await searchParams
  const kind = view === "followers" || view === "following" ? view : undefined
  return <SocialApp supportEmail={getSupportEmail()} initialView={kind ? "people" : "profile"} initialHandle={handle} initialKind={kind} />
}
