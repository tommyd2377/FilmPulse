import { getSupportEmail } from "@/lib/social/support-email"
import { SocialApp } from "@/components/social/social-app"

export default async function FilmPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ credit?: string; view?: string }> }) {
  const { id } = await params
  const { credit, view } = await searchParams
  return <SocialApp supportEmail={getSupportEmail()} initialView={view === "comments" ? "comments" : "film"} initialFilmId={Number(id)} initialCredit={credit} />
}
