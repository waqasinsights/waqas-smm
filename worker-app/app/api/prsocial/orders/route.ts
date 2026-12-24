import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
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
    const orders = Array.isArray(data.orders) ? data.orders : [];
    const authorization = request.headers.get("authorization") || "";
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!supabaseUrl || !supabaseKey) throw new Error("Supabase publishable key is not configured.");
    const db = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: authorization } } });
    const serviceName = String(body.service_name || "PR.SOCIAL service #" + serviceId);
    const platform = String(body.platform || "social");
    const action = String(body.action || "Complete the requested social media action");
    const saved: number[] = [];
    const skipped: number[] = [];
    for (const order of orders) {
      const orderId = Number(order.order_id);
      const account = String(order.account || "").trim();
      const url = String(order.url || "").trim();
      const reward = Number(order.reward || 0);
      if (!Number.isInteger(orderId) || !account || !url || !Number.isFinite(reward) || reward <= 0) continue;
      const insert = await db.from("worker_tasks").insert({ title: ("PR.SOCIAL · " + serviceName).slice(0, 140), category: ("PR.SOCIAL " + platform).slice(0, 60), description: action + ". Use assigned account: " + account + ". Open target: " + url + ". Complete the task and submit the proof URL for admin review.", reward, status: "published", created_by: auth.user!.id, due_at: new Date(Date.now() + Number(data.ttl || 600) * 1000).toISOString(), provider: "pr.social", provider_order_id: orderId, provider_service_id: serviceId, provider_account: account, provider_url: url, provider_reward: reward });
      if (insert.error && insert.error.code === "23505") skipped.push(orderId);
      else if (insert.error) throw new Error("Could not save PR.SOCIAL order " + orderId + ": " + insert.error.message);
      else saved.push(orderId);
    }
    return NextResponse.json({ ...data, service_id: serviceId, fetched_at: new Date().toISOString(), saved_tasks: saved.length, saved_order_ids: saved, duplicate_order_ids: skipped });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not fetch provider orders." }, { status: 502 });
  }
}
