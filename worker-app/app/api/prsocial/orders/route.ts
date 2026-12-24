import { NextRequest, NextResponse } from "next/server";
import { prSocialUrl, readProviderJson, requireWorkerAdmin } from "../../../../lib/prsocial-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const auth = await requireWorkerAdmin(request);
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const serviceId = Number(body.service_id);
    const count = Math.min(200, Math.max(1, Number(body.count) || 1));
    if (!Number.isInteger(serviceId) || serviceId <= 0) {
      return NextResponse.json({ error: "A valid service_id is required." }, { status: 400 });
    }

    const response = await fetch(prSocialUrl("getOrders"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ service_id: serviceId, count }),
      cache: "no-store",
      signal: AbortSignal.timeout(20000)
    });
    const data = await readProviderJson(response);
    return NextResponse.json({ ...data, service_id: serviceId, fetched_at: new Date().toISOString() });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not fetch provider orders." }, { status: 502 });
  }
}
