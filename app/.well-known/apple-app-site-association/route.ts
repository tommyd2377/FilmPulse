export const dynamic = "force-dynamic"

export function GET(request: Request) {
  const defaultAppID = new URL(request.url).hostname === "getfilmpulse.vercel.app"
    ? "VV282BA3AF.me.thomasdevito.filmpulse"
    : undefined
  const appID = process.env.FILMPULSE_IOS_APP_IDENTIFIER ?? defaultAppID
  if (!appID || !/^[A-Z0-9]{10}\.[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(appID)) {
    return new Response(null, { status: 404 })
  }

  return Response.json({
    applinks: {
      details: [{
        appIDs: [appID],
        components: [{ "/": "/social/lineup/*" }, { "/": "/social/film/*" }],
      }],
    },
  }, { headers: { "Cache-Control": "public, max-age=3600" } })
}
