import { NextResponse } from "next/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const r = await fetch("https://api.pr.social/api/v1/health", { cache: "no-store", signal: AbortSignal.timeout(12000) });
    const data = await r.json();
    return NextResponse.json({ connected: r.ok && data?.ok === true, provider: "PR.SOCIAL Worker API", ...data }, { status: r.ok ? 200 : 502 });
  } catch {
    return NextResponse.json({ connected: false, provider: "PR.SOCIAL Worker API", error: "Provider health check failed." }, { status: 502 });
  }
}