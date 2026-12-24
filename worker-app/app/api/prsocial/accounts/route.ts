import { NextRequest, NextResponse } from "next/server";
import { prSocialUrl, readProviderJson, requireWorkerAdmin } from "../../../../lib/prsocial-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireWorkerAdmin(request);
  if (auth.error) return auth.error;
  try {
    const url = prSocialUrl("accounts");
    url.searchParams.set("page", "1");
    url.searchParams.set("limit", "100");
    const response = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const data = await readProviderJson(response);
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not list linked accounts." }, { status: 502 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireWorkerAdmin(request);
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const platform = String(body.platform || "").trim().toLowerCase();
    const usernames = Array.isArray(body.usernames) ? body.usernames : [];
    if (!platform || usernames.length < 1 || usernames.length > 1000 || usernames.some((v: unknown) => typeof v !== "string")) {
      return NextResponse.json({ error: "Provide a platform and 1–1000 account usernames." }, { status: 400 });
    }
    const response = await fetch(prSocialUrl("accounts/add"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ platform, usernames }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000)
    });
    const data = await readProviderJson(response);
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not link accounts." }, { status: 502 });
  }
}
