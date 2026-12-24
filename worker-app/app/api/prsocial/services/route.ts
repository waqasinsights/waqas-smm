import { NextResponse } from "next/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  const token = process.env.PR_SOCIAL_WORKER_API_KEY;
  if (!token || !token.startsWith("prsa_")) return NextResponse.json({ configured: Boolean(token), services: [], error: token ? "Invalid PR.SOCIAL key format." : "PR_SOCIAL_WORKER_API_KEY is not configured." }, { status: 503 });
  try {
    const url = new URL("https://api.pr.social/api/v1/services");
    url.searchParams.set("api_token", token);
    const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15000) });
    const data = await response.json();
    if (!response.ok || data?.error || !Array.isArray(data?.services)) return NextResponse.json({ configured: true, services: [], error: data?.error || "PR.SOCIAL service request failed." }, { status: 502 });
    return NextResponse.json({ configured: true, totalProviderServices: data.services.length, services: data.services });
  } catch {
    return NextResponse.json({ configured: true, services: [], error: "Could not reach PR.SOCIAL. Try again shortly." }, { status: 502 });
  }
}
