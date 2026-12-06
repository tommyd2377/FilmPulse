"use client"

import Image from "next/image"
import { useState, type MouseEvent } from "react"
import information from "@/ios/FilmPulse/Resources/FilmPulseInformation.json"

type InformationKind = "privacy" | "support" | "terms"
export type InformationDocument = { title: string; sections: { heading: string; paragraphs: string[] }[] }

export function FilmPulseInformation({ kind, supportEmail = information.supportEmail, onNavigate, document }: {
  kind: InformationKind
  supportEmail?: string
  onNavigate?: (kind: InformationKind) => void
  document?: InformationDocument | null
}) {
  const [copyStatus, setCopyStatus] = useState("")
  const page = kind === "terms" ? document : document || information[kind]
  if (!page) return null

  function openPage(event: MouseEvent<HTMLAnchorElement>, destination: InformationKind) {
    if (!onNavigate || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onNavigate(destination)
  }

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(supportEmail)
      setCopyStatus("Email address copied.")
    } catch {
      setCopyStatus("Select the email address above to copy it.")
    }
  }

  function paragraph(text: string) {
    if (text.includes(information.supportEmail)) {
      const [before, after] = text.split(information.supportEmail)
      return <>{before}<a href={`mailto:${supportEmail}`}>{supportEmail}</a>{after}</>
    }
    if (kind === "privacy" && text.includes("FilmPulse Support")) {
      const [before, after] = text.split("FilmPulse Support")
      return <>{before}<a href="/social/support" onClick={event => openPage(event, "support")}>FilmPulse Support</a>{after}</>
    }
    return text
  }

  return (
    <article className="filmpulse-help">
      {!onNavigate && <h1>{page.title}</h1>}
      {page.sections.map(section => (
        <section key={section.heading}>
          {section.heading && <h2>{section.heading}</h2>}
          {section.heading === "Credits" && (
            <a href="https://www.themoviedb.org"><Image src="/tmdb-logo.svg" alt="The Movie Database" width={90} height={34} /></a>
          )}
          {section.paragraphs.map(text => <p key={text}>{paragraph(text)}</p>)}
          {kind === "support" && !section.heading && (
            <>
              <button type="button" onClick={copyEmail}>Copy email address</button>
              <span role="status">{copyStatus}</span>
            </>
          )}
        </section>
      ))}
      {kind === "support" && <a href="/social/privacy" onClick={event => openPage(event, "privacy")}>Privacy</a>}
    </article>
  )
}
