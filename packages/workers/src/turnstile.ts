const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** https://developers.cloudflare.com/turnstile/get-started/server-side-validation/ */
export async function verifyTurnstile(secret: string, response: string, remoteip: string) {
  if (!response) return false;
  try {
    const res = await fetch(SITEVERIFY, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ secret, response, remoteip }),
      signal: AbortSignal.timeout(10_000),
    });
    const result = await res.json<{ success: boolean; "error-codes"?: string[] }>();
    if (!result.success) console.warn("Turnstileの検証に失敗しました", result["error-codes"]);
    return result.success;
  } catch (e) {
    console.error("Turnstileの検証に失敗しました", e);
    return false;
  }
}
