import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import information from "../ios/FilmPulse/Resources/FilmPulseInformation.json"

test("the terms shown on iPhone and web match the owner-facing draft", () => {
  const draft = readFileSync(new URL("../release/app-store/terms-draft.md", import.meta.url), "utf8")
  const [userFacingDraft] = draft.split("\n---\n")
  const sections = information.terms.sections.map(({ heading, paragraphs }) =>
    [`## ${heading}`, ...paragraphs].join("\n\n")
  )
  assert.ok(userFacingDraft.startsWith(`# ${information.terms.title}\n`))
  assert.equal(userFacingDraft.slice(userFacingDraft.indexOf("## ")).trim(), sections.join("\n\n"))
})
