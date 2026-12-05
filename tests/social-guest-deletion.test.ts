import assert from "node:assert/strict"
import { mkdtemp, readFile, rm, stat } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { NextRequest } from "next/server"
import { GET, POST } from "../app/api/social/route"

test("cold native guest reads stay anonymous and synthetic account deletion persists", async () => {
  const previous = process.cwd(), dir = await mkdtemp(join(tmpdir(), "filmpulse-guest-check-"))
  process.chdir(dir)
  process.env.FILMPULSE_SOCIAL_MODE = "local"
  const base = "http://localhost:3100/api/social"
  const get = (query: string, token?: string) => GET(new NextRequest(base + query, { headers: { "x-filmpulse-client": "ios", ...(token ? { authorization: `Bearer ${token}` } : {}) } }))
  const post = (body: object, token?: string) => POST(new NextRequest(base, { method: "POST", headers: { "content-type": "application/json", "x-filmpulse-client": "ios", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) }))
  try {
    let firstSession: unknown
    for (const path of ["?view=session", "?view=profile&handle=maya", "?view=film&filmId=666277", "?view=search&kind=films&q=Past", "?view=session"]) {
      const response = await get(path)
      assert.equal(response.status, 200)
      assert.equal(response.headers.has("set-cookie"), false)
      const data = await response.json()
      assert.equal(data.viewer, null)
      assert.equal(data.session, undefined)
      if (path === "?view=session") {
        if (firstSession === undefined) firstSession = data
        else assert.deepEqual(data, firstSession)
      }
    }
    await assert.rejects(stat(join(dir, ".filmpulse-data/social/demo.json")), { code: "ENOENT" })
    const session = await post({ action: "verifyCode", email: "julian@example.test", code: "112233" })
    const token = (await session.json()).session.accessToken
    const maya = (await (await post({ action: "verifyCode", email: "maya@example.test", code: "112233" })).json()).session.accessToken
    await post({ action: "reaction", filmId: 965150, value: 2, credit: "julian" }, maya)
    await post({ action: "reaction", filmId: 666277, value: 2 }, token)
    await post({ action: "comment", filmId: 666277, text: "A synthetic comment." }, token)
    const film = await (await get("?view=film&filmId=666277", maya)).json()
    const julianComment = film.comments.find((item: {person: {handle: string}}) => item.person.handle === "julian")
    await post({ action: "report", commentId: julianComment.id }, maya)
    await post({ action: "report", commentId: "sample-comment" }, token)
    await post({ action: "reportProfile", handle: "julian" }, maya)
    await post({ action: "sendRecommendation", handle: "maya", mediaType: "tv", mediaId: 1396 }, token)
    const before = JSON.parse(await readFile(join(dir, ".filmpulse-data/social/demo.json"), "utf8"))
    assert.ok(before.events.some((event: {credit?: string}) => event.credit === "julian"))
    assert.ok(before.reports.some((report: {commentId: string}) => report.commentId === julianComment.id))
    assert.ok(before.reports.some((report: {handle: string}) => report.handle === "julian"))
    assert.ok(before.profileReports.some((report: {target: string}) => report.target === "julian"))
    assert.ok(before.recommendations.some((item: {sender: string}) => item.sender === "julian"))
    const deleted = await post({ action: "deleteAccount" }, token)
    assert.equal(deleted.status, 200)
    assert.equal((await deleted.json()).viewer, null)
    const state = JSON.parse(await readFile(join(dir, ".filmpulse-data/social/demo.json"), "utf8"))
    assert.equal(state.accounts.some((a: {handle: string}) => a.handle === "julian"), false)
    assert.equal(state.comments.some((a: {handle: string}) => a.handle === "julian"), false)
    assert.equal(state.events.some((a: {handle: string}) => a.handle === "julian"), false)
    assert.equal(state.recommendations.some((a: {sender: string}) => a.sender === "julian"), false)
    assert.equal(Object.values(state.sessions).includes("julian"), false)
    assert.equal(state.reports.some((report: {handle: string; commentId: string}) => report.handle === "julian" || report.commentId === julianComment.id), false)
    assert.equal(state.profileReports.some((report: {reporter: string; target: string}) => report.reporter === "julian" || report.target === "julian"), false)
    assert.equal(state.events.some((event: {credit?: string}) => event.credit === "julian"), false)
    assert.equal((await get("?view=session", token)).status, 200)
    assert.equal((await (await get("?view=session", token)).json()).viewer, null)
    assert.equal((await get("?view=profile&handle=julian")).status, 404)
  } finally { process.chdir(previous); await rm(dir, { recursive: true, force: true }) }
})
