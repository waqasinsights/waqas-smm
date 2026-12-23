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
    });
  }

  try {
    const servicesUrl = new URL("https://api.pr.social/api/v1/services");
    servicesUrl.searchParams.set("api_token", token);

    const [servicesResponse, healthResponse] = await Promise.all([
      fetch(servicesUrl, {
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      }),
      fetch("https://api.pr.social/api/v1/health", {
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      }),
    ]);

    const [servicesData, healthData] = await Promise.all([
      servicesResponse.json(),
      healthResponse.json().catch(() => null),
    ]);

    if (
      !servicesResponse.ok ||
      servicesData?.error ||
      !Array.isArray(servicesData?.services)
    ) {
      const code = String(servicesData?.error || "provider_request_failed");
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
      });
    }

    return NextResponse.json({
      connected: true,
      configured: true,
      provider: "PR.SOCIAL Worker API",
      version: healthData?.version || "Public API v1",
      redis: typeof healthData?.redis === "boolean" ? healthData.redis : null,
      servicesCount: servicesData.services.length,
      message: "API key verified successfully.",
      engineMessage:
        healthData?.redis === false
          ? "Provider order engine is currently unavailable."
          : healthData?.redis === true
            ? "Provider order engine reports online."
            : "Provider engine status could not be confirmed.",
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
