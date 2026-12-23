import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const token = process.env.PR_SOCIAL_WORKER_API_KEY;

  if (!token) {
    return NextResponse.json({
      connected: false,
      configured: false,
      provider: "PR.SOCIAL Worker API",
      error: "API key is missing from the Vercel server environment.",
    }, { status: 503 });
  }

  if (!token.startsWith("prsa_")) {
    return NextResponse.json({
      connected: false,
      configured: true,
      provider: "PR.SOCIAL Worker API",
      error: "API key format is invalid. PR.SOCIAL keys start with prsa_.",
    }, { status: 200 });
  }

  try {
    const url = new URL("https://api.pr.social/api/v1/services");
    url.searchParams.set("api_token", token);

    const response = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    const data = await response.json();

    if (!response.ok || data?.error || !Array.isArray(data?.services)) {
      const code = String(data?.error || "provider_request_failed");
      const message =
        code === "api_token_invalid"
          ? "PR.SOCIAL rejected this API key. Check the key in Vercel."
          : code === "service_unavailable"
            ? "PR.SOCIAL API is temporarily unavailable."
            : code === "flood"
              ? "PR.SOCIAL rate limit reached. Try again later."
              : "PR.SOCIAL authentication check failed.";

      return NextResponse.json({
        connected: false,
        configured: true,
        provider: "PR.SOCIAL Worker API",
        error: message,
        code,
      }, { status: 200 });
    }

    return NextResponse.json({
      connected: true,
      configured: true,
      provider: "PR.SOCIAL Worker API",
      version: "Public API v1",
      redis: null,
      servicesCount: data.services.length,
      message: "API key verified successfully.",
    });
  } catch {
    return NextResponse.json({
      connected: false,
      configured: true,
      provider: "PR.SOCIAL Worker API",
      error: "Could not reach PR.SOCIAL. Try again shortly.",
    }, { status: 502 });
  }
}
