import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

export async function requireWorkerAdmin(request: NextRequest) {
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!token || !url || !key) {
    return { user: null, error: NextResponse.json({ error: "Please sign in as an administrator." }, { status: 401 }) };
  }

  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user || data.user.app_metadata?.worker_role !== "admin") {
    return { user: null, error: NextResponse.json({ error: "Administrator access required." }, { status: 403 }) };
  }
  return { user: data.user, error: null };
}

export function prSocialUrl(path: string) {
  const token = process.env.PR_SOCIAL_WORKER_API_KEY;
  if (!token || !token.startsWith("prsa_")) throw new Error("PR_SOCIAL_WORKER_API_KEY is missing or invalid.");
  const url = new URL("https://api.pr.social/api/v1/" + path.replace(/^\//, ""));
  url.searchParams.set("api_token", token);
  return url;
}

export async function readProviderJson(response: Response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data?.error) {
    const error = String(data?.error || "provider_request_failed");
    throw new Error(error);
  }
  return data;
}
