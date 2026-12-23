import { NextResponse } from "next/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const BLOCKED = new Set(["follow","follower","like","view","subscribe","subscriber","share","reaction","comment","traffic","visit"]);
export async function GET() {
  const token = process.env.PR_SOCIAL_WORKER_API_KEY;
  if (!token) return NextResponse.json({ configured:false, services:[], error:"PR_SOCIAL_WORKER_API_KEY is not configured in the server environment." }, { status:503 });
  try {
    const url = new URL("https://api.pr.social/api/v1/services");
    url.searchParams.set("api_token", token);
    const r = await fetch(url, { cache:"no-store", signal:AbortSignal.timeout(15000) });
    const data = await r.json();
    if (!r.ok || data?.error) return NextResponse.json({ configured:true, services:[], error:data?.error || "PR.SOCIAL service request failed." }, { status:r.status >= 400 ? r.status : 502 });
    const all = Array.isArray(data?.services) ? data.services : [];
    const services = all.filter((v:any) => {
      const action = String(v?.action || "").toLowerCase();
      const name = String(v?.name || "").toLowerCase();
      return !BLOCKED.has(action) && ![...BLOCKED].some(word => name.includes(word));
    });
    return NextResponse.json({ configured:true, totalProviderServices:all.length, availableApprovedServices:services.length, services, policy:"Artificial engagement services are not exposed by this application." });
  } catch {
    return NextResponse.json({ configured:true, services:[], error:"Could not reach PR.SOCIAL. Try again shortly." }, { status:502 });
  }
}