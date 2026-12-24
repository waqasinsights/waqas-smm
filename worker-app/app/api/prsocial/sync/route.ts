import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function sameSecret(a: string, b: string) {
  const aa = Buffer.from(a);
  const bb = Buffer.from(b);
  return aa.length === bb.length && timingSafeEqual(aa, bb);
}

export async function POST(request: NextRequest) {
  const expected = process.env.CRON_SECRET || "";
  const received = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!expected || !received || !sameSecret(expected, received)) {
    return NextResponse.json({ error: "Unauthorized cron request." }, { status: 401 });
  }

  const apiKey = process.env.PR_SOCIAL_WORKER_API_KEY || "";
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";
  if (!apiKey.startsWith("prsa_") || !supabaseUrl || !publishableKey) {
    return NextResponse.json({ error: "PR.SOCIAL or Supabase server configuration is missing." }, { status: 503 });
  }

  const db = createClient(supabaseUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const servicesUrl = new URL("https://api.pr.social/api/v1/services");
    servicesUrl.searchParams.set("api_token", apiKey);
    const servicesResponse = await fetch(servicesUrl, {
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const servicesData = await servicesResponse.json();
    if (!servicesResponse.ok || servicesData?.error || !Array.isArray(servicesData?.services)) {
      return NextResponse.json({ error: servicesData?.error || "Could not load PR.SOCIAL services." }, { status: 502 });
    }

    const allowed = new Set(["youtube", "tiktok", "instagram", "telegram"]);
    const services = servicesData.services
      .filter((s: any) => allowed.has(String(s.platform || "").toLowerCase()) && Number(s.available || 0) > 0 && Number.isInteger(Number(s.service_id)))
      .slice(0, 40);

    let fetched = 0;
    let inserted = 0;
    let duplicates = 0;
    let invalid = 0;
    const errors: string[] = [];

    for (const service of services) {
      try {
        const response = await fetch("https://api.pr.social/api/v1/getOrders?api_token=" + encodeURIComponent(apiKey), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ service_id: Number(service.service_id), count: 5 }),
          cache: "no-store",
          signal: AbortSignal.timeout(18000),
        });
        const data = await response.json();
        if (!response.ok || data?.error || !Array.isArray(data?.orders)) {
          errors.push("Service " + service.service_id + ": " + String(data?.error || "order request failed"));
          continue;
        }

        for (const order of data.orders) {
          fetched++;
          const orderId = Number(order.order_id);
          const account = String(order.account || "").trim();
          const targetUrl = String(order.url || "").trim();
          const reward = Number(order.reward || 0);
          if (!Number.isInteger(orderId) || !account || !/^https?:\/\//i.test(targetUrl) || !Number.isFinite(reward) || reward <= 0) {
            invalid++;
            continue;
          }

          const { data: saved, error } = await db.rpc("worker_prsocial_sync_insert", {
            p_cron_secret: expected,
            p_order_id: orderId,
            p_service_id: Number(service.service_id),
            p_service_name: String(service.name || "PR.SOCIAL service #" + service.service_id),
            p_platform: String(service.platform || "social"),
            p_action: String(service.action || "Complete the assigned social media task"),
            p_account: account,
            p_url: targetUrl,
            p_reward: reward,
            p_ttl: Math.min(86400, Math.max(60, Number(data.ttl || 600))),
          });
          if (error) throw new Error(error.message);
          if (saved === true) inserted++;
          else duplicates++;
        }
      } catch (error) {
        errors.push("Service " + service.service_id + ": " + (error instanceof Error ? error.message : "unknown error"));
      }
    }

    return NextResponse.json({
      ok: true,
      services_checked: services.length,
      orders_received: fetched,
      tasks_added: inserted,
      duplicates_skipped: duplicates,
      invalid_orders_skipped: invalid,
      errors: errors.slice(0, 10),
      synced_at: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "PR.SOCIAL sync failed." }, { status: 502 });
  }
}
