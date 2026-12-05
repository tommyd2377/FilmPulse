export const dynamic = "force-dynamic"

export function GET() {
  const appID = process.env.FILMPULSE_IOS_APP_IDENTIFIER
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
