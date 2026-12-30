import { buildMyDataExport } from "@/server/my/export";
import { getSessionUser } from "@/server/auth/session";

/**
 * GET /api/my/data — download the signed-in user's personal data as
 * JSON (Myself → Privacy & my data). Requires a session; returns 401
 * JSON rather than a redirect because this endpoint is consumed as a
 * download, not a page. The response is an attachment so the browser
 * saves it instead of navigating.
 */
export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return Response.json(
      { error: "Sign in to export your data." },
      { status: 401 }
    );
  }

  const payload = await buildMyDataExport(user.id, user.email);
  const stamp = payload.exportedAt.slice(0, 10);

  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="yep-my-data-${stamp}.json"`,
      "cache-control": "no-store",
    },
  });
}
