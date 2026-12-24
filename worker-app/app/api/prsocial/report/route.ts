import { NextRequest, NextResponse } from "next/server";
import { prSocialUrl, readProviderJson, requireWorkerAdmin } from "../../../../lib/prsocial-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const auth = await requireWorkerAdmin(request);
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const reports = Array.isArray(body.reports) ? body.reports : [];
    if (reports.length < 1 || reports.length > 500 || reports.some((item: any) =>
      !Number.isInteger(Number(item?.order_id)) || !String(item?.account || "").trim()
    )) {
      return NextResponse.json({ error: "Provide 1–500 valid {order_id, account} completion records." }, { status: 400 });
    }

    const response = await fetch(prSocialUrl("report"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reports: reports.map((item: any) => ({
        order_id: Number(item.order_id), account: String(item.account).trim()
      })) }),
      cache: "no-store",
      signal: AbortSignal.timeout(20000)
    });
    const data = await readProviderJson(response);
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not report completions." }, { status: 502 });
  }
}
